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
            if q["url"].startswith(ub.LBS):
                self.assertNotIn(q["url"], self.d["bekannt"])  # dort stehen nur die PDFs des Verbands
            else:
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
                         {"sh-xp", "sh-xl", "sh-xs", "wue-premium-a1", "wue-premium-a2", "wue-premium-b1", "wue-premium-b2",
                          "lbs-sued-sprinter", "lbs-nw-fin-10v1", "lbs-nw-fin-10v2", "lbs-nw-fin-15v1", "lbs-nw-fin-15v2",
                          "lbs-nw-fin-spezial", "lbs-nw-mod-ecoflex", "lbs-nw-mod-flex", "lbs-ht-home-m", "lbs-ht-home-l",
                          "lbs-ht-home-xl", "lbs-saar-topzins", "lbs-saar-toprate", "lbs-saar-klimafit"})

    def test_schwaebisch_hall_wahlzuteilung(self):
        # Rate und Effektivzins bei 25 % Guthaben laut Tarifblatt
        for i, rate, eff in (("sh-xp", "6,66", "2,80"), ("sh-xl", "10,08", "2,51"), ("sh-xs", "14,22", "2,13"),
                             ("sh-xe", "12", "3,13"), ("sh-xx", "12", "3,49"), ("sh-xr", "8", "4,20")):
            self.assertIn(f"ab 25 % Guthaben", self.t[i]["info"], i)
            self.assertIn(f"{rate} ‰", self.t[i]["info"], i)
            self.assertIn(f"effektiv {eff} %", self.t[i]["info"], i)


class LbsTarifeTest(unittest.TestCase):
    """Die fünf Landesbausparkassen: Werte von den Tarifseiten und aus den Allgemeinen Bausparbedingungen (www.lbs.de)."""
    LAENDER = {
        "LBS Süd": {"Bayern", "Baden-Württemberg", "Rheinland-Pfalz"},
        "LBS NordWest": {"Nordrhein-Westfalen", "Niedersachsen", "Berlin", "Bremen"},
        "LBS NordOst": {"Hamburg", "Schleswig-Holstein", "Brandenburg", "Mecklenburg-Vorpommern", "Sachsen-Anhalt", "Sachsen"},
        "LBS Hessen-Thüringen": {"Hessen", "Thüringen"},
        "LBS Saar": {"Saarland"}}

    @classmethod
    def setUpClass(cls):
        cls.d = json.loads((REPO / "bauspar-tarife.json").read_text(encoding="utf-8"))
        cls.t = {t["id"]: t for t in cls.d["tarife"] if t["kasse"].startswith("LBS")}

    def test_alle_fuenf_mit_ihren_laendern(self):
        zahl = {}
        for i, t in self.t.items():
            zahl[t["kasse"]] = zahl.get(t["kasse"], 0) + 1
            self.assertEqual(set(t["laender"]), self.LAENDER[t["kasse"]], i)
        self.assertEqual(zahl, {"LBS Süd": 6, "LBS NordWest": 13, "LBS NordOst": 6, "LBS Hessen-Thüringen": 7, "LBS Saar": 6})
        alle = [x for L in self.LAENDER.values() for x in L]
        self.assertEqual((len(alle), set(alle)), (16, set(ub.LAENDER)))

    def test_mindestbewertungszahl_je_bausparkasse(self):
        # § 4 der Bedingungen: Mindestbewertungszahl, Teiler in Promille der Bausparsumme, Monate bis zum Zuteilungstermin
        soll = {"LBS Süd": (214, 4, 3), "LBS NordWest": (170, 5, 3), "LBS NordOst": (204, 6, 2),
                "LBS Hessen-Thüringen": (224, 6, 3), "LBS Saar": (217, 4, 3)}
        for i, t in self.t.items():
            self.assertEqual((t["bz"], t["bzTeil"], t["warte"]), soll[t["kasse"]], i)

    def test_zinsfaktoren(self):
        soll = {"lbs-sued-sprinter": 467, "lbs-sued-ankommer-5": 300, "lbs-sued-ankommer-6": 350, "lbs-sued-ankommer-35": 190,
                "lbs-sued-zinssparer": 190, "lbs-sued-bonusbringer": 58, "lbs-nw-fin-10v1": 2200, "lbs-nw-young": 18,
                "lbs-nw-plus": 100, "lbs-no-classic20-f3": 710, "lbs-no-classic20-plus": 3270, "lbs-no-sprint22": 1070,
                "lbs-no-komfort22": 1400, "lbs-no-spar25": 215, "lbs-ht-comfort-s": 16500, "lbs-ht-home-xl": 3350,
                "lbs-ht-future": 200, "lbs-saar-topzins": 396, "lbs-saar-klassik": 56, "lbs-saar-klimafit": 30}
        self.assertEqual({i: self.t[i]["zf"] for i in soll}, soll)

    def test_werte_der_tarifseiten(self):
        # Stichprobe je Bausparkasse: Regelsparbeitrag, Guthabenzins, Mindestguthaben, Rate, Sollzins, Effektivzins
        for i, w in {"lbs-sued-sprinter": (5.5, .1, 35, 7, 2.69, 3.12), "lbs-sued-ankommer-35": (2, .1, 35, 3.5, 2.49, 2.7),
                     "lbs-nw-fin-15v2": (2.5, .01, 40, 3.5, 1.99, 2.22), "lbs-nw-fin-spezial": (1.8, .01, 30, 5, 2.5, 2.78),
                     "lbs-no-classic20-f8": (3, .05, 40, 8, .95, 1.46), "lbs-no-komfort22": (3, .05, 30, 7, 2.35, 2.74),
                     "lbs-ht-home-m": (5, .01, 40, 6, 1.54, 2.15), "lbs-ht-comfort-n": (4, .01, 40, 8, .69, 1.51),
                     "lbs-saar-finanzierer-max": (1.7, .1, 30, 6, 2.99, 3.34), "lbs-saar-klassik": (4, .5, 40, 5, 2.99, 3.33)}.items():
            t = self.t[i]
            self.assertEqual((t["spar"], t["gz"], t["mg"], t["ztb"], t["sz"], t["eff"][0]), w, i)

    def test_grenzen_der_bausparsumme(self):
        self.assertEqual({i: t["maxBS"] for i, t in self.t.items() if t.get("maxBS")}, {
            "lbs-sued-bonusbringer": 50000, "lbs-nw-plus": 50000, "lbs-nw-young": 20000, "lbs-no-spar25": 50000,
            "lbs-ht-comfort-n": 50000, "lbs-ht-future": 25000})
        self.assertEqual({t["minBS"] for i, t in self.t.items() if i.startswith("lbs-nw-fin") and i != "lbs-nw-fin-mini"}, {50000})
        self.assertEqual({t["minBS"] for i, t in self.t.items() if i.startswith("lbs-sued")}, {10000})

    def test_jahresentgelt(self):
        for i, t in self.t.items():
            k = t["kasse"]
            if i == "lbs-ht-future":
                self.assertFalse(t.get("gebuehr") or t.get("gebuehrProT"), i)
            elif k in ("LBS Süd", "LBS NordOst"):
                self.assertEqual((t.get("gebuehr"), t["gebuehrProT"], t["gebuehrMax"]), (None, .3, 30), i)
            else:
                self.assertEqual((t["gebuehr"], t.get("gebuehrProT")), (15 if k == "LBS NordWest" else 12, None), i)

    def test_bonus(self):
        # Zinsbonus: Höhe, ab welchem Monat, höchstens so viele Monate; dazu Bonus auf Einzahlungen
        self.assertEqual({i: (t["gzPlus"], t["gzPlusAb"], t["gzPlusBis"]) for i, t in self.t.items() if t.get("gzPlus")}, {
            "lbs-nw-plus": (.75, 0, 120), "lbs-no-spar25": (1, 48, 120), "lbs-ht-future": (1, 48, 120), "lbs-saar-klimafit": (.5, 84, 120)})
        self.assertEqual({i: t["bonusEin"] for i, t in self.t.items() if t.get("bonusEin")}, {"lbs-sued-bonusbringer": 6, "lbs-nw-young": 10})
        for i, t in self.t.items():
            if t.get("gzPlus") or t.get("bonusEin"):
                self.assertTrue(t.get("bonus"), i)
                self.assertEqual(t["art"], "sparen", i)

    def test_quellen(self):
        # jeder Tarif führt zu seiner Tarifseite; die Bedingungen aller fünf stehen mit Prüfsumme in den Quellen
        for i, t in self.t.items():
            self.assertRegex(t["url"], r"^https://www\.lbs\.de/unternehmen/bausparkassen/lbs-[a-z]+/tarife", i)
            self.assertRegex(t["stand"], r"^2026-12$", i)
        self.assertEqual(len({t["url"] for t in self.t.values()}), len(self.t))
        namen = [q["name"] for q in self.d["quellen"] if q["url"].startswith("https://www.lbs.de/")]
        for k in self.LAENDER:
            self.assertTrue(any(k in n for n in namen), k)
        self.assertTrue(self.d["quellen"][0]["url"].startswith("https://www.bausparkassen.de/"))  # ihr Datum ist der Tarifstand

    def test_energie_nur_mit_nachweis(self):
        self.assertEqual({i for i, t in self.t.items() if t["art"] == "energie"}, {"lbs-nw-mod-ecoflex", "lbs-nw-mod-ecosprint"})
        self.assertIn("2,39 %", self.t["lbs-sued-sprinter"]["info"])  # Sollzins mit energetischer Verwendung


class PruefeTarifTest(unittest.TestCase):
    def test_lbs_felder(self):
        extra = {"zf": 467, "bz": 214, "bzTeil": 4, "warte": 3, "gebuehrProT": 0.3, "gebuehrMax": 30, "bonusEin": 6,
                 "gzPlus": 1, "gzPlusAb": 48, "gzPlusBis": 120, "laender": ["Bayern", "Saarland"],
                 "url": "https://www.lbs.de/unternehmen/bausparkassen/lbs-sued/tarife/sprinter"}
        t = ub.pruefe_tarif({**BASIS, **extra})
        self.assertEqual({k: t.get(k) for k in extra}, extra)
        for falsch in ({"laender": ["Bayer"]}, {"laender": []}, {"laender": "Bayern"}, {"laender": ["Bayern", "Bayern"]},
                       {"url": "https://example.com/x"}, {"url": "javascript:alert(1)"}, {"url": "https://www.lbs.de/a b"},
                       {"bz": None}, {"bzTeil": None}, {"zf": None}, {"bzTeil": 0}):
            with self.assertRaises(ValueError, msg=falsch):
                ub.pruefe_tarif({**BASIS, **extra, **falsch})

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


def lbs_seite(**anders):
    """Tarifseite wie auf www.lbs.de: zwei Tabellen mit Bezeichnung und Wert."""
    w = {"Guthabenzins (% p. a.)": "0,10", "Monatlicher Regelsparbetrag (‰ der Bausparsumme)": "5,5",
         "Mindestbausparsumme in Tsd. €": "10", "Mindestansparung (% der Bausparsumme)": "35", "Ansparzeit* (optimal)": "5 J. 11 Mo.",
         "Abschlussgebühr (% der Bausparsumme)": "1,6", "Jahresentgelt (€ p.a.) **": "0,30 pro 1.000 € BS",
         "Fester Sollzins (%)": "2,69", "Effektiver Jahreszins (%) ***": "3,12",
         "Zins- und Tilgungsbeitrag (monatl. in ‰ der Bausparsumme)": "7,0"}
    w.update(anders.pop("werte", {}))
    zeilen = "".join(f'<tr class="x"><td><p>{a}</p></td><td><p class="y">{b}</p></td></tr>' for a, b in w.items() if b is not None)
    return f"<h1>Tarif</h1><table><thead><tr><th>Konditionen</th><th>Wert</th></tr></thead><tbody>{zeilen}</tbody></table>".encode()


class LbsPruefungTest(unittest.TestCase):
    """Tarifseiten der LBS: Werte vergleichen. Ausfälle dort halten die Tarife der anderen Bausparkassen nicht auf."""
    PDF_V = "https://www.bausparkassen.de/wp-content/uploads/2026/04/a.pdf"
    ABB = "https://www.lbs.de/api/download/6461/ABB Süd (1).pdf?hash=ABB_1"
    TARIF = {"id": "lbs-sued-sprinter", "kasse": "LBS Süd", "tarif": "Sprinter", "art": "darlehen", "ag": 1.6, "spar": 5.5, "gz": .1,
             "mg": 35, "msz": 18, "k": None, "sz": 2.69, "eff": [3.12, 3.12], "ztb": 7, "minBS": 10000, "zf": 467, "bz": 214,
             "bzTeil": 4, "warte": 3, "gebuehrProT": .3, "gebuehrMax": 30, "laender": ["Bayern"],
             "url": "https://www.lbs.de/unternehmen/bausparkassen/lbs-sued/tarife/sprinter"}

    UEBERSICHT = "https://www.lbs.de/unternehmen/bausparkassen/lbs-sued/tarife"

    def laufe(self, seite, abb=b"%PDF abb", liste=None, tarife=("tarife/sprinter",)):
        """seite/abb: Inhalt oder None (nicht erreichbar); liste: Links der Seite mit den Bedingungen;
        tarife: Tarife, die auf der Übersicht der LBS verlinkt sind (None: nicht erreichbar)."""
        links = None if tarife is None else ('<a href="/unternehmen/bausparkassen/lbs-sued/tarife">Tarife</a>' + "".join(
            f'<a href="/unternehmen/bausparkassen/lbs-sued/{x}">x</a>' for x in tarife)).encode()
        netz = {ub.TARIFSEITE: f'<a href="{self.PDF_V}">x</a>'.encode(), self.PDF_V: b"%PDF a", self.TARIF["url"]: seite, self.ABB: abb,
                self.UEBERSICHT: links,
                ub.LBS_ABB["LBS Süd"]: "".join(f'<a href="{u.replace("&", "&amp;")}">x</a>' for u in (liste or [self.ABB])).encode()}

        def holen(url, ziel):
            if netz.get(url) is None:
                raise RuntimeError("curl: (22) The requested URL returned error: 503")
            Path(ziel).write_bytes(netz[url])
        sha = lambda b: hashlib.sha256(b).hexdigest()  # noqa: E731
        datei = {"quellen": [{"name": "Verband", "url": self.PDF_V, "sha256": sha(b"%PDF a")},
                             {"name": "LBS Süd: Bedingungen", "url": self.ABB, "sha256": sha(b"%PDF abb")}],
                 "tarife": [BASIS, self.TARIF]}
        aus = io.StringIO()
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(ub, "holen", holen), \
                mock.patch.object(ub, "pdf_datum", lambda p: "2026-12-01"), mock.patch.object(ub, "PAUSE", 0), \
                mock.patch.object(ub, "als_text", lambda p: "text"), contextlib.redirect_stdout(aus):
            (Path(tmp) / "tarife.json").write_text(json.dumps(datei), encoding="utf-8")
            ub.pruefen(argparse.Namespace(tarife=f"{tmp}/tarife.json", meta=None, ordner=f"{tmp}/pdf"))
        return json.loads(aus.getvalue())

    def test_unveraendert(self):
        j = self.laufe(lbs_seite())
        self.assertEqual((j["geaendert"], j["neu"], j["weg"], j["fehler"], j["offen"], j["hinweise"]), ([], [], [], [], [], []))
        self.assertEqual([q["url"] for q in j["quellen"]], [self.PDF_V, self.ABB])

    def test_neuer_tarif(self):
        # Die LBS Saar verlinkt ihre Tarife unter wechselnden Ordnern; Riester-Seiten sind Varianten vorhandener Tarife
        j = self.laufe(lbs_seite(), tarife=("tarife-alt/sprinter", "tarife/wohn-riester-sprinter", "tarife/sprinter-2027", "tarife/sprinter-2027?x=1#a"))
        self.assertEqual(j["hinweise"], [{"name": "LBS Süd: sprinter 2027", "url": self.UEBERSICHT + "/sprinter-2027", "grund": "Neuer Tarif, hier noch nicht dabei"}])
        self.assertEqual((j["geaendert"], j["neu"], j["weg"], j["fehler"], j["offen"]), ([], [], [], [], []))

    def test_tarif_nicht_mehr_verlinkt(self):
        zwei = {**self.TARIF, "id": "lbs-sued-traum", "tarif": "Traum", "url": self.UEBERSICHT + "/traum"}
        with mock.patch.object(ub, "lade_tarife", lambda p, echt=ub.lade_tarife: (lambda T, Q: (T + [zwei], Q))(*echt(p))):
            j = self.laufe(lbs_seite())
        self.assertEqual((j["weg"], j["hinweise"], j["geaendert"], j["neu"]), ([zwei["url"]], [], [], []))

    def test_uebersicht_nicht_lesbar(self):
        # nicht erreichbar oder umgebaut (kein bekannter Tarif verlinkt): offen, nichts gilt als neu oder weg
        for t in (None, (), ("tarife/ganz-anders",)):
            j = self.laufe(lbs_seite(), tarife=t)
            self.assertEqual((j["weg"], j["hinweise"], j["geaendert"], j["fehler"]), ([], [], [], []))
            self.assertEqual([(x["name"], x["anzahl"], x["url"]) for x in j["offen"]], [("LBS Süd", 1, self.UEBERSICHT)])

    def test_geaenderter_wert(self):
        j = self.laufe(lbs_seite(werte={"Fester Sollzins (%)": "2,79", "Mindestbausparsumme in Tsd. €": "30"}))
        self.assertEqual([(x["name"], x["url"]) for x in j["geaendert"]], [("LBS Süd Sprinter", self.TARIF["url"])])
        self.assertIn("Sollzins bisher 2,69, jetzt 2,79", j["geaendert"][0]["grund"])
        self.assertIn("Mindestbausparsumme bisher 10.000, jetzt 30.000", j["geaendert"][0]["grund"])
        self.assertEqual(j["fehler"], [])

    def test_seite_nicht_lesbar(self):
        # nicht erreichbar oder umgebaut: offen, aber kein Fehler und keine erfundene Änderung
        for seite in (None, b"<h1>Wartung</h1>", lbs_seite(werte={"Fester Sollzins (%)": None}), lbs_seite(werte={"Fester Sollzins (%)": "auf Anfrage"})):
            j = self.laufe(seite)
            self.assertEqual((j["geaendert"], j["fehler"]), ([], []))
            self.assertEqual([(x["name"], x["anzahl"], x["url"]) for x in j["offen"]], [("LBS Süd", 1, self.TARIF["url"])])

    def test_bedingungen(self):
        j = self.laufe(lbs_seite(), abb=b"%PDF abb neu")
        self.assertEqual([x["url"] for x in j["geaendert"]], [self.ABB])
        # neue Fassung unter neuer Adresse: Hinweis, die alte ist nicht mehr verlinkt
        j = self.laufe(lbs_seite(), liste=["https://www.lbs.de/api/download/6461/ABB Süd (2).pdf?hash=ABB_2"])
        self.assertEqual((j["weg"], j["geaendert"], j["fehler"]), ([self.ABB], [], []))
        j = self.laufe(lbs_seite(), abb=None)
        self.assertEqual((j["geaendert"], j["fehler"], [x["name"] for x in j["offen"]]), ([], [], ["LBS Süd: Bedingungen"]))
        # die Quelle bleibt mit der bekannten Prüfsumme erhalten
        self.assertEqual(j["bekannt"][self.ABB], hashlib.sha256(b"%PDF abb").hexdigest())

    def test_ausfall_kostet_wenig_zeit(self):
        # www.lbs.de antwortet gar nicht: nach drei Fehlschlägen in Folge nicht weiter probieren
        versuche = []

        def holen(url, ziel):
            versuche.append(url)
            raise RuntimeError("curl: (28) Operation timed out")
        res = {"geaendert": [], "weg": [], "offen": [], "hinweise": [], "quellen": []}
        T = [{**self.TARIF, "id": f"t{n}", "url": f"{self.TARIF['url']}-{n}"} for n in range(9)]
        with mock.patch.object(ub, "holen", holen), mock.patch.object(ub, "PAUSE", 0):
            ub.pruefe_lbs(T, {}, {}, {}, "/tmp", res)
        self.assertEqual(len(versuche), 3)
        self.assertEqual([(x["name"], x["anzahl"]) for x in res["offen"]], [("LBS Süd", 10)])  # neun Tarife und die Übersicht

    def test_tabellen_aller_fuenf(self):
        # Bezeichnungen und Schreibweisen der Tarifseiten: Süd, NordWest, NordOst, Hessen-Thüringen
        for zeilen, soll in (
            ({"Guthabenzins (% p. a.) + Bonus (in %)": "0,60 + 6*", "Monatlicher Regelsparbetrag (‰ der Bausparsumme)": "5,0",
              "Bausparsumme in Tsd. €": "min. 10, max. 50", "Effektiver Jahreszins (%) ****": "4,80"},
             {"gz": .6, "bonus": 6, "spar": 5, "minBS": 10000, "maxBS": 50000, "eff": 4.8}),
            ({"Sparzins (% pro Jahr)": "0,25", "Bonus (% pro Jahr)*": "0,75", "Mindestbausparsumme in Tsd. €**": "10",
              "Mindestsparguthaben (% der Bausparsumme)": "40", "Jahresentgelt (€) ***": "15",
              "Zins- und Tilgungsbeitrag (‰ der Bausparsumme, monatlich)": "6"},
             {"gz": .25, "bonus": .75, "minBS": 10000, "mg": 40, "entgelt": 15, "ztb": 6}),
            ({"monatlicher Regelsparbeitrag (‰ der Bausparsumme)": "3", "Einmaliger Jugendbonus in €*": "100 - 300",
              "Agio (% des Bauspardarlehens)": "0", "Disagio (% des Bauspardarlehens)": "7", "Fester Sollzins (% pro Jahr)": "2,35"},
             {"spar": 3, "agio": 0, "sz": 2.35}),
            ({"Sparzins (% p.a.)": "0,25", "Zinsbonus (% pro Jahr)": "1 *", "Maximale Bausparsumme in Tsd. €": "25 **",
              "Mindestsparguthaben (% der Bausparsumme)": "40 *", "Effektiver Jahreszins (% gemäß Preisangabenverordnung)": "2,1 *",
              "Maximaler Darlehensanspruch (% der Bausparsumme)": "60"},
             {"gz": .25, "bonus": 1, "maxBS": 25000, "mg": 40, "eff": 2.1})):
            seite = "<table>" + "".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a, b in zeilen.items()) + "</table>"
            self.assertEqual(ub.lbs_werte(seite), soll)


if __name__ == "__main__":
    unittest.main()
