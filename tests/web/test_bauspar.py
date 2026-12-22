"""Bauspartarife: feste Tarifdatei (bauspar-tarife.json) und Prüfung der Tarifblätter (update_bauspar.py)."""
import argparse
import contextlib
import hashlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

REPO = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("update_bauspar", REPO / "update_bauspar.py")
ub = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ub)

BASIS = {"id": "x-1", "kasse": "Kasse", "tarif": "T1", "art": "darlehen", "ag": 1.0, "spar": 5, "gz": 0.1, "mg": 40,
         "k": None, "sz": 2.0, "eff": [2.1, 2.2], "ztb": 6.0}


def voll(t):
    return {k: v for k, v in t.items() if v is not None}


class TarifdateiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = json.loads((REPO / "bauspar-tarife.json").read_text(encoding="utf-8"))
        cls.t = {t["id"]: t for t in cls.d["tarife"]}

    def test_gueltig(self):
        self.assertEqual(len(self.t), len(self.d["tarife"]), "doppelte id")
        for i, t in self.t.items():
            self.assertEqual(voll(ub.pruefe_tarif(t)), voll(t), i)  # kein Feld fällt beim Einlesen weg
        for q in self.d["quellen"]:
            self.assertRegex(q["sha256"], r"^[0-9a-f]{64}$", q["url"])
            self.assertEqual(self.d["bekannt"][q["url"]], q["sha256"])

    def test_wuestenrot_premium_grenze(self):
        # Tarifblatt: "< 100.000 € BS: 1,50 % / 2,25 %" und "≥ 100.000 € BS: 1,25 % / 2,00 %"
        for bs, zinsen in ((99900, [1.5, 2.25]), (100000, [1.25, 2.0])):
            L = [t["sz"] for t in self.t.values()
                 if t["id"].startswith("wue-premium") and t.get("minBS", 0) <= bs <= t.get("maxBS", 10 ** 9)]
            self.assertEqual(sorted(L), zinsen, bs)

    def test_jugendbonus(self):
        # Fußnoten der Tarifblätter: BHW alle vier Darlehenstarife, Wüstenrot alle außer Spezial
        mit = {i for i, t in self.t.items() if "ugendbonus" in t.get("bonus", "")}
        self.assertLessEqual({"bhw-fi1", "bhw-fi2", "bhw-fi3", "bhw-fi4"}, mit)
        self.assertLessEqual({"wue-kompakt", "wue-komfort-a", "wue-komfort-b", "wue-premium-a1", "wue-premium-a2",
                              "wue-premium-b1", "wue-premium-b2", "wue-trend"}, mit)
        self.assertNotIn("wue-spezial", mit)

    def test_riester_nur_mit_frist(self):
        # neue Riester-Verträge gibt es nur bis Ende 2026: jede Angabe dazu läuft von selbst ab
        for i, t in self.t.items():
            if t["art"] == "riester":
                self.assertEqual(t.get("bis"), "2026-12-31", i)
            else:
                self.assertNotIn("Riester", t.get("info", ""), i)
            if t.get("riester"):
                self.assertRegex(t.get("riesterBis", ""), r"^2026-12-\d\d$", i)
        self.assertEqual({i for i, t in self.t.items() if t.get("riester")},
                         {"sh-xp", "sh-xl", "sh-xs", "wue-premium-a1", "wue-premium-a2", "wue-premium-b1", "wue-premium-b2"})

    def test_schwaebisch_hall_wahlzuteilung(self):
        # Rate und Effektivzins bei 25 % Guthaben laut Tarifblatt
        for i, rate, eff in (("sh-xp", "6,66", "2,80"), ("sh-xl", "10,08", "2,51"), ("sh-xs", "14,22", "2,13"),
                             ("sh-xe", "12", "3,13"), ("sh-xx", "12", "3,49"), ("sh-xr", "8", "4,20")):
            self.assertIn(f"ab 25 % Guthaben", self.t[i]["info"], i)
            self.assertIn(f"{rate} ‰", self.t[i]["info"], i)
            self.assertIn(f"effektiv {eff} %", self.t[i]["info"], i)


class PruefeTarifTest(unittest.TestCase):
    def test_fristen(self):
        t = ub.pruefe_tarif({**BASIS, "bis": "2026-12-31", "riester": "WP", "riesterBis": "2026-12-23"})
        self.assertEqual((t["bis"], t["riester"], t["riesterBis"]), ("2026-12-31", "WP", "2026-12-23"))
        for feld in ("bis", "riesterBis"):
            for falsch in ("31.12.2026", "2026-13-01", "bald"):
                with self.assertRaises(ValueError, msg=(feld, falsch)):
                    ub.pruefe_tarif({**BASIS, feld: falsch})


class PruefenTest(unittest.TestCase):
    A = "https://www.bausparkassen.de/wp-content/uploads/2026/04/a.pdf"
    B = "https://www.bausparkassen.de/wp-content/uploads/2027/02/b.pdf"
    PDF = {A: b"%PDF neu", B: b"%PDF b"}

    def sha(self, url):
        return hashlib.sha256(self.PDF[url]).hexdigest()

    def laufe(self, datei, meta):
        def holen(url, ziel):
            seite = "".join(f'<a href="{u}">x</a>' for u in self.PDF).encode()
            Path(ziel).write_bytes(seite if url == ub.TARIFSEITE else self.PDF[url])
        aus = io.StringIO()
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(ub, "holen", holen), \
                mock.patch.object(ub, "pdf_datum", lambda p: "2026-12-01"), \
                mock.patch.object(ub, "als_text", lambda p: "text"), contextlib.redirect_stdout(aus):
            for name, inhalt in (("tarife.json", {"tarife": [BASIS], **datei}), ("bauspar.json", meta)):
                (Path(tmp) / name).write_text(json.dumps(inhalt), encoding="utf-8")
            ub.pruefen(argparse.Namespace(tarife=f"{tmp}/tarife.json", meta=f"{tmp}/bauspar.json", ordner=f"{tmp}/pdf"))
        j = json.loads(aus.getvalue())
        return [x["url"] for x in j["geaendert"]], [x["url"] for x in j["neu"]], j

    def test_pruefsumme_der_tarifdatei_zaehlt(self):
        # Blatt geändert, Tarifdatei noch nicht nachgezogen: Hinweis
        alt = [{"name": "A", "url": self.A, "sha256": "0" * 64}]
        meta = {"quellen": alt, "bekannt": {self.A: "0" * 64, self.B: self.sha(self.B)}}
        g, n, _ = self.laufe({"quellen": alt}, meta)
        self.assertEqual((g, n), ([self.A], []))
        # Tarifdatei nachgezogen (neue Prüfsumme): die alten Angaben in meta/bauspar halten nichts mehr auf
        g, n, j = self.laufe({"quellen": [{**alt[0], "sha256": self.sha(self.A)}]}, meta)
        self.assertEqual((g, n), ([], []))
        self.assertEqual(j["quellen"][0]["sha256"], self.sha(self.A))

    def test_neues_blatt_in_der_tarifdatei_bestaetigen(self):
        q = [{"name": "A", "url": self.A, "sha256": self.sha(self.A)}]
        meta = {"quellen": q, "bekannt": {self.A: self.sha(self.A)}}
        g, n, _ = self.laufe({"quellen": q}, meta)
        self.assertEqual((g, n), ([], [self.B]))
        g, n, _ = self.laufe({"quellen": q, "bekannt": {self.B: self.sha(self.B)}}, meta)
        self.assertEqual((g, n), ([], []))


if __name__ == "__main__":
    unittest.main()
