"""Tests für update_edelmetall.py: Preise und Verläufe der vier Metalle in Euro, Kennzahlen, Dokumente, Wertpapiere ohne eigene Verläufe."""
import contextlib
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest import mock
from zoneinfo import ZoneInfo

REPO = Path(__file__).resolve().parents[2]
SKRIPT = REPO / "update_edelmetall.py"
_spec = importlib.util.spec_from_file_location("update_edelmetall", SKRIPT)
ue = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ue)

HEUTE = datetime.now(ZoneInfo("Europe/Berlin")).date()
XETRA = {"isin": "DE000A0S9GB0", "name": "Xetra-Gold", "metall": "gold", "kurs": {"wert": 120.5, "datum": "2026-12-22"}, "perf": {"d1": 0.4}}


def werktage(jahre, monate=0):
    """Alle Werktage bis gestern, so viele Jahre und Monate zurück, dazu der Tag vor genau so vielen Jahren."""
    t, aus = ue.vor(HEUTE, jahre, monate), []
    while t < HEUTE:
        if t.weekday() < 5:
            aus.append(t)
        t += timedelta(days=1)
    return aus


class VerlaufTest(unittest.TestCase):
    """Zehn Jahre jeder Tag, damit die Veränderungen auf den Tag stimmen, davor ein Preis je Woche, höchstens zwanzig Jahre."""
    def test_verduennen(self):
        ende = date(2026, 12, 29)
        p = [(ende - timedelta(days=i), 1000.0 + i) for i in range(8000)][::-1]
        k = ue.verduennen(p)
        self.assertEqual(k[0][0], date(2006, 12, 3))  # Sonntag der Woche, in der der Tag vor 20 Jahren und einem Monat liegt
        neu, alt = [x for x in k if x[0] >= date(2016, 11, 29)], [x for x in k if x[0] < date(2016, 11, 29)]
        self.assertEqual(len(neu), (ende - date(2016, 11, 29)).days + 1)
        self.assertEqual({b[0] - a[0] for a, b in zip(alt[:-1], alt[1:-1])}, {timedelta(days=7)})
        self.assertTrue(all(x[0].weekday() == 6 for x in alt[:-1]))
        self.assertTrue(set(k) <= set(p))
        # noch einmal ändert nichts, und leer bleibt leer
        self.assertEqual(ue.verduennen(k), k)
        self.assertEqual(ue.verduennen([]), [])


class PlanTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.cache = self.tmp / "cache"
        self.cache.mkdir()

    def tearDown(self):
        self._tmp.cleanup()

    def grund(self):
        """Verlauf in US-Dollar bis gestern: Gold zwanzig Jahre, Silber zwei. Euro-Kurse der EZB an jedem Werktag."""
        self.fx = {t.isoformat(): round(1.05 + (t.toordinal() % 7) / 100, 4) for t in werktage(20, 1)}
        self.usd = {"gold": {t: round(700 + i * .5 + (i % 9), 2) for i, t in enumerate(werktage(20, 1))},
                    "silber": {t: round(30 + (i % 50) / 10, 2) for i, t in enumerate(werktage(2))}}
        (self.cache / "ezb.json").write_text(json.dumps({"datum": "2026-12-23", "usd": 1.08}), encoding="utf-8")
        (self.cache / "ezb-verlauf.json").write_text(json.dumps(self.fx), encoding="utf-8")
        self.roh({m: [[t.isoformat(), v] for t, v in p.items()] for m, p in self.usd.items()})
        return ["--roh", self.tmp / "roh.json"]

    def roh(self, verlauf=None, gold=4104.0):
        self.zeit = datetime.now(timezone.utc).isoformat()
        j = {"zeit": self.zeit, "rohstoffe": {"gold": {"usd": gold, "diffPz": 0.5}, "silber": {"usd": 54.0, "diffPz": -0.2}}}
        if verlauf:
            j["metallverlauf"] = verlauf
        (self.tmp / "roh.json").write_text(json.dumps(j), encoding="utf-8")

    def euro(self, metall, tag):
        """Preis in Euro, wie ihn das Skript rechnen muss: letzter Werktag bis zu diesem Tag, Kurs der EZB vom selben Tag."""
        while tag not in self.usd[metall]:
            tag -= timedelta(days=1)
        return float(f"{self.usd[metall][tag] / self.fx[tag.isoformat()]:.6g}")

    def plan(self, *args):
        r = subprocess.run([sys.executable, "-I", str(SKRIPT), "plan", "--cache", str(self.cache), "--ops-dir", str(self.tmp / "ops"), *map(str, args)],
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[-1500:])
        aus = json.loads(r.stdout)
        ops = [e for t in aus["dateien"] for e in t]
        self.weg = [e["path"] for e in ops if e["op"] == "delete"]
        return aus, {e["path"]: json.loads(Path(e["file_path"]).read_text(encoding="utf-8")) for e in ops if e["op"] == "set"}

    def stand(self, docs):
        for pfad, d in docs.items():
            z = self.tmp / "stand" / (pfad + ".json")
            z.parent.mkdir(parents=True, exist_ok=True)
            z.write_text(json.dumps(d), encoding="utf-8")
        return ["--alt", self.tmp / "stand" / "edelmetalle", "--kurse", self.tmp / "stand" / "emkurse"]

    def test_wertpapiere_bleiben(self):
        # finanzfluss.de antwortet nicht: neue Preise, die Wertpapiere wie gespeichert
        self.roh()
        (self.cache / "ezb.json").write_text(json.dumps({"datum": "2026-12-23", "usd": 1.08}), encoding="utf-8")
        alt = self.stand({"edelmetalle/liste": {
            "stand": "2026-12-23T04:00:00+01:00", "spotZeit": "2026-12-23T03:00:00Z", "produkte": [XETRA],
            "metalle": {"gold": {"usd": 4000.0, "eur": 3738.32, "eurG": 120.19}}, "eurusd": {"wert": 1.07, "datum": "2026-12-22", "quelle": "EZB"}}})
        _, docs = self.plan("--roh", self.tmp / "roh.json", *alt)
        self.assertEqual(list(docs), ["edelmetalle/liste"])
        d = docs["edelmetalle/liste"]
        self.assertEqual((d["metalle"]["gold"]["eur"], d["metalle"]["silber"]["eur"]), (3800.0, 50.0))
        self.assertEqual((d["spotZeit"], d["eurusd"]["datum"]), (self.zeit, "2026-12-23"))
        self.assertEqual(d["produkte"], [XETRA])

    def test_verlauf_je_metall(self):
        _, docs = self.plan(*self.grund())
        self.assertEqual(sorted(docs), ["edelmetalle/liste", "emkurse/gold", "emkurse/silber"])
        k = docs["emkurse/gold"]
        self.assertEqual((k["metall"], k["whg"]), ("gold", "EUR"))
        t0 = date.fromisoformat(k["t0"])
        werte = {t0 + timedelta(days=t): v for t, v in k["p"]}
        for tage in (1, 5, 400, 3600):
            t = max(x for x in self.usd["gold"] if x <= HEUTE - timedelta(days=tage))
            self.assertEqual(werte[t], self.euro("gold", t))
        self.assertGreater(len(werte), 2600)
        self.assertLess(len(werte), 3300)

    def test_kennzahlen(self):
        _, docs = self.plan(*self.grund())
        g, s = docs["edelmetalle/liste"]["metalle"]["gold"], docs["edelmetalle/liste"]["metalle"]["silber"]
        # Veränderungen in Euro, auf den Tag genau und bis zum Preis von jetzt
        for schluessel, (j, m) in {"m1": (0, 1), "m6": (0, 6), "y1": (1, 0), "y3": (3, 0), "y5": (5, 0), "y10": (10, 0)}.items():
            self.assertEqual(g["perf"][schluessel], round((3800 / self.euro("gold", ue.vor(HEUTE, j, m)) - 1) * 100, 2), schluessel)
        self.assertEqual(g["pa"]["y10"], round(((3800 / self.euro("gold", ue.vor(HEUTE, 10))) ** .1 - 1) * 100, 2))
        self.assertEqual(sorted(g["perf"]), ["m1", "m6", "y1", "y10", "y20", "y3", "y5"])
        self.assertEqual(sorted(g["pa"]), ["y10", "y20", "y3", "y5"])
        self.assertEqual(sorted(s["perf"]), ["m1", "m6", "y1"])
        self.assertEqual(s["pa"], {})
        self.assertEqual(s["ab"], docs["emkurse/silber"]["t0"])
        self.assertLess(g["dd"], 0)
        self.assertEqual((g["eur"], g["eurG"], g["usd"], g["diffPz"]), (3800.0, 122.17, 4104.0, 0.5))

    def test_verlauf_waechst(self):
        alt_args = self.grund()
        _, docs = self.plan(*alt_args)
        letzte = sorted(self.usd["gold"])[-6:]
        self.usd["gold"][letzte[-1]] = 7777.0  # der Preis von gestern ist jetzt endgültig
        self.roh({"gold": [[t.isoformat(), self.usd["gold"][t]] for t in letzte]})
        _, neu = self.plan("--roh", self.tmp / "roh.json", *self.stand(docs))
        self.assertEqual(sorted(neu), ["edelmetalle/liste", "emkurse/gold"])
        k, v = neu["emkurse/gold"], docs["emkurse/gold"]
        self.assertEqual((k["t0"], k["p"][:-1]), (v["t0"], v["p"][:-1]))
        self.assertEqual(k["p"][-1][1], self.euro("gold", letzte[-1]))
        # Silber kam diesmal nicht: Verlauf und Kennzahlen bleiben
        self.assertEqual({k: neu["edelmetalle/liste"]["metalle"]["silber"][k] for k in ("perf", "dd", "ab")},
                         {k: docs["edelmetalle/liste"]["metalle"]["silber"][k] for k in ("perf", "dd", "ab")})

    def test_nichts_neues(self):
        args = self.grund()
        _, docs = self.plan(*args)
        aus, neu = self.plan(*args, *self.stand(docs))
        self.assertEqual((neu, self.weg, aus["unveraendert"]), ({}, [], 3))

    def test_ohne_comdirect_bleiben_preise_und_kennzahlen(self):
        _, docs = self.plan(*self.grund())
        (self.cache / "ezb-verlauf.json").unlink()
        alt = self.stand(docs)
        _, neu = self.plan(*alt)
        self.assertEqual(neu.get("edelmetalle/liste", docs["edelmetalle/liste"])["metalle"], docs["edelmetalle/liste"]["metalle"])
        self.assertEqual(self.weg, [])

    def test_alte_preise_verfallen(self):
        # nach mehr als sieben Tagen ohne comdirect zählt der Kurs von Xetra-Gold, der Verlauf bleibt
        _, docs = self.plan(*self.grund())
        li = docs["edelmetalle/liste"]
        li["spotZeit"], li["produkte"] = (datetime.now(timezone.utc) - timedelta(days=9)).isoformat(), [XETRA]
        _, neu = self.plan(*self.stand(docs))
        m = neu["edelmetalle/liste"]["metalle"]
        self.assertEqual((m["gold"]["quelle"], m["gold"]["eur"]), ("Xetra-Gold", round(120.5 * ue.UNZE, 2)))
        self.assertIn("y10", m["gold"]["perf"])
        self.assertNotIn("silber", m)
        self.assertNotIn("spotZeit", neu["edelmetalle/liste"])

    def test_verlaeufe_der_wertpapiere_fallen_weg(self):
        # bis zum 30.12.2026 zeigte der Chart ein Wertpapier auf das Metall
        args = self.grund()
        _, docs = self.plan(*args)
        alt = self.stand({**docs, "emkurse/DE000A0S9GB0": {"isin": "DE000A0S9GB0", "t0": "2020-01-01", "p": [[0, 1.0], [1, 1.1]]}})
        (self.cache / "DE000A0S9GB0.json").write_text(json.dumps({"metall": "gold", "produkt": {"isin": "DE000A0S9GB0", "name": "Xetra-Gold"}}), encoding="utf-8")
        (self.cache / "DE000A0S9GB0.kurse.json").write_text(json.dumps({"whg": "EUR", "kurs": {"wert": 107.2, "datum": "2026-12-29", "vortag": 106.0}}), encoding="utf-8")
        _, neu = self.plan(*args, *alt)
        self.assertEqual(self.weg, ["emkurse/DE000A0S9GB0"])
        self.assertEqual(list(neu), ["edelmetalle/liste"])
        self.assertEqual(neu["edelmetalle/liste"]["produkte"][0]["kurs"]["wert"], 107.2)


class HolenTest(unittest.TestCase):
    EZB = "<Cube><Cube time='2026-12-29'><Cube currency='USD' rate='1.0662'/></Cube></Cube>"

    def holen(self, roh=None):
        log = []

        def get(url, **_):
            log.append(url)
            if "ecb.europa.eu" in url:
                return self.EZB
            if "/prices" in url:
                return json.dumps({"prices": [{"date": "2026-12-28", "value": 106.0}, {"date": "2026-12-29", "value": 107.2}]})
            isin = url.rsplit("/", 1)[-1]
            return json.dumps({"isin": isin, "name": "Papier", "preferredPriceSeries": {"id": 7, "currency": {"isoCode": "EUR"}, "stockExchange": {"name": "Xetra"}},
                               "reinvestedMarketPricesMinMax": {"firstDate": "2007-12-17"}})
        with tempfile.TemporaryDirectory() as tmp:
            aus = io.StringIO()
            pfad = Path(tmp) / "roh.json"
            if roh is not None:
                pfad.write_text(json.dumps(roh), encoding="utf-8")
            with mock.patch.object(ue, "get", get), contextlib.redirect_stdout(aus):
                ue.holen(SimpleNamespace(cache=str(Path(tmp) / "cache"), roh=str(pfad) if roh is not None else None))
            dateien = {p.name: json.loads(p.read_text(encoding="utf-8")) for p in (Path(tmp) / "cache").iterdir()}
            return json.loads(aus.getvalue()), log, dateien

    def test_wertpapier_nur_die_letzten_kurse(self):
        # für den Kurs und den Vortag reichen die letzten Tage, der ganze Verlauf wird nicht mehr geladen
        aus, log, dateien = self.holen()
        self.assertEqual((len(aus["ok"]), aus["fehler"]), (len(ue.PRODUKTE), []))
        k = dateien["DE000A0S9GB0.kurse.json"]
        self.assertEqual(k, {"whg": "EUR", "kurs": {"wert": 107.2, "datum": "2026-12-29", "vortag": 106.0}, "boerse": "Xetra"})
        preise = [u for u in log if "/prices" in u]
        self.assertEqual(len(preise), len(ue.PRODUKTE))
        self.assertTrue(all(f"startDate={(HEUTE - timedelta(days=30)).isoformat()}" in u for u in preise), preise[0])
        self.assertNotIn("ezb-verlauf.json", dateien)

    def test_euro_kurse_zum_verlauf(self):
        gestern = (HEUTE - timedelta(days=1)).isoformat()
        aus, log, dateien = self.holen({"metallverlauf": {"gold": [[gestern, 3500.0]]}})
        self.assertEqual((dateien["ezb-verlauf.json"], aus["ezbTage"]), ({"2026-12-29": 1.0662}, 1))
        self.assertTrue(any(u.endswith("eurofxref-hist-90d.xml") for u in log))
        _, log, _ = self.holen({"metallverlauf": {"gold": [["2006-11-30", 650.0]]}})
        self.assertTrue(any(u.endswith("eurofxref-hist.xml") for u in log))


if __name__ == "__main__":
    unittest.main()
