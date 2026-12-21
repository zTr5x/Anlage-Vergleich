"""Tests für "update_fonds.py liste": Fonds aus dem Datenstand, Wünsche (höchstens 50) und die feste Zusatzliste."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SKRIPT = REPO / "update_fonds.py"


def isin(n):
    """Test-ISIN der Form DE00000NNNN0 (das Skript prüft nur das Muster, nicht die Prüfziffer)."""
    return f"DE00000{n:04d}0"


class FondsListeTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.fonds = self.tmp / "fonds"
        self.fonds.mkdir()
        (self.fonds / "IE00B4L5Y983.json").write_text(json.dumps({"isin": "IE00B4L5Y983", "typ": "ETF"}), encoding="utf-8")
        (self.fonds / "DE0008491051.json").write_text(json.dumps({"isin": "DE0008491051", "typ": "Fonds"}), encoding="utf-8")

    def tearDown(self):
        self._tmp.cleanup()

    def liste(self, *extra):
        r = subprocess.run([sys.executable, "-I", str(SKRIPT), "liste", "--fonds", str(self.fonds), *extra],
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[-1500:])
        return json.loads(r.stdout)

    def test_ohne_zusatzliste_unveraendert(self):
        x = self.liste()
        self.assertEqual(x["etf"], ["IE00B4L5Y983"])
        self.assertEqual(x["fonds"], ["DE0008491051"])
        self.assertEqual(x.get("extra", []), [])

    def test_zusatzliste_ohne_grenze(self):
        neue = [isin(n) for n in range(1, 81)]
        datei = self.tmp / "fonds-extra.json"
        datei.write_text(json.dumps({"fonds": neue + ["DE0008491051", "kaputt", " de0000000999 "]}), encoding="utf-8")
        x = self.liste("--extra", str(datei))
        erwartet = sorted(neue + ["DE0000000999"])
        self.assertEqual(x["extra"], erwartet)
        self.assertEqual(x["fonds"], sorted(set(erwartet) | {"DE0008491051"}))
        self.assertEqual(x["etf"], ["IE00B4L5Y983"])

    def test_zusatzliste_mit_etfs_und_als_einfache_liste(self):
        a = self.tmp / "a.json"
        a.write_text(json.dumps({"etf": ["IE00BK5BQT80", "IE00B4L5Y983"], "fonds": [isin(5)]}), encoding="utf-8")
        x = self.liste("--extra", str(a))
        self.assertEqual(x["etf"], ["IE00B4L5Y983", "IE00BK5BQT80"])
        self.assertEqual(x["fonds"], ["DE0000000050", "DE0008491051"])
        self.assertEqual(x["extra"], ["DE0000000050", "IE00BK5BQT80"])
        b = self.tmp / "b.json"
        b.write_text(json.dumps([isin(7)]), encoding="utf-8")
        y = self.liste("--extra", str(b))
        self.assertEqual(y["fonds"], ["DE0000000070", "DE0008491051"])

    def test_fehlende_zusatzliste_kein_fehler(self):
        x = self.liste("--extra", str(self.tmp / "gibt-es-nicht.json"))
        self.assertEqual(x["fonds"], ["DE0008491051"])
        self.assertEqual(x.get("extra", []), [])


if __name__ == "__main__":
    unittest.main()
