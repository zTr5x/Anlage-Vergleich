"""Tests für update_krypto.py: Kennzahlen, Euro-Preise, Kursverläufe, Gebühren der Anbieter, Dokumente."""
import contextlib
import importlib.util
import io
import json
import re
import subprocess
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest import mock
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


class RueckgangTest(unittest.TestCase):
    def test_groesster_rueckgang(self):
        p = [(date(2024, 1, 1), 10.0), (date(2024, 6, 1), 100.0), (date(2024, 12, 1), 20.0), (date(2025, 12, 20), 60.0),
             (date(2026, 3, 1), 80.0), (date(2026, 9, 1), 40.0), (date(2026, 12, 22), 50.0)]
        self.assertAlmostEqual(uk.rueckgang(p), -80.0)
        self.assertEqual(uk.rueckgang(reihe([1, 2, 3])), 0)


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


class WaehrungTest(unittest.TestCase):
    """Verlauf der Währungen selbst: Tageskurse in US-Dollar von comdirect, mit den Kursen der EZB in Euro."""
    def test_kurse_der_ezb(self):
        body = ('<Cube><Cube time="2026-12-22"><Cube currency="USD" rate="1.069"/><Cube currency="JPY" rate="172.84"/></Cube>'
                "<Cube time='2026-12-21'><Cube currency='JPY' rate='171.9'/><Cube currency='USD' rate='1.0712'/></Cube>"
                '<Cube time="2026-12-18"><Cube currency="JPY" rate="170"/></Cube><Cube time="2026-12-17"><Cube currency="USD" rate="9.9"/></Cube></Cube>')
        self.assertEqual(uk.ezb_tage(body), {"2026-12-22": 1.069, "2026-12-21": 1.0712})

    def test_in_euro(self):
        kurse = {"2026-12-17": 1.10, "2026-12-18": 1.05, "2026-12-21": 1.07}
        tage = [["2026-12-16", 100.0], ["2026-12-17", 110.0], ["2026-12-19", 105.0], ["2026-12-20", 210.0], ["2026-12-21", 107.0]]
        # am Wochenende zählt der letzte Kurs davor; ohne einen aus den letzten sieben Tagen gibt es keinen Eurowert
        self.assertEqual(uk.in_euro(tage, kurse), [(date(2026, 12, 17), 100.0), (date(2026, 12, 19), 100.0), (date(2026, 12, 20), 200.0), (date(2026, 12, 21), 100.0)])
        self.assertEqual(uk.in_euro([["2026-12-28", 107.0], ["2026-12-29", 107.0], ["kaputt", 1], ["2026-12-21", 0]], kurse), [(date(2026, 12, 28), 100.0)])

    def test_neue_tage_ersetzen_gespeicherte(self):
        # der letzte gespeicherte Kurs war noch kein Schlusskurs
        alt = {"t0": "2026-12-18", "p": [[0, 10.0], [1, 11.0], [2, 12.5]]}
        self.assertEqual(uk.verlauf(alt, [(date(2026, 12, 20), 12.0), (date(2026, 12, 21), 13.0)]),
                         [(date(2026, 12, 18), 10.0), (date(2026, 12, 19), 11.0), (date(2026, 12, 20), 12.0), (date(2026, 12, 21), 13.0)])
        self.assertEqual(uk.verlauf(None, []), [])
        self.assertEqual(uk.verlauf({"t0": "nichts", "p": 3}, [(date(2026, 12, 21), 13.0)]), [(date(2026, 12, 21), 13.0)])

    def test_hoechstens_zehn_jahre(self):
        p = uk.verlauf({"t0": "2016-11-20", "p": [[i, 5.0 + i] for i in range(0, 60)]}, [(date(2026, 12, 22), 900.0)])
        self.assertEqual((p[0][0], p[-1][0]), (date(2016, 11, 22), date(2026, 12, 22)))

    def test_welche_datei_der_ezb(self):
        # alle Kurse seit 1999 nur, wenn der Verlauf zum ersten Mal geladen wird
        heute = date(2026, 12, 23)
        self.assertTrue(uk.ezb_datei({"btc": [["2026-12-12", 1.0]], "eth": [["2026-12-10", 1.0]]}, heute).endswith("/eurofxref-hist-90d.xml"))
        self.assertTrue(uk.ezb_datei({"btc": [["2026-12-12", 1.0]], "eth": [["2018-03-15", 1.0]]}, heute).endswith("/eurofxref-hist.xml"))
        self.assertIsNone(uk.ezb_datei({}, heute))
        self.assertIsNone(uk.ezb_datei(None, heute))


class PlanTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.cache, self.ops = self.tmp / "cache", self.tmp / "ops"
        self.cache.mkdir()

    def tearDown(self):
        self._tmp.cleanup()

    def grund(self):
        (self.cache / "ezb.json").write_text(json.dumps({"datum": "2026-12-22", "usd": 1.069}), encoding="utf-8")
        self.boersen("2026-11-12")
        # Euro-Kurse der EZB nur an Werktagen, Verlauf der Währungen in US-Dollar bis gestern
        self.fx = {t.isoformat(): 1.05 + (t.toordinal() % 7) / 100 for t in (HEUTE - timedelta(days=i) for i in range(1, 2300)) if t.weekday() < 5}
        (self.cache / "ezb-verlauf.json").write_text(json.dumps(self.fx), encoding="utf-8")
        self.usd = {"btc": reihe(lebendig(2200, 30000, 0.0002)), "eth": reihe(lebendig(500, 1500, -0.0001))}
        roh = self.tmp / "roh.json"
        roh.write_text(json.dumps({"zeit": datetime.now(ZoneInfo("UTC")).isoformat(), "krypto": {
            "btc": {"usd": 47317.49, "diffPz": -1.38, "y1": 40.0}, "eth": {"usd": 1522.85, "diffPz": -1.53, "y1": 40.0}},
            "kryptoverlauf": {c: [[t.isoformat(), v] for t, v in p] for c, p in self.usd.items()}}), encoding="utf-8")
        return roh

    def boersen(self, stand):
        (self.cache / "anbieter.json").write_text(json.dumps({"stand": stand, "liste": [{"id": "finst", "name": "Finst", "kosten500": 0.75}]}), encoding="utf-8")

    def euro(self, coin, tag):
        """Schlusskurs in Euro, so wie ihn das Skript rechnen muss."""
        t = tag
        while t.isoformat() not in self.fx:
            t -= timedelta(days=1)
        return float(f"{dict(self.usd[coin])[tag] / self.fx[t.isoformat()]:.6g}")

    def plan(self, *args):
        r = subprocess.run([sys.executable, "-I", str(SKRIPT), "plan", "--cache", str(self.cache), "--ops-dir", str(self.ops), *map(str, args)],
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[-2000:])
        aus = json.loads(r.stdout)
        self.weg = [e["path"] for t in aus["dateien"] for e in t if e["op"] == "delete"]
        docs = {e["path"]: json.loads(Path(e["file_path"]).read_text(encoding="utf-8")) for t in aus["dateien"] for e in t if e["op"] == "set"}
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
        # ein Verlauf je Währung, keiner je Wertpapier
        self.assertEqual(sorted(docs), ["krkurse/btc", "krkurse/eth", "krypto/liste"])
        self.assertEqual(self.weg, [])
        li = docs["krypto/liste"]
        self.assertEqual(li["coins"]["btc"]["eur"], 44263.32)
        self.assertEqual(li["eurusd"], {"wert": 1.069, "datum": "2026-12-22", "quelle": "EZB"})
        self.assertEqual(li["anbieter"]["liste"][0]["id"], "finst")
        # nur Währungen: kein Wertpapier, kein Bezug auf eines
        self.assertEqual(sorted(li), ["aktualisiert", "anbieter", "coins", "eurusd", "h", "spotZeit", "stand"])
        self.assertEqual(sorted(li["coins"]), ["btc", "eth"])
        self.assertEqual(sorted(li["coins"]["btc"]), ["ab", "dd", "diffPz", "eur", "perf", "usd"])
        self.assertIsNone(re.search(r"[A-Z]{2}[A-Z0-9]{9}\d", json.dumps(docs)))

    def test_verlauf_der_waehrungen(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        k, b, e = docs["krkurse/btc"], docs["krypto/liste"]["coins"]["btc"], docs["krypto/liste"]["coins"]["eth"]
        t0 = date.fromisoformat(k["t0"])
        self.assertEqual((k["coin"], k["whg"], t0), ("btc", "EUR", self.usd["btc"][0][0]))
        # jeder Tag: Schlusskurs in US-Dollar geteilt durch den Kurs der EZB von diesem Tag
        werte = {t0 + timedelta(days=t): v for t, v in k["p"]}
        self.assertEqual(len(werte), len(self.usd["btc"]))
        for tage in (1, 2, 3, 4, 200, 1500, 2190):
            t = HEUTE - timedelta(days=tage)
            self.assertEqual(werte[t], self.euro("btc", t))
        self.assertEqual(max(werte), HEUTE - timedelta(days=1))
        # Veränderungen reichen bis zum Kurs von jetzt, nicht nur bis gestern
        for schluessel, (j, m) in {"m1": (0, 1), "m6": (0, 6), "y1": (1, 0), "y3": (3, 0), "y5": (5, 0)}.items():
            self.assertEqual(b["perf"][schluessel], round((44263.32 / self.euro("btc", uk.vor(HEUTE, j, m)) - 1) * 100, 2), schluessel)
        self.assertEqual(sorted(b["perf"]), ["m1", "m6", "y1", "y3", "y5"])
        self.assertEqual(sorted(e["perf"]), ["m1", "m6", "y1"])
        self.assertEqual((b["ab"], e["ab"]), (self.usd["btc"][0][0].isoformat(), self.usd["eth"][0][0].isoformat()))
        self.assertEqual(b["dd"], round(uk.rueckgang(sorted(werte.items()) + [(HEUTE, 44263.32)]), 2))

    def test_zehn_jahre(self):
        # für den Vergleich über zehn Jahre
        roh = self.grund()
        j = json.loads(roh.read_text(encoding="utf-8"))
        vor10, fx = uk.vor(HEUTE, jahre=10), {**self.fx}
        j["kryptoverlauf"]["btc"].insert(0, [vor10.isoformat(), 700.0])
        fx[vor10.isoformat()] = 1.05
        roh.write_text(json.dumps(j), encoding="utf-8")
        (self.cache / "ezb-verlauf.json").write_text(json.dumps(fx), encoding="utf-8")
        _, docs = self.plan("--roh", roh)
        b = docs["krypto/liste"]["coins"]["btc"]
        self.assertEqual((b["ab"], b["perf"]["y10"]), (vor10.isoformat(), round((44263.32 / float(f"{700 / 1.05:.6g}") - 1) * 100, 2)))

    def test_verlauf_waechst_tag_fuer_tag(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = self.stand(docs)
        # am nächsten Tag kommen nur die letzten Tage; der Kurs von gestern ist jetzt endgültig
        j = json.loads(roh.read_text(encoding="utf-8"))
        tage = [[t.isoformat(), v] for t, v in self.usd["btc"][-5:]]
        tage[-1][1] = round(tage[-1][1] * 0.999, 2)
        j["kryptoverlauf"] = {"btc": tage}
        roh.write_text(json.dumps(j), encoding="utf-8")
        (self.cache / "ezb-verlauf.json").write_text(json.dumps({t: v for t, v in self.fx.items() if t >= (HEUTE - timedelta(days=20)).isoformat()}), encoding="utf-8")
        _, neu = self.plan("--roh", roh, *alt)
        k, vorher = neu["krkurse/btc"], docs["krkurse/btc"]
        self.assertEqual((k["t0"], len(k["p"]), k["p"][:-1]), (vorher["t0"], len(vorher["p"]), vorher["p"][:-1]))
        self.assertNotEqual(k["p"][-1], vorher["p"][-1])
        # Ethereum kam diesmal nicht: Verlauf und Kennzahlen bleiben
        self.assertNotIn("krkurse/eth", neu)
        self.assertEqual({**docs, **neu}["krypto/liste"]["coins"]["eth"], docs["krypto/liste"]["coins"]["eth"])

    def test_alter_stand_mit_wertpapieren_und_chainlink(self):
        # bis zum 28.12.2026 standen hier auch Börsen-Wertpapiere und eine elfte Währung: Beides fällt beim nächsten Lauf weg
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = json.loads(json.dumps(docs["krypto/liste"]))
        alt["produkte"] = [{"isin": "GB00BJYDH287", "name": "WisdomTree Physical Bitcoin", "coin": "btc"}]
        alt["coins"]["btc"]["ref"] = "GB00BJYDH287"
        alt["coins"]["link"] = {"usd": 7.67, "eur": 7.17, "ref": "CH1100083471", "perf": {"y1": -37.4}, "ab": "2019-01-01"}
        verlauf = {"t0": "2020-01-01", "p": [[0, 1.0], [1, 1.1]]}
        _, neu = self.plan("--roh", roh, *self.stand({**docs, "krypto/liste": {**alt, "h": "alt"},
                                                     "krkurse/GB00BJYDH287": {"isin": "GB00BJYDH287", **verlauf}, "krkurse/link": {"coin": "link", **verlauf}}))
        self.assertEqual(self.weg, ["krkurse/GB00BJYDH287", "krkurse/link"])
        self.assertEqual(list(neu), ["krypto/liste"])
        ohne = {k: v for k, v in docs["krypto/liste"].items() if k not in ("stand", "aktualisiert")}
        self.assertEqual({k: v for k, v in neu["krypto/liste"].items() if k not in ("stand", "aktualisiert")}, ohne)
        # auch wenn comdirect gerade nicht antwortet
        _, neu = self.plan(*self.stand({"krypto/liste": {**alt, "h": "alt"}}))
        self.assertEqual({k: v for k, v in neu["krypto/liste"].items() if k not in ("stand", "aktualisiert")}, ohne)

    def test_zweiter_lauf_aendert_nichts(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        aus, neu = self.plan("--roh", roh, *self.stand(docs))
        self.assertEqual(neu, {})
        self.assertEqual(aus["unveraendert"], 3)

    def test_ohne_comdirect_bleiben_die_preise(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = self.stand(docs)
        self.boersen("2026-12-20")
        _, neu = self.plan(*alt)
        self.assertEqual(neu["krypto/liste"]["anbieter"]["stand"], "2026-12-20")
        self.assertEqual(neu["krypto/liste"]["coins"]["btc"]["eur"], 44263.32)
        self.assertEqual(neu["krypto/liste"]["spotZeit"], docs["krypto/liste"]["spotZeit"])

    def test_alte_preise_verfallen(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        docs["krypto/liste"]["spotZeit"] = (datetime.now(ZoneInfo("UTC")) - timedelta(days=9)).isoformat()
        _, neu = self.plan(*self.stand(docs))
        btc = neu["krypto/liste"]["coins"]["btc"]
        # der Verlauf bleibt, nur der Preis von damals steht nicht mehr als Preis von jetzt da
        self.assertEqual(sorted(btc), ["ab", "dd", "perf"])
        self.assertNotIn("spotZeit", neu["krypto/liste"])

    def test_ohne_anbieterseite_bleibt_die_liste(self):
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        (self.cache / "anbieter.json").unlink()
        j = json.loads(roh.read_text(encoding="utf-8"))
        j["krypto"]["btc"]["usd"] = 47400.0
        roh.write_text(json.dumps(j), encoding="utf-8")
        _, neu = self.plan("--roh", roh, *self.stand(docs))
        self.assertEqual(neu["krypto/liste"]["anbieter"], docs["krypto/liste"]["anbieter"])

    def test_nur_neue_preise(self):
        # finanzfluss.de antwortet nicht: im Zwischenspeicher liegt nur der Wechselkurs, geholt sind nur die Preise
        roh = self.grund()
        _, docs = self.plan("--roh", roh)
        alt = self.stand(docs)
        self.cache = self.tmp / "cache2"
        self.cache.mkdir()
        (self.cache / "ezb.json").write_text(json.dumps({"datum": "2026-12-23", "usd": 1.07}), encoding="utf-8")
        zeit = datetime.now(ZoneInfo("UTC")).isoformat()
        roh.write_text(json.dumps({"zeit": zeit, "krypto": {"btc": {"usd": 48150.0, "diffPz": 0.4},
                                                            "eth": {"usd": 1530.1, "diffPz": -1.1}}}), encoding="utf-8")
        aus, neu = self.plan("--roh", roh, *alt)
        self.assertEqual(list(neu), ["krypto/liste"])
        self.assertEqual(aus["fehler"], [])
        v, n = docs["krypto/liste"], neu["krypto/liste"]
        b = n["coins"]["btc"]
        self.assertEqual({k: b[k] for k in ("usd", "eur", "diffPz", "ab")}, {"usd": 48150.0, "eur": 45000.0, "diffPz": 0.4, "ab": v["coins"]["btc"]["ab"]})
        # die Veränderungen gehen mit dem neuen Kurs mit
        self.assertEqual(b["perf"]["y1"], round((45000 / self.euro("btc", uk.vor(HEUTE, jahre=1)) - 1) * 100, 2))
        self.assertEqual((n["spotZeit"], n["eurusd"]["datum"]), (zeit, "2026-12-23"))
        self.assertEqual(n["anbieter"], v["anbieter"])

    def test_ganz_ohne_daten(self):
        aus, docs = self.plan()
        self.assertEqual(docs, {})
        self.assertIn("keine Daten", aus["fehler"])


class HolenTest(unittest.TestCase):
    """Geholt werden nur die Euro-Kurse der EZB und die Vergleichsseite der Börsen, keine Wertpapiere."""
    def holen(self, seiten, roh=None):
        log = []

        def get(url, **_):
            log.append(url)
            x = next((v for k, v in seiten.items() if k in url), None)
            if isinstance(x, Exception):
                raise x
            return x
        with tempfile.TemporaryDirectory() as tmp:
            cache, aus = Path(tmp) / "cache", io.StringIO()
            if roh is not None:
                (Path(tmp) / "roh.json").write_text(json.dumps(roh), encoding="utf-8")
            em = sys.modules["update_edelmetall"]  # dort stehen die gemeinsamen Abrufe
            with mock.patch.object(uk, "get", get), mock.patch.object(em, "get", get), mock.patch.object(em, "ezb_kurs", lambda: {"datum": "2026-12-22", "usd": 1.069}), contextlib.redirect_stdout(aus):
                uk.holen(SimpleNamespace(cache=str(cache), roh=str(Path(tmp) / "roh.json") if roh is not None else None))
            return json.loads(aus.getvalue()), log, sorted(p.name for p in cache.iterdir())

    SEITE = ANBIETER.format(bloecke="\n".join(block(n, "0,25%", f"{i},30€") for i, n in enumerate(uk.ANBIETER)))
    VERLAUF = "<Cube><Cube time='2026-12-22'><Cube currency='USD' rate='1.069'/></Cube></Cube>"

    def test_nur_zwei_quellen(self):
        gestern = (HEUTE - timedelta(days=1)).isoformat()
        aus, log, dateien = self.holen({"krypto-boersen": self.SEITE, "ecb.europa.eu": self.VERLAUF}, {"kryptoverlauf": {"btc": [[gestern, 1.0]]}})
        self.assertEqual(aus, {"fehler": [], "gesperrt": [], "ezb": {"datum": "2026-12-22", "usd": 1.069}, "anbieter": len(uk.ANBIETER), "ezbTage": 1})
        self.assertEqual(len(log), 2)
        self.assertEqual(dateien, ["anbieter.json", "ezb-verlauf.json", "ezb.json"])

    def test_gesperrte_seite(self):
        aus, _, dateien = self.holen({"krypto-boersen": PermissionError("403")})
        self.assertEqual((aus["gesperrt"], aus["anbieter"], dateien), (["www.finanzfluss.de"], 0, ["ezb.json"]))

    def test_zu_wenige_boersen(self):
        aus, _, dateien = self.holen({"krypto-boersen": ANBIETER.format(bloecke=block("Bitvavo", "0,25%", "1,30€"))})
        self.assertEqual((len(aus["fehler"]), dateien), (1, ["ezb.json"]))


class ListeTest(unittest.TestCase):
    def test_nur_die_zehn_waehrungen(self):
        self.assertEqual(list(uk.COINS), ["btc", "eth", "sol", "xrp", "ada", "ltc", "dot", "trx", "uni", "algo"])
        quelle = SKRIPT.read_text(encoding="utf-8")
        self.assertIsNone(re.search(r"[A-Z]{2}[A-Z0-9]{9}\d|hippoverse|Wertpapier|Chainlink", quelle))


if __name__ == "__main__":
    unittest.main()
