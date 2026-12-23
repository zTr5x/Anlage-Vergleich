"""Tests für update_edelmetall.py: neue Preise, auch wenn es gerade keine Daten zu den Wertpapieren gibt (finanzfluss.de antwortet nicht)."""
import json
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SKRIPT = REPO / "update_edelmetall.py"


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
