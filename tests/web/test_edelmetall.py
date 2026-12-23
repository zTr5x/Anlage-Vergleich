"""Tests für update_edelmetall.py: der Wechselkurs allein und neue Preise ohne neue Wertpapiere (Kurslauf tagsüber)."""
import argparse
import contextlib
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SKRIPT = REPO / "update_edelmetall.py"
_spec = importlib.util.spec_from_file_location("update_edelmetall", SKRIPT)
em = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(em)


class WechselkursTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.cache = Path(self._tmp.name) / "cache"
        self._echt = em.ezb_kurs

    def tearDown(self):
        em.ezb_kurs = self._echt
        self._tmp.cleanup()

    def hole(self, antwort):
        def ersatz():
            if isinstance(antwort, Exception):
                raise antwort
            return antwort
        em.ezb_kurs = ersatz
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus):
            em.wechselkurs(argparse.Namespace(cache=str(self.cache)))
        return json.loads(aus.getvalue())

    def test_schreibt_nur_den_kurs(self):
        kurs = {"datum": "2026-12-23", "usd": 1.0712}
        self.assertEqual(self.hole(kurs), {"ok": ["ezb"], "ezb": kurs, "fehler": []})
        self.assertEqual([p.name for p in self.cache.iterdir()], ["ezb.json"])
        self.assertEqual(json.loads((self.cache / "ezb.json").read_text(encoding="utf-8")), kurs)

    def test_ohne_kurs_ein_fehler(self):
        # "ok" leer und ein Fehler: web/nacht.py wertet das als "nichts geholt"
        for antwort in (None, PermissionError("gesperrt"), ValueError("kaputt")):
            j = self.hole(antwort)
            self.assertEqual((j["ok"], j["ezb"]), ([], None), antwort)
            self.assertEqual(len(j["fehler"]), 1, antwort)
        self.assertFalse((self.cache / "ezb.json").exists())


class NeuePreiseTest(unittest.TestCase):
    def test_wertpapiere_bleiben(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            for d in ("cache", "alt"):
                (tmp / d).mkdir()
            produkte = [{"isin": "DE000A0S9GB0", "name": "Xetra-Gold", "metall": "gold", "kurs": {"wert": 120.5, "datum": "2026-12-22"}}]
            (tmp / "alt" / "liste.json").write_text(json.dumps({
                "stand": "2026-12-23T04:00:00+01:00", "spotZeit": "2026-12-23T03:00:00Z", "produkte": produkte,
                "metalle": {"gold": {"usd": 4000.0, "eur": 3738.32, "eurG": 120.19}}, "eurusd": {"wert": 1.07, "datum": "2026-12-22", "quelle": "EZB"}}), encoding="utf-8")
            (tmp / "cache" / "ezb.json").write_text(json.dumps({"datum": "2026-12-23", "usd": 1.08}), encoding="utf-8")
            zeit = datetime.now(timezone.utc).isoformat()
            (tmp / "roh.json").write_text(json.dumps({"zeit": zeit, "rohstoffe": {
                "gold": {"usd": 4104.0, "diffPz": 0.5}, "silber": {"usd": 54.0, "diffPz": -0.2}}}), encoding="utf-8")
            r = subprocess.run([sys.executable, "-I", str(SKRIPT), "plan", "--cache", str(tmp / "cache"), "--ops-dir", str(tmp / "ops"),
                                "--roh", str(tmp / "roh.json"), "--alt", str(tmp / "alt")], capture_output=True, text=True, timeout=60)
            self.assertEqual(r.returncode, 0, r.stderr[-1500:])
            ops = [e for t in json.loads(r.stdout)["dateien"] for e in t]
            self.assertEqual([e["path"] for e in ops], ["edelmetalle/liste"])
            d = json.loads(Path(ops[0]["file_path"]).read_text(encoding="utf-8"))
            self.assertEqual((d["metalle"]["gold"]["eur"], d["metalle"]["silber"]["eur"]), (3800.0, 50.0))
            self.assertEqual((d["spotZeit"], d["eurusd"]["datum"]), (zeit, "2026-12-23"))
            self.assertEqual(d["produkte"], produkte)


if __name__ == "__main__":
    unittest.main()
