"""Tests für update_versicherung.py und versicherung-fest.json: Versicherungen lesen, ergänzen und ablegen."""
import contextlib
import importlib.util
import io
import json
import re
import tempfile
import unittest
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

REPO = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("update_versicherung", REPO / "update_versicherung.py")
us = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(us)
FEST = json.loads((REPO / "versicherung-fest.json").read_text(encoding="utf-8"))

SEITE = '<html><script>x="/vergleich/etf-rentenversicherung/_payload.json?_b=0517c83e-aa11"</script></html>'
KEINE = {"stand": "2026-12-29", "logos": {}, "namen": {}, "angebote": []}
BRUTTO = {"id": "rlv-muster", "b": "rlv", "art": "risiko", "anbieter": "Muster Leben", "name": "Risiko", "text": "Ein Satz.", "url": "https://www.muster.de/risiko",
          "quellen": [{"name": "Muster", "url": "https://www.muster.de/risiko"}], "stand": "2026-12-29"}


def nuxt(produkte):
    """Baut die Antwort der Vergleichsseite nach: eine flache Liste, in der jeder Wert über seine Nummer verlinkt ist."""
    a = [["ShallowReactive", 1]]

    def lege(v):
        if v is None:
            return -1
        i = len(a)
        a.append(None)
        a[i] = {k: lege(x) for k, x in v.items()} if isinstance(v, dict) else [lege(x) for x in v] if isinstance(v, list) else v
        return i
    a.append(None)
    a[1] = {"data": lege(produkte)}
    return a


def police(**k):
    """Eine ETF-Rentenversicherung, wie sie die Vergleichsseite führt."""
    p = {"id": 1, "label": "Alte Leipziger HFR10", "status": "published", "provider": {"label": "Alte Leipziger"}, "rating": 4.382, "calculator_balance_costs": 0.3,
         "effective_costs_pa_Savings_phase": "0,3% vom Guthaben + 36€ Fixgebühr", "effective_costs_pa_Savings_phase_description": None,
         "costs_copayment": "0%", "costs_per_capital_withdrawal": "0€", "costs_payout_phase": "1,5%", "current_pension_factor": "28,94", "guaranteed_pension_factor": "27,50",
         "number_of_etfs": 86, "minimum_contribution_per_month": "25€", "amount_of_copayment": "500€ - 40.000€", "free_withdrawal_of_capital": "bis 90 Jahre",
         "placement_commission": "299€ über maiwerk", "payment_plan": True, "partial_pension": True, "fundbased_pension_withdrawal": True, "break_in_contributions": True,
         "special_features": [{"feature": "Option auf Übertrag in Depot", "rating": True}, {"feature": "Höchster garantierter Rentenfaktor", "rating": True}],
         "inheritance": [{"label": "vor Rentenbeginn", "value": True, "description": "Vertragsguthaben"},
                         {"label": "nach Rentenbeginn", "value": True, "description": "Rentengarantiezeit, keine Leistung"}],
         "pi_sheet_link": "https://assets.finanzfluss.de/wp/2025/07/alte-leipziger-flexible-fondsrente-hfr10-pib.pdf", "date_updated": "2026-10-05T10:33:38.216Z",
         "url": "https://link.finanzfluss.de/out/alte-leipziger-maiwerk-checkout"}
    p.update(k)
    return p


class KostenTest(unittest.TestCase):
    def test_alle_schreibweisen_der_quelle(self):
        for text, soll in [
                ("0,3% vom Guthaben + 36€ Fixgebühr", {"gp": 0.3, "fix": 36}), ("4% vom Beitrag + 0,22% vom Guthaben", {"bp": 4, "gp": 0.22}),
                ("0,3% vom Guthaben + 0€-90€ Fixgebühr", {"gp": 0.3, "fix": 90, "fixAb": 0}), ("1% vom Beitrag + 0,2% vom Guthaben + 36€ Fixgebühr", {"bp": 1, "gp": 0.2, "fix": 36}),
                ("1,5%-2,5% vom Beitrag + 0,24%-0,30% vom Guthaben + 33€ Fixgebühr", {"bp": 2.5, "bpAb": 1.5, "gp": 0.3, "gpAb": 0.24, "fix": 33}),
                ("5,94% vom Beitrag", {"bp": 5.94}), ("0,15% vom Guthaben + bis zu 92€ Fixgebühr", {"gp": 0.15, "fix": 92}),
                ("1,5%-2% vom Beitrag + 0,06%-0,36% vom Guthaben + 36 € Fixgebühr", {"bp": 2, "bpAb": 1.5, "gp": 0.36, "gpAb": 0.06, "fix": 36}),
                ("5% vom Beitrag + 2,4% vom Gutahben aus Sonderzahlungen", {"bp": 5})]:
            self.assertEqual(us.sparkosten(text), soll, text)

    def test_unverstaendliches_ergibt_nichts(self):
        # lieber keine Kosten als halbe: Mit einem übersehenen Teil sähe das Angebot zu günstig aus
        for text in (None, "", "keine Angabe", "0,3% vom Guthaben + individuell", "0,3% vom Guthaben + 2 Promille", "55% vom Beitrag", "9% vom Guthaben", "900€ Fixgebühr", 5):
            self.assertIsNone(us.sparkosten(text), text)

    def test_einzelne_zahlen(self):
        self.assertEqual([us.zahl(x) for x in ("27,50", "29,6", "keine Angabe", None, "28,94 €/Monat", "1.234,5")], [27.5, 29.6, None, None, None, None])
        self.assertEqual([us.betraege(x) for x in ("500€ - 40.000€", "200€ - unbegrenzt", "250 € - 500.000€", "keine Angabe", None)], [[500, 40000], [200], [250, 500000], None, None])


class PoliceTest(unittest.TestCase):
    def eins(self, p, fest=None):
        a, w = us.police(p, {**KEINE, **(fest or {})})
        json.dumps(a)
        self.assertNotIn(None, a.values(), "leere Felder bleiben weg")
        return a, w

    def test_alle_felder(self):
        a, w = self.eins(police(), {"logos": {"Alte Leipziger": "alte-leipziger"}})
        self.assertEqual(w, [])
        self.assertEqual(a, {
            "id": "rv-e1", "b": "rv", "art": "etf", "anbieter": "Alte Leipziger", "name": "HFR10", "logo": "alte-leipziger", "zahlung": "monat", "min": 25, "zuz": [500, 40000],
            "gp": 0.3, "fix": 36, "zp": 0, "entn": 0, "rp": 1.5, "rfg": 27.5, "rfa": 28.94, "etf": 86, "bis": 90, "ff": 4.4, "einmalig": 299,
            "depot": True, "plan": True, "teil": True, "pause": True, "url": "https://www.finanzfluss.de/vergleich/etf-rentenversicherung/",
            "pib": "https://assets.finanzfluss.de/wp/2025/07/alte-leipziger-flexible-fondsrente-hfr10-pib.pdf",
            "quellen": [{"name": "Finanzfluss", "url": "https://www.finanzfluss.de/vergleich/etf-rentenversicherung/"}], "stand": "2026-10-05"})

    def test_namen(self):
        for label, anbieter, soll in [('Die Bayerische "Hallo Zukunft"', "Die Bayerische", ("Die Bayerische", "Hallo Zukunft")), ("myIndex next", "InterRisk", ("InterRisk", "myIndex next")),
                                      ("Liechtenstein Life Invest", "Liechtenstein Life ", ("Liechtenstein Life", "Invest")), ("Ergo Rente Chance", "Ergo", ("ERGO", "Rente Chance"))]:
            a, _ = self.eins(police(label=label, provider={"label": anbieter}), {"namen": {"Ergo": "ERGO"}})
            self.assertEqual((a["anbieter"], a["name"]), soll)

    def test_besonderheiten_im_kleingedruckten(self):
        a, _ = self.eins(police(effective_costs_pa_Savings_phase="4% vom Beitrag + 0,22% vom Guthaben", effective_costs_pa_Savings_phase_description="<p>min. 30&euro; vom Guthaben</p>"))
        self.assertEqual((a["gp"], a["gpMin"]), (0.22, 30))
        a, _ = self.eins(police(effective_costs_pa_Savings_phase="0,3% vom Guthaben + 0€-90€ Fixgebühr", effective_costs_pa_Savings_phase_description=(
            "<p>0,3% + 7,50&euro; monatlich (90&euro; p.a.). Beträgt die Summe der einbezahlten Beiträge (inkl. Zuzahlungen) abzüglich Auszahlungen min. 10.000&euro;, entfällt diese Gebühr.</p>")))
        self.assertEqual((a["fix"], a["fixBis"]), (90, 10000))
        self.assertNotIn("gpMin", a)

    def test_rente_und_erbe(self):
        a, _ = self.eins(police(costs_payout_phase="3,5% der Rente + einmalig 0,5% des Guthabens", special_features=[
            {"feature": "Kundenvermögen gilt als gesetzlich gesichertes Sondervermögen (Liechtenstein), das …", "rating": True}],
            inheritance=[{"label": "nach Rentenbeginn", "value": True, "description": "nur Rentengarantiezeit"}]))
        self.assertEqual((a["rp"], a["rpEin"], a["sonder"], a["nurGz"]), (3.5, 0.5, True, True))
        self.assertNotIn("depot", a)

    def test_fehlende_angaben_bleiben_weg(self):
        a, w = self.eins(police(current_pension_factor="keine Angabe", costs_payout_phase=None, costs_copayment="keine Angabe", costs_per_capital_withdrawal="keine Angabe",
                                amount_of_copayment=None, payment_plan=None, pi_sheet_link="javascript:alert(1)", special_features=None, inheritance=None, rating=None))
        for k in ("rfa", "rp", "zp", "entn", "zuz", "plan", "pib", "depot", "ff"):
            self.assertNotIn(k, a)
        self.assertEqual(w, [])

    def test_unbekannte_kosten_werden_gemeldet(self):
        a, w = self.eins(police(effective_costs_pa_Savings_phase="auf Anfrage"))
        self.assertFalse({"bp", "gp", "fix"} & set(a))
        self.assertEqual(w, ["Alte Leipziger HFR10: Kosten nicht lesbar (auf Anfrage)"])

    def test_keine_werbeadresse(self):
        self.assertNotIn("link.finanzfluss.de", json.dumps(self.eins(police())[0]))


class ListeTest(unittest.TestCase):
    def test_reihenfolge_und_platz(self):
        roh = [police(id=3, rating=3.1, label="Alte Leipziger C"), police(id=1), police(id=9, rating=4.0, label="Alte Leipziger B"), police(id=4, status="draft")]
        a, w = us.liste(roh, {**KEINE, "angebote": [BRUTTO]})
        self.assertEqual([(x["id"], x.get("platz"), x.get("von")) for x in a], [("rv-e1", 1, 3), ("rv-e9", 2, 3), ("rv-e3", 3, 3), ("rlv-muster", None, None)])
        self.assertEqual(w, [])

    def test_kaputte_eintraege_fallen_weg(self):
        a, _ = us.liste([police(), {}, None, police(id="2"), police(id=5, label=""), police(id=6, provider=None), police(id=1, label="Alte Leipziger doppelt")], KEINE)
        self.assertEqual([x["id"] for x in a], ["rv-e1"])

    def test_logo_aus_der_tabelle(self):
        a, _ = us.liste([], {**KEINE, "logos": {"Muster Leben": "muster"}, "angebote": [BRUTTO, {**BRUTTO, "id": "rlv-b", "logo": "eigenes"}]})
        self.assertEqual([x["logo"] for x in a], ["muster", "eigenes"])
        self.assertNotIn("logo", BRUTTO)


class AblaufTest(unittest.TestCase):
    def lauf(self, fn, **k):
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus):
            fn(SimpleNamespace(**{"cache": None, "fest": None, "ops_dir": None, "alt": None, **k}))
        return json.loads(aus.getvalue())

    def holen(self, antworten):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(us.update_vorsorge, "get", side_effect=antworten):
            res = self.lauf(us.holen, cache=d)
            p = Path(d) / "angebote.json"
            return res, json.loads(p.read_text(encoding="utf-8")) if p.exists() else None

    def test_holen(self):
        res, ab = self.holen([SEITE, json.dumps(nuxt([police(id=i) for i in range(1, 13)]))])
        self.assertEqual((res["fehler"], res["gesperrt"], res["anzahl"], len(ab)), ([], [], 12, 12))

    def test_lueckenhafte_antwort_wird_nicht_uebernommen(self):
        res, ab = self.holen([SEITE, json.dumps(nuxt([police()]))])
        self.assertTrue(res["fehler"])
        self.assertIsNone(ab)
        res, ab = self.holen([SEITE.replace("etf-rentenversicherung", "tagesgeld"), "[]"])
        self.assertTrue(res["fehler"])
        res, ab = self.holen(PermissionError("gesperrt"))
        self.assertEqual((res["gesperrt"], ab), (["www.finanzfluss.de"], None))

    def plan(self, d, roh=None, alt=None, fest=None):
        cache, ops = Path(d) / "cache", Path(d) / "ops"
        cache.mkdir(exist_ok=True)
        if roh is not None:
            (cache / "angebote.json").write_text(json.dumps(roh), encoding="utf-8")
        elif (cache / "angebote.json").exists():
            (cache / "angebote.json").unlink()
        f = Path(d) / "fest.json"
        f.write_text(json.dumps(fest or {**KEINE, "angebote": [BRUTTO]}), encoding="utf-8")
        ex = None
        if alt:
            ex = Path(d) / "versicherung.jsonl"
            ex.write_text(json.dumps({"id": "liste", "version": 4, "data": alt}) + "\n", encoding="utf-8")
        res = self.lauf(us.plan, cache=str(cache), fest=str(f), ops_dir=str(ops), alt=str(ex) if ex else None)
        ops = [{**o, "data": json.loads(Path(o["file_path"]).read_text(encoding="utf-8"))} for teil in res["dateien"] for o in teil]
        self.assertEqual(len(ops), res["ops"])
        return res, ops[0] if ops else None

    def test_plan_schreibt_die_liste(self):
        with tempfile.TemporaryDirectory() as d:
            res, op = self.plan(d, [police()])
            self.assertEqual((res["ops"], res["angebote"], op["path"], op["vorhanden"]), (1, 2, "versicherung/liste", False))
            self.assertEqual([x["id"] for x in op["data"]["angebote"]], ["rv-e1", "rlv-muster"])
            self.assertRegex(op["data"]["stand"], r"^\d{4}-\d\d-\d\dT")
            res2, op2 = self.plan(d, [police()], alt=op["data"])
            self.assertEqual((res2["ops"], res2["unveraendert"], op2), (0, 1, None))
            res3, op3 = self.plan(d, [police(rating=3)], alt=op["data"])
            self.assertEqual((res3["ops"], op3["ifVersion"], op3["data"]["angebote"][0]["ff"]), (1, 4, 3))

    def test_ohne_abruf_bleiben_die_policen_und_die_eigenen_werden_erneuert(self):
        with tempfile.TemporaryDirectory() as d:
            _, op = self.plan(d, [police()])
            alt = {**op["data"], "stand": "2026-12-01T06:00:00+01:00"}
            res, neu = self.plan(d, None, alt=alt, fest={**KEINE, "angebote": [{**BRUTTO, "name": "Risiko neu"}]})
            self.assertEqual(([x["name"] for x in neu["data"]["angebote"]], neu["data"]["stand"]), (["HFR10", "Risiko neu"], "2026-12-01T06:00:00+01:00"))
            self.assertEqual(res["fehler"], [])

    def test_ohne_alles_kommen_wenigstens_die_eigenen(self):
        # Beim ersten Lauf darf eine gesperrte Quelle die von Hand gepflegten Angebote nicht aufhalten
        with tempfile.TemporaryDirectory() as d:
            res, op = self.plan(d)
            self.assertEqual((res["ops"], [x["id"] for x in op["data"]["angebote"]]), (1, ["rlv-muster"]))

    def test_fehlende_festdatei(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "angebote.json").write_text(json.dumps([police()]), encoding="utf-8")
            res = self.lauf(us.plan, cache=d, fest=str(Path(d) / "gibtsnicht.json"))
            self.assertEqual((res["fehler"], res["ops"]), (["versicherung-fest.json fehlt"], 0))


class FestdateiTest(unittest.TestCase):
    """versicherung-fest.json: Jede Angabe hat eine Quelle, und nichts steht da, was die Seite nicht versteht."""
    ARTEN = {"rv": {"klassisch", "misch", "fonds", "sofort", "ruerup"}, "lv": {"klassisch", "fonds"}, "rlv": {"risiko"}, "bu": {"bu"}}
    PFLICHT = {"id", "b", "art", "anbieter", "name", "text", "url", "quellen", "stand"}
    ERLAUBT = PFLICHT | {"logo", "zahlung", "min", "minEinmal", "maxAlter", "punkte", "test", "zins", "garantie", "rente100", "anlage", "preise", "ab", "stufen", "summe", "online", "ort",
                         "empf", "rating", "tod", "gesund", "jung", "zuz", "zweck", "todBis", "tip"}

    def test_aufbau(self):
        ids = [a["id"] for a in FEST["angebote"]]
        self.assertEqual(len(ids), len(set(ids)), "jede Kennung nur einmal")
        for a in FEST["angebote"]:
            with self.subTest(a["id"]):
                self.assertLessEqual(self.PFLICHT, set(a))
                self.assertLessEqual(set(a), self.ERLAUBT)
                self.assertRegex(a["id"], rf"^{a['b']}-[a-z0-9-]+$")
                self.assertNotRegex(a["id"], r"^rv-e\d+$", "gehört den Policen der Vergleichsseite")
                self.assertIn(a["art"], self.ARTEN[a["b"]])
                self.assertLessEqual(len(a["text"]), 170)
                self.assertTrue(a["text"].endswith("."))
                for p in a.get("punkte", []):
                    self.assertLessEqual(len(p), 110, p)
                    self.assertFalse(p.endswith("."), p)
                self.assertLessEqual(date(2026, 1, 1), date.fromisoformat(a["stand"]))
                self.assertLessEqual(date.fromisoformat(a["stand"]), date.today())

    def test_quellen_und_adressen(self):
        for a in FEST["angebote"]:
            with self.subTest(a["id"]):
                self.assertTrue(us.gute_adresse(a["url"]), a["url"])
                self.assertTrue(1 <= len(a["quellen"]) <= 4)
                for q in a["quellen"]:
                    self.assertEqual(set(q), {"name", "url"})
                    self.assertTrue(us.gute_adresse(q["url"]), q["url"])
        self.assertNotIn("link.finanzfluss.de", json.dumps(FEST))

    def test_zahlen_sind_plausibel(self):
        for a in FEST["angebote"]:
            with self.subTest(a["id"]):
                if a["b"] in ("rv", "lv"):
                    self.assertIn(a["zahlung"], ("monat", "einmal", "beides"))
                if "test" in a:
                    t = a["test"]
                    self.assertLessEqual(set(t), {"note", "wort", "heft", "was", "teile"})
                    self.assertIn(t["wort"], ("sehr gut", "gut", "befriedigend", "ausreichend"))
                    if "note" in t:
                        self.assertEqual(t["wort"], "sehr gut" if t["note"] < 1.6 else "gut" if t["note"] < 2.6 else "befriedigend" if t["note"] < 3.6 else "ausreichend")
                    self.assertRegex(t["heft"], r"^Finanzen \d{1,2}/20\d\d$")
                if "zins" in a:
                    self.assertTrue(1 <= min(v for k, v in a["zins"].items() if k in "lg") and max(v for k, v in a["zins"].items() if k in "lg") <= 5)
                    self.assertIn(a["zins"]["jahr"], (2025, 2026, 2027))
                if "rente100" in a:
                    self.assertTrue(300 < a["rente100"] < 340)
                for p in a.get("preise", []):
                    self.assertLessEqual({"euro", "alter"}, set(p))
                    self.assertTrue(1 < p["euro"] < 100 and 16 <= p["alter"] <= 50)
                    self.assertLessEqual({"summe", "jahre"} if a["b"] == "rlv" else {"rente", "bis", "beruf"}, set(p))

    def test_angaben_fuer_den_vorschlag(self):
        """Danach wählt „Dein Angebot“ aus: wofür ein Vertrag da ist, wie er anlegt und was ein Test dazu sagt."""
        for a in FEST["angebote"]:
            with self.subTest(a["id"]):
                self.assertEqual("zweck" in a, a["b"] == "lv", "Lebensversicherungen sagen, ob sie zum Sparen oder zum Weitergeben da sind")
                self.assertLessEqual(set(a.get("zweck", [])), {"sparen", "erben"})
                self.assertLessEqual(set(a.get("anlage", [])), {"klassisch", "misch", "fonds"})
                if a["art"] == "ruerup":
                    self.assertTrue(a["anlage"])
                if "todBis" in a:
                    self.assertTrue(a["b"] == "lv" and 100 <= a["todBis"] <= 120)
                if "tip" in a:  # Punkte im Test von Finanztip, 100 ist das beste Angebot
                    self.assertLessEqual(set(a["tip"]), {"kosten", "rente"})
                    self.assertTrue(all(0 <= v <= 100 for v in a["tip"].values()))
                    self.assertIn("Finanztip", [q["name"] for q in a["quellen"]])
        F = {a["id"]: a for a in FEST["angebote"]}
        self.assertEqual(F["rv-ruerup-europa-fonds"]["tip"], {"kosten": 100, "rente": 58.9})
        self.assertEqual(F["rv-ruerup-condor"]["tip"], {"kosten": 79.8, "rente": 100})
        self.assertIn("klassisch", F["rv-ruv-indexinvest"]["anlage"], "sichere Zinsen sind dort jedes Jahr wählbar")
        self.assertEqual([a["id"] for a in FEST["angebote"] if a["b"] == "lv" and "sparen" in a["zweck"]], ["lv-ergo-kapital", "lv-liechtenstein-wealth"])
        self.assertEqual([F[i]["rating"][0]["note"] for i in ("rlv-huk24", "rlv-wgv")], ["4 Sterne", "5 Sterne"], "laut Finanztip")

    def test_logos_gibt_es(self):
        genannt = set(FEST["logos"].values()) | {a["logo"] for a in FEST["angebote"] if "logo" in a}
        fehlt = [x for x in genannt if not x.startswith("fa:") and not (REPO / "logos" / f"{x}.webp").exists()]
        self.assertEqual(fehlt, [])
        anbieter = {a["anbieter"] for a in FEST["angebote"]}
        self.assertEqual([n for n in FEST["logos"] if n not in anbieter | set(FEST["namen"].values()) | {"Volkswohl Bund", "Münchener Verein"}], [], "Logos ohne Angebot")

    def test_firmenlogos_stehen_in_der_tabelle(self):
        # „fa:Name“ meint ein Logo aus firmen.js. Der Name muss dort genau so stehen, sonst bleiben Buchstaben
        tabelle = re.search(r"const TABELLE = `\n(.*?)`;", (REPO / "firmen.js").read_text(encoding="utf-8"), re.S)[1]
        namen = {n.strip() for z in tabelle.splitlines() if z and not z.startswith("#") for n in z.split("|")[2].split(",")}
        self.assertEqual([v for v in FEST["logos"].values() if v.startswith("fa:") and v[3:] not in namen], [])

    def test_fast_jeder_anbieter_hat_ein_logo(self):
        # Nur hier fand sich kein freies Logo, oder nur ein veraltetes (Gründe in docs/logos-quellen.md)
        ohne = {"Condor", "Deutsche Ärzteversicherung", "Die Bayerische", "Inter", "Standard Life", "uniVersa"}
        self.assertEqual({a["anbieter"] for a in FEST["angebote"]} - set(FEST["logos"]), ohne)

    def test_jeder_bereich_hat_genug_auswahl(self):
        zahl = {b: sum(a["b"] == b for a in FEST["angebote"]) for b in self.ARTEN}
        self.assertGreaterEqual(zahl["rv"], 25)
        self.assertGreaterEqual(zahl["lv"], 7)
        self.assertGreaterEqual(zahl["rlv"], 11)
        self.assertGreaterEqual(zahl["bu"], 18)
        self.assertTrue(all(any(a["anbieter"] == "R+V" and a["b"] == b for a in FEST["angebote"]) for b in self.ARTEN), "R+V ist überall dabei")

    def test_keine_erfundenen_beispiele(self):
        # Jeder Preis und jede Bewertung steht so auf der Seite, die unter "quellen" genannt ist
        for a in FEST["angebote"]:
            for r in a.get("rating", []):
                self.assertEqual(set(r), {"wer", "was", "note"})
                self.assertIn(r["wer"], ("Franke und Bornberg", "Morgen & Morgen"))
                self.assertTrue(any(re.search(r"(?i)franke|morgen|presse|versicherungs|cash|ärzte|swiss|nürnberger|ergo|volkswohl|universa|finanztip", q["name"]) for q in a["quellen"]), a["id"])
            for e in a.get("empf", []):
                self.assertEqual(set(e), {"wer", "wann", "was"})


if __name__ == "__main__":
    unittest.main()
