"""web/claude_daten.py: macht aus dem Datenstand die Dateien, aus denen die Claude-Version liest (Ordner daten/)."""
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
STAND = REPO / "tests" / "web" / "fixture" / "stand"
spec = importlib.util.spec_from_file_location("claude_daten", REPO / "web" / "claude_daten.py")
claude_daten = importlib.util.module_from_spec(spec)
spec.loader.exec_module(claude_daten)


def lies(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


class ClaudeDaten(unittest.TestCase):
    def setUp(self):
        self._t = tempfile.TemporaryDirectory()
        self.addCleanup(self._t.cleanup)
        self.t = Path(self._t.name)

    def docs(self, *dateien):
        return {d["id"]: d["data"] for f in dateien for d in lies(f)["docs"]}

    def test_jedes_dokument_genau_einmal(self):
        aus = self.t / "daten"
        claude_daten.baue(STAND, aus)
        self.assertGreaterEqual(len(claude_daten.TEILE), 12)
        for s, teile in claude_daten.TEILE.items():
            soll = {p.stem: lies(p) for p in (STAND / s).glob("*.json")}
            dateien = [aus / f"{s}.json"] if teile == 0 else sorted(aus.glob(f"{s}-*.json"))
            self.assertEqual(self.docs(*dateien), soll, s)
            self.assertEqual(sum(len(lies(f)["docs"]) for f in dateien), len(soll), s)

    def test_dateinamen_bleiben_gleich(self):
        # Fächer gibt es immer alle, auch leere: Beim nächsten Mal werden dieselben Dateien ersetzt
        aus = self.t / "daten"
        claude_daten.baue(STAND, aus)
        n = claude_daten.TEILE["kurse"]
        self.assertEqual(sorted(p.name for p in aus.glob("kurse-*.json")), [f"kurse-{i:02d}.json" for i in range(n)])
        for i in range(n):
            for d in lies(aus / f"kurse-{i:02d}.json")["docs"]:
                self.assertEqual(claude_daten.fach("kurse", d["id"]), f"kurse-{i:02d}")
        self.assertEqual(claude_daten.fach("maerkte", "movers"), "maerkte-movers")
        self.assertEqual(claude_daten.fach("fonds", "DE0008474024"), "fonds")

    def test_zeit_des_letzten_laufs(self):
        # steht oben auf der Seite („Zuletzt aktualisiert“); ohne Bericht oder ohne Zeit bleibt die Zeile leer
        faelle = {"da": (None, lies(STAND / "bericht.json")["lauf"]), "fehlt": ("", None), "kaputt": ("{", None), "liste": ("[]", None), "keine_zeit": ('{"lauf": 5}', None)}
        for name, (inhalt, soll) in faelle.items():
            with self.subTest(name):
                stand, aus = self.t / name, self.t / ("daten-" + name)
                shutil.copytree(STAND, stand)
                if inhalt == "":
                    (stand / "bericht.json").unlink()
                elif inhalt is not None:
                    (stand / "bericht.json").write_text(inhalt, encoding="utf-8")
                self.assertIn("stand", claude_daten.baue(stand, aus))
                self.assertEqual(lies(aus / "stand.json"), {"daten": soll})

    def test_alte_dateien_weg(self):
        aus = self.t / "daten"
        aus.mkdir()
        (aus / "maerkte-gibtsnichtmehr.json").write_text('{"docs":[]}', encoding="utf-8")
        claude_daten.baue(STAND, aus)
        self.assertFalse((aus / "maerkte-gibtsnichtmehr.json").exists())

    def test_fremder_ordner_bleibt_unberuehrt(self):
        fremd = self.t / "fremd"
        fremd.mkdir()
        (fremd / "brief.txt").write_text("wichtig", encoding="utf-8")
        with self.assertRaises(claude_daten.DatenFehler):
            claude_daten.baue(STAND, fremd)
        self.assertEqual([p.name for p in fremd.iterdir()], ["brief.txt"])

    def test_unvollstaendiger_stand(self):
        for kaputt in ("fehlt", "leer", "kein_json"):
            with self.subTest(kaputt):
                stand, aus = self.t / kaputt, self.t / ("daten-" + kaputt)
                shutil.copytree(STAND, stand)
                if kaputt == "fehlt":
                    shutil.rmtree(stand / "krypto")
                elif kaputt == "leer":
                    for p in (stand / "krypto").glob("*.json"):
                        p.unlink()
                else:
                    (stand / "krypto" / "liste.json").write_text("{", encoding="utf-8")
                with self.assertRaises(claude_daten.DatenFehler):
                    claude_daten.baue(stand, aus)
                self.assertFalse(aus.exists())


if __name__ == "__main__":
    unittest.main()
