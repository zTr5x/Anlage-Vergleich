"""Tests für .github/workflows/seite.yml: Zeitpläne, Art des Laufs und die Bremse für die Kurse tagsüber.

Cloudflare Pages baut im kostenlosen Tarif 500-mal im Monat; jeder veröffentlichte Lauf ist ein Bau. Ist das
aufgebraucht, bleibt die ganze Seite bis zum Monatsende stehen. Deshalb pausieren die Kurse rechtzeitig.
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

    def test_nur_der_plan_fuer_tagsueber_holt_kurse(self):
        # Jeder andere Zeitplan holt alles: Sonst liefe nachts nur noch der kurze Lauf ohne Prüfung, und niemand merkte es
        self.assertEqual(len(self.plaene), 2, self.plaene)
        nachts, tags = self.plaene
        self.assertNotEqual(nachts, tags)
        self.assertEqual(re.findall(r"github\.event\.schedule == '([^']+)' && 'kurse' \|\| 'alles'", self.text), [tags])

    def test_laeufe_passen_in_den_monat(self):
        je_tag = 0
        for plan in self.plaene:
            self.assertRegex(plan, r"^\d+ \d+(,\d+)* \* \* \*$")
            je_tag += len(plan.split()[1].split(","))
        self.assertLessEqual(je_tag * 31 + 50, self.grenze(), "zu wenig Platz für neue Fassungen der Seite")
        self.assertLessEqual(self.grenze() + 31 + 50, BAUTEN, "nach der Pause muss noch Platz für Nachtläufe und neue Fassungen sein")

    def test_kurslauf_macht_den_ablauf_nie_rot(self):
        # sonst schickt GitHub bei jeder kurzen Störung der Quelle eine E-Mail
        self.assertIn("continue-on-error: ${{ needs.start.outputs.holen == 'kurse' }}", self.text)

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

    def test_kurse_solange_platz_ist(self):
        aus, aufrufe = self.art("kurse", f"echo {self.grenze() - 1}")
        self.assertEqual(aus, "holen=kurse")
        self.assertRegex(aufrufe, r"repos/a/b/actions/workflows/seite\.yml/runs\?\S*created=%3E%3D\d{4}-\d\d-01")
        self.assertIn("status=success", aufrufe)

    def test_kurse_pausieren_an_der_grenze(self):
        self.assertEqual(self.art("kurse", f"echo {self.grenze()}")[0], "holen=aus")

    def test_ohne_zaehlung_laufen_die_kurse(self):
        self.assertEqual(self.art("kurse", "echo kaputt >&2; exit 1")[0], "holen=kurse")

    def test_andere_laeufe_zaehlen_nicht(self):
        for holen in ("alles", "nichts"):
            aus, aufrufe = self.art(holen, "echo 9999")
            self.assertEqual((aus, aufrufe), (f"holen={holen}", ""))


if __name__ == "__main__":
    unittest.main()
