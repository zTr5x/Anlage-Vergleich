"""Tests für update_vorsorge.py und vorsorge-fest.json: Angebote zum Altersvorsorgedepot lesen, ergänzen und ablegen."""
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
_spec = importlib.util.spec_from_file_location("update_vorsorge", REPO / "update_vorsorge.py")
uv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(uv)

SEITE = '<html><script>x="/vergleich/altersvorsorgedepot/_payload.json?_b=0517c83e-aa11"</script></html>'
KEINE = {"anbieter": {}, "zu": {}, "dazu": []}


def nuxt(produkte):
    """Baut die Antwort der Vergleichsseite nach: eine flache Liste, in der jeder Wert über seine Nummer verlinkt ist."""
    a = [["ShallowReactive", 1]]

    def lege(v):
        if v is None:
            return -1
        i = len(a)
        a.append(None)
        if isinstance(v, dict):
            a[i] = {k: lege(x) for k, x in v.items()}
        elif isinstance(v, list):
            a[i] = [lege(x) for x in v]
        else:
            a[i] = v
        return i
    a.append(None)
    a[1] = {"data": lege(produkte)}
    return a


def produkt(**k):
    """Ein Angebot, wie es die Vergleichsseite führt."""
    p = {"id": 1, "label": "Muster Bank Standarddepot", "status": "published", "provider": {"label": "Muster Bank"}, "running_costs_pct": 0.2,
         "running_costs_fix": None, "running_costs_description": None, "ter": "0,20%", "custody_fee": "0€", "custody_fee_description": None,
         "ter_refund": False, "ter_refund_value": None, "ter_refund_conditions": None, "home_withdrawal": True, "riester_service": False,
         "annuity_available": False, "transfer_out_fee": "150€", "min_savings_rate": "10€", "start_date": "2027-01-01", "data_as_of": "2026-12-15",
         "support_channels": ["tel", "mail"], "plv_url": "https://www.musterbank.de/depot"}
    p.update(k)
    return p


def frei(**k):
    p = produkt(**{"label": "Muster Bank Flexdepot", "etf_count": "2.000", "order_fee": "1€", "savings_plan_fee": "0€", "payout_options": ["payout_plan", "partial_lump_sum"], **k})
    for weg in ("running_costs_pct", "running_costs_fix", "running_costs_description", "annuity_available", "ter"):
        p.pop(weg)
    return p


class KostenLesenTest(unittest.TestCase):
    def test_schreibweisen(self):
        for text, soll in [("0,11%", {"pz": 0.11}), ("0,15% p.a.", {"pz": 0.15}), ("bis 0,43%", {"pz": 0.43, "bis": True}), ("mind. 1,09%", {"pz": 1.09, "ab": True}),
                           ("ab 0,73 %", {"pz": 0.73, "ab": True}), ("0€", {"eur": 0.0}), ("59,88€", {"eur": 59.88}), ("12€ + 0,35%", {"eur": 12.0, "pz": 0.35}),
                           ("0,00%", {"pz": 0.0}), ("1.234,50 €", {"eur": 1234.5}), ("bis 150€", {"eur": 150.0, "bis": True})]:
            self.assertEqual(uv.kosten(text), soll, text)

    def test_nichts_zu_lesen(self):
        for text in (None, "", "auf Anfrage", "k. A.", 5, ["x"], "0,1"):
            self.assertEqual(uv.kosten(text), {}, text)

    def test_unsinn_wird_nicht_uebernommen(self):
        self.assertEqual(uv.kosten("250%"), {})


class AntwortTest(unittest.TestCase):
    def test_adresse_steht_in_der_seite(self):
        self.assertEqual(uv.adresse(SEITE), "https://www.finanzfluss.de/vergleich/altersvorsorgedepot/_payload.json?_b=0517c83e-aa11")

    def test_ohne_oder_mit_fremder_adresse_nichts(self):
        self.assertIsNone(uv.adresse("<html></html>"))
        self.assertIsNone(uv.adresse(SEITE.replace('"/vergleich', '"https://boese.example/vergleich')))
        self.assertIsNone(uv.adresse(SEITE.replace("altersvorsorgedepot", "tagesgeld")))

    def test_produkte_werden_aufgeloest(self):
        a = nuxt([produkt(), frei(id=7)])
        p = uv.produkte(a)
        self.assertEqual([(x["id"], x["provider"]["label"]) for x in p], [(1, "Muster Bank"), (7, "Muster Bank")])
        self.assertIsNone(p[0]["running_costs_fix"])
        self.assertEqual(p[0]["support_channels"], ["tel", "mail"])
        self.assertEqual(p[1]["etf_count"], "2.000")

    def test_verpackte_werte(self):
        # Nuxt packt Werte manchmal in ["Reactive", Nummer]
        a = [["Reactive", 1], {"home_withdrawal": 2, "custody_fee": 3, "id": 4, "provider": 5}, True, "0€", 9, ["Ref", 6], {"label": 7}, "Bank"]
        self.assertEqual(uv.produkte(a), [{"home_withdrawal": True, "custody_fee": "0€", "id": 9, "provider": {"label": "Bank"}}])

    def test_kaputte_antwort(self):
        kreis = [{"home_withdrawal": 0, "custody_fee": 1}, "0€"]
        for a in ({}, None, [], "x", [1, 2], [{"home_withdrawal": 99, "custody_fee": -5}]):
            self.assertIsInstance(uv.produkte(a), list)
        self.assertEqual(len(uv.produkte(kreis)), 1)


class AngebotTest(unittest.TestCase):
    def eins(self, p, fest=None):
        a, w = uv.angebot(p, {**KEINE, **(fest or {})})
        json.dumps(a)
        self.assertNotIn(None, a.values(), "leere Felder bleiben weg")
        return a, w

    def test_standarddepot(self):
        a, w = self.eins(produkt(equity_fund="Vanguard FTSE All-World UCITS ETF", bond_fund="Vanguard Global Aggregate Bond UCITS ETF EUR Hedged",
                                 equity_fund_description='Mehr in der <a href="/informer/etf/ie00bk5bqt80/">Suche</a>', bond_fund_description="nichts",
                                 custodian_bank="Baader Bank"), {"anbieter": {"Muster Bank": {"vers": False, "logo": "muster"}}})
        self.assertEqual({k: a[k] for k in ("id", "art", "anbieter", "name", "logo", "vers", "kosten", "rente", "eigenheim", "riester", "wechsel", "min", "start", "stand")},
                         {"id": "s1", "art": "standard", "anbieter": "Muster Bank", "name": "Standarddepot", "logo": "muster", "vers": False, "kosten": 0.2, "rente": False,
                          "eigenheim": True, "riester": False, "wechsel": 150, "min": 10, "start": "2027-01-01", "stand": "2026-12-15"})
        self.assertEqual(a["aktien"], {"name": "Vanguard FTSE All-World UCITS ETF", "isin": "IE00BK5BQT80"})
        self.assertEqual(a["anleihen"], {"name": "Vanguard Global Aggregate Bond UCITS ETF EUR Hedged"})
        self.assertEqual((a["depotbank"], a["url"]), ("Baader Bank", "https://www.musterbank.de/depot"))
        self.assertNotIn("filiale", a)
        self.assertEqual(w, [])

    def test_freies_depot_rechnet_die_fonds_extra(self):
        a, _ = self.eins(frei(id=3), {"anbieter": {"Muster Bank": {"vers": False}}})
        self.assertEqual((a["id"], a["art"], a["kosten"], a["plus"], a["etf"], a["order"], a["rente"]), ("f3", "frei", 0, True, 2000, 1, False))
        self.assertTrue(self.eins(frei(payout_options=["payout_plan", "life_annuity"]))[0]["rente"])
        ohne = frei()
        del ohne["payout_options"]
        self.assertNotIn("rente", self.eins(ohne)[0])

    def test_abo_und_feste_gebuehr_sind_euro_im_jahr(self):
        a, _ = self.eins(frei(custody_fee="59,88€"))
        self.assertEqual((a["kosten"], a["fix"], a["plus"]), (0, 59.88, True))
        # die Quelle rechnet 12 € auf 10.000 € um (0,47 %): übernommen werden der Prozentsatz und die 12 €
        a, _ = self.eins(produkt(running_costs_pct=0.47, running_costs_fix=12, ter=None, custody_fee="12€ + 0,35%"))
        self.assertEqual((a["kosten"], a["fix"]), (0.35, 12))
        self.assertNotIn("plus", a)

    def test_kosten_aus_teilen(self):
        a, _ = self.eins(produkt(running_costs_pct=None, ter="0,18%", custody_fee="0,35%"))
        self.assertEqual(a["kosten"], 0.53)
        # nur die Depotgebühr ist bekannt: die Fonds kommen dazu
        a, _ = self.eins(produkt(running_costs_pct=None, ter=None, custody_fee="0,15%"))
        self.assertEqual((a["kosten"], a["plus"]), (0.15, True))
        # nur die Fondskosten sind bekannt: das sind nicht die Kosten des Angebots
        a, _ = self.eins(produkt(running_costs_pct=None, ter="0,10%", custody_fee=None))
        self.assertNotIn("kosten", a)
        self.assertEqual(a["ter"], 0.1)
        a, _ = self.eins(produkt(running_costs_pct=None, ter=None, custody_fee=None))
        self.assertNotIn("kosten", a)
        a, _ = self.eins(produkt(running_costs_pct=None, ter=None, custody_fee="0€"))
        self.assertNotIn("kosten", a, "0 € Depotgebühr allein sagt nichts über die Kosten")
        a, _ = self.eins(produkt(running_costs_pct=0.5, ter="0,07%", custody_fee="bis 0,43%"))
        self.assertEqual((a["kosten"], a["bis"]), (0.5, True))
        a, _ = self.eins(frei(custody_fee="mind. 1,09%"))
        self.assertEqual((a["kosten"], a["ab"], a["plus"]), (1.09, True, True))
        ohne = frei(custody_fee=None)
        self.assertNotIn("kosten", self.eins(ohne)[0])

    def test_null_kosten_nur_solange_erstattet_wird(self):
        """0 % durch eine Erstattung ist nicht der Preis auf Dauer: gerechnet wird mit den Kosten ohne Erstattung."""
        p = produkt(running_costs_pct=0, ter="0,09%", ter_refund=True, ter_refund_value="Bank erstattet, <b>ohne</b> festes Ende")
        fest = {"zu": {"s1": {"h": uv.wortlaut(p), "erst": "freiwillig, ohne festes Enddatum"}}}
        a, w = self.eins(p, fest)
        self.assertEqual((a["kosten"], a["jetzt"], a["erst"]), (0.09, 0, "freiwillig, ohne festes Enddatum"))
        self.assertNotIn("erstBis", a)
        self.assertEqual(w, ["Muster Bank: nicht geprüft, ob eine Versicherung dahintersteckt"])

    def test_erstattung_in_eigenen_worten_nur_bei_gleichem_wortlaut(self):
        p = produkt(running_costs_pct=0.11, ter="0,11%", ter_refund=True, ter_refund_value="bis Ende 2028", ter_refund_conditions="max. 20.000€")
        eintrag = {"h": uv.wortlaut(p), "erst": "bis Ende 2028, höchstens für 20.000 €", "erstBis": "2028-12-31"}
        fest = {"anbieter": {"Muster Bank": {"vers": False}}, "zu": {"s1": eintrag}}
        a, w = self.eins(p, fest)
        self.assertEqual((a["kosten"], a["jetzt"], a["erst"], a["erstBis"]), (0.11, 0, "bis Ende 2028, höchstens für 20.000 €", "2028-12-31"))
        self.assertEqual(w, [])
        anders = {**p, "ter_refund_value": "bis Ende 2027"}
        a, w = self.eins(anders, fest)
        self.assertEqual(a["erst"], "zeitweise, Bedingungen beim Anbieter prüfen")
        self.assertNotIn("erstBis", a)
        self.assertNotIn("jetzt", a)
        self.assertEqual(w, ["Muster Bank Standarddepot (s1): Bedingungen haben sich geändert"])
        # ohne eigene Worte ebenso, mit eigenem Hinweis
        a, w = self.eins(p, {"anbieter": {"Muster Bank": {"vers": False}}})
        self.assertEqual(a["erst"], "zeitweise, Bedingungen beim Anbieter prüfen")
        self.assertEqual(w, ["Muster Bank Standarddepot (s1): Erstattung noch nicht beschrieben"])
        # fällt die Erstattung weg, ist auch der Text weg
        a, _ = self.eins({**p, "ter_refund": False, "ter_refund_value": None, "ter_refund_conditions": None}, fest)
        self.assertNotIn("erst", a)
        self.assertNotIn("jetzt", a)

    def test_guenstiger_anfang_ohne_erstattung(self):
        # Startpreis der ersten Jahre steht bei der Quelle in einem anderen Feld
        p = produkt(running_costs_pct=0.28, ter="0,10%", custody_fee="0,18%", additional_callout_description="In den ersten zwei Jahren 0,10%")
        fest = {"zu": {"s1": {"h": uv.wortlaut(p), "jetzt": 0.1, "erst": "die ersten 2 Jahre 0,10 %"}}}
        a, _ = self.eins(p, fest)
        self.assertEqual((a["kosten"], a["jetzt"], a["erst"]), (0.28, 0.1, "die ersten 2 Jahre 0,10 %"))

    def test_von_hand_gilt_nur_wo_die_quelle_schweigt(self):
        hand = {"kosten": 0.46, "von": 0.4, "text": "gilt für jede Laufzeit", "quelle": {"name": "Anbieter", "url": "https://x.de/"}, "stand": "2026-12-28"}
        fest = {"zu": {"s1": hand}}
        a, _ = self.eins(produkt(running_costs_pct=None, ter=None, custody_fee=None), fest)
        self.assertEqual((a["kosten"], a["von"], a["text"], a["quelle"], a["stand"]), (0.46, 0.4, "gilt für jede Laufzeit", hand["quelle"], "2026-12-28"))
        a, _ = self.eins(produkt(running_costs_pct=0.55, ter="0,20%"), fest)
        self.assertEqual((a["kosten"], a["stand"]), (0.55, "2026-12-15"))
        self.assertNotIn("von", a)
        self.assertNotIn("quelle", a)
        self.assertNotIn("text", a, "der Text gehört zu den Kosten von Hand")
        # nennt die Quelle nur die Depotgebühr, gelten die gesamten Kosten von Hand
        a, _ = self.eins(produkt(running_costs_pct=None, ter=None, custody_fee="0,30%"), fest)
        self.assertEqual((a["kosten"], a["quelle"]), (0.46, hand["quelle"]))
        self.assertNotIn("plus", a)

    def test_text_von_hand_bringt_seine_quelle_mit(self):
        q = {"name": "Anbieter", "url": "https://x.de/"}
        a, _ = self.eins(produkt(), {"zu": {"s1": {"text": "Für die ganze Laufzeit zugesagt.", "quelle": q, "stand": "2026-12-28"}}})
        self.assertEqual((a["text"], a["quelle"], a["kosten"], a["stand"]), ("Für die ganze Laufzeit zugesagt.", q, 0.2, "2026-12-15"))

    def test_start_von_hand_nur_wo_die_quelle_schweigt(self):
        fest = {"zu": {"s1": {"start": "2027-01-01", "quelle": {"name": "Finanztip", "url": "https://www.finanztip.de/x/"}, "stand": "2026-12-28"}}}
        a, _ = self.eins(produkt(start_date=None), fest)
        self.assertEqual(a["start"], "2027-01-01")
        self.assertNotIn("quelle", a)  # belegt nur den Start, nicht die Kosten
        self.assertEqual(self.eins(produkt(start_date="2027-03-01"), fest)[0]["start"], "2027-03-01")

    def test_versicherung(self):
        fest = {"anbieter": {"Muster Bank": {"name": "Muster", "vers": True, "partner": "Muster Lebensversicherung AG"}}, "zu": {"s2": {"vers": False}}}
        a, w = self.eins(produkt(), fest)
        self.assertEqual((a["anbieter"], a["name"], a["vers"], a["partner"]), ("Muster", "Standarddepot", True, "Muster Lebensversicherung AG"))
        a, w = self.eins(produkt(id=2), fest)
        self.assertIs(a["vers"], False)
        self.assertNotIn("partner", a)

    def test_unbekannter_anbieter_ohne_aussage(self):
        a, w = self.eins(produkt(provider={"label": "Neue Bank"}, label="Neue Bank Depot"))
        self.assertNotIn("vers", a)
        self.assertEqual(w, ["Neue Bank: nicht geprüft, ob eine Versicherung dahintersteckt"])

    def test_garantie_im_namen_wird_nicht_als_depot_ausgegeben(self):
        fest = {"anbieter": {"Muster Bank": {"vers": False}}}
        for name in ("Muster Bank Depot mit Garantie", "Muster Bank Rentenversicherung", "Muster Bank Fondspolice", "Muster Bank Leibrente"):
            a, w = self.eins(produkt(label=name), fest)
            self.assertNotIn("vers", a, name)
            self.assertEqual(len(w), 1, name)

    def test_name_ohne_den_anbieter(self):
        for name, soll in [("Muster Bank Standarddepot – Welt Start", "Standarddepot – Welt Start"), ("Muster Bank", "Muster Bank"), ("MUSTER BANK Flex", "Flex"),
                           ("Muster Bank-Altersvorsorgedepot", "Altersvorsorgedepot"), ("Anders", "Anders")]:
            self.assertEqual(self.eins(produkt(label=name))[0]["name"], soll)
        # der längere der beiden Namen zählt: „HUK“ in der Quelle, „HUK-COBURG“ auf der Seite
        fest = {"anbieter": {"HUK": {"name": "HUK-COBURG", "vers": True}}}
        self.assertEqual(self.eins(produkt(provider={"label": "HUK"}, label="HUK-COBURG Standarddepot"), fest)[0]["name"], "Standarddepot")
        self.assertEqual(self.eins(produkt(), {"zu": {"s1": {"name": "Eigener Name"}}})[0]["name"], "Eigener Name")

    def test_text_der_quelle_kommt_nicht_auf_die_seite(self):
        a, _ = self.eins(produkt(ter_refund=True, ter_refund_value="GEHEIM1", running_costs_description="GEHEIM2", custody_fee_description="GEHEIM3", url="https://partner.example/ref=1",
                                 equity_fund_description="GEHEIM4"))
        self.assertNotIn("GEHEIM", json.dumps(a))
        self.assertNotIn("partner.example", json.dumps(a))

    def test_nur_ordentliche_adressen(self):
        for u in ("http://x.de/", "javascript:alert(1)", "https://x.de/a b", 'https://x.de/"><script>', None, 5, "https://"):
            self.assertNotIn("url", self.eins(produkt(plv_url=u))[0], u)

    def test_html_im_namen_wird_text(self):
        a, _ = self.eins(produkt(equity_fund="Fonds <b>A&amp;B</b>  C", label="Muster Bank <i>Depot</i>"))
        self.assertEqual((a["aktien"]["name"], a["name"]), ("Fonds A&B C", "Depot"))

    def test_filiale(self):
        self.assertIs(self.eins(produkt(support_channels=["tel", "branch"]))[0]["filiale"], True)


class ListeTest(unittest.TestCase):
    FEST = {"anbieter": {"Muster Bank": {"vers": False}}, "zu": {},
            "dazu": [{"id": "x-rente", "anbieter": "Muster Leben", "name": "Rente 80", "art": "garantie", "garantie": 80, "vers": True, "quelle": {"name": "x", "url": "https://x.de/"}, "stand": "2026-12-28"}]}

    def test_quelle_und_eigene_zusammen(self):
        l, w = uv.liste([produkt(id=2), frei(id=1), produkt(id=1)], self.FEST)
        self.assertEqual([x["id"] for x in l], ["f1", "s1", "s2", "x-rente"])
        self.assertEqual(w, [])

    def test_ausgeblendet_doppelt_leer(self):
        leer = {"id": 28, "label": "Muster Bank Neu", "status": "published", "provider": {"label": "Neuling"}, "home_withdrawal": None, "custody_fee": None, "etf_count": None}
        l, _ = uv.liste([produkt(id=1), produkt(id=1), produkt(id=2, status="draft"), produkt(id=None), produkt(id=4, label=None), produkt(id=5, provider=None), leer], self.FEST)
        self.assertEqual([x["id"] for x in l], ["s1", "x-rente"])
        # von einem geprüften Anbieter zählt auch ein Angebot ohne Zahlen: Es zeigt, dass eine Versicherung dahintersteckt
        l, _ = uv.liste([{**leer, "provider": {"label": "Muster Bank"}}], self.FEST)
        self.assertEqual([x["id"] for x in l], ["f28", "x-rente"])

    def test_wegfallende_eintraege_werden_gemeldet(self):
        fest = {**self.FEST, "zu": {"s77": {"vers": False}}}
        _, w = uv.liste([produkt(id=1)], fest)
        self.assertEqual(w, ["s77: in der Quelle nicht mehr vorhanden"])


class LaufTest(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        self.cache, self.ops = self.d / "cache", self.d / "ops"
        self.fest = self.d / "fest.json"
        self.fest.write_text(json.dumps({"anbieter": {"Muster Bank": {"vers": False}}, "zu": {}, "dazu": []}), encoding="utf-8")

    def lauf(self, fn, **k):
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus):
            fn(SimpleNamespace(**{"cache": str(self.cache), "ops_dir": str(self.ops), "fest": str(self.fest), "alt": None, **k}))
        return json.loads(aus.getvalue())

    def holen(self, antworten):
        def get(url, **_):
            x = antworten[url]
            if isinstance(x, Exception):
                raise x
            return x
        with mock.patch.object(uv, "get", get):
            return self.lauf(uv.holen)

    def test_holen(self):
        a = nuxt([produkt(id=i) for i in range(1, 61)])
        r = self.holen({uv.SEITE: SEITE, uv.adresse(SEITE): json.dumps(a)})
        self.assertEqual((r["fehler"], r["gesperrt"], r["anzahl"]), ([], [], 60))
        self.assertEqual(len(json.loads((self.cache / "angebote.json").read_text(encoding="utf-8"))), 60)

    def test_zu_wenige_werden_nicht_uebernommen(self):
        r = self.holen({uv.SEITE: SEITE, uv.adresse(SEITE): json.dumps(nuxt([produkt(id=i) for i in range(1, 20)]))})
        self.assertIn("nur 19 Angebote", json.dumps(r["fehler"], ensure_ascii=False))
        self.assertFalse((self.cache / "angebote.json").exists())

    def test_stoerungen(self):
        self.assertEqual(self.holen({uv.SEITE: PermissionError("proxy")})["gesperrt"], ["www.finanzfluss.de"])
        self.assertTrue(self.holen({uv.SEITE: "<html></html>"})["fehler"])
        self.assertTrue(self.holen({uv.SEITE: None})["fehler"])
        self.assertTrue(self.holen({uv.SEITE: SEITE, uv.adresse(SEITE): "kein json"})["fehler"])
        self.assertTrue(self.holen({uv.SEITE: SEITE, uv.adresse(SEITE): RuntimeError("500")})["fehler"])
        self.assertFalse((self.cache / "angebote.json").exists())

    def lege(self, produkte):
        self.cache.mkdir(exist_ok=True)
        (self.cache / "angebote.json").write_text(json.dumps(produkte), encoding="utf-8")

    def ops_lesen(self, r):
        ops = [o for teil in r["dateien"] for o in teil]
        self.assertTrue(all(o["op"] == "set" for o in ops))
        return {f"{o['collection']}/{o['doc_id']}": json.loads(Path(o["file_path"]).read_text(encoding="utf-8")) for o in ops}

    def test_plan_schreibt_die_liste_einmal(self):
        self.lege([produkt(id=i) for i in range(1, 61)])
        r = self.lauf(uv.plan)
        doc = self.ops_lesen(r)["vorsorge/liste"]
        self.assertEqual((len(doc["angebote"]), r["angebote"], r["warnungen"]), (60, 60, []))
        self.assertRegex(doc["stand"], r"^\d{4}-\d\d-\d\dT")
        self.assertTrue(doc["h"])
        # dieselben Angebote ein zweites Mal: der Bestand bleibt, nur ein neuer Tag wird vermerkt
        alt = self.d / "alt.jsonl"
        alt.write_text(json.dumps({"id": "liste", "version": 3, "data": doc}) + "\n", encoding="utf-8")
        r = self.lauf(uv.plan, alt=str(alt))
        self.assertEqual((r["ops"], r["unveraendert"]), (0, 1))
        frueher = {**doc, "stand": "2020-01-01T04:00:00+01:00"}
        alt.write_text(json.dumps({"id": "liste", "version": 3, "data": frueher}) + "\n", encoding="utf-8")
        self.assertEqual(self.lauf(uv.plan, alt=str(alt))["ops"], 1, "der Stand soll zeigen, dass heute nachgesehen wurde")

    def test_plan_ohne_neue_antwort(self):
        """Fällt die Quelle aus, bleibt der gespeicherte Bestand mit seinem alten Stand – neue feste Angaben kommen trotzdem dazu."""
        self.lege([produkt(id=i) for i in range(1, 61)])
        doc = self.ops_lesen(self.lauf(uv.plan))["vorsorge/liste"]
        doc["stand"] = "2026-12-01T04:00:00+01:00"
        alt = self.d / "alt.jsonl"
        alt.write_text(json.dumps({"id": "liste", "data": doc}) + "\n", encoding="utf-8")
        (self.cache / "angebote.json").unlink()
        r = self.lauf(uv.plan, alt=str(alt))
        self.assertEqual(r["ops"], 0)
        fest = json.loads(self.fest.read_text(encoding="utf-8"))
        fest["dazu"] = ListeTest.FEST["dazu"]
        self.fest.write_text(json.dumps(fest), encoding="utf-8")
        neu = self.ops_lesen(self.lauf(uv.plan, alt=str(alt)))["vorsorge/liste"]
        self.assertEqual((len(neu["angebote"]), neu["stand"]), (61, "2026-12-01T04:00:00+01:00"))
        fest["dazu"] = []
        self.fest.write_text(json.dumps(fest), encoding="utf-8")
        alt.write_text(json.dumps({"id": "liste", "data": neu}) + "\n", encoding="utf-8")
        weg = self.ops_lesen(self.lauf(uv.plan, alt=str(alt)))["vorsorge/liste"]
        self.assertEqual(len(weg["angebote"]), 60, "ein gestrichenes eigenes Angebot verschwindet auch wieder")

    def test_plan_ganz_ohne_daten(self):
        self.cache.mkdir()
        r = self.lauf(uv.plan)
        self.assertTrue(r["fehler"])
        self.assertEqual(r.get("ops", 0), 0)


class FestTest(unittest.TestCase):
    """Die von Hand gepflegte Datei: jede Aussage braucht eine Quelle und einen Stand, nichts darf ins Leere zeigen."""
    FELDER = {"id", "anbieter", "name", "art", "garantie", "vers", "partner", "kosten", "von", "ab", "plus", "fix", "text", "jetzt", "erst", "erstBis", "rente", "filiale", "min", "start",
              "url", "quelle", "stand", "logo", "aktien", "anleihen", "eigenheim", "riester", "etf"}

    @classmethod
    def setUpClass(cls):
        cls.f = json.loads((REPO / "vorsorge-fest.json").read_text(encoding="utf-8"))

    def test_aufbau(self):
        self.assertEqual(set(self.f), {"stand", "anbieter", "zu", "dazu"})
        date.fromisoformat(self.f["stand"])

    def test_anbieter(self):
        tabelle = re.search(r"const TABELLE = `\n(.*?)`;", (REPO / "firmen.js").read_text(encoding="utf-8"), re.S)[1]
        firmen = {n.strip() for z in tabelle.splitlines() if z and not z.startswith("#") for n in z.split("|")[2].split(",")}
        for name, x in self.f["anbieter"].items():
            self.assertLessEqual(set(x), {"name", "logo", "vers", "partner", "quelle", "url"}, name)
            if "logo" in x:
                self.assertTrue(x["logo"][3:] in firmen if x["logo"].startswith("fa:") else (REPO / "logos" / (x["logo"] + ".webp")).is_file(), x["logo"])
            if x.get("vers"):
                self.quelle(x["quelle"], name)
            else:
                self.assertNotIn("partner", x, name)
            if "url" in x:
                self.assertTrue(uv.gute_adresse(x["url"]), name)

    def test_logos_auch_bei_eigenen_angeboten(self):
        # ERGO, Stuttgarter und Zurich kommen nur in den eigenen Angeboten vor; ihr Logo hängt trotzdem am Anbieter
        logo = {x["anbieter"]: uv.mit_logo(x, self.f).get("logo") for x in self.f["dazu"]}
        self.assertEqual({k: logo[k] for k in ("Allianz", "ERGO", "R+V", "Zurich", "Württembergische", "Volkswohl Bund", "Union Investment", "Stuttgarter")},
                         {"Stuttgarter": "fa:Stuttgarter Versicherung", "Allianz": "avd-allianz", "ERGO": "avd-ergo", "R+V": "avd-ruv", "Zurich": "avd-zurich", "Württembergische": "avd-wuerttembergische",
                          "Volkswohl Bund": "avd-volkswohl-bund", "Union Investment": "kvg-union-investment"})

    def quelle(self, q, wo):
        self.assertEqual(set(q), {"name", "url"}, wo)
        self.assertTrue(uv.gute_adresse(q["url"]), wo)
        self.assertTrue(2 <= len(q["name"]) <= 40, wo)

    def test_zu(self):
        for i, x in self.f["zu"].items():
            self.assertRegex(i, r"^[sf]\d{1,3}$")
            self.assertLessEqual(set(x), {"h", "name", "vers", "partner", "kosten", "von", "ab", "plus", "text", "jetzt", "erst", "erstBis", "start", "quelle", "stand", "url"}, i)
            if "erst" in x:
                self.assertRegex(x["h"], r"^[0-9a-f]{12}$", i)
            if {"kosten", "text", "start"} & set(x):
                self.quelle(x["quelle"], i)
                date.fromisoformat(x["stand"])
            if "start" in x:
                date.fromisoformat(x["start"])
            self.texte(x, i)

    def texte(self, x, wo):
        for k, lang in (("text", 170), ("erst", 150), ("name", 60)):
            if k in x:
                self.assertLessEqual(len(x[k]), lang, f"{wo} {k}")
                self.assertNotRegex(x[k], r"[<>]|  |\s$", wo)
        if "von" in x:
            self.assertLess(x["von"], x["kosten"], wo)
        if "erstBis" in x:
            date.fromisoformat(x["erstBis"])

    def test_dazu(self):
        ids = [x["id"] for x in self.f["dazu"]]
        self.assertEqual(len(ids), len(set(ids)))
        for x in self.f["dazu"]:
            self.assertRegex(x["id"], r"^x-[a-z0-9-]{3,30}$")
            self.assertLessEqual(set(x), self.FELDER, x["id"])
            self.assertIn(x["art"], uv.ARTEN, x["id"])
            self.assertEqual("garantie" in x, x["art"] == "garantie", x["id"])
            if x["art"] == "garantie":
                self.assertIn(x["garantie"], (80, 100), x["id"])
            self.assertIn("vers", x, x["id"])
            self.quelle(x["quelle"], x["id"])
            date.fromisoformat(x["stand"])
            self.texte(x, x["id"])

    def test_garantie_mit_und_ohne_versicherung(self):
        g = [x for x in self.f["dazu"] if x["art"] == "garantie"]
        self.assertGreaterEqual(len(g), 6)
        self.assertEqual({x["garantie"] for x in g}, {80, 100})
        self.assertEqual({x["vers"] for x in g}, {True, False})

    def test_nichts_privates(self):
        self.assertNotRegex((REPO / "vorsorge-fest.json").read_text(encoding="utf-8"), re.compile(r"@|gmail", re.I))


if __name__ == "__main__":
    unittest.main()
