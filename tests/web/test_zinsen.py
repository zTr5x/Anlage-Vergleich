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


class Quelle(unittest.TestCase):
    """Ein Angebot über mehrere Läufe hinweg, mit nachgebauter Vergleichsliste oder Produktseite."""
    HEUTE, VORHER = "2026-12-23", "2026-12-18"
    GRENZEN = ("0,00 Euro", "unbegrenzt")

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self._echt = tvn.get, tvn.time.sleep, tvn.GEPRUEFT
        tvn.time.sleep, tvn.GEPRUEFT = lambda s: None, Path(self._tmp.name) / "geprueft.json"

    def tearDown(self):
        tvn.get, tvn.time.sleep, tvn.GEPRUEFT = self._echt

    def angebot(self, src, **felder):
        self.d = {"id": "bank-x", "bank": "Bank X", "produkt": "Tagesgeld", "typ": "Direktbank", "aktiv": True, "aktion": None, "stufen": [],
                  "min": 0, "max": None, "tags": [], "stand": self.VORHER, "bedingungen": "", "neukunde": None, "stufenart": "teil",
                  "src": {"tvn_slug": "bank-x-tagesgeld", **src}, **felder}

    def geprueft(self, **eintrag):
        tvn.GEPRUEFT.write_text(json.dumps({"bank-x": eintrag}), encoding="utf-8")

    @classmethod
    def liste(cls, stufen, grenzen=GRENZEN):
        """Vergleichsliste mit 60 anderen Angeboten und dem der Bank X."""
        def box(n, name, slug, stufen):
            zeilen = "".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in stufen)
            return (f'<div class="produkt" id="box{n}"><a href="/tagesgeldvergleich/{slug}.html" title="mehr Details und Test des {name}">Test</a>'
                    f'<div class="invisible-fields"><dl><h4>Zinsen p.a.</h4>{zeilen}</dl><dl><dt>minimal:</dt><dd>{grenzen[0]}</dd>'
                    f"<dt>maximal:</dt><dd>{grenzen[1]}</dd></dl></div></div>")
        return "".join(box(n, f"Bank {n} Tagesgeld", f"bank-{n}-tagesgeld", [["unbegrenzt :", "1,00 %"]]) for n in range(60)) \
            + box(99, "Bank X Tagesgeld", "bank-x-tagesgeld", stufen)

    @classmethod
    def in_liste(cls, stufen, manuell, grenzen=GRENZEN):
        """src eines Angebots, das zuletzt bei diesen Zinsstufen in der Liste geprüft wurde."""
        return {"manuell": manuell, "tvn_name": "Bank X Tagesgeld", "fp": tvn.fp({"tiers": stufen, "minimal": grenzen[0], "maximal": grenzen[1]})}

    @staticmethod
    def seite(bloecke, fuer="Für alle.", grenzen=("1,00 Euro", "100.000 Euro")):
        t = "".join("<tr><th>Anlagesumme</th><th>Zinssatz</th><th>Zinsgarantie</th></tr>"
                    + "".join("<tr>" + "".join(f"<td>{z}</td>" for z in zeile) + "</tr>" for zeile in b) for b in bloecke)
        return (f"<table>{t}<tr><td>Für wen gilt der Zins?</td><td>{fuer}</td></tr><tr><td>Mindesteinlage</td><td>{grenzen[0]}</td></tr>"
                f"<tr><td>Maximaleinlage</td><td>{grenzen[1]}</td></tr></table>")

    def lauf(self, liste="", seite=None, *optionen):
        """Ein Lauf: ändert self.d -> (Hinweise zum Prüfen, Nachrichten im Verlauf, wird gleich noch einmal nachgesehen)."""
        def get(url):
            if url == tvn.LISTE:
                return liste
            if url == tvn.LISTE + "bank-x-tagesgeld.html" and seite:
                return seite
            raise RuntimeError("im Test nicht da")
        tvn.get = get
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "bank-x.json").write_text(json.dumps(self.d), encoding="utf-8")
            aus, argv = io.StringIO(), sys.argv
            sys.argv = ["update_tvn.py", "plan", "--angebote", tmp, "--heute", self.HEUTE, *optionen]
            try:
                with contextlib.redirect_stdout(aus):
                    tvn.main()
            finally:
                sys.argv = argv
        j = json.loads(aus.getvalue())
        self.fehler, self.ops = j["fehler"], [o for o in j["ops"] if o["path"] == "angebote/bank-x"]
        self.log = [e for e in j["log"] if e["id"] == "bank-x"]
        if self.ops:
            self.d = self.ops[0]["data"]
        return [h["grund"] for h in j["pruefen"]], [e["text"] for e in self.log], j["offen"]


class AutomatikTest(Quelle):
    """Die meisten Angebote kommen ganz aus der Vergleichsliste: Nach jedem Lauf steht hier dasselbe wie dort."""

    def test_aktion_grenzen_und_saetze(self):
        self.angebot(self.in_liste([["unbegrenzt :", "2,71 %"]], False), stufen=[[None, 2.71]])
        ergebnis = self.lauf(self.liste([["bis 50.000,00 Euro (für 3 Monate) :", "3,00 %"], ["unbegrenzt :", "2,00 %"]]))
        self.assertEqual((self.d["aktion"], self.d["stufen"], self.d["stand"]),
                         ({"zins": 3.0, "max": 50000.0, "monate": 3, "bis": None, "fuer": "Neukunden"}, [[None, 2.0]], self.HEUTE))
        self.assertEqual(ergebnis, ([], ["neue Aktion: 3,00 % für 3 Monate bis 50.000 €; Dauerzins 2,71 % → 2,00 %"], []))

    def test_abweichung_wird_berichtigt(self):
        # Hier war ein Zins aus anderer Quelle hineingeraten. Die Liste hat sich seitdem nicht geändert, das fiel deshalb nie auf
        stufen = [["bis 250.000,00 Euro (für 4 Monate) :", "3,50 %"], ["bis 1.000.000,00 Euro :", "0,75 %"]]
        grenzen = ("0,00 Euro", "1.000.000,00 Euro")
        aktion = {"zins": 3.75, "max": 250000, "monate": 4, "bis": None, "fuer": "Neugeld"}
        self.angebot(self.in_liste(stufen, False, grenzen), aktion=aktion, stufen=[[1000000, 0.75]], max=1000000)
        ergebnis = self.lauf(self.liste(stufen, grenzen))
        self.assertEqual((self.d["aktion"], self.d["stand"]), ({**aktion, "zins": 3.5}, self.HEUTE))
        self.assertEqual(ergebnis, ([], ["Aktionszins 3,75 % → 3,50 % (Angabe berichtigt)"], []))
        self.assertEqual((self.lauf(self.liste(stufen, grenzen)), self.ops), (([], [], []), []))   # danach ist Ruhe

    def test_ohne_lesbaren_zins(self):
        # Die Liste zeigt ein leeres Zinsfeld: Das Angebot pausiert mit allem, was es hat, und kommt unverändert wieder.
        # Fehlen die Zinsen bei vielen, stimmt etwas mit der Seite nicht, und nichts ändert sich.
        zins = [["unbegrenzt (für 4 Monate) :", "3,60 %"], ["unbegrenzt :", "1,75 %"]]
        for name, leer in (("alle", [[a, ""] for a, _ in zins]), ("Aktion", [[zins[0][0], ""], zins[1]]), ("danach", [zins[0], [zins[1][0], "–"]]), ("keine Felder", [])):
            for manuell in (False, True):
                with self.subTest(name, manuell=manuell):
                    self.angebot(self.in_liste(zins, manuell), aktion={"zins": 3.6, "max": None, "monate": 4, "bis": None, "fuer": "Neukunden"}, stufen=[[None, 1.75]],
                                 bedingungen="Danach gelten 1,75 %.", neukunde="Für alle.", max=5000 if manuell else None)
                    vorher = self.d
                    self.assertEqual((self.lauf(self.liste(leer).replace("1,00 %", ""))[:2], self.ops), (([], []), []))
                    self.assertIn("nur 0 Angebote gelesen", self.fehler[0])
                    self.assertIn("ausgeblendet", self.lauf(self.liste(leer))[1][0])
                    self.assertEqual({**self.d, "aktiv": True, "src": vorher["src"]}, vorher)
                    self.assertEqual((self.d["aktiv"], "Angebote" in "".join(self.fehler)), (False, False))
                    self.assertEqual(self.lauf(self.liste(zins))[1], ["wieder im Vergleich"])
                    self.assertEqual(self.d, vorher)

    def test_zahlen_in_den_texten(self):
        # Eindeutige Sätze wandern mit; was nicht mehr stimmt oder sich nicht mehr belegen lässt, fällt weg
        def liste(zins, rest, danach, monate=6, bis="50.000"):
            return [[f"bis {bis},00 Euro (für {monate} Monate) :", zins], [f"unbegrenzt (für {monate} Monate) :", rest], ["bis 500.000,00 Euro :", danach]]
        bank, frist, grenze, danach, abgeleitet = ("Niederländische Bank.", "Garantie für 6 Monate.", "Höchstens 50.000 € je Kunde.", "Danach 2,05 %.",
                                                   "Bei jährlicher Gutschrift 3,43 %.")
        satz, kunde = "Der Zins von 3,40 % p.a. gilt für Neukunden.", "Als Neukunde gilt, wer dort in den letzten 6 Monaten kein Konto hatte."
        alt = liste("3,40 %", "2,05 %", "2,05 %")
        for name, neu, bedingungen, neukunde in (
                ("nur die Sätze", liste("3,20 %", "1,90 %", "1,90 %"), [bank, frist, grenze, "Danach 1,90 %."], [satz.replace("3,40", "3,20"), kunde]),
                ("ein Satz teilt sich", liste("3,40 %", "2,05 %", "1,90 %"), [bank, frist, grenze], [satz, kunde]),
                ("andere Laufzeit", liste("3,40 %", "2,05 %", "2,05 %", monate=4), [bank, grenze, danach], [kunde]),
                ("andere Grenze", liste("3,40 %", "2,05 %", "2,05 %", bis="100.000"), [bank, frist, danach], [kunde]),
                ("Aktion vorbei", alt[2:], [bank], [])):
            with self.subTest(name):
                self.angebot(self.in_liste(alt, False), aktion={"zins": 3.4, "max": 50000, "monate": 6, "bis": None, "fuer": "Neukunden", "rest": 2.05},
                             stufen=[[500000, 2.05]], bedingungen=" ".join((bank, frist, grenze, danach, abgeleitet)), neukunde=f"{satz} {kunde}")
                self.lauf(self.liste(neu))
                self.assertEqual((self.d["bedingungen"], self.d["neukunde"]), (" ".join(bedingungen), " ".join(neukunde) or None))

    def test_abkuerzung_trennt_keinen_satz(self):
        text = "Spanische Bank. Danach 2,50 %, mit Gehalt bzw. 1.500 € Umsatz im Monat bzw. Rente 3,00 %."
        liste = lambda z: [["unbegrenzt (für 4 Monate) :", z], ["unbegrenzt :", "2,50 %"]]  # noqa: E731
        self.angebot(self.in_liste(liste("4,25 %"), False), aktion={"zins": 4.25, "max": None, "monate": 4, "bis": None, "fuer": "Neukunden"}, stufen=[[None, 2.5]], bedingungen=text)
        self.lauf(self.liste(liste("4,00 %")))
        self.assertEqual((self.d["aktion"]["zins"], self.d["bedingungen"]), (4, "Spanische Bank."))

    def test_text_zu_einer_neuen_aktion(self):
        self.angebot(self.in_liste([["unbegrenzt :", "3,00 %"]], False), stufen=[[None, 3]], bedingungen="Maltesische Bank.", neukunde="Der Zinssatz gilt für Neu- und Bestandskunden.")
        self.lauf(self.liste([["unbegrenzt (für 4 Monate) :", "3,60 %"], ["unbegrenzt :", "3,00 %"]]))
        self.assertEqual((self.d["aktion"]["zins"], self.d["bedingungen"], self.d["neukunde"]), (3.6, "Maltesische Bank.", None))


class HandpflegeTest(Quelle):
    """Einige Angebote sind von Hand gepflegt, weil die Quelle ihre Bedingungen nur lückenhaft zeigt. Hat sich dort nichts geändert
    außer Zinssätzen, die auch bei uns stehen, übernimmt sie der Lauf selbst. Alles andere bleibt ein Hinweis zum Prüfen."""
    FEST = {"max": 77}  # weicht von der Quelle ab: Das Angebot bleibt von Hand gepflegt

    def aus_liste(self, alt, neu, **angebot):
        self.angebot(self.in_liste(alt, True), **{**self.FEST, **angebot})
        return self.uebernahme(self.liste(neu))

    def aus_seite(self, alt, neu, **angebot):
        self.angebot({"manuell": True, "pfp": tvn.pfp(tvn.parse_prod(self.seite(alt)))}, **angebot)
        return self.uebernahme("", self.seite(neu))

    def uebernahme(self, *quelle):
        """Zwei Läufe mit derselben neuen Quelle -> (Hinweise, Nachrichten). Der erste merkt sie sich nur, falls er sie übernehmen will."""
        vorher = json.loads(json.dumps(self.d))
        hinweise, log, _ = self.lauf(*quelle)
        self.assertEqual(({**self.d, "src": 0}, log), ({**vorher, "src": 0}, []))
        if not hinweise:
            hinweise, log, _ = self.lauf(*quelle)
            self.assertNotIn("wartet", self.d["src"])
        self.assertEqual((self.lauf(*quelle)[1:], self.ops), (([], []), []))   # danach ist Ruhe
        return hinweise, log

    def test_liste(self):
        ergebnis = self.aus_liste([["unbegrenzt :", "2,71 %"]], [["unbegrenzt :", "2,76 %"]], stufen=[[None, 2.71]])
        self.assertEqual((self.d["stufen"], self.d["stand"], ergebnis), ([[None, 2.76]], self.HEUTE, ([], ["Dauerzins 2,71 % → 2,76 %"])))

    def test_produktseite(self):
        zeile = lambda z: [["ab 1,00 Euro bis 100.000 Euro", z + " % p.a.", "-", "-"]]  # noqa: E731
        ergebnis = self.aus_seite([zeile("2,43"), zeile("2,11")], [zeile("2,68"), zeile("2,11")], stufen=[[100000, 2.43]], max=100000)
        self.assertEqual((self.d["stufen"], self.d["stand"], ergebnis), ([[100000, 2.68]], self.HEUTE, ([], ["Dauerzins 2,43 % → 2,68 %"])))

    def test_erst_wenn_die_quelle_zweimal_dasselbe_zeigt(self):
        # Ferratum am 24.12.2026: Die Liste zeigte erst nur den neuen Satz und zwei Stunden später, dass er für vier Monate gilt
        alt, halb = [["bis 300.000,00 Euro :", "3,00 %"]], [["bis 300.000,00 Euro :", "3,60 %"]]
        ganz = [["bis 300.000,00 Euro (für 4 Monate) :", "3,60 %"], *alt]
        self.angebot(self.in_liste(alt, True), stufen=[[300000, 3]], **self.FEST)
        self.assertEqual((self.lauf(self.liste(halb)), self.d["stufen"]), (([], [], []), [[300000, 3]]))
        self.assertEqual((self.lauf(self.liste(ganz)), self.d["stufen"]), ((["tagesgeldvergleich.net zeigt neue Zinsstufen"], [], []), [[300000, 3]]))
        self.lauf(self.liste(halb))   # wieder anders: zählt von vorn
        self.assertEqual((self.lauf(self.liste(alt)), self.d["stufen"], "wartet" in self.d["src"]), (([], [], []), [[300000, 3]], False))
        self.lauf(self.liste(halb))
        self.assertEqual(self.d["stufen"], [[300000, 3]])

    def test_produktseite_gleich_noch_einmal_ansehen(self):
        # Produktseiten kommen sonst nur einmal am Tag dran
        seite = lambda z: self.seite([[["ab 1,00 Euro", z + " % p.a.", "-", "-"]]])  # noqa: E731
        self.angebot({"manuell": True, "pfp": tvn.pfp(tvn.parse_prod(seite("2,43")))}, stufen=[[None, 2.43]])
        self.assertEqual([self.lauf("", seite("2,68"))[2] for _ in range(3)], [["bank-x"], [], []])
        self.assertEqual(self.d["stufen"], [[None, 2.68]])

    def test_wie_die_liste_heisst_nicht_mehr_von_hand(self):
        # Zeigt die Liste alles, was hier steht, gibt es nichts zu schützen: Ab dann gilt die Liste
        alt = [["unbegrenzt :", "3,00 %"]]
        self.angebot(self.in_liste(alt, True), stufen=[[None, 3]])
        self.assertEqual((self.lauf(self.liste(alt)), self.d["src"]["manuell"], self.d["stand"]), (([], [], []), False, self.VORHER))
        self.lauf(self.liste([["unbegrenzt (für 4 Monate) :", "3,60 %"], *alt]))
        self.assertEqual(((self.d["aktion"]["zins"], self.d["aktion"]["monate"]), self.d["stufen"]), ((3.6, 4), [[None, 3.0]]))

    def test_mehrere_saetze_samt_text(self):
        # Der neue Satz der einen Stufe ist der alte der nächsten: Jede Zahl darf nur einmal wandern
        seite = lambda a, b, c: [[["ab 100,00 Euro", a + " % p.a.", "0-6 Monate", b + "% p.a."],  # noqa: E731
                                  ["ab 100,00 Euro", b + " % p.a.", "6-12 Monate", c + " % p.a. (variabel)"]], [["ab 100,00 Euro", c + " % p.a.", "-", "-"]]]
        ergebnis = self.aus_seite(seite("2,30", "2,00", "1,50"), seite("2,00", "1,50", "1,25"),
                                  aktion={"zins": 2.3, "monate": 6, "max": None, "bis": None, "fuer": "Neukunden", "folge": {"monate": 6, "zins": 2}}, stufen=[[None, 1.5]], min=100,
                                  bedingungen="Monat 1–6: 2,30 %, Monat 7–12: 2,00 %, danach 1,50 %. Mindestanlage 100 €.")
        self.assertEqual((self.d["aktion"]["zins"], self.d["aktion"]["folge"], self.d["stufen"]), (2.0, {"monate": 6, "zins": 1.5}, [[None, 1.25]]))
        self.assertEqual(self.d["bedingungen"], "Monat 1–6: 2,00 %, Monat 7–12: 1,50 %, danach 1,25 %. Mindestanlage 100 €.")
        self.assertEqual(ergebnis, ([], ["Aktionszins 2,30 % → 2,00 %; Dauerzins 1,50 % → 1,25 %"]))

    def test_zins_ueber_der_grenze(self):
        liste = lambda rest, danach: [["bis 10.000,00 Euro (für 2 Monate) :", "6,00 %"], ["unbegrenzt :", danach], ["unbegrenzt (für 2 Monate) :", rest]]  # noqa: E731
        for rest, danach, rest_neu, danach_neu in ((2.85, 2.85, 2.6, 2.6), (3, 2.85, 2.7, 2.85)):
            with self.subTest(rest):
                hinweise, _ = self.aus_liste(liste(tvn.pz(rest), tvn.pz(danach)), liste(tvn.pz(rest_neu), tvn.pz(danach_neu)),
                                             aktion={"zins": 6, "max": 10000, "monate": 2, "bis": None, "fuer": "Neukunden", "rest": rest}, stufen=[[None, danach]])
                self.assertEqual((self.d["aktion"]["zins"], self.d["aktion"]["rest"], self.d["stufen"], hinweise), (6, rest_neu, [[None, danach_neu]], []))

    def test_staffel_im_text(self):
        liste = lambda unten, oben: [["unbegrenzt (für 12 Monate) :", "2,50 %"], ["unbegrenzt :", oben], ["bis 25.000,00 Euro :", "0,60 %"],  # noqa: E731
                                     ["bis 10.000,00 Euro :", unten]]
        ergebnis = self.aus_liste(liste("0,05 %", "1,00 %"), liste("0,15 %", "1,10 %"),
                                  aktion={"zins": 2.5, "monate": 12, "max": None, "bis": None, "fuer": "Neukunden"}, stufen=[[10000, 0.05], [25000, 0.6], [None, 1]],
                                  bedingungen="Neukunden 2,50 % für 12 Monate, Bestandskunden gestaffelt 0,05–1,00 % je nach Guthaben ab 1,00 €.")
        self.assertEqual((self.d["stufen"], ergebnis), ([[10000, 0.15], [25000, 0.6], [None, 1.1]], ([], ["Dauerzins 0,05 % → 0,15 %"])))
        self.assertEqual(self.d["bedingungen"], "Neukunden 2,50 % für 12 Monate, Bestandskunden gestaffelt 0,15–1,10 % je nach Guthaben ab 1,00 €.")

    def test_quelle_zieht_nach(self):
        # Bei uns steht der neue Satz schon: nichts zu ändern und nichts zu prüfen
        liste = lambda z: [["bis 20.000,00 Euro (für 2 Monate) :", "5,00 %"], ["unbegrenzt :", z], ["unbegrenzt (für 2 Monate) :", z]]  # noqa: E731
        aktion = {"zins": 5, "max": 20000, "monate": None, "bis": "2027-02-01", "fuer": "Neukunden"}
        ergebnis = self.aus_liste(liste("2,50 %"), liste("2,75 %"), aktion=aktion, stufen=[[None, 2.75]])
        self.assertEqual((self.d["aktion"], self.d["stufen"], self.d["stand"], ergebnis), (aktion, [[None, 2.75]], self.VORHER, ([], [])))

    def test_viele_saetze_halten_den_lauf_nicht_auf(self):
        # zwölf Zinssätze an der Quelle, sechs bei uns: Alle Möglichkeiten durchzuprobieren, dauerte Stunden
        saetze = [round(0.1 + n / 10, 2) for n in range(12)]
        self.angebot({"manuell": True, "pfp": "0" * 12}, stufen=[[1000 * n, z] for n, z in enumerate(saetze[:5], 1)] + [[None, saetze[5]]])

        def zu_lang(*_):
            raise TimeoutError("rechnet zu lange")
        vorher = signal.signal(signal.SIGALRM, zu_lang)
        signal.alarm(15)
        try:
            ergebnis = self.lauf("", self.seite([[["ab 1,00 Euro", f"{tvn.pz(z)} p.a.", "-", "-"] for z in saetze]]))
        finally:
            signal.alarm(0)
            signal.signal(signal.SIGALRM, vorher)
        self.assertEqual(ergebnis, (["Produktseite zeigt geänderte Zinsen"], [], []))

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
                self.assertEqual(wie(alt, neu, **angebot),
                                 (["tagesgeldvergleich.net zeigt neue Zinsstufen" if wie == self.aus_liste else "Produktseite zeigt geänderte Zinsen"], []))
                self.assertEqual((self.d["stand"], self.ops), (self.VORHER, []))


class GeprueftTest(Quelle):
    """tagesgeld-geprueft.json: Angaben, die jemand an der Quelle geprüft hat. Sie gelten, solange die Quelle zeigt, was damals geprüft wurde."""
    ALT, NEU = [["unbegrenzt :", "3,60 %"]], [["unbegrenzt (für 4 Monate) :", "3,60 %"], ["unbegrenzt :", "3,00 %"]]

    def test_hinweis_erledigen(self):
        abdruck = self.in_liste(self.NEU, True)["fp"]
        aktion = {"zins": 3.6, "max": None, "monate": 4, "bis": "2027-03-31", "fuer": "Neukunden"}
        for name, quelle, src in (("Liste", (self.liste(self.NEU),), self.in_liste(self.ALT, True)),
                                  ("Produktseite", ("", self.seite([[["ab 1,00 Euro", "3,60 % p.a.", "4 Monate", "3,00 % p.a."]]])), {"manuell": True, "pfp": "0" * 12})):
            with self.subTest(name):
                tvn.GEPRUEFT.unlink(missing_ok=True)
                self.angebot(src, stufen=[[None, 3.6]], bedingungen="Ohne Aktion.")
                self.assertEqual(len(self.lauf(*quelle)[0]), 1)
                if name == "Produktseite":
                    abdruck = tvn.pfp(tvn.parse_prod(quelle[1]))
                self.geprueft(abdruck="1" * 12, felder={"bedingungen": "gilt für einen anderen Stand der Quelle"})
                self.assertEqual((len(self.lauf(*quelle)[0]), self.d["bedingungen"]), (1, "Ohne Aktion."))
                self.geprueft(abdruck=abdruck, felder={"aktion": aktion, "stufen": [[None, 3]], "bedingungen": ""}, text="berichtigt: 3,60 % gelten nur vier Monate")
                self.assertEqual(self.lauf(*quelle), ([], ["berichtigt: 3,60 % gelten nur vier Monate"], []))
                self.assertEqual((self.d["aktion"], self.d["stufen"], self.d["bedingungen"], self.d["stand"], self.d["src"]["manuell"]), (aktion, [[None, 3]], "", self.HEUTE, True))
                self.assertEqual((self.lauf(*quelle), self.ops), (([], [], []), []))   # einmal genügt

    def test_geprueft_gegen_die_liste(self):
        # Die Liste nennt als Mindestanlage die der Aktion: Der geprüfte Wert bleibt, und die Texte leiden nicht unter dem Unterschied
        liste, texte = self.liste(self.NEU, ("2.500,00 Euro", "unbegrenzt")), ("Ohne Mindestanlage. Danach 3,00 %.", "Der Zins von 3,60 % gilt für Neukunden.")
        src = self.in_liste(self.NEU, False, ("2.500,00 Euro", "unbegrenzt"))
        self.angebot(src, aktion={"zins": 3.6, "max": None, "monate": 4, "bis": None, "fuer": "Neukunden"}, stufen=[[None, 3]], min=2500, bedingungen=texte[0], neukunde=texte[1])
        self.geprueft(abdruck=src["fp"], felder={"min": 0})
        self.assertEqual(self.lauf(liste), ([], ["Mindest- oder Höchstanlage geändert (Angabe berichtigt)"], []))
        for _ in range(2):
            self.assertEqual((self.d["min"], self.d["bedingungen"], self.d["neukunde"]), (0, *texte))
            self.assertEqual((self.lauf(liste), self.ops), (([], [], []), []))

    def test_die_liste_hinkt_hinterher(self):
        # Die Bank hat erhöht, die Liste weiß es noch nicht: Der geprüfte Satz bleibt, bis die Liste nachzieht oder etwas anderes zeigt
        alt, neu, anders = [["unbegrenzt :", "1,75 %"]], [["unbegrenzt :", "2,00 %"]], [["bis 50.000,00 Euro :", "2,10 %"], ["unbegrenzt :", "0,10 %"]]
        for name, danach, hinweise, manuell in (("zieht nach", neu, 0, False), ("zeigt etwas anderes", anders, 1, True)):
            with self.subTest(name):
                self.angebot(self.in_liste(alt, False), stufen=[[None, 1.75]], quelle="https://vergleich.example/")
                self.geprueft(abdruck=self.d["src"]["fp"], felder={"src": {"manuell": True}, "stufen": [[None, 2]], "quelle": "https://bank.example/", "quelle_name": "bank.example"})
                self.assertEqual(self.lauf(self.liste(alt)), ([], ["Dauerzins 1,75 % → 2,00 % (Angabe berichtigt)"], []))
                self.assertEqual((self.d["stufen"], self.d["stand"], self.d["src"]["manuell"], self.log[0]["url"]), ([[None, 2]], self.HEUTE, True, "https://bank.example/"))
                self.assertEqual((self.lauf(self.liste(alt)), self.ops), (([], [], []), []))
                self.assertEqual(len(self.lauf(self.liste(danach))[0]), hinweise)
                self.assertEqual((self.d["stufen"], self.d["src"]["manuell"], self.log), ([[None, 2]], manuell, []))

    def test_folgt_der_produktseite_statt_der_liste(self):
        # Die Liste nennt die Aktion nicht, die Produktseite schon: Mit pfp gilt nur noch die Seite
        liste, seite = [["unbegrenzt :", "0,50 %"]], lambda zins: self.seite([[["bis 250.000 Euro", f"{zins} % p.a.", "10 Monate", "0,50 % p.a."]]])  # noqa: E731
        aktion = {"zins": 3.35, "max": 250000, "monate": 10, "bis": None, "fuer": "Neukunden"}
        self.angebot(self.in_liste(liste, False), stufen=[[None, 0.5]])
        self.geprueft(abdruck=self.d["src"]["fp"], felder={"src": {"manuell": True, "pfp": tvn.pfp(tvn.parse_prod(seite("3,35")))}, "aktion": aktion})
        self.assertEqual((len(self.lauf(self.liste(liste), seite("3,35"))[1]), self.d["aktion"]), (1, aktion))
        for zeigt in (liste, [["unbegrenzt :", "0,40 %"]]):
            self.assertEqual((self.lauf(self.liste(zeigt), seite("3,35")), self.ops), (([], [], []), []))
        self.assertEqual(self.lauf(self.liste(liste), seite("3,10")), ([], [], ["bank-x"]))
        self.assertEqual((len(self.lauf(self.liste(liste), seite("3,10"))[1]), self.d["aktion"]), (1, {**aktion, "zins": 3.1}))
        ohne = self.liste(liste).replace("Bank X Tagesgeld", "Bank 60 Tagesgeld").replace("bank-x-tagesgeld", "bank-60-tagesgeld")
        for quelle, aktiv, text in ((ohne, False, "nicht mehr im Vergleich"), (self.liste(liste), True, "wieder im Vergleich")):
            self.assertIn(text, " ".join(self.lauf(quelle, seite("3,20"))[1]))
            self.assertEqual((self.d["aktiv"], self.d["aktion"]["zins"]), (aktiv, 3.1))

    def test_texte_bleiben_wenn_der_wert_von_hand_kommt(self):
        # „Nur bis 10.000 €“ hat jemand geschrieben: Bei einem von Hand gepflegten Angebot ändert die Texte nur, wer es geprüft hat
        alt, texte = [["unbegrenzt :", "1,75 %"]], ("Bis Mai galten 1,50 %. Nur bis 10.000 €.", "Für alle Kunden.")
        self.angebot(self.in_liste(alt, False), stufen=[[None, 1.75]], max=10000, bedingungen=texte[0], neukunde=texte[1])
        self.geprueft(abdruck=self.d["src"]["fp"], felder={"src": {"manuell": True}, "stufen": [[None, 2]], "max": 20000})
        self.assertEqual(len(self.lauf(self.liste(alt))[1]), 1)
        self.assertEqual((self.d["stufen"], self.d["bedingungen"], self.d["neukunde"]), ([[None, 2]], *texte))

    def test_geprueft_wartet_nicht_auf_die_produktseite(self):
        # Die Produktseiten sind einmal am Tag dran. Was seitdem geprüft wurde, gilt beim nächsten Lauf und nicht erst morgen
        aktion, ohne = {"zins": 3.95, "max": None, "monate": 3, "bis": None, "fuer": "Neukunden"}, ("", None, "--ohne-produktseiten")
        self.angebot({"manuell": True, "pfp": "a" * 12}, aktion=aktion, stufen=[[None, 1.35]])
        felder = {"aktion": {**aktion, "zins": 4.01}}
        self.geprueft(abdruck="b" * 12, felder=felder)  # für einen anderen Stand der Seite
        self.assertEqual((self.lauf(*ohne), self.ops), (([], [], []), []))
        self.geprueft(abdruck="a" * 12, felder=felder)
        self.assertEqual(self.lauf(*ohne), ([], ["Aktionszins 3,95 % → 4,01 % (Angabe berichtigt)"], []))
        self.assertEqual((self.d["aktion"], self.d["src"]), (felder["aktion"], {"tvn_slug": "bank-x-tagesgeld", "manuell": True, "pfp": "a" * 12}))
        self.assertEqual((self.lauf(*ohne), self.ops), (([], [], []), []))

    def test_geprueft_und_nichts_zu_aendern(self):
        self.angebot(self.in_liste(self.ALT, True), stufen=[[None, 3.1]])
        self.assertEqual(len(self.lauf(self.liste(self.NEU))[0]), 1)
        self.geprueft(abdruck=self.in_liste(self.NEU, True)["fp"])
        self.assertEqual((self.lauf(self.liste(self.NEU)), self.d["stufen"], self.d["stand"], self.d["src"]["manuell"]), (([], [], []), [[None, 3.1]], self.VORHER, True))

    def test_kaputte_datei_haelt_den_lauf_nicht_auf(self):
        tvn.GEPRUEFT.write_text("{", encoding="utf-8")
        self.angebot(self.in_liste(self.ALT, False), stufen=[[None, 3.6]])
        self.lauf(self.liste(self.NEU))
        self.assertEqual((self.d["stufen"], [f for f in self.fehler if "geprueft.json" in f] != []), ([[None, 3.0]], True))

    def test_zurueck_zur_liste(self):
        self.angebot(self.in_liste(self.ALT, True), stufen=[[None, 3.6]], bedingungen="Höchster dauerhafter Zins.", max=5000)
        self.geprueft(abdruck=self.in_liste(self.NEU, True)["fp"], felder={"src": {"manuell": False}, "bedingungen": ""})
        self.assertEqual(self.lauf(self.liste(self.NEU))[0], [])
        self.assertEqual((self.d["aktion"]["zins"], self.d["aktion"]["monate"], self.d["stufen"], self.d["max"], self.d["bedingungen"]), (3.6, 4, [[None, 3.0]], None, ""))

    def test_text_eines_automatischen_angebots(self):
        self.angebot(self.in_liste(self.ALT, False), stufen=[[None, 3.6]], bedingungen="Mit Girokonto gibt es 4,00 %.")
        self.geprueft(abdruck=self.d["src"]["fp"], felder={"bedingungen": "Mit Girokonto gibt es mehr."})
        self.assertEqual((self.lauf(self.liste(self.ALT)), self.d["bedingungen"], self.d["stand"]), (([], [], []), "Mit Girokonto gibt es mehr.", self.VORHER))
        self.assertEqual((self.lauf(self.liste(self.ALT)), self.ops), (([], [], []), []))

    def test_die_echte_datei(self):
        datei = json.loads(self._echt[2].read_text(encoding="utf-8"))
        self.assertTrue(datei)
        for i, g in datei.items():
            with self.subTest(i):
                self.assertRegex(g["abdruck"], r"^[0-9a-f]{12}$")
                self.assertLessEqual(set(g), {"abdruck", "felder", "text"})
                felder = g.get("felder", {})
                self.assertLessEqual(set(felder), {"aktion", "stufen", "stufenart", "min", "max", "bedingungen", "neukunde", "quelle", "quelle_name", "src"})
                self.assertEqual("quelle" in felder, "quelle_name" in felder)
                tvn.pruefe({**tvn.VORLAGE, "id": i, "bank": i, **{k: v for k, v in felder.items() if k != "src"}})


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
