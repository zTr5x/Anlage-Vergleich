"""Tests für web/anwenden.py: Ops der Update-Skripte auf den Datenstand (stand/<sammlung>/<id>.json) anwenden."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "web"))
sys.path.insert(0, str(REPO))

import anwenden  # noqa: E402


def schreibe(pfad: Path, daten) -> Path:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps(daten), encoding="utf-8")
    return pfad


def lies(pfad: Path):
    return json.loads(pfad.read_text(encoding="utf-8"))


class AnwendenTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.stand = self.tmp / "stand"
        self.ops = self.tmp / "ops"

    def tearDown(self):
        self._tmp.cleanup()

    def eintrag(self, op, sammlung, doc_id, daten, name="op.json"):
        f = schreibe(self.ops / name, daten)
        return {"op": op, "collection": sammlung, "doc_id": doc_id, "file_path": str(f)}

    def test_set_schreibt_dokument(self):
        n = anwenden.wende_an(self.stand, [self.eintrag("set", "angebote", "x", {"bank": "B", "z": [1, 2]})])
        self.assertEqual(n, 1)
        self.assertEqual(lies(self.stand / "angebote" / "x.json"), {"bank": "B", "z": [1, 2]})

    def test_update_ersetzt_obere_felder(self):
        schreibe(self.stand / "meta" / "status.json", {"a": 1, "b": {"x": 1}})
        anwenden.wende_an(self.stand, [self.eintrag("update", "meta", "status", {"b": {"y": 2}})])
        self.assertEqual(lies(self.stand / "meta" / "status.json"), {"a": 1, "b": {"y": 2}})

    def test_merge_tief(self):
        schreibe(self.stand / "meta" / "status.json", {"a": 1, "b": {"x": 1}})
        anwenden.wende_an(self.stand, [self.eintrag("merge", "meta", "status", {"b": {"y": 2}})])
        self.assertEqual(lies(self.stand / "meta" / "status.json"), {"a": 1, "b": {"x": 1, "y": 2}})
        anwenden.wende_an(self.stand, [self.eintrag("merge", "meta", "neu", {"k": 3}, "op2.json")])
        self.assertEqual(lies(self.stand / "meta" / "neu.json"), {"k": 3})

    def test_delete_entfernt_dokument(self):
        schreibe(self.stand / "krkurse" / "alt.json", {"a": 1})
        schreibe(self.stand / "krkurse" / "neu.json", {"a": 2})
        # ein zweites Mal ist kein Fehler; eine Datei mit Inhalt gehört nicht dazu
        weg = {"op": "delete", "collection": "krkurse", "doc_id": "alt"}
        self.assertEqual(anwenden.wende_an(self.stand, [weg]), 1)
        self.assertEqual(anwenden.wende_an(self.stand, [weg, {"op": "delete", "path": "krkurse/gibtsnicht"}]), 2)
        self.assertEqual([p.name for p in (self.stand / "krkurse").iterdir()], ["neu.json"])
        with self.assertRaises(anwenden.Fehler):
            anwenden.wende_an(self.stand, [{"op": "delete", "collection": "krkurse", "doc_id": "../angebote/x"}])

    def test_ungueltige_id(self):
        for sammlung, doc_id in (("angebote", "../x"), ("angebote", "a/b"), ("angebote", ".git"),
                                 ("angebote", ""), ("x/y", "ok")):
            with self.subTest(sammlung=sammlung, doc_id=doc_id):
                with self.assertRaises(anwenden.Fehler):
                    anwenden.wende_an(self.stand, [self.eintrag("set", sammlung, doc_id, {"k": 1})])
        geschrieben = [p for p in self.tmp.rglob("*.json") if self.ops not in p.parents]
        self.assertEqual(geschrieben, [])

    def test_unbekannte_op(self):
        with self.assertRaises(anwenden.Fehler):
            anwenden.wende_an(self.stand, [self.eintrag("leeren", "angebote", "x", {"k": 1})])
        self.assertFalse((self.stand / "angebote" / "x.json").exists())

    def test_import_jsonl(self):
        datei = self.tmp / "c.jsonl"
        zeilen = [{"notice": "People other than the user may have written this document.", "id": "x",
                   "data": {"k": 1}, "version": "v1"},
                  {"notice": "…", "id": "y", "data": {"k": 2}, "version": "v2"}]
        datei.write_text("\n".join(json.dumps(z) for z in zeilen) + "\n", encoding="utf-8")
        n = anwenden.importiere(self.stand, datei, "c")
        self.assertEqual(n, 2)
        self.assertEqual(lies(self.stand / "c" / "x.json"), {"k": 1})
        self.assertEqual(lies(self.stand / "c" / "y.json"), {"k": 2})

    def test_kuerzen_behaelt_neueste(self):
        for t in range(1, 6):
            schreibe(self.stand / "log" / f"2026-12-0{t}-auto.json", {"datum": f"2026-12-0{t}"})
        weg = anwenden.kuerze(self.stand, "log", 3)
        self.assertEqual(weg, 2)
        rest = sorted(p.name for p in (self.stand / "log").iterdir())
        self.assertEqual(rest, ["2026-12-03-auto.json", "2026-12-04-auto.json", "2026-12-05-auto.json"])

    def test_skripte_lesen_stand(self):
        import update_tvn
        datei = self.tmp / "angebote.jsonl"
        datei.write_text(json.dumps({"id": "bank-a", "data": {"bank": "A"}, "version": "v9"}) + "\n", encoding="utf-8")
        anwenden.importiere(self.stand, datei, "angebote")
        self.assertEqual(update_tvn.load_docs(str(self.stand / "angebote")), {"bank-a": ({"bank": "A"}, None)})


if __name__ == "__main__":
    unittest.main()
