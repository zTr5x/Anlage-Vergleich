"""Tests für den Zwei-Stunden-Takt in update_fonds.py: Stammdaten im Bündel, Kurse nur dort, wo es neue geben kann,
und neue Fonds nach festen Regeln. Die Quelle ist ein Stellvertreter ohne Netz, der jede Anfrage mitschreibt."""
import contextlib
import importlib.util
import io
import json
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "web"))
import anwenden  # noqa: E402
import nacht  # noqa: E402

_spec = importlib.util.spec_from_file_location("update_fonds_takt", REPO / "update_fonds.py")
uf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(uf)

A, B, C = "DE0000000010", "DE0000000020", "DE0000000030"
ETF = "IE0000000090"


def uhr(text):
    return datetime.fromisoformat(text).replace(tzinfo=uf.TZ)


def tage(von, bis, wert=lambda n: round(100 + n * 0.05, 2)):
    """Tageskurse an Werktagen: {datum: kurs}"""
    d, ende, aus, n = date.fromisoformat(von), date.fromisoformat(bis), {}, 0
    while d <= ende:
        if d.weekday() < 5:
            aus[d.isoformat()] = wert(n)
            n += 1
        d += timedelta(days=1)
    return aus


def produkt(isin, **felder):
    return {"isin": isin, "wkn": isin[2:8], "name": f"UniTest {isin[-4:]}", "fundType": "FUND",
            "issuer": "Union Investment Privatfonds GmbH", "investorType": "retail", "countryOfSalesGermany": True,
            "releaseDate": "2010-01-04", "totalExpenseRatio": 1.0, "summaryRiskIndicator": 4,
            "fundVolume": 5e8, "shareClassVolume": 5e8, "assetClasses": ["Equity"], "hasIntradayPrices": False,
            "distributionType": "distributing", "isDistributing": True, "currency": {"isoCode": "EUR"},
            "preferredPriceSeries": {"id": 7, "currency": {"isoCode": "EUR"}, "stockExchange": {"name": "XFMQ"}},
            "latestPerformanceMarketPrice": {"endDate": "2026-12-21", "performance1Year": 5.0},
            "reinvestedMarketPricesMinMax": {"firstDate": "2025-01-02"}, **felder}


def etf(isin, **felder):
    return produkt(isin, **{"name": f"Test World {isin[-4:]} UCITS ETF", "issuer": "Amundi Ireland Limited", "fundType": "ETF",
                            "hasIntradayPrices": True, "preferredPriceSeries": {
                                "id": 8, "currency": {"isoCode": "EUR"}, "stockExchange": {"name": "XETRA"}}, **felder})


class Quelle:
    """Stellvertreter für finanzfluss.de. aufrufe: ("buendel", isins), ("seite", art, isin), ("kurse", isin, ab),
    ("tag", isin), ("top10", isin), ("suche", wort, typ, seite)"""

    def __init__(self):
        self.produkte, self.nur_seite, self.reihen, self.tag, self.top10, self.treffer = {}, {}, {}, {}, {}, []
        self.aufrufe, self.stoerung = [], {}

    def get(self, url, tries=3, accept=None):
        u, art = urlsplit(url), None
        q, teile = parse_qs(u.query), u.path.strip("/").split("/")
        if u.netloc == "www.finanzfluss.de":
            aufruf = ("seite", teile[1], teile[2].upper())
        elif teile == ["api", "v1", "funds"]:
            aufruf = ("buendel", tuple(q["isins[]"]))
        elif teile[-1] == "prices":
            aufruf = ("kurse", teile[3], q["startDate"][0])
        elif "intraday-prices" in teile:
            aufruf = ("tag", teile[-1])
        elif "top-10-holdings" in teile:
            aufruf = ("top10", teile[-1])
        else:
            aufruf = ("suche", q["q"][0], json.loads(q["filter"][0])["type"][0], int(q["page"][0]))
        art = aufruf[0]
        self.aufrufe.append(aufruf)
        fehler = self.stoerung.get(art) or self.stoerung.get((art, aufruf[1]))
        if fehler:
            raise fehler
        if art == "seite":
            p = self.nur_seite.get(aufruf[2]) or self.produkte.get(aufruf[2])
            if not p or (p["fundType"] == "ETF") != (aufruf[1] == "etf"):
                return None
            feld = [{"data": 1}, {"informer-product-" + aufruf[2]: 2}, {k: 3 + n for n, k in enumerate(("isin", "name", "fundType"))},
                    p["isin"], p["name"], p["fundType"]]
            return f'<html><script type="application/json" id="__NUXT_DATA__">{json.dumps(feld)}</script></html>'
        if art == "buendel":
            assert len(aufruf[1]) <= 50, "höchstens 50 je Anfrage"
            return json.dumps([self.produkte[i] for i in aufruf[1] if i in self.produkte])
        if art == "kurse":
            ab, bis = q["startDate"][0], q["endDate"][0]
            return json.dumps({"prices": [{"date": d, "value": v} for d, v in sorted(self.reihen.get(aufruf[1], {}).items()) if ab <= d <= bis]})
        if art == "tag":
            return json.dumps(self.tag.get(aufruf[1]) or {"prices": [], "closingPriceDayBefore": None})
        if art == "top10":
            return json.dumps(self.top10.get(aufruf[1], [{"name": "Beispiel AG", "weight": 4.2}]))
        seite = [t for t in self.treffer if t["typ"] == aufruf[2] and aufruf[1].lower() in t["wort"].lower()]
        seite.sort(key=lambda t: t["releaseDate"], reverse=True)
        return json.dumps({"results": seite[(aufruf[3] - 1) * 250:aufruf[3] * 250]})

    def zu(self, isin):
        """Anfragen zu einem Fonds, ohne die gebündelten Stammdaten"""
        return [a for a in self.aufrufe if a[0] in ("kurse", "tag", "top10") and a[1] == isin]


def tagesverlauf(tag, bis, wert, vortag=None):
    """Kurse von 7:30 Uhr (Berlin) an, alle 10 Minuten; der letzte um `bis` Uhr zum Kurs `wert`"""
    z, ende, p = uhr(f"{tag} 07:30"), uhr(f"{tag} {bis}"), []
    while z < ende:
        p.append({"timestamp": z.astimezone(uf.ZoneInfo("UTC")).isoformat().replace("+00:00", "Z"), "price": 100.0})
        z += timedelta(minutes=10)
    p.append({"timestamp": ende.astimezone(uf.ZoneInfo("UTC")).isoformat().replace("+00:00", "Z"), "price": wert})
    return {"prices": p, "closingPriceDayBefore": {"price": vortag} if vortag else None}


class Grundlage(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.stand = self.tmp / "stand"
        for s in ("fonds", "fondsinfo", "kurse"):
            (self.stand / s).mkdir(parents=True)
        self.q = Quelle()
        self.vorher = {n: getattr(uf, n) for n in ("get", "jetzt")}
        uf.get = self.q.get
        self.zeit("2026-12-23 12:00")  # ein Mittwoch
        self.lauf_nr = 0

    def tearDown(self):
        for n, f in self.vorher.items():
            setattr(uf, n, f)
        self._tmp.cleanup()

    def zeit(self, text):
        uf.jetzt = lambda: uhr(text)

    def befehl(self, *args, code=0):
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus):
            try:
                ist = uf.main([str(a) for a in args]) or 0
            except SystemExit as e:
                ist = e.code or 0
        self.assertEqual(ist, code, aus.getvalue()[-600:])
        return json.loads(aus.getvalue())

    def holen(self, isins):
        """Ordner mit den Stammdaten dieses Laufs"""
        self.lauf_nr += 1
        cache, liste = self.tmp / f"cache{self.lauf_nr}", self.tmp / "liste.json"
        liste.write_text(json.dumps({"etf": [], "fonds": isins}), encoding="utf-8")
        self.stamm = self.befehl("holen", "--isins", liste, "--cache", cache, "--parallel", 2)
        return cache

    def kurse(self, cache, *extra, code=0):
        return self.befehl("kurse", "--cache", cache, "--parallel", 1, "--alt-fonds", self.stand / "fonds",
                           "--alt-kurse", self.stand / "kurse", *extra, code=code)

    def plan(self, cache):
        j = self.befehl("plan", "--cache", cache, "--ops-dir", self.tmp / f"ops{self.lauf_nr}", "--fonds", self.stand / "fonds",
                        "--info", self.stand / "fondsinfo", "--kurse", self.stand / "kurse")
        self.assertEqual(j.get("fehler", []), [])
        anwenden.wende_an(self.stand, [x for liste in j["dateien"] for x in liste])
        return j

    def lauf(self, isins, *extra):
        """Ein ganzer Lauf für diese Fonds; gibt die Ausgabe von plan zurück und merkt sich nur die Anfragen dieses Laufs"""
        self.q.aufrufe.clear()
        cache = self.holen(isins)
        self.k = self.kurse(cache, *extra)
        return self.plan(cache)

    def dok(self, sammlung, isin):
        return json.loads((self.stand / sammlung / f"{isin}.json").read_text(encoding="utf-8"))

    def verlauf(self, isin):
        k = self.dok("kurse", isin)
        t0 = date.fromisoformat(k["t0"])
        return {(t0 + timedelta(days=n)).isoformat(): v for n, v in k["p"]}


class StammdatenTest(Grundlage):
    def test_buendel_statt_einzelner_seiten(self):
        isins = [f"DE00000{n:04d}0" for n in range(120)]
        for n, i in enumerate(isins):
            self.q.produkte[i] = produkt(i) if n % 2 else etf(i)
        cache = self.holen(isins)
        self.assertEqual(sorted(len(a[1]) for a in self.q.aufrufe if a[0] == "buendel"), [20, 50, 50])
        self.assertEqual({a[0] for a in self.q.aufrufe}, {"buendel"})
        self.assertEqual((sorted(self.stamm["ok"]), self.stamm["fehlt"], self.stamm["fehler"]), (isins, [], []))
        for i, art in ((isins[0], "etf"), (isins[1], "fonds")):
            e = json.loads((cache / f"{i}.json").read_text(encoding="utf-8"))
            self.assertEqual(e["produkt"], self.q.produkte[i])
            self.assertEqual(e["url"], f"https://www.finanzfluss.de/informer/{art}/{i.lower()}/")

    def test_was_im_buendel_fehlt_kommt_von_der_seite(self):
        self.q.produkte[A] = produkt(A)
        self.q.nur_seite[B] = produkt(B)
        cache = self.holen([A, B, C])
        self.assertEqual((sorted(self.stamm["ok"]), self.stamm["fehlt"]), ([A, B], [C]))
        self.assertEqual(json.loads((cache / f"{B}.json").read_text(encoding="utf-8"))["produkt"]["name"], "UniTest 0020")
        self.assertNotIn(A, [a[2] for a in self.q.aufrufe if a[0] == "seite"])

    def test_ohne_buendel_die_seiten(self):
        self.q.produkte = {A: produkt(A), ETF: etf(ETF)}
        for fehler in (PermissionError("gesperrt"), RuntimeError("HTTP 500")):
            self.q.stoerung = {"buendel": fehler}
            self.holen([A, ETF])
            self.assertEqual(sorted(self.stamm["ok"]), [A, ETF])


class KurstagTest(unittest.TestCase):
    def test_neuester_moeglicher_kurstag(self):
        for jetzt, tag in (("2026-12-23 12:00", "2026-12-22"), ("2026-12-23 20:59", "2026-12-22"), ("2026-12-23 21:00", "2026-12-23"),
                           ("2026-12-24 01:25", "2026-12-23"), ("2026-12-28 08:00", "2026-12-25"), ("2026-12-26 22:00", "2026-12-25"),
                           ("2026-12-27 12:00", "2026-12-25")):
            self.assertEqual(uf.kurstag(uhr(jetzt)).isoformat(), tag, jetzt)


class FondsKurseTest(Grundlage):
    """Fonds mit einem Kurs je Tag, der abends oder nachts kommt"""

    def setUp(self):
        super().setUp()
        self.q.produkte[A] = produkt(A)
        self.q.reihen[A] = tage("2025-01-02", "2026-12-22")
        self.lauf([A])

    def test_erster_lauf_holt_den_ganzen_verlauf(self):
        self.assertEqual(self.q.zu(A), [("kurse", A, "2025-01-02"), ("top10", A)])
        self.assertEqual(self.verlauf(A), self.q.reihen[A])
        self.assertEqual(self.dok("kurse", A)["voll"], "2026-12-23")
        self.assertEqual(self.dok("fondsinfo", A)["top10"], [{"n": "Beispiel AG", "w": 4.2}])

    def test_ohne_neuen_kurstag_keine_anfrage(self):
        for z in ("2026-12-23 14:00", "2026-12-23 20:30"):
            self.zeit(z)
            j = self.lauf([A])
            self.assertEqual(self.q.zu(A), [], z)
            self.assertEqual(j["ops"], 0, z)
        self.assertEqual(self.k["anzahl"], {"ok": 1, "neu": 0, "gleich": 0, "spaeter": 1, "ohne_kurse": 0, "fehler": 0})

    def test_neuer_kurs_haengt_sich_an(self):
        vorher = self.dok("fonds", A)["kurs"]
        self.q.reihen[A]["2026-12-23"] = 77.77 + 50
        self.zeit("2026-12-23 23:25")
        self.lauf([A])
        self.assertEqual(self.q.zu(A), [("kurse", A, "2026-12-08")])  # zwei Wochen vor dem letzten Kurs
        self.assertEqual(self.verlauf(A), self.q.reihen[A])
        kurs = self.dok("fonds", A)["kurs"]
        self.assertEqual((kurs["wert"], kurs["datum"], kurs["vortag"]), (127.77, "2026-12-23", vorher["wert"]))
        self.assertEqual(self.dok("kurse", A)["voll"], "2026-12-23")
        self.assertEqual(self.dok("fondsinfo", A)["top10"], [{"n": "Beispiel AG", "w": 4.2}])

    def test_noch_kein_neuer_kurs_aendert_nichts(self):
        self.zeit("2026-12-23 23:25")
        j = self.lauf([A])
        self.assertEqual(self.q.zu(A), [("kurse", A, "2026-12-08")])
        self.assertEqual((j["ops"], self.k["anzahl"]["gleich"]), (0, 1))

    def test_alte_punkte_werden_weiter_ausgeduennt(self):
        # zwei Jahre täglich, davor der letzte Kurs je Woche: Das gilt auch, wenn nur neue Tage dazukommen
        self.q.reihen[A] = {**tage("2024-01-02", "2024-12-31"), **self.q.reihen[A]}
        self.q.produkte[A]["reinvestedMarketPricesMinMax"] = {"firstDate": "2024-01-02"}
        ganz = self.stand / "kurse" / f"{A}.json"
        ganz.unlink()
        self.lauf([A])
        self.q.reihen[A].update(tage("2026-12-23", "2027-01-08"))
        self.zeit("2027-01-09 03:25")
        self.lauf([A], "--voll-max", 0)
        angehaengt = self.verlauf(A)
        ganz.unlink()
        self.lauf([A])
        self.assertEqual(angehaengt, self.verlauf(A))

    def test_split_holt_alles_neu_und_bleibt(self):
        self.q.reihen[A]["2026-12-23"] = 12.6
        self.q.produkte[A]["latestPerformanceMarketPrice"] = {"endDate": "2026-12-23", "performance1Year": -90.0}
        self.zeit("2026-12-23 23:25")
        self.lauf([A])
        self.assertEqual(self.q.zu(A), [("kurse", A, "2026-12-08"), ("kurse", A, "2025-01-02"), ("top10", A)])
        f = self.dok("fonds", A)
        self.assertEqual(f["split"], ["2026-12-23", 10])
        self.assertLess(abs(self.verlauf(A)["2026-12-22"] - 12.57), 0.01)
        self.assertGreater(f["perf"]["y1"], 0)
        # im nächsten Lauf ohne neuen Kurs gelten weiter die bereinigten Zahlen, nicht die -90 % der Quelle
        self.zeit("2026-12-24 08:00")
        j = self.lauf([A])
        self.assertEqual((self.q.zu(A), j["ops"], self.dok("fonds", A)["perf"]), ([], 0, f["perf"]))

    def test_anderer_kurs_an_alten_tagen_holt_alles_neu(self):
        self.q.reihen[A] = {d: round(v * 1.1, 2) for d, v in self.q.reihen[A].items()}
        self.q.reihen[A]["2026-12-23"] = 140.0
        self.zeit("2026-12-23 23:25")
        self.lauf([A])
        self.assertIn(("kurse", A, "2025-01-02"), self.q.zu(A))
        self.assertEqual(self.verlauf(A), self.q.reihen[A])

    def test_andere_waehrung_holt_alles_neu(self):
        self.q.produkte[A]["preferredPriceSeries"] = {"id": 9, "currency": {"isoCode": "USD"}, "stockExchange": {"name": "XFMQ"}}
        self.lauf([A])
        self.assertEqual(self.q.zu(A), [("kurse", A, "2025-01-02"), ("top10", A)])
        self.assertEqual(self.dok("kurse", A)["whg"], "USD")

    def test_einmal_in_der_woche_alles_die_aeltesten_zuerst(self):
        isins = [f"DE000000{n}000" for n in range(1, 7)]
        for i in isins:
            self.q.produkte[i], self.q.reihen[i] = produkt(i), tage("2025-01-02", "2026-12-22")
        self.lauf(isins)
        for i, voll in zip(isins, ("2026-12-23", "2026-12-15", None, "2026-12-13", "2026-12-14", "2026-12-17")):
            k = self.dok("kurse", i)
            del k["voll"], k["h"]  # h: Prüfsumme über den Inhalt
            (self.stand / "kurse" / f"{i}.json").write_text(json.dumps({**k, **({"voll": voll} if voll else {})}), encoding="utf-8")
        self.lauf(isins, "--voll-max", 2)
        self.assertEqual(sorted({a[1] for a in self.q.aufrufe if a[0] == "top10"}), [isins[2], isins[3]])
        self.assertEqual(self.dok("kurse", isins[2])["voll"], "2026-12-23")
        self.lauf(isins, "--voll-max", 2)
        self.assertEqual(sorted({a[1] for a in self.q.aufrufe if a[0] == "top10"}), [isins[1], isins[4]])
        self.lauf(isins, "--voll-max", 2)
        self.assertEqual({a[1] for a in self.q.aufrufe if a[0] == "top10"}, set())  # der letzte ist erst sechs Tage alt

    def test_gestoerte_positionen_behalten_die_alten(self):
        (self.stand / "kurse" / f"{A}.json").unlink()
        self.q.stoerung = {"top10": RuntimeError("HTTP 500")}
        self.lauf([A])
        self.assertIn(("top10", A), self.q.zu(A))
        self.assertEqual(self.dok("fondsinfo", A)["top10"], [{"n": "Beispiel AG", "w": 4.2}])

    def test_ohne_alten_stand_immer_alles(self):
        cache = self.holen([A])
        self.q.aufrufe.clear()
        self.befehl("kurse", "--cache", cache)
        self.assertEqual(self.q.zu(A), [("kurse", A, "2025-01-02"), ("top10", A)])


class EtfKurseTest(Grundlage):
    """ETFs mit laufenden Börsenkursen, werktags von 7:30 bis 23 Uhr"""

    def setUp(self):
        super().setUp()
        self.q.produkte[ETF] = etf(ETF)
        self.q.reihen[ETF] = tage("2025-01-02", "2026-12-22", lambda n: 100.0)
        self.q.tag[ETF] = tagesverlauf("2026-12-23", "11:55", 101.5, vortag=99.5)
        self.lauf([ETF])

    def kurs(self):
        return {k: v for k, v in self.dok("fonds", ETF)["kurs"].items() if k != "art"}

    def test_im_handel_nur_der_tagesverlauf(self):
        self.assertEqual(self.kurs(), {"wert": 101.5, "datum": "2026-12-23", "vortag": 99.5, "zeit": "11:55"})
        self.q.tag[ETF] = tagesverlauf("2026-12-23", "13:55", 102.25, vortag=99.5)
        self.zeit("2026-12-23 14:00")
        self.lauf([ETF])
        self.assertEqual(self.q.zu(ETF), [("tag", ETF)])
        self.assertEqual(self.kurs(), {"wert": 102.25, "datum": "2026-12-23", "vortag": 99.5, "zeit": "13:55"})
        self.assertEqual(self.verlauf(ETF), {**self.q.reihen[ETF], "2026-12-23": 102.25})
        self.assertEqual(self.dok("kurse", ETF)["intra"]["p"][-1], [385, 102.25])

    def test_nachts_und_am_wochenende_bleibt_der_letzte_handelstag(self):
        self.q.tag.clear()
        for z in ("2026-12-24 01:25", "2026-12-24 05:25"):
            self.zeit(z)
            j = self.lauf([ETF])
            self.assertEqual((self.q.zu(ETF), j["ops"]), ([], 0), z)
        # am Wochenende ist der Freitag schon gespeichert
        self.q.reihen[ETF].update({"2026-12-23": 101.0, "2026-12-24": 101.0})
        self.q.tag[ETF] = tagesverlauf("2026-12-25", "22:55", 103.0, vortag=101.0)
        self.zeit("2026-12-25 23:25")
        self.lauf([ETF])
        for z in ("2026-12-26 13:25", "2026-12-28 05:25"):
            self.zeit(z)
            j = self.lauf([ETF])
            self.assertEqual((self.q.zu(ETF), j["ops"]), ([], 0), z)
        self.assertEqual(self.kurs()["zeit"], "22:55")

    def test_neuer_handelstag_bringt_den_schlusskurs_von_gestern(self):
        self.q.reihen[ETF]["2026-12-23"] = 101.1
        self.q.tag[ETF] = tagesverlauf("2026-12-24", "09:20", 100.75, vortag=101.1)
        self.zeit("2026-12-24 09:25")
        self.lauf([ETF])
        self.assertEqual(self.q.zu(ETF), [("kurse", ETF, "2026-12-09"), ("tag", ETF)])
        self.assertEqual(self.verlauf(ETF), {**self.q.reihen[ETF], "2026-12-24": 100.75})
        self.assertEqual(self.kurs(), {"wert": 100.75, "datum": "2026-12-24", "vortag": 101.1, "zeit": "09:20"})

    def test_feiertag_ohne_handel_aendert_nichts(self):
        self.q.tag.clear()
        self.zeit("2026-12-25 11:25")
        j = self.lauf([ETF])
        self.assertEqual(j["ops"], 0)
        self.assertEqual(self.kurs()["zeit"], "11:55")

    def test_ganzer_verlauf_in_der_nacht_behaelt_den_letzten_handelstag(self):
        k = self.dok("kurse", ETF)
        (self.stand / "kurse" / f"{ETF}.json").write_text(json.dumps({**k, "voll": "2026-12-10", "h": ""}), encoding="utf-8")
        self.q.reihen[ETF]["2026-12-23"] = 101.1
        self.q.tag.clear()
        self.zeit("2026-12-24 03:25")
        self.lauf([ETF])
        self.assertIn(("top10", ETF), self.q.zu(ETF))
        self.assertEqual(self.dok("kurse", ETF)["voll"], "2026-12-24")
        self.assertEqual(self.dok("kurse", ETF)["intra"], k["intra"])
        self.assertEqual(self.kurs()["zeit"], "11:55")

    def test_ohne_tagesverlauf_wie_ein_fonds(self):
        self.q.produkte[ETF]["hasIntradayPrices"] = False
        (self.stand / "kurse" / f"{ETF}.json").unlink()
        self.q.tag.clear()
        self.lauf([ETF])
        self.assertNotIn(("tag", ETF), self.q.zu(ETF))
        self.assertEqual(self.kurs(), {"wert": 100.0, "datum": "2026-12-22", "vortag": 100.0})
        self.zeit("2026-12-23 14:00")
        self.lauf([ETF])
        self.assertEqual(self.q.zu(ETF), [])


class StoerungTest(Grundlage):
    def setUp(self):
        super().setUp()
        self.isins = [f"DE00000{n:04d}0" for n in range(1, 13)]
        for i in self.isins:
            self.q.produkte[i], self.q.reihen[i] = produkt(i), tage("2025-01-02", "2026-12-22")
        self.lauf(self.isins)
        self.zeit("2026-12-23 23:25")

    def test_quelle_antwortet_nicht(self):
        self.q.stoerung = {"kurse": RuntimeError("HTTP 503")}
        cache = self.holen(self.isins)
        j = self.kurse(cache, code=1)
        self.assertEqual((j["anzahl"]["ok"], j["anzahl"]["fehler"]), (0, 12))
        self.assertIn("503", json.dumps(j["fehler"]))

    def test_ein_fonds_mit_fehler_haelt_die_anderen_nicht_auf(self):
        vorher = self.dok("fonds", self.isins[0])["kurs"]
        self.q.stoerung = {("kurse", self.isins[0]): RuntimeError("HTTP 500")}
        for i in self.isins:
            self.q.reihen[i]["2026-12-23"] = 130.0
        self.lauf(self.isins)
        self.assertEqual((self.k["anzahl"]["neu"], self.k["anzahl"]["fehler"]), (11, 1))
        self.assertEqual(self.dok("fonds", self.isins[0])["kurs"], vorher)
        self.assertEqual(self.dok("fonds", self.isins[1])["kurs"]["wert"], 130.0)
        # auch wenn sonst nichts fällig ist, gilt der Teil nicht als gescheitert
        self.zeit("2026-12-26 12:00")
        self.lauf(self.isins)
        self.assertFalse(nacht.nichts_geholt(self.k), self.k)


class StichprobeTest(Grundlage):
    """Fonds mit einem Kurs je Tag bekommen ihn abends oder nachts, alle etwa zur selben Zeit. Sonst genügt eine Stichprobe."""

    def setUp(self):
        super().setUp()
        self.isins = [f"DE00000{n:04d}0" for n in range(1, 101)]
        for i in self.isins:
            self.q.produkte[i], self.q.reihen[i] = produkt(i), tage("2026-06-01", "2026-12-21")
        self.lauf(self.isins)

    def gefragt(self):
        return {a[1] for a in self.q.aufrufe if a[0] == "kurse"}

    def test_nichts_neues_nur_eine_stichprobe(self):
        self.lauf(self.isins)
        erste = self.gefragt()
        self.assertEqual(len(erste), uf.STICHPROBE)
        self.assertEqual((self.k["anzahl"]["gleich"], self.k["anzahl"]["spaeter"]), (uf.STICHPROBE, 100 - uf.STICHPROBE))
        self.zeit("2026-12-23 14:00")
        self.lauf(self.isins)
        self.assertNotEqual(self.gefragt(), erste)  # beim nächsten Lauf andere

    def test_ein_treffer_fragt_alle(self):
        self.lauf(self.isins)
        self.q.reihen[sorted(self.gefragt())[0]]["2026-12-22"] = 107.0  # derselbe Zeitpunkt, also dieselbe Stichprobe
        self.q.reihen[self.isins[7]]["2026-12-22"] = 107.0
        self.lauf(self.isins)
        self.assertEqual(self.gefragt(), set(self.isins))
        self.assertEqual(self.dok("fonds", self.isins[7])["kurs"]["datum"], "2026-12-22")

    def test_hinweis_der_stammdaten_genuegt(self):
        # Nennt die Quelle in den Stammdaten einen neueren Kurstag, wird der Fonds auf jeden Fall gefragt
        self.lauf(self.isins)
        rest = [i for i in self.isins if i not in self.gefragt()]
        for i in rest[:3]:
            self.q.reihen[i]["2026-12-22"] = 107.0
            self.q.produkte[i]["reinvestedMarketPricesMinMax"] = {"firstDate": "2026-06-01", "lastDate": "2026-12-22"}
        self.lauf(self.isins)
        self.assertEqual(len(self.gefragt()), uf.STICHPROBE + 3)
        self.assertEqual({self.dok("fonds", i)["kurs"]["datum"] for i in rest[:3]}, {"2026-12-22"})


class NeueFondsTest(Grundlage):
    """Der Befehl "neue": sucht junge Fonds und ETFs und nimmt nur auf, was für Privatanleger taugt"""

    def setUp(self):
        super().setUp()
        (self.stand / "fonds" / "LU0000000010.json").write_text(json.dumps(
            {"isin": "LU0000000010", "typ": "Fonds", "kvg": "DWS", "kurz": "DWS Bestand", "ertrag": "thes", "hedged": False}), encoding="utf-8")

    def neu(self, isin, wort="Fund", /, **felder):
        """Ein junger Fonds bei der Quelle: Suchtreffer und Stammdaten"""
        felder.pop("isin", None)
        p = produkt(isin, **{"releaseDate": "2026-10-15", "issuer": "DWS Investment GmbH", "name": f"DWS Neu {isin[-4:]}",
                             "distributionType": "accumulating", "isDistributing": False,
                             "latestPerformanceMarketPrice": {"endDate": "2026-12-21"}, **felder})
        self.q.produkte[isin] = p
        self.q.treffer.append({"typ": "Etf" if p["fundType"] == "ETF" else "Fund", "wort": wort, **{k: p[k] for k in (
            "isin", "name", "releaseDate", "countryOfSalesGermany", "totalExpenseRatio", "fundVolume", "shareClassVolume")}})
        self.q.reihen[isin] = tage("2026-10-15", "2026-12-22")
        return isin

    def neue(self, *extra):
        self.q.aufrufe.clear()
        self.cache = self.tmp / "neu"
        return self.befehl("neue", "--fonds", self.stand / "fonds", "--cache", self.cache, *extra)

    def test_nimmt_junge_fonds_auf_bis_auf_die_seite(self):
        i = self.neu(A)
        j = self.neue()
        self.assertEqual([x["isin"] for x in j["neu"]], [i])
        self.kurse(self.cache)
        self.plan(self.cache)
        self.assertEqual((self.dok("fonds", i)["name"], self.dok("fonds", i)["kurs"]["datum"]), ("DWS Neu 0010", "2026-12-22"))
        self.assertEqual(len(self.verlauf(i)), 49)
        self.assertEqual(self.dok("fondsinfo", i)["isin"], i)
        # beim nächsten Mal ist er schon da
        self.assertEqual(self.neue()["neu"], [])

    def test_regeln(self):
        usd = {"id": 7, "currency": {"isoCode": "USD"}}
        faelle = {
            "nicht für Privatanleger": {"investorType": "professional"},
            "Anlegerkreis unbekannt": {"investorType": None},
            "kein Vertrieb in Deutschland": {"countryOfSalesGermany": False},
            "gehebelt": {"isLeveraged": True},
            "Short": {"isInverseReplication": True},
            "Hebel nur im Namen": {"name": "DWS 2x Long Test"},
            "Kurs nicht in Euro": {"preferredPriceSeries": usd},
            "ohne Kosten": {"totalExpenseRatio": None},
            "ohne Risikoklasse": {"summaryRiskIndicator": None},
            "kein aktueller Kurs": {"latestPerformanceMarketPrice": {"endDate": "2026-12-01"}},
            "archiviert": {"isArchived": True},
            "alt": {"releaseDate": "2026-05-01"},
            "noch zu klein": {"fundVolume": 9e6, "shareClassVolume": 9e6},
            "nur eine neue Anteilsklasse": {"fundVolume": 5e8, "shareClassVolume": 2e7},
            "Art nicht erkennbar": {"assetClasses": [], "name": "DWS Zukunft ONE"},
            "Gesellschaft unbekannt": {"issuer": "Kleinstadt Invest GmbH"},
        }
        for n, (grund, felder) in enumerate(faelle.items()):
            self.neu(f"DE00000{n:04d}0", **felder)
        gut = self.neu(A[:-1] + "9")
        j = self.neue()
        self.assertEqual([x["isin"] for x in j["neu"]], [gut], {grund: f"DE00000{n:04d}0" for n, grund in enumerate(faelle)})

    def test_union_und_deka_ohne_mindestvolumen(self):
        u = self.neu(A, issuer="Union Investment Privatfonds GmbH", name="UniNeu", fundVolume=1e6, shareClassVolume=1e6)
        d = self.neu(B, issuer="Deka Investment GmbH", name="Deka-Neu", fundVolume=None, shareClassVolume=None)
        gross = self.neu(C, fundVolume=9e9, shareClassVolume=9e9)
        self.assertEqual([x["isin"] for x in self.neue()["neu"]], [u, d, gross])  # und sie kommen zuerst

    def test_etfs_auch_von_neuen_anbietern_ab_zehn_millionen_je_anteilsklasse(self):
        gut = self.neu("IE0000000010", "UCITS", **{**etf("IE0000000010"), "releaseDate": "2026-11-02", "issuer": "Neuer Anbieter Ltd",
                                                    "fundVolume": 5e8, "shareClassVolume": 1e7})
        self.neu("IE0000000020", "UCITS", **{**etf("IE0000000020"), "releaseDate": "2026-11-02", "fundVolume": 5e8, "shareClassVolume": 9e6})
        self.assertEqual([x["isin"] for x in self.neue()["neu"]], [gut])

    def test_je_fonds_nur_eine_anteilsklasse(self):
        klein = self.neu(A, name="DWS Neu Global", fundVolume=1e8, shareClassVolume=4e7)
        gross = self.neu(B, name="DWS Neu Global", fundVolume=1e8, shareClassVolume=6e7)
        aus = self.neu(C, name="DWS Neu Global", fundVolume=1e8, shareClassVolume=5e7, distributionType="distributing", isDistributing=True)
        self.neu("DE0000000040", name="DWS Bestand")  # heißt wie ein Fonds, der schon da ist
        self.assertEqual([x["isin"] for x in self.neue()["neu"]], [gross, aus], klein)

    def test_hoechstens_so_viele_je_lauf_und_insgesamt(self):
        isins = [self.neu(f"DE00000{n:04d}0", fundVolume=n * 1e8, shareClassVolume=n * 1e8) for n in range(1, 9)]
        self.assertEqual([x["isin"] for x in self.neue("--max", 3)["neu"]], isins[:-4:-1])
        self.assertEqual(len(self.neue("--gesamt", 3)["neu"]), 2)  # einer ist schon da
        self.assertEqual(self.neue("--gesamt", 1)["neu"], [])

    def test_suche_hoert_beim_alter_auf(self):
        for n in range(300):
            self.q.treffer.append({"typ": "Fund", "wort": "Fund", "isin": f"LU10000{n:04d}0", "name": "Alt", "releaseDate": "2026-01-05",
                                   "countryOfSalesGermany": True, "totalExpenseRatio": 1, "fundVolume": 1e9, "shareClassVolume": 1e9})
        i = self.neu(A)
        self.assertEqual([x["isin"] for x in self.neue()["neu"]], [i])
        self.assertEqual([a for a in self.q.aufrufe if a[1] == "Fund"], [("suche", "Fund", "Fund", 1)])
        self.assertEqual([a[1] for a in self.q.aufrufe if a[0] == "buendel"], [(i,)])  # Stammdaten nur für die, die in Frage kommen

    def test_gestoerte_suche_ist_nur_ein_hinweis(self):
        i = self.neu(A)
        self.q.stoerung = {("suche", "UCITS"): RuntimeError("HTTP 500")}
        j = self.neue()
        self.assertEqual([x["isin"] for x in j["neu"]], [i])
        self.assertEqual(len(j["fehler"]), 1)
        self.q.stoerung = {"suche": PermissionError("gesperrt")}
        j = self.neue()
        self.assertEqual(j["neu"], [])
        self.assertTrue(j["fehler"])
        self.assertFalse(nacht.nichts_geholt(j))


if __name__ == "__main__":
    unittest.main()
