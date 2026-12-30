#!/usr/bin/env python3
"""Versicherungen: Renten-, Lebens-, Risikolebens- und Berufsunfähigkeitsversicherungen für die Seite aufbereiten.

Quellen:
  - Vergleichsseite von Finanzfluss (www.finanzfluss.de) mit den ETF-Rentenversicherungen: Kosten, Rentenfaktor, Bedingungen,
  - versicherung-fest.json, von Hand gepflegt: alle anderen Angebote mit Quelle und Stand. Preise sind Beispiele der Anbieter
    für die genannte Person, Noten und Zinsen stehen dort nur, wenn eine der genannten Seiten sie nennt.

Regeln:
  - Kosten einer Police werden nur übernommen, wenn jeder Teil des Textes verstanden ist. Sonst fehlen sie, und der Lauf meldet es:
    Mit einem übersehenen Teil sähe das Angebot zu günstig aus.
  - Nennt die Quelle eine Spanne, gilt der höhere Wert, der niedrigere steht daneben (…Ab).
  - Die Links der Quelle sind Werbelinks und werden nicht übernommen.

Felder einer Police (id rv-e…): bp (% vom Beitrag), gp (% vom Guthaben im Jahr), gpMin (€ im Jahr), fix (€ im Jahr), fixBis (die
Gebühr entfällt ab so viel eingezahltem Geld), zp (% von Zuzahlungen), entn (€ je Entnahme), rp (% der Rente), rpEin (% des
Guthabens zum Rentenbeginn), rfg und rfa (Rentenfaktor garantiert und aktuell, € im Monat je 10.000 €), min (€ im Monat), zuz
(von, bis), etf (Zahl der ETFs), bis (Entnahmen bis zu diesem Alter), ff + platz + von (Bewertung und Platz bei Finanzfluss),
einmalig (Honorar für den Abschluss, €), depot, sonder, plan, teil, pause, nurGz, pib (Produktinfos), stand. Was fehlt, ist nicht bekannt.
Die Felder der eigenen Angebote beschreibt tests/web/test_versicherung.py.

Aufrufe:
  python3 -I update_versicherung.py holen --cache DIR
        legt DIR/angebote.json ab. Eine lückenhafte Antwort wird nicht übernommen.
  python3 -I update_versicherung.py plan --cache DIR --ops-dir OPS --fest versicherung-fest.json [--alt EXPORT]
        baut versicherung/liste und schreibt sie, wenn sich etwas geändert hat oder der Stand von gestern ist.

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import update_vorsorge  # noqa: E402
from update_vorsorge import HOST, gute_adresse, tag, text  # noqa: E402

VERGLEICH = "etf-rentenversicherung"
SEITE = f"{HOST}/vergleich/{VERGLEICH}/"
FELDER = ("effective_costs_pa_Savings_phase", "guaranteed_pension_factor")  # daran sind die Policen in der Antwort zu erkennen
MINDEST = 8
HOECHSTENS = {"bp": 20, "gp": 5, "fix": 500}  # darüber ist etwas falsch gelesen


# ------------------------------------------------------------------ Lesen
def nummer(z):
    return float(z.replace(".", "").replace(",", "."))


def glatt(w):
    return int(w) if float(w).is_integer() else w


def zahl(v):
    """„27,50“ → 27.5; alles andere („keine Angabe“, eine Spanne) ist None."""
    return glatt(nummer(v)) if isinstance(v, str) and re.fullmatch(r"\s*\d{1,3}(?:,\d+)?\s*", v) else None


def einheit(v, zeichen):
    """Die erste Zahl vor dem Zeichen: „1,5%“ → 1.5, „299€ über maiwerk“ → 299."""
    m = re.search(r"(\d[\d.]*(?:,\d+)?)\s*" + re.escape(zeichen), v) if isinstance(v, str) else None
    return glatt(nummer(m.group(1))) if m else None


def betraege(v):
    """„500€ - 40.000€“ → [500, 40000], ohne Obergrenze nur [200]."""
    z = [glatt(nummer(x)) for x in re.findall(r"(\d[\d.]*(?:,\d+)?)\s*€", v)] if isinstance(v, str) else []
    return z[:2] or None


def sparkosten(v):
    """„4% vom Beitrag + 0,22% vom Guthaben“ → {bp: 4, gp: 0.22}. None, wenn ein Teil unverständlich ist."""
    if not text(v, 200):
        return None
    aus = {}
    for teil in text(v, 200).split("+"):
        if "Sonderzahlung" in teil or "Zuzahlung" in teil:
            continue  # gilt nur für Extra-Zahlungen
        prozent, euro = "%" in teil, "€" in teil
        k = "bp" if prozent and "Beitrag" in teil else "gp" if prozent and re.search(r"Gut(?:ha|ah)ben", teil) else "fix" if euro and "Fix" in teil else None
        z = [nummer(x) for x in re.findall(r"(\d[\d.]*(?:,\d+)?)\s*[%€]", teil)]
        if not k or not z or max(z) > HOECHSTENS[k]:
            return None
        aus[k] = glatt(max(z))
        if min(z) < max(z):
            aus[k + "Ab"] = glatt(min(z))
    return aus or None


# ------------------------------------------------------------------ Aufbereiten
def police(p, fest):
    """Eine ETF-Rentenversicherung der Quelle für die Seite: (Angebot, Hinweise für den Lauf)."""
    roh_name, voll = text(p["provider"]["label"]), text(p["label"])
    anbieter = fest["namen"].get(roh_name) or roh_name
    m = re.match(re.escape(roh_name) + r"[\s–-]+(?=\S)", voll, re.I)
    a = {"id": f"rv-e{p['id']}", "b": "rv", "art": "etf", "anbieter": anbieter, "name": (voll[m.end():] if m else voll).strip('"„“ '), "logo": fest["logos"].get(anbieter),
         "zahlung": "monat", "min": einheit(p.get("minimum_contribution_per_month"), "€"), "zuz": betraege(p.get("amount_of_copayment"))}
    warn, kosten = [], sparkosten(p.get("effective_costs_pa_Savings_phase"))
    if kosten:
        a.update(kosten)
        klein = text(p.get("effective_costs_pa_Savings_phase_description"), 2000) or ""
        m = re.search(r"min\.\s*(\d+)\s*€ vom Guthaben", klein)
        if m and "gp" in a:
            a["gpMin"] = int(m.group(1))
        m = re.search(r"Beiträge.{0,60}min\.\s*([\d.]+)\s*€, entfällt diese Gebühr", klein)
        if m and "fix" in a:
            a["fixBis"] = glatt(nummer(m.group(1)))
    else:
        warn.append(f"{anbieter} {a['name']}: Kosten nicht lesbar ({text(p.get('effective_costs_pa_Savings_phase'), 60) or 'leer'})")
    rente = p.get("costs_payout_phase")
    a.update({"zp": einheit(p.get("costs_copayment"), "%"), "entn": einheit(p.get("costs_per_capital_withdrawal"), "€"), "rp": einheit(rente, "%"),
              "rfg": zahl(p.get("guaranteed_pension_factor")), "rfa": zahl(p.get("current_pension_factor"))})
    m = re.search(r"einmalig\s*(\d[\d.]*(?:,\d+)?)\s*% des Guthabens", rente) if isinstance(rente, str) else None
    if m:
        a["rpEin"] = glatt(nummer(m.group(1)))
    if isinstance(p.get("number_of_etfs"), int):
        a["etf"] = p["number_of_etfs"]
    m = re.search(r"bis (\d{2,3}) Jahre", str(p.get("free_withdrawal_of_capital")))
    a["bis"] = int(m.group(1)) if m else None
    a["ff"] = glatt(round(p["rating"], 1)) if isinstance(p.get("rating"), (int, float)) and 0 < p["rating"] <= 5 else None
    a["einmalig"] = einheit(p.get("placement_commission"), "€")
    gut = " ".join(str(f.get("feature")) for f in p.get("special_features") or [] if isinstance(f, dict) and f.get("rating") is True)
    nach = [str(x.get("description")).strip() for x in p.get("inheritance") or [] if isinstance(x, dict) and x.get("label") == "nach Rentenbeginn"]
    a.update({"depot": "Übertrag in Depot" in gut or None, "sonder": "Sondervermögen" in gut or None, "plan": p.get("payment_plan") is True or None,
              "teil": p.get("partial_pension") is True or None, "pause": p.get("break_in_contributions") is True or None,
              "nurGz": any(x.startswith("nur Rentengarantiezeit") for x in nach) or None, "url": SEITE})
    pib = str(p.get("pi_sheet_link")).strip()
    a["pib"] = pib if gute_adresse(pib) and pib.startswith("https://assets.finanzfluss.de/") else None
    a.update({"quellen": [{"name": "Finanzfluss", "url": SEITE}], "stand": tag(p.get("date_updated"))})
    return {k: v for k, v in a.items() if v is not None}, warn


def eigene(fest):
    """Die Angebote von Hand, mit dem Logo ihres Anbieters aus der Tabelle, wenn sie keines nennen."""
    return [{**x, "logo": x.get("logo") or fest["logos"][x["anbieter"]]} if x.get("logo") or x["anbieter"] in fest["logos"] else dict(x) for x in fest["angebote"]]


def liste(roh, fest):
    """Die Policen der Quelle, beste Bewertung zuerst, dann die Angebote von Hand; dazu die Hinweise für den Lauf."""
    aus, warn = {}, []
    for p in roh:
        if not isinstance(p, dict) or p.get("status", "published") != "published" or not isinstance(p.get("id"), int) or not text(p.get("label")) \
                or not isinstance(p.get("provider"), dict) or not text(p["provider"].get("label")):
            continue
        a, w = police(p, fest)
        if a["id"] not in aus:
            aus[a["id"]] = (-float(p["rating"]) if "ff" in a else 0, len(aus), a)
            warn += w
    policen = [a for _, _, a in sorted(aus.values(), key=lambda x: x[:2])]
    for i, a in enumerate(policen):
        a.update({"platz": i + 1, "von": len(policen)})
    return policen + eigene(fest), warn


def ohne_abruf(alt, fest):
    return [x for x in alt.get("angebote") or [] if re.fullmatch(r"rv-e\d+", str(x.get("id")))] + eigene(fest)


# ------------------------------------------------------------------ Abruf und Plan
def holen(a):
    update_vorsorge.holen(a, VERGLEICH, FELDER, MINDEST)


def plan(a):
    update_vorsorge.plan(a, "versicherung", liste, ohne_abruf, "angebote")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("holen").add_argument("--cache", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--cache", required=True)
    p.add_argument("--fest", required=True)
    for o in ("--ops-dir", "--alt"):
        p.add_argument(o)
    a = ap.parse_args()
    {"holen": holen, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    main()
