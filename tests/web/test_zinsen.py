"""Tests für update_tvn.py und update_biallo.py: Was wird bei zwölf Läufen am Tag wirklich abgerufen?"""
import contextlib
import io
import json
import signal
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


class SatzwechselTest(unittest.TestCase):
    """Einige Angebote sind von Hand gepflegt, weil die Quelle ihre Bedingungen nur lückenhaft zeigt. Hat sich dort nichts geändert
    außer Zinssätzen, die auch bei uns stehen, übernimmt sie der Lauf selbst. Alles andere bleibt ein Hinweis zum Prüfen."""
    HEUTE = "2026-12-23"

    def setUp(self):
        self._echt = tvn.get, tvn.time.sleep
        tvn.time.sleep = lambda s: None

    def tearDown(self):
        tvn.get, tvn.time.sleep = self._echt

    @staticmethod
    def box(n, name, slug, stufen, grenzen):
        zeilen = "".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in stufen)
        return (f'<div class="produkt" id="box{n}"><a href="/tagesgeldvergleich/{slug}.html" title="mehr Details und Test des {name}">Test</a>'
                f'<div class="invisible-fields"><dl><h4>Zinsen p.a.</h4>{zeilen}</dl><dl><dt>minimal:</dt><dd>{grenzen[0]}</dd>'
                f"<dt>maximal:</dt><dd>{grenzen[1]}</dd></dl></div></div>")

    @staticmethod
    def seite(bloecke, fuer, grenzen):
        t = "".join("<tr><th>Anlagesumme</th><th>Zinssatz</th><th>Zinsgarantie</th></tr>"
                    + "".join("<tr>" + "".join(f"<td>{z}</td>" for z in zeile) + "</tr>" for zeile in b) for b in bloecke)
        return (f"<table>{t}<tr><td>Für wen gilt der Zins?</td><td>{fuer}</td></tr><tr><td>Mindesteinlage</td><td>{grenzen[0]}</td></tr>"
                f"<tr><td>Maximaleinlage</td><td>{grenzen[1]}</td></tr></table>")

    def lauf(self, angebot, liste, produktseite):
        """Ein Lauf mit diesem Angebot -> (gespeichertes Angebot oder None, Hinweise, Nachrichten im Verlauf)."""
        def get(url):
            if url == tvn.LISTE:
                return liste
            if url == tvn.LISTE + "bank-x-tagesgeld.html":
                return produktseite
            raise RuntimeError("im Test nicht da")
        tvn.get = get
        d = {"id": "bank-x", "bank": "Bank X", "produkt": "Tagesgeld", "typ": "Direktbank", "aktiv": True, "aktion": None, "min": 0,
             "max": None, "tags": [], "stand": "2026-12-18", "bedingungen": "", "neukunde": None, "stufenart": "teil", **angebot}
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "bank-x.json").write_text(json.dumps(d), encoding="utf-8")
            aus, argv = io.StringIO(), sys.argv
            sys.argv = ["update_tvn.py", "plan", "--angebote", tmp, "--heute", self.HEUTE]
            try:
                with contextlib.redirect_stdout(aus):
                    tvn.main()
            finally:
                sys.argv = argv
        j = json.loads(aus.getvalue())
        op = [o["data"] for o in j["ops"] if o["path"] == "angebote/bank-x"]
        return (op[0] if op else None), j["pruefen"], [e["text"] for e in j["log"] if e["id"] == "bank-x"]

    def aus_liste(self, alt, neu, angebot, grenzen=("0,00 Euro", "unbegrenzt")):
        """Das Angebot steht in der Vergleichsliste; alt galt, als es zuletzt von Hand geprüft wurde."""
        src = {"manuell": True, "tvn_name": "Bank X Tagesgeld", "tvn_slug": "bank-x-tagesgeld",
               "fp": tvn.fp({"tiers": alt, "minimal": grenzen[0], "maximal": grenzen[1]})}
        andere = [self.box(n, f"Bank {n} Tagesgeld", f"bank-{n}-tagesgeld", [["unbegrenzt :", "1,00 %"]], grenzen) for n in range(60)]
        d, hinweise, log = self.lauf({**angebot, "src": src}, "".join(andere) + self.box(99, src["tvn_name"], src["tvn_slug"], neu, grenzen), None)
        if d:
            self.assertEqual(d["src"], {**src, "fp": tvn.fp({"tiers": neu, "minimal": grenzen[0], "maximal": grenzen[1]})})
        return d, hinweise, log

    def aus_seite(self, alt, neu, angebot, fuer="Für alle.", grenzen=("1,00 Euro", "100.000 Euro")):
        """Das Angebot fehlt in der Vergleichsliste, seine Produktseite wird beobachtet."""
        src = {"manuell": True, "tvn_slug": "bank-x-tagesgeld", "pfp": tvn.pfp(tvn.parse_prod(self.seite(alt, fuer, grenzen)))}
        html = self.seite(neu, fuer, grenzen)
        d, hinweise, log = self.lauf({**angebot, "src": src}, "", html)
        if d:
            self.assertEqual(d["src"], {**src, "pfp": tvn.pfp(tvn.parse_prod(html))})
        return d, hinweise, log

    def test_liste(self):
        d, hinweise, log = self.aus_liste([["unbegrenzt :", "2,71 %"]], [["unbegrenzt :", "2,76 %"]], {"stufen": [[None, 2.71]]})
        self.assertEqual((d["stufen"], d["stand"], hinweise, log), ([[None, 2.76]], self.HEUTE, [], ["Dauerzins 2,71 % → 2,76 %"]))

    def test_produktseite(self):
        zeile = lambda z: [["ab 1,00 Euro bis 100.000 Euro", z + " % p.a.", "-", "-"]]  # noqa: E731
        d, hinweise, log = self.aus_seite([zeile("2,43"), zeile("2,11")], [zeile("2,68"), zeile("2,11")], {"stufen": [[100000, 2.43]], "max": 100000})
        self.assertEqual((d["stufen"], d["stand"], hinweise, log), ([[100000, 2.68]], self.HEUTE, [], ["Dauerzins 2,43 % → 2,68 %"]))

    def test_mehrere_saetze_samt_text(self):
        # Der neue Satz der einen Stufe ist der alte der nächsten: Jede Zahl darf nur einmal wandern
        seite = lambda a, b, c: [[["ab 100,00 Euro", a + " % p.a.", "0-6 Monate", b + "% p.a."],  # noqa: E731
                                  ["ab 100,00 Euro", b + " % p.a.", "6-12 Monate", c + " % p.a. (variabel)"]], [["ab 100,00 Euro", c + " % p.a.", "-", "-"]]]
        d, hinweise, log = self.aus_seite(seite("2,30", "2,00", "1,50"), seite("2,00", "1,50", "1,25"), {
            "aktion": {"zins": 2.3, "monate": 6, "max": None, "bis": None, "fuer": "Neukunden", "folge": {"monate": 6, "zins": 2}}, "stufen": [[None, 1.5]], "min": 100,
            "bedingungen": "Monat 1–6: 2,30 %, Monat 7–12: 2,00 %, danach 1,50 %. Mindestanlage 100 €."})
        self.assertEqual((d["aktion"]["zins"], d["aktion"]["folge"], d["stufen"]), (2.0, {"monate": 6, "zins": 1.5}, [[None, 1.25]]))
        self.assertEqual(d["bedingungen"], "Monat 1–6: 2,00 %, Monat 7–12: 1,50 %, danach 1,25 %. Mindestanlage 100 €.")
        self.assertEqual((hinweise, log), ([], ["Aktionszins 2,30 % → 2,00 %; Dauerzins 1,50 % → 1,25 %"]))

    def test_zins_ueber_der_grenze(self):
        liste = lambda rest, danach: [["bis 10.000,00 Euro (für 2 Monate) :", "6,00 %"], ["unbegrenzt :", danach], ["unbegrenzt (für 2 Monate) :", rest]]  # noqa: E731
        for rest, danach, rest_neu, danach_neu in ((2.85, 2.85, 2.6, 2.6), (3, 2.85, 2.7, 2.85)):
            with self.subTest(rest):
                d, hinweise, _ = self.aus_liste(liste(tvn.pz(rest), tvn.pz(danach)), liste(tvn.pz(rest_neu), tvn.pz(danach_neu)), {
                    "aktion": {"zins": 6, "max": 10000, "monate": 2, "bis": None, "fuer": "Neukunden", "rest": rest}, "stufen": [[None, danach]]})
                self.assertEqual((d["aktion"]["zins"], d["aktion"]["rest"], d["stufen"], hinweise), (6, rest_neu, [[None, danach_neu]], []))

    def test_ohne_handpflege_gilt_die_liste(self):
        # die meisten Angebote: Aktion, Grenzen und Sätze kommen ganz aus der Liste
        alt = [["unbegrenzt :", "2,71 %"]]
        neu = [["bis 50.000,00 Euro (für 3 Monate) :", "3,00 %"], ["unbegrenzt :", "2,00 %"]]
        grenzen = ("0,00 Euro", "unbegrenzt")
        src = {"manuell": False, "tvn_name": "Bank X Tagesgeld", "tvn_slug": "bank-x-tagesgeld", "fp": tvn.fp({"tiers": alt, "minimal": grenzen[0], "maximal": grenzen[1]})}
        liste = "".join(self.box(n, f"Bank {n} Tagesgeld", f"bank-{n}-tagesgeld", alt, grenzen) for n in range(60))
        d, hinweise, log = self.lauf({"stufen": [[None, 2.71]], "src": src}, liste + self.box(99, src["tvn_name"], src["tvn_slug"], neu, grenzen), None)
        self.assertEqual((d["aktion"], d["stufen"]), ({"zins": 3.0, "max": 50000.0, "monate": 3, "bis": None, "fuer": "Neukunden"}, [[None, 2.0]]))
        self.assertEqual((hinweise, log), ([], ["neue Aktion: 3,00 % für 3 Monate bis 50.000 €; Dauerzins 2,71 % → 2,00 %"]))

    def test_staffel_im_text(self):
        liste = lambda unten, oben: [["unbegrenzt (für 12 Monate) :", "2,50 %"], ["unbegrenzt :", oben], ["bis 25.000,00 Euro :", "0,60 %"],  # noqa: E731
                                     ["bis 10.000,00 Euro :", unten]]
        d, hinweise, log = self.aus_liste(liste("0,05 %", "1,00 %"), liste("0,15 %", "1,10 %"), {
            "aktion": {"zins": 2.5, "monate": 12, "max": None, "bis": None, "fuer": "Neukunden"}, "stufen": [[10000, 0.05], [25000, 0.6], [None, 1]],
            "bedingungen": "Neukunden 2,50 % für 12 Monate, Bestandskunden gestaffelt 0,05–1,00 % je nach Guthaben ab 1,00 €."})
        self.assertEqual((d["stufen"], hinweise, log), ([[10000, 0.15], [25000, 0.6], [None, 1.1]], [], ["Dauerzins 0,05 % → 0,15 %"]))
        self.assertEqual(d["bedingungen"], "Neukunden 2,50 % für 12 Monate, Bestandskunden gestaffelt 0,15–1,10 % je nach Guthaben ab 1,00 €.")

    def test_quelle_zieht_nach(self):
        # Bei uns steht der neue Satz schon: nichts zu ändern und nichts zu prüfen
        liste = lambda z: [["bis 20.000,00 Euro (für 2 Monate) :", "5,00 %"], ["unbegrenzt :", z], ["unbegrenzt (für 2 Monate) :", z]]  # noqa: E731
        angebot = {"aktion": {"zins": 5, "max": 20000, "monate": None, "bis": "2027-02-01", "fuer": "Neukunden"}, "stufen": [[None, 2.75]]}
        d, hinweise, log = self.aus_liste(liste("2,50 %"), liste("2,75 %"), angebot)
        self.assertEqual((d["aktion"], d["stufen"], d["stand"], hinweise, log), (angebot["aktion"], [[None, 2.75]], "2026-12-18", [], []))

    def test_viele_saetze_halten_den_lauf_nicht_auf(self):
        # zwölf Zinssätze an der Quelle, sechs bei uns: Alle Möglichkeiten durchzuprobieren, dauerte Stunden
        saetze = [round(0.1 + n / 10, 2) for n in range(12)]
        seite = [[["ab 1,00 Euro", f"{tvn.pz(z)} p.a.", "-", "-"] for z in saetze]]
        angebot = {"stufen": [[1000 * n, z] for n, z in enumerate(saetze[:5], 1)] + [[None, saetze[5]]]}

        def zu_lang(*_):
            raise TimeoutError("rechnet zu lange")
        vorher = signal.signal(signal.SIGALRM, zu_lang)
        signal.alarm(15)
        try:
            d, hinweise, _ = self.aus_seite([[["ab 1,00 Euro", "etwas ganz anderes", "-", "-"]]], seite, angebot)
        finally:
            signal.alarm(0)
            signal.signal(signal.SIGALRM, vorher)
        self.assertEqual((d, [h["id"] for h in hinweise]), (None, ["bank-x"]))

    def test_bleibt_ein_hinweis(self):
        aktion = lambda **k: {"zins": 4, "max": 25000, "monate": 4, "bis": None, "fuer": "Neukunden", **k}  # noqa: E731
        neukunden = "bis 25.000,00 Euro (für 4 Monate) :"
        flach = lambda z: [["ab 1,00 Euro", z + " % p.a.", "-", "-"]]  # noqa: E731
        for name, wie, alt, neu, angebot in (
                ("neue Grenze", self.aus_liste, [["unbegrenzt :", "2,71 %"]], [["bis 50.000,00 Euro :", "2,76 %"]], {"stufen": [[None, 2.71]]}),
                ("Satz, der hier nicht steht", self.aus_liste, [[neukunden, "4,00 %"], ["bis 25.000,00 Euro :", "2,50 %"]],
                 [[neukunden, "4,00 %"], ["bis 25.000,00 Euro :", "2,40 %"]], {"aktion": aktion(), "stufen": [[25000, 2.7]]}),
                ("galt für alle, jetzt nur für Neukunden", self.aus_seite, [flach("2,75"), flach("2,75")], [flach("2,90"), flach("2,75")], {"stufen": [[None, 2.75]]}),
                ("ein Satz teilt sich", self.aus_seite, [flach("2,75"), flach("2,75")], [flach("2,90"), flach("2,60")], {"stufen": [[None, 2.75]]}),
                ("Aktion mit eigenem Ende", self.aus_liste, [[neukunden, "4,00 %"]], [[neukunden, "3,50 %"]], {"aktion": aktion(bis="2027-02-01"), "stufen": [[None, 1]]}),
                ("Aktion mit eigenem Beginn", self.aus_liste, [[neukunden, "4,00 %"]], [[neukunden, "3,50 %"]], {"aktion": aktion(start="2027-01-01"), "stufen": [[None, 1]]}),
                ("Aktion mit Einzahlungsfrist", self.aus_liste, [[neukunden, "4,00 %"]], [[neukunden, "3,50 %"]], {"aktion": aktion(frist="2027-01-01"), "stufen": [[None, 1]]}),
                ("zwei gleiche Zahlen, eine davon nicht aus der Quelle", self.aus_liste, [[neukunden, "2,50 %"]], [[neukunden, "2,70 %"]],
                 {"aktion": aktion(zins=2.5), "stufen": [[None, 2.5]]}),
                ("Text nennt den Tag, an dem die Zahl galt", self.aus_liste, [["unbegrenzt :", "2,30 %"]], [["unbegrenzt :", "2,10 %"]],
                 {"stufen": [[None, 2.3]], "bedingungen": "Dauerhaft 2,30 % (laut Bank, 15.12.2026)."})):
            with self.subTest(name):
                d, hinweise, log = wie(alt, neu, angebot)
                self.assertIsNone(d)
                self.assertEqual(([h["id"] for h in hinweise], log), (["bank-x"], []))
                self.assertTrue(hinweise[0]["grund"].startswith("tagesgeldvergleich.net zeigt" if wie == self.aus_liste else "Produktseite"))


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
