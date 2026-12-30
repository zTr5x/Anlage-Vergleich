#!/usr/bin/env python3
"""Altersvorsorgedepot: Angebote holen und für die Seite aufbereiten.

Quellen:
  - Vergleichsseite von Finanzfluss (www.finanzfluss.de): Kosten, Fonds und Bedingungen je Angebot,
  - vorsorge-fest.json, von Hand gepflegt mit Quelle und Stand: hinter welchem Angebot eine Lebensversicherung steckt,
    Erstattungen in eigenen Worten, Kosten, die nur der Anbieter selbst nennt, und Angebote, die die Vergleichsseite
    nicht führt (vor allem die mit Garantie).

Regeln, damit die Kosten nicht zu schön aussehen:
  - "kosten" sind immer die Kosten auf Dauer. Was eine Erstattung am Anfang spart, steht getrennt in "jetzt" und "erst".
  - Eine Erstattung wird nur beschrieben, solange der Wortlaut der Quelle derselbe ist wie beim Lesen (Prüfsumme "h").
    Ändert er sich, steht dort ein allgemeiner Hinweis, und der Lauf meldet es.
  - Kosten von Hand gelten nur, wo die Quelle keine oder nur einen Teil nennt, ein Starttermin von Hand nur, wo sie keinen nennt.
  - Ob eine Versicherung dahintersteckt, wird nie geraten: Bei neuen Anbietern bleibt das Feld leer, und der Lauf meldet es.

Felder eines Angebots: id (s… Standarddepot, f… freies Depot, x-… von Hand), anbieter, name, logo, art (standard, frei,
gemanagt, garantie), garantie (80 oder 100), vers + partner, kosten (% im Jahr), plus (Fondskosten kommen dazu), ab, bis, von,
fix (€ im Jahr), jetzt + erst + erstBis, ter, text, rente, eigenheim, riester, filiale, wechsel (€), min (€), etf, order (€),
orderPz (%), sparPz (%), start, aktien, anleihen, depotbank, url, quelle, stand. Was fehlt, ist nicht bekannt.

Aufrufe:
  python3 -I update_vorsorge.py holen --cache DIR
        legt DIR/angebote.json ab. Eine lückenhafte Antwort wird nicht übernommen.
  python3 -I update_vorsorge.py plan --cache DIR --ops-dir OPS --fest vorsorge-fest.json [--alt EXPORT]
        baut vorsorge/liste und schreibt sie, wenn sich etwas geändert hat oder der Stand von gestern ist.

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import hashlib
import html
import json
import os
import re
import sys
from datetime import date, datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_edelmetall import ISIN, TZ, dateien, get, lade_export, sha  # noqa: E402

HOST = "https://www.finanzfluss.de"
VERGLEICH = "altersvorsorgedepot"
SEITE = f"{HOST}/vergleich/{VERGLEICH}/"
FELDER = ("home_withdrawal", "custody_fee")  # daran sind die Angebote in der Antwort zu erkennen
MINDEST = 50  # so viele Angebote muss eine Antwort haben, sonst ist sie unvollständig
ARTEN = ("standard", "frei", "gemanagt", "garantie")
ALLGEMEIN = "zeitweise, Bedingungen beim Anbieter prüfen"
# Bei solchen Namen reicht "der Anbieter ist eine Bank" nicht, um eine Versicherung auszuschließen
VERDACHT = re.compile(r"garant|versicherung|police|leibrente", re.I)


# ------------------------------------------------------------------ Lesen
def text(v, lang=90):
    """Reiner Text ohne HTML, None wenn nichts bleibt."""
    if not isinstance(v, str):
        return None
    t = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", v)).split())
    return t[:lang].strip() or None


def kosten(v):
    """„12€ + 0,35%“ → {eur: 12, pz: 0.35}; „mind.“ und „ab“ setzen ab, „bis“ setzt bis. Unlesbares ergibt {}."""
    if not isinstance(v, str):
        return {}
    aus = {}
    for zahl, einheit in re.findall(r"(\d[\d.]*(?:,\d+)?)\s*(€|%)", v):
        w = float(zahl.replace(".", "").replace(",", "."))
        if einheit == "%" and w > 20:
            continue
        aus.setdefault("eur" if einheit == "€" else "pz", w)
    if aus and re.search(r"\b(?:mind\.|mindestens|ab)\s*\d", v):
        aus["ab"] = True
    if aus and re.search(r"\bbis\s*(?:zu\s*)?\d", v):
        aus["bis"] = True
    return aus


def adresse(seite, vergleich=VERGLEICH):
    """Adresse der Daten zur Vergleichsseite; sie enthält eine Kennung, die sich mit jeder neuen Fassung ändert."""
    m = re.search(r'"(/vergleich/' + re.escape(vergleich) + r'/_payload\.json\?[A-Za-z0-9_=&.-]{1,120})"', seite or "")
    return HOST + m.group(1) if m else None


def produkte(a, felder=FELDER):
    """Alle Angebote aus der Antwort (Nuxt): eine Liste, in der jeder Wert auf die Nummer eines anderen zeigt."""
    if not isinstance(a, list):
        return []

    def wert(i, tiefe=0):
        if not isinstance(i, int) or isinstance(i, bool) or not 0 <= i < len(a) or tiefe > 6:
            return None
        v = a[i]
        if isinstance(v, dict):
            return {k: wert(j, tiefe + 1) for k, j in v.items()}
        if isinstance(v, list):
            if v and isinstance(v[0], str):
                return wert(v[1], tiefe + 1) if len(v) > 1 else None
            return [wert(j, tiefe + 1) for j in v]
        return v
    return [wert(i) for i, v in enumerate(a) if isinstance(v, dict) and all(f in v for f in felder)]


def gute_adresse(u):
    return isinstance(u, str) and len(u) <= 300 and bool(re.fullmatch(r"https://[a-z0-9.-]+\.[a-z]{2,}(?:/[^\s\"'<>\\]*)?", u))


def wortlaut(p):
    """Prüfsumme über alles, was die Quelle zu Erstattung und Gebühren schreibt."""
    t = [text(p.get(k), 2000) for k in ("ter_refund_value", "ter_refund_conditions", "custody_fee_description", "running_costs_description", "ter_description")]
    extra = text(p.get("additional_callout_description"), 2000)
    # dort stehen sonst Prämien; für die Kosten zählt es nur mit einem Prozentsatz
    t.append(extra if extra and "%" in extra else None)
    return hashlib.sha1(json.dumps(t, ensure_ascii=False).encode("utf-8")).hexdigest()[:12]


def tag(v):
    try:
        return date.fromisoformat(str(v)[:10]).isoformat()
    except ValueError:
        return None


# ------------------------------------------------------------------ Aufbereiten
def dauerkosten(p, standard):
    """Kosten auf Dauer als {kosten, plus, ab, bis, fix, ter}; ohne sichere Angabe bleibt "kosten" weg."""
    depot, ter = kosten(p.get("custody_fee")), kosten(p.get("ter")).get("pz")
    pz, eur = depot.get("pz"), depot.get("eur")
    aus = {k: True for k in ("ab", "bis") if depot.get(k)}
    if not standard:
        if pz is None and eur is None:
            return {}
        aus.update({"kosten": pz or 0, "plus": True})
        if eur:
            aus["fix"] = eur
        return aus
    alles = p.get("running_costs_pct") if isinstance(p.get("running_costs_pct"), (int, float)) and not isinstance(p.get("running_costs_pct"), bool) else None
    if alles is not None and not 0 <= alles <= 5:
        alles = None
    teile = round((ter or 0) + (pz or 0), 4)
    if eur and pz is not None:
        # die Quelle rechnet die feste Gebühr auf ein Beispieldepot um; hier bleibt sie getrennt
        aus.update({"kosten": pz, "fix": eur})
    elif alles is not None:
        k = max(alles, teile) if p.get("ter_refund") else alles
        if k or not p.get("ter_refund"):
            aus["kosten"] = k
    elif ter is not None and (pz is not None or eur == 0):
        aus["kosten"] = teile
    elif pz is not None:
        aus.update({"kosten": pz, "plus": True})
    elif ter is not None:
        aus["ter"] = ter
    if "kosten" not in aus:
        aus.pop("ab", None)
        aus.pop("bis", None)
    return aus


def angebot(p, fest):
    """Ein Angebot der Quelle für die Seite: (Angebot, Hinweise für den Lauf)."""
    standard = "running_costs_pct" in p
    aid = ("s" if standard else "f") + str(p["id"])
    roh_name, voll = text(p["provider"]["label"]), text(p["label"])
    anb, zu, warn = fest["anbieter"].get(roh_name) or {}, fest["zu"].get(aid) or {}, []
    anbieter = anb.get("name") or roh_name
    a = {"id": aid, "art": "standard" if standard else "frei", "anbieter": anbieter}

    name = voll
    for vorn in sorted((anbieter, roh_name), key=len, reverse=True):
        m = re.match(re.escape(vorn) + r"[\s–-]+(?=\S)", voll, re.I)
        if m:
            name = voll[m.end():]
            break
    a["name"] = zu.get("name") or name
    if anb.get("logo"):
        a["logo"] = anb["logo"]

    vers = zu.get("vers", anb.get("vers"))
    if vers is False and "vers" not in zu and VERDACHT.search(voll):
        vers = None
    if vers is None:
        warn.append(f"{anbieter}: nicht geprüft, ob eine Versicherung dahintersteckt")
    else:
        a["vers"] = vers
        partner = zu.get("partner") or anb.get("partner")
        if vers and partner:
            a["partner"] = partner

    a.update(dauerkosten(p, standard))
    a["stand"] = tag(p.get("data_as_of"))
    hand = "kosten" in zu and ("kosten" not in a or a.get("plus", False))
    if hand:
        for k in ("ter", "plus", "ab", "bis"):
            a.pop(k, None)
        a.update({k: zu[k] for k in ("kosten", "von", "ab", "plus") if k in zu}, stand=zu["stand"], quelle=zu["quelle"])
    if "text" in zu and (hand or "kosten" not in zu):
        a.update({"text": zu["text"], "quelle": zu["quelle"]})

    # Erstattung oder günstiger Anfang: eigene Worte nur, solange die Quelle dasselbe schreibt
    if "erst" in zu and zu.get("h") == wortlaut(p):
        a.update({"erst": zu["erst"], "jetzt": zu.get("jetzt", 0)})
        if zu.get("erstBis"):
            a["erstBis"] = zu["erstBis"]
    else:
        if "erst" in zu:
            warn.append(f"{anbieter} {a['name']} ({aid}): Bedingungen haben sich geändert")
        elif p.get("ter_refund"):
            warn.append(f"{anbieter} {a['name']} ({aid}): Erstattung noch nicht beschrieben")
        if p.get("ter_refund"):
            a["erst"] = ALLGEMEIN

    for feld, quelle in (("rente", "annuity_available"), ("eigenheim", "home_withdrawal"), ("riester", "riester_service")):
        if isinstance(p.get(quelle), bool):
            a[feld] = p[quelle]
    if isinstance(p.get("payout_options"), list):
        a["rente"] = "life_annuity" in p["payout_options"]
    if "branch" in (p.get("support_channels") or []):
        a["filiale"] = True
    for feld, quelle in (("wechsel", "transfer_out_fee"), ("min", "min_savings_rate"), ("order", "order_fee")):
        a[feld] = kosten(p.get(quelle)).get("eur")
    a["orderPz"], a["sparPz"] = kosten(p.get("order_fee")).get("pz"), kosten(p.get("savings_plan_fee")).get("pz")
    if isinstance(p.get("etf_count"), str) and re.fullmatch(r"\d{1,3}(?:\.\d{3})+|\d{1,6}", p["etf_count"].strip()):
        a["etf"] = int(p["etf_count"].replace(".", ""))
    a["start"] = tag(p.get("start_date")) or zu.get("start")
    for feld, quelle in (("aktien", "equity_fund"), ("anleihen", "bond_fund")):
        if text(p.get(quelle)):
            a[feld] = {"name": text(p[quelle])}
            m = re.search(r"/informer/etf/([a-z0-9]{12})/", str(p.get(quelle + "_description")), re.I)
            if m and ISIN.match(m.group(1).upper()):
                a[feld]["isin"] = m.group(1).upper()
    a["depotbank"] = text(p.get("custodian_bank"), 60)
    a["url"] = next((u for u in (p.get("plv_url"), zu.get("url"), anb.get("url")) if gute_adresse(u)), None)
    # ganze Zahlen ohne Komma ablegen
    return {k: int(v) if isinstance(v, float) and v.is_integer() else v for k, v in a.items() if v is not None}, warn


def liste(roh, fest):
    """Alle Angebote der Quelle und die von Hand, nach Kennung sortiert, dazu die Hinweise für den Lauf (jeder einmal)."""
    aus, warn = {}, []
    for p in roh:
        if not isinstance(p, dict) or p.get("status", "published") != "published" or not isinstance(p.get("id"), int) or not text(p.get("label")) \
                or not text((p.get("provider") or {}).get("label")):
            continue
        a, w = angebot(p, fest)
        if a["id"] in aus or not any(k in a for k in ("vers", "kosten", "jetzt", "ter", "aktien", "min", "start", "url")):
            continue
        aus[a["id"]] = a
        warn += w
    warn += [f"{i}: in der Quelle nicht mehr vorhanden" for i in fest["zu"] if i not in aus]
    eigene = [mit_logo(x, fest) for x in fest["dazu"]]
    return sorted(aus.values(), key=lambda x: (x["id"][0], int(x["id"][1:]))) + eigene, list(dict.fromkeys(warn))


def mit_logo(x, fest):
    """Eigene Angebote bekommen das Logo ihres Anbieters aus der Tabelle, wenn sie keines nennen."""
    if x.get("logo"):
        return dict(x)
    logo = next((b["logo"] for n, b in fest["anbieter"].items() if (b.get("name") or n) == x["anbieter"] and b.get("logo")), None)
    return {**x, "logo": logo} if logo else dict(x)


# ------------------------------------------------------------------ Abruf und Plan
def holen(a, vergleich=VERGLEICH, felder=FELDER, mindest=MINDEST):
    """Legt DIR/angebote.json ab. update_versicherung.py holt damit einen anderen Vergleich derselben Seite."""
    os.makedirs(a.cache, exist_ok=True)
    res = {"fehler": [], "gesperrt": [], "anzahl": 0}
    try:
        ziel = adresse(get(f"{HOST}/vergleich/{vergleich}/"), vergleich)
        if not ziel:
            raise RuntimeError("Adresse der Daten nicht gefunden")
        roh = produkte(json.loads(get(ziel, accept="application/json") or "null"), felder)
        res["anzahl"] = len(roh)
        if len(roh) < mindest:
            raise RuntimeError(f"nur {len(roh)} Angebote gelesen")
        with open(os.path.join(a.cache, "angebote.json"), "w", encoding="utf-8") as f:
            json.dump(roh, f, ensure_ascii=False)
    except PermissionError:
        res["gesperrt"].append("www.finanzfluss.de")
    except Exception as e:  # noqa: BLE001
        res["fehler"].append(str(e)[:200])
    print(json.dumps(res, ensure_ascii=False))


def lies(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def ohne_abruf(alt, fest):
    """Kam nichts an: die Angebote der Quelle von gestern, dazu die eigenen in der neuen Fassung."""
    return [x for x in alt.get("angebote") or [] if not str(x.get("id")).startswith("x-")] + [mit_logo(x, fest) for x in fest["dazu"]]


def plan(a, sammlung="vorsorge", baue=liste, sonst=ohne_abruf, eigene=None):
    """Schreibt <sammlung>/liste. baue(roh, fest) gibt (Angebote, Hinweise), sonst(alt, fest) die Angebote ohne neuen Abruf.
    Unter fest[eigene] stehen Angebote von Hand, die auch dann etwas wert sind, wenn von der Quelle noch nie etwas kam."""
    jetzt = datetime.now(TZ).isoformat(timespec="seconds")
    res = {"fehler": [], "warnungen": [], "unveraendert": 0, "ops": 0, "dateien": []}
    fest, roh, vorher = lies(a.fest), lies(os.path.join(a.cache, "angebote.json")), lade_export(a.alt).get("liste")
    alt = (vorher or {}).get("data") or {}
    if not fest or not (roh or alt.get("angebote") or eigene and fest.get(eigene)):
        res["fehler"].append(f"{sammlung}-fest.json fehlt" if not fest else "keine Daten")
        print(json.dumps(res, ensure_ascii=False))
        return
    if roh:
        angebote, res["warnungen"] = baue(roh, fest)
        stand = jetzt
    else:
        angebote = sonst(alt, fest)
        stand = alt.get("stand") or jetzt
    res["angebote"] = len(angebote)
    doc = {"angebote": angebote}
    h = sha(doc)
    if alt.get("h") == h and str(alt.get("stand"))[:10] == stand[:10]:
        res["unveraendert"] = 1
    else:
        op = {"op": "set", "path": f"{sammlung}/liste", "data": {**doc, "stand": stand, "h": h, "aktualisiert": jetzt}, "vorhanden": bool(vorher)}
        if vorher and vorher.get("version"):
            op["ifVersion"] = vorher["version"]
        res["ops"] = 1
        if a.ops_dir:
            res["dateien"] = dateien([op], a.ops_dir)
    print(json.dumps(res, ensure_ascii=False, indent=1))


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
    sys.exit(main())
