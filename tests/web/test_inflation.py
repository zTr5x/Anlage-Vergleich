"""Tests für update_inflation.py: Zahlen für den Inflationsrechner lesen, prüfen und ablegen."""
import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

REPO = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("update_inflation", REPO / "update_inflation.py")
ui = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ui)

# Index von 1991 bis 2025, 2020 = 100
VPI = [61.9, 65, 67.9, 69.7, 71, 72, 73.4, 74, 74.5, 75.5, 77, 78.1, 78.9, 80.2, 81.5, 82.8, 84.7, 86.9, 87.2, 88.1, 90, 91.7, 93.1, 94, 94.5,
       95, 96.4, 98.1, 99.5, 100, 103.1, 110.2, 116.7, 119.3, 121.9]
VPI = {1991 + i: float(v) for i, v in enumerate(VPI)}


def komma(v, n):
    return f"{v:.{n}f}".replace(".", ",")


def tabelle(vpi=VPI, basis=2020, **ersetzt):
    """Baut die Tabelle nach: neuestes Jahr zuerst, Index und Rate, beim ersten Jahr ohne Rate. ersetzt: j2025="…" für eine Zeile."""
    z = [f"<tr><td colspan=4><b>Entwicklung (Basisjahr {basis})</b></td></tr>",
         f"<tr><td>Jahr</td><td>Verbraucher-<br>preisindex<br>(Basisjahr<br>{basis})</td><td>Inflationsrate<br>(rechnerisch)</td><td>Inflationsrate<br>(gerundet)</td></tr>"]
    for j in sorted(vpi, reverse=True):
        r = (vpi[j] / vpi[j - 1] - 1) * 100 if j - 1 in vpi else None
        z.append(ersetzt.get(f"j{j}") or f"<tr><td>{j}</td><td>{komma(vpi[j], 1)}</td><td>{komma(r, 4) + ' %' if r is not None else '&nbsp;'}</td><td>{komma(r, 1) + ' %' if r is not None else '&nbsp;'}</td></tr>")
    # Die echte Seite verlinkt auch die Tabellen mit älteren Basisjahren und erklärt den Wechsel im Text
    kopf = ("<html><table><tr><td>Rechner</td></tr></table><p><a href='/2015.php'>Tabelle der Inflationsrate (Basisjahr 2015)</a></p>"
            "<p>Seit dem Jahr 2024 gilt das Jahr 2020 als Basisjahr, davor war es das Basisjahr 2015 (bzw. 2010 oder 2005).</p>")
    return kopf + "<table class='verlauf'>" + "".join(z) + "</table><p>Im Jahr 2025 stieg der Index (Basisjahr 2020) von 119,3 auf 121,9.</p></html>"


def artikel(titel, vorspann, *absaetze, tag="2026-11-30T17:33:20+01:00", kommentar=""):
    ld = {"@context": "https://schema.org", "@type": ["Article"], "headline": titel, "datePublished": "2026-03-27T00:00:00+01:00", "dateModified": tag, "articleBody": vorspann}
    return ('<html><head><title>Preise | Magazin</title><script type="application/ld+json">{"@type": "BreadcrumbList", "itemListElement": []}</script>'
            f'<script type="application/ld+json">{json.dumps(ld)}</script></head><body><nav><p>Im November lag die Inflation bei 9 Prozent.</p></nav><h1>{titel}</h1>'
            f'<p class="intro">{vorspann}</p>' + "".join(f'<p class="para">{a}</p>' for a in absaetze) + f'<div id="comments-area"><p>{kommentar}</p></div></body></html>')


def radar(kuendigung="0,78 %", stand="10.2026", abschnitt="Nominalzinsen"):
    zeile = lambda *z: "<tr>" + "".join(f"<td>{x}</td>" for x in z) + "</tr>"  # noqa: E731
    kopf = lambda t: f'<tr><td colspan="5" style="text-align:center;">{t}</td></tr>'  # noqa: E731
    k = "Einlagen mit K&uuml;ndigungs&shy;frist < 3 Monate"
    return ("<html><h1>Zinsradar</h1><p>Nominalzinsen und Realzinsen</p><table id=\"example\"><tbody>" + kopf("Volumen der Spareinlagen")
            + zeile("T&auml;glich f&auml;llige Einlagen", "1.900,00 Mrd. EUR", stand, "0,36 %", "3,25 %") + zeile(k, "303,91 Mrd. EUR", stand, "-1,03 %", "-7,46 %")
            + kopf(abschnitt) + zeile("T&auml;glich f&auml;llige Einlagen", "0,54 %", stand, "0,02 Prozent&shy;punkte", "0,11 Prozent&shy;punkte")
            + zeile("Einlagen mit Laufzeit < 2 Jahre", "2,60 %", stand, "0,18 Prozent&shy;punkte", "0,79 Prozent&shy;punkte")
            + zeile(k, kuendigung, stand, "0,02 Prozent&shy;punkte", "0,11 Prozent&shy;punkte")
            + kopf("Realzinsen") + zeile(k, "-2,12 %", stand, "0,42 Prozent&shy;punkte", "-0,49 Prozent&shy;punkte") + "</tbody></table></html>")


NOVEMBER = ("Verbraucher\u00adpreise im November: Inflation jetzt bei 2,6 Prozent – Energiepreise steigen lang\u00adsamer",
            "Nach 2,8 Prozent im Oktober beträgt die Inflation im November 2,6 Prozent. Was jetzt wichtig ist.",
            "Im November betr&#228;gt die Inflations&#173;rate nach ersten Zahlen 2,6 Prozent gegen&#173;&#252;ber dem Vorjahr. Im September belief sich die Teuerung noch auf 3,3 Prozent, im Oktober waren es 2,8 Prozent.",
            "Energie kostete im November immer noch 9,6 Prozent mehr als vor einem Jahr, nach 12,7 Prozent im Oktober.",
            "Im Euroraum stieg die Inflationsrate im November auf 4 Prozent.")


class PreiseTest(unittest.TestCase):
    def test_alle_jahre(self):
        self.assertEqual(ui.preise(tabelle()), VPI)

    def test_ein_neues_jahr(self):
        neu = {**VPI, 2026: 125.1}
        self.assertEqual(ui.preise(tabelle(neu)), neu)

    def test_unklares_wird_abgelehnt(self):
        ohne = {j: v for j, v in VPI.items() if j != 2009}
        for name, seite, wort in [("anderes Basisjahr", tabelle(basis=2025), "Basisjahr"), ("Lücke", tabelle(ohne), "Lücke"), ("zu wenig", tabelle({2024: 119.3, 2025: 121.9}), "Jahre"),
                                  ("Rate passt nicht", tabelle(j2024="<tr><td>2024</td><td>129,3</td><td>2,2279 %</td><td>2,2 %</td></tr>"), "2024"),
                                  ("2020 nicht 100", tabelle({j: v * 1.01 for j, v in VPI.items()}), "2020"), ("leer", "", "Basisjahr"), ("andere Seite", "<html><p>Wartung</p></html>", "Basisjahr")]:
            with self.subTest(name), self.assertRaisesRegex(ValueError, wort):
                ui.preise(seite)


class MonatTest(unittest.TestCase):
    def test_monat_und_wert(self):
        self.assertEqual(ui.monat(artikel(*NOVEMBER)), {"wert": 2.6, "monat": "2026-11"})

    def test_dezember_im_januar_gehoert_zum_alten_jahr(self):
        s = artikel("Verbraucherpreise im Dezember: Inflation sinkt von 2,6 auf 2,4 Prozent", "Die Inflation ist im Dezember auf 2,4 Prozent gesunken, nach 2,6 Prozent im November.",
                    "Im Jahresschnitt 2026 waren es 2,5 Prozent.", tag="2027-01-06T14:10:00+01:00")
        self.assertEqual(ui.monat(s), {"wert": 2.4, "monat": "2026-12"})

    def test_andere_formulierungen(self):
        for name, a, soll in [
            ("Zahl vor dem Monat", ("Inflation im Mai: Teuerung zieht an", "Mit 3 Prozent lag die Inflationsrate im Mai über dem Wert vom April (2,7 Prozent).",
                                    "Die Teuerungsrate stieg im Mai von 2,7 Prozent auf 3 Prozent."), (3.0, "2027-05")),
            ("mit Prozentzeichen", ("Inflation im Mai bei 3,1 %", "Die Verbraucherpreise lagen im Mai um 3,1 % höher als vor einem Jahr.",), (3.1, "2027-05")),
            ("unter null", ("Inflation im Mai bei −0,3 Prozent", "Die Inflationsrate lag im Mai bei minus 0,3 Prozent.",), (-0.3, "2027-05")),
            ("Vormonat zählt nicht", ("Inflation im Mai bei 2,2 Prozent", "Die Inflationsrate liegt im Mai bei 2,2 Prozent.",
                                      "Gegenüber dem Vormonat stiegen die Verbraucherpreise im Mai um 0,1 Prozent."), (2.2, "2027-05")),
            ("derselbe Monat im Vorjahr zählt nicht", ("Inflation im Mai bei 2,2 Prozent", "Die Inflationsrate liegt im Mai bei 2,2 Prozent.", "Im Mai 2026 lag die Inflationsrate noch bei 2,9 Prozent.",
                                                       "Nach 2,9 Prozent im Mai 2026 ging die Teuerung im Mai 2027 auf 2,2 Prozent zurück."), (2.2, "2027-05")),
            ("Kernrate und Ausblick zählen nicht", ("Inflation im Mai bei 2,2 Prozent", "Die Inflationsrate liegt im Mai bei 2,2 Prozent.", "Die Kerninflation lag im Mai bei 2,9 Prozent.",
                                                    "Ohne Energie wäre die Inflationsrate im Mai auf 2,9 Prozent gekommen.", "Experten hatten für Mai eine Inflation von 2,9 Prozent erwartet."), (2.2, "2027-05"))]:
            with self.subTest(name):
                self.assertEqual(ui.monat(artikel(*a, tag="2027-05-31T14:00:00+02:00")), {"wert": soll[0], "monat": soll[1]})

    def test_nur_was_zwei_stellen_nennen(self):
        for name, a in [("nur eine Stelle", ("Verbraucherpreise steigen weiter", "Im November liegt die Inflation bei 2,6 Prozent.")),
                        ("zwei Werte", ("Inflation im November bei 2,6 Prozent", "Im November liegt die Inflation bei 2,9 Prozent.")),
                        ("nichts", ("Teurer Einkauf", "Was jetzt wichtig ist.")), ("unglaubhaft", ("Inflation im November bei 26 Prozent", "Im November liegt die Inflation bei 26 Prozent."))]:
            with self.subTest(name), self.assertRaises(ValueError):
                ui.monat(artikel(*a))
        with self.assertRaises(ValueError):
            ui.monat("<html><p>Wartung</p></html>")

    def test_kommentare_und_menue_zaehlen_nicht(self):
        with self.assertRaises(ValueError):
            ui.monat(artikel("Verbraucherpreise steigen weiter", "Im November liegt die Inflation bei 2,6 Prozent.", kommentar="Im November war meine Inflation 2,6 Prozent."))

    def test_alter_artikel_nennt_keinen_neuen_monat(self):
        s = artikel("Inflation im Juni bei 2,6 Prozent", "Im Juni liegt die Inflation bei 2,6 Prozent.")
        with self.assertRaises(ValueError):  # geändert am 30. November: Juni ist dann nicht die neueste Zahl
            ui.monat(s)


class SparbuchTest(unittest.TestCase):
    def test_zins_und_monat(self):
        self.assertEqual(ui.sparbuch(radar()), {"wert": 0.78, "monat": "2026-10"})

    def test_unklares_wird_abgelehnt(self):
        for name, seite in [("Abschnitt fehlt", radar(abschnitt="Zinsen neu")), ("kein Zins", radar(kuendigung="k. A.")), ("zu hoch", radar(kuendigung="78,00 %")), ("kein Monat", radar(stand="Herbst")),
                            ("Monat gibt es nicht", radar(stand="13.2026")), ("andere Seite", "<html></html>")]:
            with self.subTest(name), self.assertRaises(ValueError):
                ui.sparbuch(seite)


class LaufTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.tmp = Path(self._tmp.name)
        self.seiten = {ui.PREISE: tabelle(), ui.MONAT: artikel(*NOVEMBER), ui.SPARBUCH: radar()}

    def ruf(self, was, **k):
        def get(url, **_):
            s = self.seiten[url]
            if isinstance(s, Exception):
                raise s
            return s
        a = SimpleNamespace(**{"cache": str(self.tmp / "cache"), "ops_dir": str(self.tmp / "ops"), "alt": None, "heute": "2026-12-29", **k})
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus), mock.patch.object(ui, "get", get):
            getattr(ui, was)(a)
        return json.loads(aus.getvalue())

    def lauf(self, **k):
        h = self.ruf("holen")
        p = self.ruf("plan", **k)
        doc = json.loads(Path(p["dateien"][0][0]["file_path"]).read_text(encoding="utf-8")) if p["dateien"] else None
        return h, p, doc

    def alt(self, doc):
        o = self.tmp / "alt"
        o.mkdir(exist_ok=True)
        (o / "zahlen.json").write_text(json.dumps(doc), encoding="utf-8")
        return str(o)

    def test_erster_lauf(self):
        h, p, doc = self.lauf()
        self.assertEqual((h["ok"], h["fehler"], h["gesperrt"], h["hinweise"]), (["preise", "monat", "sparbuch"], [], [], []))
        self.assertEqual((p["fehler"], p["hinweise"], p["ops"]), ([], [], 1))
        self.assertEqual((p["dateien"][0][0]["path"], p["dateien"][0][0]["vorhanden"]), ("inflation/zahlen", False))
        self.assertEqual({k: doc[k] for k in ("vpi", "monat", "sparbuch")},
                         {"vpi": {str(j): v for j, v in VPI.items()}, "monat": {"wert": 2.6, "monat": "2026-11"}, "sparbuch": {"wert": 0.78, "monat": "2026-10"}})
        self.assertRegex(doc["aktualisiert"], r"^\d{4}-\d\d-\d\dT")

    def test_nichts_neues_schreibt_nichts(self):
        _, _, doc = self.lauf()
        _, p, neu = self.lauf(alt=self.alt(doc))
        self.assertEqual((p["ops"], p["unveraendert"], neu), (0, 1, None))

    def test_neues_ersetzt_altes_und_altes_nie_neueres(self):
        _, _, doc = self.lauf()
        alt = self.alt({**doc, "monat": {"wert": 2.8, "monat": "2026-10"}, "sparbuch": {"wert": 0.81, "monat": "2026-11"}, "vpi": {**doc["vpi"], "2026": 125.1}})
        _, p, neu = self.lauf(alt=alt)
        self.assertEqual((neu["monat"], neu["sparbuch"], neu["vpi"]["2026"]), ({"wert": 2.6, "monat": "2026-11"}, {"wert": 0.81, "monat": "2026-11"}, 125.1))
        self.assertTrue(p["dateien"][0][0]["vorhanden"])

    def test_eine_quelle_faellt_aus(self):
        _, _, doc = self.lauf()
        alt = self.alt({**doc, "monat": {"wert": 2.8, "monat": "2026-10"}})
        self.seiten[ui.MONAT] = RuntimeError("HTTP 503")
        h, _, neu = self.lauf(alt=alt)
        self.assertEqual((h["ok"], len(h["fehler"]), h["hinweise"]), (["preise", "sparbuch"], 1, []))
        self.assertIn("503", h["fehler"][0])
        self.assertIsNone(neu)  # alles andere ist gleich, die Monatszahl bleibt stehen

    def test_seite_ohne_klare_zahl_ist_ein_hinweis(self):
        self.seiten[ui.SPARBUCH] = "<html><p>Umbau</p></html>"
        h, _, doc = self.lauf()
        self.assertEqual((h["ok"], h["fehler"]), (["preise", "monat"], []))
        self.assertEqual([(x["name"], x["quelle"]) for x in h["hinweise"]], [("Zins auf Sparbüchern", ui.SPARBUCH)])
        self.assertTrue(h["hinweise"][0]["grund"])
        self.assertNotIn("sparbuch", doc)

    def test_gar_nichts_lesbar_ist_ein_fehler(self):
        self.seiten = {u: "<html></html>" for u in self.seiten}
        h, p, doc = self.lauf()
        self.assertEqual(h["ok"], [])
        self.assertTrue(h["fehler"])
        self.assertTrue(p["fehler"])
        self.assertIsNone(doc)

    def test_gesperrte_seite(self):
        self.seiten[ui.PREISE] = PermissionError(ui.PREISE)
        self.seiten[ui.MONAT] = None  # Seite gibt es nicht mehr
        h, _, doc = self.lauf()
        self.assertEqual((h["ok"], h["gesperrt"]), (["sparbuch"], ["www.zinsen-berechnen.de"]))
        self.assertEqual([x["name"] for x in h["hinweise"]], ["Inflation zuletzt"])
        self.assertEqual(set(doc) & {"vpi", "monat", "sparbuch"}, {"sparbuch"})

    def test_ein_alter_abruf_zaehlt_nicht(self):
        self.ruf("holen")
        self.seiten = {u: RuntimeError("HTTP 500") for u in self.seiten}
        _, p, doc = self.lauf()
        self.assertTrue(p["fehler"])
        self.assertIsNone(doc)

    def test_was_lange_stehen_bleibt_wird_gemeldet(self):
        _, _, doc = self.lauf()
        alt = self.alt(doc)
        namen = lambda heute: [x["name"] for x in self.lauf(alt=alt, heute=heute)[1]["hinweise"]]  # noqa: E731
        self.assertEqual(namen("2027-01-20"), [])
        self.assertEqual(namen("2027-02-10"), ["Inflation zuletzt"])
        self.assertEqual(namen("2027-04-01"), ["Preise im Jahr", "Inflation zuletzt", "Zins auf Sparbüchern"])

    def test_passt_zu_den_festen_zahlen_der_seite(self):
        """inflation.js trägt dieselben Zahlen als Ausgangswert; was hier gelesen wird, muss daran anschließen."""
        js = (REPO / "inflation.js").read_text(encoding="utf-8")
        for j, v in VPI.items():
            self.assertRegex(js, rf"\b{j}: {v:g}\b")


class QuellenTest(unittest.TestCase):
    def test_die_seite_nennt_dieselben_quellen(self):
        js = (REPO / "inflation.js").read_text(encoding="utf-8")
        for u in (ui.PREISE, ui.MONAT, ui.SPARBUCH):
            self.assertTrue(u.startswith("https://"))
            self.assertIn(u, js)

    def test_jahr_zum_monat(self):
        self.assertEqual(ui.jahr_zu(12, date(2027, 1, 6)), 2026)
        self.assertEqual(ui.jahr_zu(1, date(2027, 1, 30)), 2027)


if __name__ == "__main__":
    unittest.main()
