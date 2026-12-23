"""Tests für update_krypto.py: Kursreihen säubern, Kennzahlen, Euro-Preise, Gebühren der Anbieter, Dokumente."""
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

REPO = Path(__file__).resolve().parents[2]
SKRIPT = REPO / "update_krypto.py"
_spec = importlib.util.spec_from_file_location("update_krypto", SKRIPT)
uk = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(uk)

HEUTE = datetime.now(ZoneInfo("Europe/Berlin")).date()


def reihe(werte, ende=None, schritt=1):
    """Werte als [(Datum, Kurs)], der letzte am Tag `ende`."""
    ende = ende or HEUTE - timedelta(days=1)
    n = len(werte)
    return [(ende - timedelta(days=(n - 1 - i) * schritt), float(w)) for i, w in enumerate(werte)]


def lebendig(n, start=100.0, je=0.001):
    """n Kurse, die sich jeden Tag ein wenig bewegen und je Tag um `je` wachsen."""
    return [round(start * (1 + je) ** i * (1.01 if i % 2 else 0.99), 6) for i in range(n)]


class SaeubernTest(unittest.TestCase):
    def test_ausreisser_fuer_einen_tag_faellt_weg(self):
        w = lebendig(30)
        w[12] *= 14
        w[20] /= 5
        p = reihe(w)
        aus = uk.saeubern(p)
        self.assertEqual(len(aus), 28)
        self.assertEqual([x for x in p if x not in aus], [p[12], p[20]])

    def test_echter_einbruch_bleibt(self):
        w = lebendig(20) + [v * 0.43 for v in lebendig(20)]
        self.assertEqual(len(uk.saeubern(reihe(w))), 40)

    def test_nach_stillstand_beginnt_die_reihe_neu(self):
        w = lebendig(10) + [50.0] * 9 + lebendig(12, 70)
        p = reihe(w)
        # der stehen gebliebene Kurs selbst gehört nicht mehr dazu
        self.assertEqual(uk.saeubern(p), p[19:])

    def test_feiertage_sind_kein_stillstand(self):
        w = lebendig(10) + [50.0] * 5 + lebendig(12, 50)
        self.assertEqual(len(uk.saeubern(reihe(w))), 27)

    def test_stillstand_am_ende(self):
        self.assertEqual(uk.saeubern(reihe(lebendig(30) + [80.0] * 9)), [])

    def test_lange_luecke(self):
        a, b = reihe(lebendig(20), HEUTE - timedelta(days=60)), reihe(lebendig(30))
        self.assertEqual(uk.saeubern(a + b), b)

    def test_umstellung_ohne_vergleich(self):
        # 10 Anteile werden zu einem: der Kurs springt auf das Zehnfache und bleibt dort
        w = lebendig(20) + lebendig(20, 1000)
        p = reihe(w)
        self.assertEqual(uk.saeubern(p), p[20:])

    def test_sprung_nur_bei_einem_wertpapier(self):
        # 1 Anteil wird zu vier: nur dieses Wertpapier springt, die anderen auf dieselbe Währung nicht
        w = lebendig(20) + lebendig(20, 25)
        p, andere = reihe(w), [reihe(lebendig(40)), reihe(lebendig(40, 7))]
        self.assertEqual(uk.saeubern(p, andere), p[20:])

    def test_einbruch_den_alle_zeigen(self):
        def sturz(s):
            return reihe(lebendig(20, s) + [v * 0.4 for v in lebendig(20, s)])
        self.assertEqual(uk.saeubern(sturz(100), [sturz(7), sturz(3)]), sturz(100))

    def test_einbruch_zu_verschiedenen_tageszeiten(self):
        # Solana im November 2022: Schlusskurse zu verschiedenen Uhrzeiten, also fällt der Einbruch auf andere Tage.
        # Nach wenigen Tagen stehen alle gleich weit unten, es ist keine Umstellung der Anteile
        a = lebendig(20) + [100 * x for x in (0.92, 0.40, 0.50, 0.45, 0.39, 0.41, 0.40)] + [40 * (1.01 if i % 2 else 0.99) for i in range(10)]
        b = lebendig(20, 7) + [7 * x for x in (0.79, 0.52, 0.50, 0.46, 0.39, 0.41, 0.40)] + [2.8 * (1.01 if i % 2 else 0.99) for i in range(10)]
        p, andere = reihe(a), reihe(b)
        self.assertEqual(uk.saeubern(p, [andere, andere]), p)

    def test_einbruch_am_letzten_tag(self):
        # Heute eingebrochen, bei den anderen erst zur Hälfte zu sehen: noch kein Urteil möglich, also nichts abschneiden
        p, andere = reihe(lebendig(30) + [45.0]), reihe(lebendig(30, 7) + [4.9])
        self.assertEqual(uk.saeubern(p, [andere]), p)


class LeistungTest(unittest.TestCase):
    def setUp(self):
        self.ende = date(2026, 12, 22)

    def test_werte(self):
        p = [(date(2021, 12, 20), 200.0), (date(2023, 12, 22), 50.0), (date(2025, 12, 19), 120.0), (date(2025, 12, 23), 999.0),
             (date(2026, 6, 22), 90.0), (date(2026, 11, 20), 80.0), (date(2026, 12, 21), 95.0), (self.ende, 100.0)]
        perf, pa = uk.leistung(p)
        # maßgeblich ist der letzte Kurs am oder vor dem Stichtag
        self.assertEqual(perf["y1"], round((100 / 120 - 1) * 100, 2))
        self.assertEqual(perf["m1"], 25.0)
        self.assertEqual(perf["m6"], round((100 / 90 - 1) * 100, 2))
        self.assertEqual(perf["y3"], 100.0)
        self.assertEqual(perf["y5"], -50.0)
        self.assertEqual(perf["d1"], round((100 / 95 - 1) * 100, 2))
        self.assertEqual(pa["y3"], round((2 ** (1 / 3) - 1) * 100, 2))
        self.assertAlmostEqual(pa["y5"], round((0.5 ** 0.2 - 1) * 100, 2), places=2)

    def test_zu_kurze_reihe(self):
        perf, pa = uk.leistung([(self.ende - timedelta(days=40), 10.0), (self.ende - timedelta(days=31), 11.0), (self.ende, 12.0)])
        self.assertNotIn("m6", perf)
        self.assertNotIn("y1", perf)
        self.assertEqual(pa, {})

    def test_stichtag_am_monatsende(self):
        self.assertEqual(uk.vor(date(2027, 3, 31), monate=1), date(2027, 2, 28))
        self.assertEqual(uk.vor(date(2028, 2, 29), jahre=1), date(2027, 2, 28))
        self.assertEqual(uk.vor(date(2026, 12, 22), jahre=5), date(2021, 12, 22))

    def test_kurs_zu_lange_vor_dem_stichtag(self):
        perf, _ = uk.leistung([(date(2025, 10, 1), 10.0), (date(2026, 12, 21), 12.0), (self.ende, 12.0)])
        self.assertNotIn("y1", perf)


class RisikoTest(unittest.TestCase):
    def test_groesster_rueckgang(self):
        ende = date(2026, 12, 22)
        p = [(date(2024, 1, 1), 10.0), (date(2024, 6, 1), 100.0), (date(2024, 12, 1), 20.0), (date(2025, 12, 20), 60.0),
             (date(2026, 3, 1), 80.0), (date(2026, 9, 1), 40.0), (ende, 50.0)]
        r = uk.risiko(p)
        self.assertEqual(r["ddmax"], -80.0)
        self.assertEqual(r["dd1"], -50.0)

    def test_schwankung(self):
        r = uk.risiko(reihe(lebendig(400)))
        self.assertTrue(10 < r["v1"] < 60, r)


class AusduennenTest(unittest.TestCase):
    def test_stichtage_und_wendepunkte_bleiben(self):
        ende = date(2026, 12, 22)
        n = 365 * 7
        w = lebendig(n, 100, 0.0001)
        w[900] = 400.0   # Hoch an einem Mittwoch mitten im Monat
        w[1000] = 20.0
        p = reihe(w, ende)
        d = uk.duenn(p)
        self.assertLess(len(d), 1100)
        self.assertEqual(d[0], p[0])
        self.assertEqual(d[-1], p[-1])
        da = {x[0] for x in d}
        for j in (1, 3, 5):
            self.assertIn(uk.vor(ende, jahre=j), da)
        self.assertIn(p[900], d)
        self.assertIn(p[1000], d)
        self.assertEqual(d, sorted(d))


ANBIETER = """<html><body><div>Aktualisiert am: 12. November 2026</div>
{bloecke}</body></html>"""


def block(name, gebuehr, kosten, coins="400+", auszahlung="enthalten", btc="0,84€", sparplan="enthalten", lizenz="enthalten",
          land="Niederlande", mindest="5€"):
    z = ["1", name, "Sehr gut (4,8)", "Gebühren", gebuehr, "Kryptowährungen", coins, "Gesamtkosten pro 500€", kosten, "Besonderheiten",
         "Transparent", "Produktdetails", "Auszahlung Krypto", auszahlung, "Kosten Auszahlung von Bitcoin (€)", btc, "Staking", "enthalten",
         "Sparplan", sparplan, "Firma", name + " B.V.", "Anbieterstandort", "NL", "Regulierung (MiCa)", lizenz,
         f"MiCA-Lizenz ({land})" if lizenz == "enthalten" else "Keine MiCA-Lizenz", "Mindestbetrag", mindest, "Weniger Details"]
    return "".join(f"<div>{x}</div>" for x in z)


class AnbieterTest(unittest.TestCase):
    def seite(self, *b):
        return ANBIETER.format(bloecke="\n".join(b))

    def test_werte(self):
        a = uk.anbieter(self.seite(
            block("Bitvavo", "0,25%", "1,30€"),
            block("Trade Republic", "1€", "4,90€", coins="50+", btc="0,09€", land="Deutschland", mindest="1€"),
            block("flatex", "0,6%", "3,50 €", coins="25+", auszahlung="nicht enthalten", btc="–", sparplan="nicht enthalten", land="Deutschland"),
            block("Unbekannte Börse", "0,1%", "0,50€")))
        self.assertEqual(a["stand"], "2026-11-12")
        self.assertEqual([x["id"] for x in a["liste"]], ["bitvavo", "flatex", "trade-republic"])   # nach Kosten sortiert
        bv, fx, tr = a["liste"]
        self.assertEqual((bv["gebuehrPz"], bv["kosten500"], bv["coins"], bv["auszahlung"], bv["auszahlungBtc"], bv["sparplan"], bv["lizenz"], bv["min"]),
                         (0.25, 1.3, "400+", True, 0.84, True, "Niederlande", 5))
        self.assertEqual((tr["gebuehrEur"], tr["kosten500"]), (1, 4.9))
        self.assertNotIn("gebuehrPz", tr)
        self.assertEqual((fx["auszahlung"], fx["sparplan"]), (False, False))
        self.assertNotIn("auszahlungBtc", fx)

    def test_ohne_zulassung_nie(self):
        a = uk.anbieter(self.seite(block("Bitvavo", "0,25%", "1,30€", lizenz="nicht enthalten"), block("Finst", "0,15%", "0,75€")))
        self.assertEqual([x["id"] for x in a["liste"]], ["finst"])

    def test_unlesbar(self):
        self.assertIsNone(uk.anbieter("<html><body>Wartung</body></html>"))


class SpotTest(unittest.TestCase):
    ROH = {"krypto": {"btc": {"usd": 47317.49, "diffPz": -1.38, "m1": -21.59, "y1": -45.73}, "ada": {"usd": 0.1265, "diffPz": -3.06},
                      "xxx": {"usd": 5}, "eth": {"usd": 0}}}

    def test_in_euro(self):
        c, fehler = uk.spot(self.ROH, 1.069, {})
        self.assertEqual(sorted(c), ["ada", "btc"])
        self.assertEqual(c["btc"], {"usd": 47317.49, "eur": 44263.32, "diffPz": -1.38})
        self.assertAlmostEqual(c["ada"]["eur"], 0.1265 / 1.069, places=5)
        self.assertEqual(fehler, [])

    def test_ohne_wechselkurs(self):
        self.assertEqual(uk.spot(self.ROH, None, {})[0], {})

    def test_unglaubwuerdiger_sprung(self):
        # Kommafehler auf der Seite: 47 statt 47.317. Lieber kein Preis als ein falscher
        c, fehler = uk.spot({"krypto": {"btc": {"usd": 47.31}, "eth": {"usd": 1500}}}, 1.069,
                            {"btc": {"eur": 45000.0, "usd": 48000.0}, "eth": {"eur": 1400.0}})
        self.assertEqual(sorted(c), ["eth"])
        self.assertEqual(len(fehler), 1)
        self.assertIn("btc", fehler[0])


def stamm(isin, name, **x):
    return {"isin": isin, "name": name, "issuer": "WisdomTree", "legalStructure": "ETC", "totalExpenseRatio": 0.15, "fundVolume": 1e9,
            "releaseDate": "2019-12-02", "summaryRiskIndicator": 6, "documents": [{"docType": "kiid", "pdfUrl": "docs/a.pdf"}],
            "replicationMethod": "physical_full", "preferredPriceSeries": {"id": 1, "currency": {"isoCode": "EUR"}, "stockExchange": {"name": "XETRA"}}, **x}


class PlanTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.cache, self.ops = self.tmp / "cache", self.tmp / "ops"
        self.cache.mkdir()

    def tearDown(self):
        self._tmp.cleanup()

    def lege(self, isin, name, werte, ende=None, **x):
        p = reihe(werte, ende)
        (self.cache / f"{isin}.json").write_text(json.dumps(stamm(isin, name, **x)), encoding="utf-8")
        (self.cache / f"{isin}.kurse.json").write_text(json.dumps({"whg": "EUR", "boerse": "XETRA", "p": [[d.isoformat(), v] for d, v in p]}), encoding="utf-8")

    def grund(self):
        self.lege("GB00BJYDH287", "WisdomTree Physical Bitcoin", lebendig(1500))
        self.lege("GB00BLD4ZL17", "CoinShares Physical Bitcoin", lebendig(800, 40), issuer="CoinShares")
        self.lege("CH0454664027", "21shares Ethereum Staking ETP", lebendig(900, 15), issuer="21Shares")
        (self.cache / "ezb.json").write_text(json.dumps({"datum": "2026-12-22", "usd": 1.069}), encoding="utf-8")
        (self.cache / "anbieter.json").write_text(json.dumps({"stand": "2026-11-12", "liste": [{"id": "finst", "name": "Finst", "kosten500": 0.75}]}), encoding="utf-8")
        roh = self.tmp / "roh.json"
        roh.write_text(json.dumps({"zeit": datetime.now(ZoneInfo("UTC")).isoformat(), "krypto": {
            "btc": {"usd": 47317.49, "diffPz": -1.38, "y1": 40.0}, "eth": {"usd": 1522.85, "diffPz": -1.53, "y1": 40.0}}}), encoding="utf-8")
        return roh

    def plan(self, *args):
        r = subprocess.run([sys.executable, "-I", str(SKRIPT), "plan", "--cache", str(self.cache), "--ops-dir", str(self.ops), *map(str, args)],
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[-2000:])
        aus = json.loads(r.stdout)
        docs = {e["path"]: json.loads(Path(e["file_path"]).read_text(encoding="utf-8")) for t in aus["dateien"] for e in t}
        return aus, docs

    def stand(self, docs):
        for pfad, d in docs.items():
            z = self.tmp / "stand" / (pfad + ".json")
            z.parent.mkdir(parents=True, exist_ok=True)
            z.write_text(json.dumps(d), encoding="utf-8")
        return ["--alt", self.tmp / "stand" / "krypto", "--kurse", self.tmp / "stand" / "krkurse"]

    def test_dokumente(self):
        roh = self.grund()
        aus, docs = self.plan("--roh", roh)
        self.assertEqual(sorted(docs), ["krkurse/CH0454664027", "krkurse/GB00BJYDH287", "krkurse/GB00BLD4ZL17", "krypto/liste"])
        li = docs["krypto/liste"]
        self.assertEqual(li["coins"]["btc"]["eur"], 44263.32)
        # Vergleichspapier je Währung: die längste saubere Kursreihe
        self.assertEqual(li["coins"]["btc"]["ref"], "GB00BJYDH287")
        self.assertEqual(li["coins"]["eth"]["ref"], "CH0454664027")
        self.assertEqual(li["eurusd"], {"wert": 1.069, "datum": "2026-12-22", "quelle": "EZB"})
        self.assertEqual(li["anbieter"]["liste"][0]["id"], "finst")
        p = next(x for x in li["produkte"] if x["isin"] == "GB00BJYDH287")
        self.assertEqual((p["coin"], p["ter"], p["sri"], p["art"], p["hinterlegt"]), ("btc", 0.15, 6, "ETC", True))
        self.assertIn("y1", p["perf"])
        self.assertIn("y3", p["pa"])
        self.assertIn("ddmax", p["risk"])
        self.assertTrue(p["dok"]["kid"].startswith("https://assets.finanzfluss.de/"))
        k = docs["krkurse/GB00BJYDH287"]
        self.assertEqual(k["p"][-1], [(date.fromisoformat(p["kurs"]["datum"]) - date.fromisoformat(k["t0"])).days, p["kurs"]["wert"]])
        self.assertEqual(p["ab"], k["t0"])
        # Zeitraum des Charts und Kennzahl gehören zusammen
        v = {t: w for t, w in k["p"]}
        t0 = date.fromisoformat(k["t0"])
        vor1 = (uk.vor(date.fromisoformat(p["kurs"]["datum"]), jahre=1) - t0).days
        self.assertEqual(p["perf"]["y1"], round((p["kurs"]["wert"] / v[vor1] - 1) * 100, 2))

    def test_zweiter_lauf_aendert_nichts(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        aus, neu = self.plan("--roh", roh, *self.stand(docs))
        self.assertEqual(neu, {})
        self.assertEqual(aus["unveraendert"], 4)

    def test_ohne_comdirect_bleiben_die_preise(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = self.stand(docs)
        self.lege("GB00BLD4ZL17", "CoinShares Physical Bitcoin", lebendig(801, 40), issuer="CoinShares")
        _, neu = self.plan(*alt)
        self.assertEqual(neu["krypto/liste"]["coins"]["btc"]["eur"], 44263.32)
        self.assertEqual(neu["krypto/liste"]["spotZeit"], docs["krypto/liste"]["spotZeit"])

    def test_alte_preise_verfallen(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        docs["krypto/liste"]["spotZeit"] = (datetime.now(ZoneInfo("UTC")) - timedelta(days=9)).isoformat()
        _, neu = self.plan(*self.stand(docs))
        btc = neu["krypto/liste"]["coins"]["btc"]
        self.assertNotIn("eur", btc)
        self.assertEqual(btc["ref"], "GB00BJYDH287")
        self.assertNotIn("spotZeit", neu["krypto/liste"])

    def test_ohne_anbieterseite_bleibt_die_liste(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        (self.cache / "anbieter.json").unlink()
        self.lege("GB00BLD4ZL17", "CoinShares Physical Bitcoin", lebendig(801, 40), issuer="CoinShares")
        _, neu = self.plan("--roh", roh, *self.stand(docs))
        self.assertEqual(neu["krypto/liste"]["anbieter"], docs["krypto/liste"]["anbieter"])

    def test_stehen_gebliebener_kurs(self):
        # letzter Kurs vor drei Wochen: das Wertpapier bleibt in der Liste, aber ohne Zahlen, Chart und Bezug
        roh = self.grund()
        self.lege("GB00BJYDH287", "WisdomTree Physical Bitcoin", lebendig(1500), HEUTE - timedelta(days=21))
        _, docs = self.plan("--roh", roh)
        p = next(x for x in docs["krypto/liste"]["produkte"] if x["isin"] == "GB00BJYDH287")
        self.assertNotIn("perf", p)
        self.assertNotIn("kurs", p)
        self.assertNotIn("krkurse/GB00BJYDH287", docs)
        self.assertEqual(docs["krypto/liste"]["coins"]["btc"]["ref"], "GB00BLD4ZL17")

    def test_reihe_passt_nicht_zur_waehrung(self):
        # Das längste Wertpapier steigt in einem Jahr auf mehr als das Doppelte, die Währung selbst fiel um 45 %
        roh = self.grund()
        self.lege("GB00BJYDH287", "WisdomTree Physical Bitcoin", lebendig(1500, je=0.0025))
        self.lege("GB00BLD4ZL17", "CoinShares Physical Bitcoin", lebendig(800, 40, je=-0.0016), issuer="CoinShares")
        roh.write_text(json.dumps({"zeit": datetime.now(ZoneInfo("UTC")).isoformat(), "krypto": {"btc": {"usd": 47317.49, "y1": -45.7}}}), encoding="utf-8")
        aus, docs = self.plan("--roh", roh)
        self.assertEqual(docs["krypto/liste"]["coins"]["btc"]["ref"], "GB00BLD4ZL17")
        p = next(x for x in docs["krypto/liste"]["produkte"] if x["isin"] == "GB00BJYDH287")
        self.assertNotIn("perf", p)
        self.assertTrue(any("GB00BJYDH287" in json.dumps(f) for f in aus["fehler"]))

    def test_nicht_geholt_bleibt_stehen(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = self.stand(docs)
        (self.cache / "GB00BLD4ZL17.json").unlink()
        (self.cache / "GB00BLD4ZL17.kurse.json").unlink()
        self.lege("CH0454664027", "21shares Ethereum Staking ETP", lebendig(901, 15), issuer="21Shares")
        _, neu = self.plan("--roh", roh, *alt)
        self.assertIn("GB00BLD4ZL17", [p["isin"] for p in neu["krypto/liste"]["produkte"]])
        self.assertNotIn("krkurse/GB00BLD4ZL17", neu)

    def test_nur_neue_preise(self):
        # Kurslauf tagsüber: im Zwischenspeicher liegt nur der Wechselkurs, geholt sind nur die Preise
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = self.stand(docs)
        self.cache = self.tmp / "cache2"
        self.cache.mkdir()
        (self.cache / "ezb.json").write_text(json.dumps({"datum": "2026-12-23", "usd": 1.07}), encoding="utf-8")
        zeit = datetime.now(ZoneInfo("UTC")).isoformat()
        roh.write_text(json.dumps({"zeit": zeit, "krypto": {"btc": {"usd": 48150.0, "diffPz": 0.4, "y1": 40.0},
                                                            "eth": {"usd": 1530.1, "diffPz": -1.1, "y1": 40.0}}}), encoding="utf-8")
        aus, neu = self.plan("--roh", roh, *alt[:2])
        self.assertEqual(list(neu), ["krypto/liste"])
        self.assertEqual(aus["fehler"], [])
        v, n = docs["krypto/liste"], neu["krypto/liste"]
        self.assertEqual(n["coins"]["btc"], {"usd": 48150.0, "eur": 45000.0, "diffPz": 0.4, "ref": "GB00BJYDH287"})
        self.assertEqual((n["spotZeit"], n["eurusd"]["datum"]), (zeit, "2026-12-23"))
        self.assertEqual((n["produkte"], n["anbieter"]), (v["produkte"], v["anbieter"]))


class ListeTest(unittest.TestCase):
    def test_jede_waehrung_hat_ein_wertpapier(self):
        da = {}
        for isin, coin in uk.PRODUKTE:
            self.assertRegex(isin, r"^[A-Z]{2}[A-Z0-9]{9}\d$")
            da.setdefault(coin, []).append(isin)
        self.assertEqual(sorted(da), sorted(list(uk.COINS) + ["korb"]))
        alle = [i for i, _ in uk.PRODUKTE]
        self.assertEqual(len(alle), len(set(alle)))


if __name__ == "__main__":
    unittest.main()
