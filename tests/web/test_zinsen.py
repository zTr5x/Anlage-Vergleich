"""Tests für update_tvn.py und update_biallo.py: Was wird bei zwölf Läufen am Tag wirklich abgerufen?"""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO))
import update_biallo as ub  # noqa: E402
import update_tvn as tvn  # noqa: E402


class ProduktseitenTest(unittest.TestCase):
    """Angebote, die nicht in der Liste von tagesgeldvergleich.net stehen, haben dort eine eigene Produktseite."""

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.angebote = Path(self._tmp.name) / "angebote"
        self.angebote.mkdir()
        (self.angebote / "bank-x.json").write_text(json.dumps({"id": "bank-x", "bank": "Bank X", "aktiv": True, "aktion": None, "stufen": [{"ab": 0, "zins": 1.5}],
                                                               "src": {"tvn_slug": "tagesgeld-bank-x", "pfp": "alt"}}), encoding="utf-8")
        self._echt = tvn.get, tvn.time.sleep
        self.abrufe = []

        def get(url):
            self.abrufe.append(url)
            raise RuntimeError("Störung im Test")
        tvn.get, tvn.time.sleep = get, lambda s: None

    def tearDown(self):
        tvn.get, tvn.time.sleep = self._echt
        self._tmp.cleanup()

    def plan(self, *extra):
        aus, argv = io.StringIO(), sys.argv
        sys.argv = ["update_tvn.py", "plan", "--angebote", str(self.angebote), "--heute", "2026-12-23", *extra]
        try:
            with contextlib.redirect_stdout(aus):
                tvn.main()
        finally:
            sys.argv = argv
        return json.loads(aus.getvalue())

    def test_mit_und_ohne_produktseiten(self):
        seite = tvn.LISTE + "tagesgeld-bank-x.html"
        j = self.plan()
        self.assertIn(seite, self.abrufe)
        self.assertTrue(any("Bank X" in f for f in j["fehler"]), j["fehler"])
        self.abrufe.clear()
        j = self.plan("--ohne-produktseiten")
        self.assertNotIn(seite, self.abrufe)
        self.assertIn(tvn.LISTE, self.abrufe)   # die Liste selbst kommt immer
        self.assertIn(tvn.EZB, self.abrufe)
        self.assertFalse(any("Bank X" in f for f in j["fehler"]), j["fehler"])


class HausbankenTest(unittest.TestCase):
    def test_einmal_in_der_woche(self):
        # mehrere Hundert Abrufe: auch an einem Sonntag nur einmal, nicht bei jedem Lauf
        with tempfile.TemporaryDirectory() as tmp:
            for stand, jetzt, soll in (
                    ("2026-12-20T02:45:00+01:00", "2026-12-20T04:41:00+01:00", False),   # Sonntag, vor zwei Stunden geholt
                    ("2026-12-20T02:45:00+01:00", "2026-12-26T12:41:00+01:00", False),
                    ("2026-12-20T02:45:00+01:00", "2026-12-26T16:41:00+01:00", True),    # nach sechseinhalb Tagen
                    ("2026-12-13T02:45:00+01:00", "2026-12-20T02:41:00+01:00", True),
                    ("2026-12-20", "2026-12-21T02:41:00+01:00", False),
                    (None, "2026-12-21T02:41:00+01:00", True), ("kaputt", "2026-12-21T02:41:00+01:00", True)):
                (Path(tmp) / "liste.json").write_text(json.dumps({"regionalStand": stand}), encoding="utf-8")
                self.assertIs(ub.woche_noetig(tmp, datetime.fromisoformat(jetzt)), soll, (stand, jetzt))


if __name__ == "__main__":
    unittest.main()
