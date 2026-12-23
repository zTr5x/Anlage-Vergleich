"""Tests für .github/workflows/seite.yml: alle zwei Stunden ein Lauf, der in der Nacht mit Prüfung, und die Bremse.

Cloudflare Pages baut im kostenlosen Tarif 500-mal im Monat; jeder veröffentlichte Lauf ist ein Bau. Ist das
aufgebraucht, bleibt die ganze Seite bis zum Monatsende stehen. Deshalb kommt ab GRENZE nur noch der Lauf in der Nacht.
"""
import os
import re
import subprocess
import tempfile
import textwrap
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ABLAUF = REPO / ".github" / "workflows" / "seite.yml"
BAUTEN = 500


class AblaufTest(unittest.TestCase):
    def setUp(self):
        self.text = ABLAUF.read_text(encoding="utf-8")
        self.plaene = re.findall(r'^\s*- cron: "([^"]+)"', self.text, re.M)

    def grenze(self):
        return int(re.search(r"^\s*GRENZE: (\d+)$", self.text, re.M).group(1))

    def stunden(self, plan):
        """Die Stunden (UTC) eines Zeitplans, der jeden Tag läuft."""
        self.assertRegex(plan, r"^\d+ \d+(-\d+/\d+)? \* \* \*$")
        std = plan.split()[1]
        von, bis, schritt = map(int, re.fullmatch(r"(\d+)-(\d+)/(\d+)", std).groups()) if "-" in std else (int(std), int(std), 1)
        return list(range(von, bis + 1, schritt))

    def test_alle_zwei_stunden(self):
        self.assertEqual(sorted(h for p in self.plaene for h in self.stunden(p)), list(range(1, 24, 2)))
        # immer zur selben Minute, aber nicht zur vollen oder halben Stunde: Dann ist GitHub überlastet und startet später
        self.assertEqual(len({p.split()[0] for p in self.plaene}), 1)
        self.assertNotIn(int(self.plaene[0].split()[0]) % 30, (0, 1, 2, 29))

    def test_nur_der_nachtlauf_prueft(self):
        # Jeder andere Zeitplan ist "alles", also mit Prüfung: Sonst prüfte niemand mehr, und keiner merkte es
        self.assertEqual(len(self.plaene), 2, self.plaene)
        nachts, tags = self.plaene
        self.assertEqual(self.stunden(nachts), [1])   # in Deutschland 2:41 oder 3:41 Uhr
        self.assertEqual(re.findall(r"github\.event\.schedule == '([^']+)' && 'takt' \|\| 'alles'", self.text), [tags])

    def schritt(self, name):
        """Bedingung eines Schritts, leer ohne Bedingung."""
        m = re.search(rf"^      - name: {re.escape(name)}\n(.*?)(?=^      - |\Z)", self.text, re.M | re.S)
        self.assertIsNotNone(m, name)
        b = re.search(r"^        if: (.+)$", m.group(1), re.M)
        return b.group(1) if b else ""

    def test_beide_holen_dasselbe(self):
        for name in ("pdftotext für Bausparen", "Daten holen"):
            self.assertEqual(self.schritt(name), "env.HOLEN != 'nichts'", name)
        self.assertEqual(self.schritt("Daten prüfen"), "env.HOLEN == 'alles'")
        for name in ("Datenstand vom Zweig seite holen", "Tests", "Seite bauen", "Veröffentlichen"):
            self.assertEqual(self.schritt(name), "", name)
        self.assertNotIn("--teile", self.text)

    def test_laeufe_passen_in_den_monat(self):
        je_tag = sum(len(self.stunden(p)) for p in self.plaene)
        self.assertLessEqual(je_tag * 31 + 40, self.grenze(), "zu wenig Platz für neue Fassungen der Seite")
        self.assertLessEqual(self.grenze() + 31 + 40, BAUTEN, "nach der Pause muss noch Platz für Nachtläufe und neue Fassungen sein")

    def test_nur_nachts_eine_mail(self):
        # sonst schickt GitHub bei jeder kurzen Störung einer Quelle eine E-Mail
        self.assertIn("continue-on-error: ${{ needs.start.outputs.holen == 'takt' }}", self.text)

    # ---------- das Skript im ersten Job, mit einem Stellvertreter für gh ----------

    def art(self, holen, gh):
        m = re.search(r"id: art\n.*?\n( +)run: \|\n(.*?)(?=\n\S|\n {2}\S|\Z)", self.text, re.S)
        skript = textwrap.dedent(m.group(2))
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            (tmp / "gh").write_text("#!/bin/sh\necho \"$@\" >> \"$GH_AUFRUFE\"\n" + gh + "\n", encoding="utf-8")
            (tmp / "gh").chmod(0o755)
            for name in ("aus", "bericht", "aufrufe"):
                (tmp / name).write_text("", encoding="utf-8")
            env = {**os.environ, "PATH": f"{tmp}:{os.environ['PATH']}", "HOLEN": holen, "GRENZE": str(self.grenze()), "GH_AUFRUFE": str(tmp / "aufrufe"),
                   "GITHUB_REPOSITORY": "a/b", "GITHUB_OUTPUT": str(tmp / "aus"), "GITHUB_STEP_SUMMARY": str(tmp / "bericht")}
            r = subprocess.run(["bash", "-e", "-c", skript], capture_output=True, text=True, timeout=30, env=env)
            self.assertEqual(r.returncode, 0, r.stderr)
            return (tmp / "aus").read_text(encoding="utf-8").strip(), (tmp / "aufrufe").read_text(encoding="utf-8")

    def test_takt_solange_platz_ist(self):
        aus, aufrufe = self.art("takt", f"echo {self.grenze() - 1}")
        self.assertEqual(aus, "holen=takt")
        self.assertRegex(aufrufe, r"repos/a/b/actions/workflows/seite\.yml/runs\?\S*created=%3E%3D\d{4}-\d\d-01")
        self.assertIn("status=success", aufrufe)

    def test_takt_pausiert_an_der_grenze(self):
        self.assertEqual(self.art("takt", f"echo {self.grenze()}")[0], "holen=aus")

    def test_ohne_zaehlung_laeuft_der_takt(self):
        self.assertEqual(self.art("takt", "echo kaputt >&2; exit 1")[0], "holen=takt")

    def test_andere_laeufe_zaehlen_nicht(self):
        for holen in ("alles", "nichts"):
            aus, aufrufe = self.art(holen, "echo 9999")
            self.assertEqual((aus, aufrufe), (f"holen={holen}", ""))


if __name__ == "__main__":
    unittest.main()
