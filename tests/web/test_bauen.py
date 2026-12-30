"""Tests für web/bauen.py: aus den Seitendateien und dem Datenstand den Ordner für Cloudflare Pages bauen."""
import base64
import hashlib
import json
import re
import shutil
import sys
import tempfile
import unittest
from html import escape
from pathlib import Path
from urllib.parse import quote

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "web"))

import bauen  # noqa: E402

STAND = REPO / "tests" / "web" / "fixture" / "stand"
INLINE = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)


def sha(text: str) -> str:
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode() + "'"


AVD = ["allianz", "axa", "ergo", "flatex", "fnz", "huk-coburg", "olb", "ruv", "volkswohl-bund", "wuerttembergische", "zurich"]


class BauenTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._tmp = tempfile.TemporaryDirectory()
        cls.aus = Path(cls._tmp.name) / "public"
        cls.ergebnis = bauen.baue(STAND, cls.aus)
        cls.index = (cls.aus / "index.html").read_text(encoding="utf-8")

    @classmethod
    def tearDownClass(cls):
        cls._tmp.cleanup()

    def test_seitendateien(self):
        for name in bauen.SEITE:
            self.assertTrue((self.aus / name).is_file(), name)
        self.assertTrue(any((self.aus / "logos").glob("*.webp")))
        self.assertTrue((self.aus / "karte" / "welt.json").is_file())
        # daten.js (Daten-Anschluss) und eine eigene 404-Seite: ohne 404.html liefert Cloudflare Pages
        # für fehlende Dateien die Startseite mit Status 200 aus, dann wäre eine fehlende Sammlung kein „leer“
        self.assertIn("window.claude", (self.aus / "daten.js").read_text(encoding="utf-8"))
        self.assertIn("<title>", (self.aus / "404.html").read_text(encoding="utf-8"))
        # Impressum und Datenschutz holen die Angaben des Betreibers mit recht.js
        for seite in ("impressum.html", "datenschutz.html"):
            self.assertRegex((self.aus / seite).read_text(encoding="utf-8"), r'<script src="/recht\.js\?v=[0-9a-f]{10}"></script>', seite)
        self.assertIn("/api/einstellungen", (self.aus / "recht.js").read_text(encoding="utf-8"))
        for weg in ("update_tvn.py", "tests", "docs", "build_data.py", "stand"):
            self.assertFalse((self.aus / weg).exists(), weg)

    def test_schrift(self):
        # Inter liegt auf der eigenen Seite: Datei, Lizenz und Schrift-CSS
        s = self.aus / "schrift"
        self.assertEqual((s / "InterVariable.woff2").read_bytes()[:4], b"wOF2")
        css = (s / "inter.css").read_text(encoding="utf-8")
        self.assertIn("/schrift/InterVariable.woff2", css)
        self.assertRegex(css, r"font-weight:\s*100 900")
        self.assertIn("SIL OPEN FONT LICENSE", (s / "OFL.txt").read_text(encoding="utf-8").upper())

    def test_logo_lizenzen(self):
        # Firmenlogos: Lizenztexte liegen bei, Fußzeile und Impressum verweisen darauf (Nvidia: Apache-Lizenz, Zeichnungen: MIT)
        # Die Firmenlogos stehen zu je sechs in einer CSS-Datei; einzelne Dateien fa-*.webp gibt es nicht mehr
        pakete = [p.read_text(encoding="utf-8") for p in (self.aus / "logos").glob("firmen-*.css")]
        firmen = re.findall(r"^\.(fa-[a-z0-9]+)\{background-image:url\(data:image/webp;base64,", "\n".join(pakete), re.M)
        self.assertGreaterEqual(len(firmen), 1100)
        self.assertEqual(len(firmen), len(set(firmen)))
        self.assertEqual(list((self.aus / "logos").glob("fa-*")), [])
        text = (self.aus / "logos" / "LIZENZEN.txt").read_text(encoding="utf-8")
        for wort in ("Apache License", "MIT License", "thesvg.org", "Leonel Ngoya", "fa-nvidia"):
            self.assertIn(wort, text)
        self.assertIn("Apache-Lizenz 2.0", self.index)
        self.assertIn('href="/logos/LIZENZEN.txt"', self.index)
        self.assertIn('href="/logos/LIZENZEN.txt"', (self.aus / "impressum.html").read_text(encoding="utf-8"))
        # jedes Logo steht mit Quelle in der Liste, und nichts darüber hinaus; dazu, ob sie das ganze Logo zeigt und woher die Bilddatei stammt
        quellen = (REPO / "docs" / "logos-quellen.md").read_text(encoding="utf-8")
        liste = re.findall(r"^\| (fa-[a-z0-9]+) \| [^|]+ \| (ganzes Logo|Teil oder andere Anordnung) \| (Commons|Paket) \| [^|]+ \| (?:gemeinfrei|CC0|Apache License 2\.0|CC BY-SA 4\.0, [^|]+) \|$", quellen, re.M)
        self.assertEqual(sorted(d for d, _, _ in liste), sorted(firmen))
        self.assertEqual({z for _, z, _ in liste}, {"ganzes Logo", "Teil oder andere Anordnung"})
        self.assertEqual({q for _, _, q in liste}, {"Commons", "Paket"})   # direkt von Wikimedia oder als Zeichnung aus einem npm-Paket
        self.assertIn("Seitenverhältnis", quellen)       # so wurde verglichen
        self.assertNotIn("fa-hpe", firmen)          # allein nur ein leerer Rahmen, sieht aus wie ein fehlendes Bild
        # Logos unter CC BY-SA: Der Name des Urhebers, der Titel mit Link zur Datei, die Lizenz und die Änderung stehen im Fuß der Seite und bei den Lizenztexten
        genannt = re.findall(r"^\| fa-[a-z0-9]+ \| ([^|]+) \| [^|]+ \| Commons \| ([^|]+) \| CC BY-SA 4\.0, ([^|]+) \|$", quellen, re.M)
        self.assertGreaterEqual(len(genannt), 5)
        fuss = re.search(r"<h2>Firmenlogos</h2>.*?</div>", self.index, re.S)[0]
        self.assertIn('href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"', fuss)
        self.assertIn("zugeschnitten und verkleinert", fuss)
        self.assertIn("https://creativecommons.org/licenses/by-sa/4.0/legalcode", text)
        for wer, datei, urheber in genannt:
            with self.subTest(datei):
                seite = "https://commons.wikimedia.org/wiki/File:" + quote(datei.replace(" ", "_"), safe="()")
                self.assertIn(f'<a href="{seite}"', fuss)
                self.assertIn(escape(wer, quote=False), fuss)
                self.assertIn(escape(urheber, quote=False), fuss)
                self.assertIn(f"{datei}, {urheber}", text)
                self.assertIn(seite, text)
        # Logos der Bausparkassen: einzelne Dateien, jede mit Quelle, und jede wird auf der Seite gebraucht
        kassen = sorted(p.stem for p in (self.aus / "logos").glob("bsv-*"))
        self.assertEqual(sorted(re.findall(r"^\| (bsv-[a-z-]+) \| [^|]+ \| (?:ganzes Logo|ohne Zusatzzeile|nur das Zeichen) \| Commons \| [^|]+ \| gemeinfrei \|$", quellen, re.M)), kassen)
        self.assertEqual(kassen, ["bsv-bhw", "bsv-debeka", "bsv-lbs", "bsv-schwaebisch-hall", "bsv-signal-iduna", "bsv-wuestenrot"])
        self.assertIn("bsv-*.webp", text)
        # Logos der Banken ohne Tagesgeld-Angebot: ebenso, und jede Datei wird in index.html gebraucht (LOGO_NAME, LOGO_GRUPPE)
        banken = sorted(p.stem for p in (self.aus / "logos").glob("bank-*") if p.stem != "bank-im-bistum-essen")
        self.assertEqual(sorted(re.findall(r"^\| (bank-[a-z-]+) \| [^|]+ \| (?:ganzes Logo|ohne Zusatzzeile|nur das Zeichen) \| Commons \| [^|]+ \| gemeinfrei \|$", quellen, re.M)), banken)
        self.assertEqual(len(banken), 14)
        self.assertEqual(sorted(set(re.findall(r"'(bank-[a-z-]+)'", re.search(r"const LOGO_NAME.*?function logoHtml", self.index, re.S)[0]))), banken)
        self.assertIn("bank-*.webp", text)
        for d in banken:
            b = (REPO / "logos" / (d + ".webp")).read_bytes()
            self.assertEqual((b[:4], b[8:12]), (b"RIFF", b"WEBP"), d)
            self.assertLess(len(b), 16000, d)
        # Logos der Anbieter von Altersvorsorgedepots: ebenso, und jede Datei steht bei einem Anbieter in vorsorge-fest.json
        avd = sorted(p.stem for p in (self.aus / "logos").glob("avd-*"))
        self.assertEqual(sorted(re.findall(r"^\| (avd-[a-z-]+) \| [^|]+ \| (?:ganzes Logo|ohne Zusatzzeile|nur der Schriftzug von flatex) \| Commons \| [^|]+ \| gemeinfrei \|$", quellen, re.M)), avd)
        self.assertEqual(avd, sorted("avd-" + x for x in AVD))
        fest = json.loads((REPO / "vorsorge-fest.json").read_text(encoding="utf-8"))["anbieter"]
        self.assertEqual(sorted(x["logo"] for x in fest.values() if x.get("logo", "").startswith("avd-")), avd)
        self.assertIn("avd-*.webp", text)
        for d in avd:
            b = (REPO / "logos" / (d + ".webp")).read_bytes()
            self.assertEqual((b[:4], b[8:12]), (b"RIFF", b"WEBP"), d)
            self.assertLess(len(b), 16000, d)

    def test_manifest_deckt_skripte(self):
        quelle = (REPO / "index.html").read_text(encoding="utf-8")
        for src in re.findall(r'<script[^>]*\bsrc="([^"]+)"', quelle):
            if src != "claude-daten.js":   # nur im Artifact, siehe test_ohne_daten_dateien_der_claude_version
                self.assertIn(src, bauen.SEITE)

    def test_index_umgebaut(self):
        self.assertIn('<html lang="de" data-ort="web" data-logos="', self.index)
        kopf = self.index[:self.index.index("</head>")]
        self.assertRegex(kopf, r'<script src="/daten\.js\?v=[0-9a-f]{10}"></script>')
        self.assertIn("/schrift/inter.css", kopf)
        self.assertNotIn("fonts.googleapis", self.index)
        self.assertNotIn("fonts.gstatic", self.index)

    def test_adressen_mit_version(self):
        # Cloudflare lässt Browser Skripte und CSS bis zu vier Stunden behalten, die Seite selbst nicht. Ohne Version in der
        # Adresse läuft nach einem Update die neue Seite mit alten Skripten (so fehlten der Rente Bild und Übergang).
        gesehen = 0
        for seite in sorted(self.aus.rglob("*.html")):
            html = seite.read_text(encoding="utf-8")
            for adresse in re.findall(r'<(?:script|link)[^>]*\b(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"', html):
                pfad, _, version = adresse.partition("?v=")
                datei = self.aus / pfad.lstrip("/") if pfad.startswith("/") else seite.parent / pfad
                self.assertEqual(version, hashlib.sha256(datei.read_bytes()).hexdigest()[:10], f"{seite.name}: {adresse}")
                gesehen += 1
        self.assertGreater(gesehen, 30)
        # Die Pakete mit den Firmenlogos holt firmen.js erst bei Bedarf: Ihre gemeinsame Version steht am <html>
        summe = hashlib.sha256()
        for p in sorted((self.aus / "logos").glob("*.css")):
            summe.update(p.read_bytes())
        self.assertIn(f'<html lang="de" data-ort="web" data-logos="{summe.hexdigest()[:10]}">', self.index)

    def test_wie_oft_neue_daten_kommen(self):
        # Der Takt steht an einer Stelle, im Fuß, und nur auf der öffentlichen Seite: Im Artifact gilt er nicht
        self.assertEqual(self.index.count("alle zwei Stunden"), 1)
        self.assertRegex(self.index, r'<p class="nur-web fussweb">[^<]*etwa alle zwei Stunden[^<]*<span id="datenstand"></span></p>')
        self.assertIn("alle zwei Stunden", (self.aus / "impressum.html").read_text(encoding="utf-8"))
        # Nirgends steht mehr der alte Takt
        for name in bauen.SEITE + ["impressum.html", "datenschutz.html", "daten.js", "admin/admin.js", "admin/index.html"]:
            text = (self.aus / name).read_text(encoding="utf-8")
            m = re.search(r".{0,60}(jeden Abend|am Abend|jede Nacht|täglich aktualisiert|Nachtlauf|tagsüber).{0,40}", text, re.I)
            self.assertIsNone(m, f"{name}: {m and m.group(0)}")

    def test_ohne_daten_dateien_der_claude_version(self):
        # claude-daten.js gehört nur ins Artifact: Die öffentliche Seite hat ihre eigenen Dateien (web/daten.js)
        self.assertIn('<script src="claude-daten.js"></script>', (REPO / "index.html").read_text(encoding="utf-8"))
        self.assertNotIn("claude-daten", self.index)
        self.assertNotIn("claude:daten", self.index)
        self.assertFalse((self.aus / "claude-daten.js").exists())

    def test_fehlende_marke(self):
        with tempfile.TemporaryDirectory() as t:
            quelle = Path(t) / "quelle"
            quelle.mkdir()
            for name in bauen.SEITE:
                shutil.copy2(REPO / name, quelle / name)
            for d in ("logos", "karte", "web"):
                shutil.copytree(REPO / d, quelle / d, ignore=shutil.ignore_patterns("__pycache__"))
            idx = quelle / "index.html"
            ganz = idx.read_text(encoding="utf-8")
            for marke in ("<!--web:kopf-->", "<!--claude:daten-->", "<!--/claude:daten-->"):
                with self.subTest(marke):
                    self.assertEqual(ganz.count(marke), 1)
                    idx.write_text(ganz.replace(marke, ""), encoding="utf-8")
                    with self.assertRaises(bauen.BauFehler):
                        bauen.baue(STAND, Path(t) / "public", quelle)

    def test_daten(self):
        n = len(list((STAND / "angebote").glob("*.json")))
        buendel = json.loads((self.aus / "daten" / "angebote.json").read_text(encoding="utf-8"))
        self.assertEqual(len(buendel["docs"]), n)
        self.assertEqual([d["id"] for d in buendel["docs"]], sorted(d["id"] for d in buendel["docs"]))
        self.assertFalse((self.aus / "daten" / "kurse.json").exists())
        isin = next((STAND / "kurse").glob("*.json")).stem
        self.assertTrue((self.aus / "daten" / "kurse" / f"{isin}.json").is_file())
        # auch die Angebote für die Altersvorsorge sind dabei
        vorsorge = json.loads((self.aus / "daten" / "vorsorge.json").read_text(encoding="utf-8"))["docs"]
        self.assertEqual([d["id"] for d in vorsorge], ["liste"])
        # und die Versicherungen
        vers = json.loads((self.aus / "daten" / "versicherung.json").read_text(encoding="utf-8"))["docs"]
        self.assertEqual([d["id"] for d in vers], ["liste"])
        # und die Zahlen für den Inflationsrechner, einzeln und im Bündel
        zahlen = json.loads((REPO / "tests" / "web" / "fixture" / "stand" / "inflation" / "zahlen.json").read_text(encoding="utf-8"))
        self.assertEqual(json.loads((self.aus / "daten" / "inflation" / "zahlen.json").read_text(encoding="utf-8")), zahlen)
        einzeln = json.loads((self.aus / "daten" / "meta" / "status.json").read_text(encoding="utf-8"))
        self.assertEqual(einzeln, json.loads((STAND / "meta" / "status.json").read_text(encoding="utf-8")))
        self.assertEqual([p for p in (self.aus / "daten").rglob("*") if "marktnews" in p.name], [])

    def test_csp(self):
        regeln = (self.aus / "_headers").read_text(encoding="utf-8")
        skripte = INLINE.findall(self.index)
        self.assertGreaterEqual(len(skripte), 4)
        for body in skripte:
            self.assertIn(sha(body), regeln)
        script_src = re.search(r"script-src ([^;]+);", regeln).group(1)
        self.assertNotIn("unsafe-inline", script_src)
        self.assertNotIn("{SKRIPT_HASHES}", regeln)

    def test_bericht_und_version(self):
        self.assertEqual(json.loads((self.aus / "admin" / "bericht.json").read_text(encoding="utf-8")),
                         json.loads((STAND / "bericht.json").read_text(encoding="utf-8")))
        version = json.loads((self.aus / "version.json").read_text(encoding="utf-8"))
        self.assertRegex(version["gebaut"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$")
        self.assertEqual(version["daten"], "2026-12-21T03:41:00+01:00")   # der letzte Lauf laut bericht.json der Fixture
        self.assertTrue((self.aus / "robots.txt").is_file())

    def test_ziel_geschuetzt(self):
        with self.assertRaises(bauen.BauFehler):
            bauen.baue(STAND, REPO)
        with tempfile.TemporaryDirectory() as t:
            ziel = Path(t) / "ziel"
            (ziel / ".git").mkdir(parents=True)
            with self.assertRaises(bauen.BauFehler):
                bauen.baue(STAND, ziel)
            self.assertTrue((ziel / ".git").is_dir())


if __name__ == "__main__":
    unittest.main()
