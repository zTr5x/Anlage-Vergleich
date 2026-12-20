#!/usr/bin/env python3
"""Festgeld und Darlehen für den Anlage-Vergleich (Datenbank des Artifacts "Anlage-Vergleich").

Quelle ist die öffentliche Vergleichs-Schnittstelle von biallo.de (staging.api.data.biallo.de), die auch
die Vergleichsrechner auf biallo.de benutzen. Übernommen werden nur Fakten (Zinsen, Laufzeiten, Beträge,
Bedingungen); die Seite nennt biallo.de als Quelle. Partner-Links (link.biallo.de) werden nicht gespeichert.

Aufrufe:
  python3 -I update_biallo.py holen --cache DIR [--woche | --woche-wenn-alt EXPORT] [--pause 0.4]
        Lädt in DIR:
        - Festgeld bundesweit für jede Laufzeit (fg/bund-M.json),
        - Ratenkredite für mehrere Beträge und Laufzeiten (rk/calc-A-M.json) und die Details je Kredit,
        - Baufinanzierungen für Zinsbindung, Beleihung und zwei bayerische Postleitzahlen (bf/calc-…json).
        Mit --woche zusätzlich (einmal pro Woche genügt): Festgeld-Angebote der Hausbanken in Bayern
        (Sparkassen, Volks- und Raiffeisenbanken, je Ort) und die Details aller Festgeld-Angebote
        und Baufinanzierer. --woche-wenn-alt EXPORT (der gespeicherte Stand von festgeld/liste) schaltet das
        selbst ein, wenn heute Sonntag ist oder die Hausbanken dort fehlen oder älter als sechseinhalb Tage sind.
        Ausgabe: JSON mit Anzahlen, "woche" (ob der wöchentliche Teil lief) und "fehler".
  python3 -I update_biallo.py plan --cache DIR --ops-dir OPS [--alt-festgeld EXPORT] [--alt-darlehen EXPORT]
        Baut die Dokumente festgeld/liste und darlehen/liste. Was in DIR fehlt (ohne --woche: Hausbanken
        und Details), wird aus dem gespeicherten Stand (EXPORT) übernommen.
        EXPORT: Datei von db_get/db_list mit as_file (JSON oder JSONL mit id, data, version) oder ein Ordner
        mit einer JSON-Datei je Dokument.
        Ausgabe: JSON mit Kennzahlen, "fehler" und "dateien" (Listen für db_write_files mit op, collection,
        doc_id, file_path, "vorhanden" und, wenn bekannt, "ifVersion").
        Meldet "fehler", dass zu wenige Angebote gelesen wurden, schreibt man nichts.

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import json
import math
import os
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Berlin")
API = "https://staging.api.data.biallo.de"
UA = "Mozilla/5.0 (compatible; Anlage-Vergleich/1.0)"
REF = {"fg": "https://www.biallo.de/vergleiche/festgeld/", "rk": "https://www.biallo.de/kredit/",
       "bf": "https://www.biallo.de/baufinanzierung/"}

FG_LAUFZEITEN = [3, 6, 12, 24, 36, 48, 60, 84, 120]
FG_BETRAG = 10000
# Orte in allen sieben Regierungsbezirken, für die Hausbanken (Sparkassen, Volks- und Raiffeisenbanken) gesucht werden
ORTE = [
    ("muenchen", "München", "80331", "Oberbayern"), ("ingolstadt", "Ingolstadt", "85049", "Oberbayern"),
    ("rosenheim", "Rosenheim", "83022", "Oberbayern"), ("freising", "Freising", "85354", "Oberbayern"),
    ("traunstein", "Traunstein", "83278", "Oberbayern"), ("weilheim", "Weilheim", "82362", "Oberbayern"),
    ("landshut", "Landshut", "84028", "Niederbayern"), ("passau", "Passau", "94032", "Niederbayern"),
    ("straubing", "Straubing", "94315", "Niederbayern"), ("deggendorf", "Deggendorf", "94469", "Niederbayern"),
    ("regensburg", "Regensburg", "93047", "Oberpfalz"), ("amberg", "Amberg", "92224", "Oberpfalz"),
    ("weiden", "Weiden", "92637", "Oberpfalz"),
    ("bayreuth", "Bayreuth", "95444", "Oberfranken"), ("bamberg", "Bamberg", "96047", "Oberfranken"),
    ("hof", "Hof", "95028", "Oberfranken"), ("coburg", "Coburg", "96450", "Oberfranken"),
    ("nuernberg", "Nürnberg", "90402", "Mittelfranken"), ("erlangen", "Erlangen", "91052", "Mittelfranken"),
    ("ansbach", "Ansbach", "91522", "Mittelfranken"),
    ("wuerzburg", "Würzburg", "97070", "Unterfranken"), ("schweinfurt", "Schweinfurt", "97421", "Unterfranken"),
    ("aschaffenburg", "Aschaffenburg", "63739", "Unterfranken"),
    ("augsburg", "Augsburg", "86150", "Schwaben"), ("kempten", "Kempten", "87435", "Schwaben"),
    ("memmingen", "Memmingen", "87700", "Schwaben"), ("neu-ulm", "Neu-Ulm", "89231", "Schwaben"),
]
ORT_LAUFZEITEN = [12, 36, 60]
BROKER = {"comdirect-bank", "consorsbank", "scalable capital", "finvesto (fnz bank)", "fondsdepot bank",
          "mlp finanzdienstleistungen", "trade republic", "flatex", "smartbroker", "ebase", "maxblue", "s broker"}
# bundesweit gelistete Banken mit Filialen in Bayern: zählen zu den Hausbanken
HAUSBANK_BUND = {"deutsche bank", "commerzbank", "postbank", "hypovereinsbank", "targobank", "oberbank",
                 "sparda-bank münchen", "sparda-bank nürnberg", "sparda-bank ostbayern", "psd bank nürnberg",
                 "psd bank münchen", "vr bank niederbayern-oberpfalz", "fürstlich castell'sche bank", "merkur privatbank"}
# Volksbank-Marken, die biallo bei den Regionalbanken führt, die aber bundesweit online anbieten
NICHT_REGIONAL = {"ethikbank", "evangelische bank"}

RK_BETRAEGE = [3000, 10000, 25000, 50000]
RK_LAUFZEITEN = [12, 24, 36, 48, 60, 72, 84, 120]
BF_BINDUNG = [5, 10, 15, 20]
BF_BELEIHUNG = [60, 80, 90, 100]
BF_PLZ = ["80331", "90402"]
BF_BETRAG = 300000
BF_TILGUNG = 2


def jetzt():
    return datetime.now(TZ).isoformat(timespec="seconds")


def hole(pfad, params, art, versuche=3):
    """GET auf die Schnittstelle -> JSON (oder Ausnahme)."""
    url = API + pfad + "?" + urlencode(params)
    letzter = None
    for n in range(versuche):
        try:
            r = subprocess.run(["curl", "-sS", "--compressed", "--max-time", "40", "-A", UA,
                                "-H", "Accept: application/json", "-H", "Origin: https://www.biallo.de",
                                "-H", "Referer: " + REF[art], "-w", "\n%{http_code}", url],
                               capture_output=True, text=True, timeout=60)
            body, _, code = r.stdout.rpartition("\n")
            if code.strip() == "200":
                return json.loads(body)
            letzter = f"HTTP {code.strip() or '?'} {r.stderr.strip()[:120]}"
        except (subprocess.SubprocessError, json.JSONDecodeError, OSError) as e:
            letzter = str(e)[:160]
        time.sleep(1.5 * (n + 1))
    raise RuntimeError(f"{pfad} {params}: {letzter}")


def speichere(fn, d):
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    with open(fn, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False)


def lies(fn):
    try:
        with open(fn, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError):
        return None


def liste(d):
    if isinstance(d, dict):
        d = d.get("data") or d.get("hydra:member") or []
    return [x for x in d if isinstance(x, dict) and x.get("id")] if isinstance(d, list) else []


def fg_params(monate, plz="", typen=""):
    return {"amount": FG_BETRAG, "month": monate, "security": 0, "securityCountry": "", "country": 0, "zipCode": plz,
            "sortByIdentifier": "interestRate", "sortDirection": "desc", "onlyDK": 0, "providerTypes": typen}


def woche_noetig(pfad):
    """Wöchentlicher Teil fällig? Ja, wenn heute Sonntag ist oder regionalStand in festgeld/liste fehlt oder älter als 6,5 Tage ist."""
    jetzt_ = datetime.now(TZ)
    if jetzt_.weekday() == 6:
        return True
    d = (lade_docs(pfad).get("liste") or ({}, None))[0] or {}
    try:
        t = datetime.fromisoformat(str(d.get("regionalStand")))
    except ValueError:
        return True
    if t.tzinfo is None:
        t = t.replace(tzinfo=TZ)
    return jetzt_ - t > timedelta(days=6, hours=12)


def cmd_holen(a):
    if a.woche_wenn_alt and not a.woche:
        a.woche = woche_noetig(a.woche_wenn_alt)
    cache, pause = a.cache, a.pause
    fehler, zahl = [], {}
    aufgaben = []  # (datei, pfad, params, art)
    for m in FG_LAUFZEITEN:
        aufgaben.append((f"fg/bund-{m}.json", "/time-deposits/calculate", fg_params(m), "fg"))
    for b in RK_BETRAEGE:
        for m in RK_LAUFZEITEN:
            aufgaben.append((f"rk/calc-{b}-{m}.json", "/loans/calculate",
                             {"amount": b, "months": m, "needsCreditworthiness": 0, "zipCode": "", "typeFilter": 1,
                              "sortByIdentifier": "interestRate", "sortDirection": "asc"}, "rk"))
    for plz in BF_PLZ:
        for j in BF_BINDUNG:
            for bl in BF_BELEIHUNG:
                aufgaben.append((f"bf/calc-{plz}-{j}-{bl}.json", "/mortgage-loans/calculate",
                                 {"amount": BF_BETRAG, "year": j, "initialRepayment": BF_TILGUNG, "mortgage": bl / 100,
                                  "zipCode": plz, "providerFilter": 0, "sortByIdentifier": "interestRate",
                                  "sortDirection": "asc"}, "bf"))
    if a.woche:
        typen = json.dumps(["s", "v"], separators=(",", ":"))
        for oid, _, plz, _ in ORTE:
            for m in ORT_LAUFZEITEN:
                aufgaben.append((f"fg/ort-{oid}-{m}.json", "/time-deposits/calculate", fg_params(m, plz, typen), "fg"))

    def los(t):
        fn, pfad, params, art = t
        try:
            d = hole(pfad, params, art)
            speichere(os.path.join(cache, fn), d)
            return fn, len(liste(d)), None
        except Exception as e:  # noqa: BLE001 - Fehler werden gesammelt gemeldet
            return fn, 0, str(e)[:200]
        finally:
            time.sleep(pause)

    with ThreadPoolExecutor(max_workers=2) as ex:
        for fn, n, err in ex.map(los, aufgaben):
            if err:
                fehler.append(err)
            zahl[fn.split("/")[0]] = zahl.get(fn.split("/")[0], 0) + n

    # Details: Ratenkredite immer (wenige), Festgeld und Baufinanzierung nur mit --woche
    def ids(prefix):
        out = {}
        for fn in sorted(os.listdir(os.path.join(cache, prefix))) if os.path.isdir(os.path.join(cache, prefix)) else []:
            if not fn.startswith(("bund-", "ort-", "calc-")):
                continue
            for x in liste(lies(os.path.join(cache, prefix, fn))):
                out.setdefault(str(x["id"]), fn)
        return out

    det = []
    for pid, fn in ids("rk").items():
        m = re.match(r"calc-(\d+)-(\d+)\.json", fn)
        det.append((f"rk/det-{pid}.json", "/loans/details",
                    {"id": pid, "amount": 10000, "months": 36, "typeFilter": 1}, "rk"))
    if a.woche:
        for pid, fn in ids("fg").items():
            det.append((f"fg/det-{pid}.json", "/time-deposits/details", {"id": pid, "amount": FG_BETRAG, "months": 12}, "fg"))
        for pid, fn in ids("bf").items():
            m = re.match(r"calc-(\d+)-(\d+)-(\d+)\.json", fn)
            det.append((f"bf/det-{pid}.json", "/mortgage-loans/details",
                        {"id": pid, "amount": BF_BETRAG, "years": 10, "providerFilter": 0, "mortgage": 0.6,
                         "initialRepayment": BF_TILGUNG}, "bf"))
    with ThreadPoolExecutor(max_workers=2) as ex:
        for fn, n, err in ex.map(los, det):
            if err:
                fehler.append(err)
    zahl["details"] = len(det)
    print(json.dumps({"abrufe": len(aufgaben) + len(det), "angebote": zahl, "woche": bool(a.woche),
                      "fehler": fehler[:30], "fehlerAnzahl": len(fehler)}, ensure_ascii=False, indent=1))


# ---------------------------------------------------------------- plan
def lade_docs(pfad):
    """Gespeicherter Stand -> {id: (data, version)}."""
    docs = {}
    if not pfad or not os.path.exists(pfad):
        return docs
    if os.path.isdir(pfad):
        for fn in sorted(os.listdir(pfad)):
            if not fn.endswith(".json"):
                continue
            d = lies(os.path.join(pfad, fn))
            if isinstance(d, dict) and isinstance(d.get("data"), dict) and "version" in d:
                docs[str(d.get("id") or fn[:-5]).split("/")[-1]] = (d["data"], d.get("version"))
            elif isinstance(d, dict):
                docs[fn[:-5]] = (d, None)
        return docs
    with open(pfad, encoding="utf-8") as f:
        txt = f.read().strip()
    try:
        v = json.loads(txt)
        if isinstance(v, dict):
            v = v.get("documents") or v.get("docs") or [v]
        recs = v if isinstance(v, list) else []
    except json.JSONDecodeError:
        recs = []
        for zeile in txt.splitlines():
            zeile = zeile.strip()
            if zeile.startswith("{"):
                try:
                    recs.append(json.loads(zeile))
                except json.JSONDecodeError:
                    pass
    for r in recs:
        if isinstance(r, dict) and isinstance(r.get("data"), dict):
            i = str(r.get("id") or r.get("path") or "").rstrip("/").split("/")[-1]
            if i:
                docs[i] = (r["data"], r.get("version"))
    return docs


def zahl(x):
    try:
        v = float(str(x).replace(",", "."))
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def r2(x, n=2):
    return None if x is None else round(x, n)


def text(s, n=300):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s[:n] if s else None


def https(u):
    return u if isinstance(u, str) and re.match(r"^https://www\.biallo\.de/[^\s\"'<>]*$", u) else None


def monate_von(t):
    t = str(t or "").strip().lower()
    m = re.match(r"(\d+)\s*(monat|monate|jahr|jahre)", t)
    if not m:
        return None
    n = int(m.group(1))
    return n * 12 if m.group(2).startswith("jahr") else n


def tabelle(t):
    """Tabelle der Schnittstelle ({typ, ueberschriften, tabelle}) -> Liste von Zeilen mit Text bzw. Zahl."""
    if not isinstance(t, dict):
        return []
    out = []
    for z in t.get("tabelle") or []:
        out.append([(c.get("zahl") if c.get("zahl") is not None else c.get("text")) if isinstance(c, dict) else None for c in z])
    return out


def fg_art(bank, regional):
    b = bank.lower()
    if b in BROKER:
        return "broker"
    if regional or b in HAUSBANK_BUND or re.search(
            r"münchen|nürnberg|bayern|oberpfalz|allgäu|augsburg|regensburg|würzburg|ober-?franken|mittelfranken|unterfranken", b):
        return "bayern"
    return "bund"


def fg_plan(cache, alt):
    fehler = []
    altdoc = alt.get("liste", ({}, None))[0] or {}
    alt_ang = {x.get("id"): x for x in altdoc.get("angebote") or [] if isinstance(x, dict)}
    ang = {}
    gelesen = 0
    for m in FG_LAUFZEITEN:
        d = lies(os.path.join(cache, f"fg/bund-{m}.json"))
        if d is None:
            fehler.append(f"Festgeld {m} Monate fehlt")
            continue
        for x in liste(d):
            p, e = zahl(x.get("percent")), zahl(x.get("euro"))
            if p is None or p <= 0 or p > 15:
                continue
            gelesen += 1
            pid = str(x["id"])
            a = ang.setdefault(pid, {
                "id": pid, "bank": text(x.get("providerName"), 80), "produkt": text(x.get("productName"), 80) or "Festgeld",
                "land": text(x.get("securityCountryName"), 40), "rating": text(x.get("securityRating"), 6),
                "test": zahl(x.get("testRating")), "testLink": https(x.get("testLink")), "z": {}})
            a["z"][str(m)] = [r2(p), r2(e / FG_BETRAG, 6) if e is not None else None]
            det = [t for t in (x.get("details") or []) if isinstance(t, str) and t != "Anlage ohne Limit"]
            if det:
                a["neu"] = text(det[0], 80)
            hin = [text(t, 160) for t in (x.get("specialties") or []) if isinstance(t, str) and len(t.strip()) > 3]
            if hin and not a.get("hinweise"):
                a["hinweise"] = [h for h in hin if h][:4]
    # Hausbanken in Bayern: neu gelesen (--woche) oder aus dem gespeicherten Stand
    orte_neu = {}
    regional_neu = os.path.exists(os.path.join(cache, f"fg/ort-{ORTE[0][0]}-12.json"))
    if regional_neu:
        for oid, _, _, _ in ORTE:
            for m in ORT_LAUFZEITEN:
                for x in liste(lies(os.path.join(cache, f"fg/ort-{oid}-{m}.json"))):
                    pid = str(x["id"])
                    if pid in ang:
                        continue
                    p, e = zahl(x.get("percent")), zahl(x.get("euro"))
                    if p is None or p <= 0 or p > 15:
                        continue
                    a = orte_neu.setdefault(pid, {
                        "id": pid, "bank": text(x.get("providerName"), 80), "produkt": text(x.get("productName"), 80) or "Festgeld",
                        "land": text(x.get("securityCountryName"), 40), "rating": text(x.get("securityRating"), 6),
                        "test": zahl(x.get("testRating")), "testLink": https(x.get("testLink")), "z": {}, "orte": []})
                    a["z"][str(m)] = [r2(p), r2(e / FG_BETRAG, 6) if e is not None else None]
                    if oid not in a["orte"]:
                        a["orte"].append(oid)
                    det = [t for t in (x.get("details") or []) if isinstance(t, str) and t != "Anlage ohne Limit"]
                    if det:
                        a["neu"] = text(det[0], 80)
                    hin = [text(t, 160) for t in (x.get("specialties") or []) if isinstance(t, str) and len(t.strip()) > 3]
                    if hin and not a.get("hinweise"):
                        a["hinweise"] = [h for h in hin if h][:4]
        regional = orte_neu
        regional_stand = jetzt()
    else:
        regional = {k: v for k, v in alt_ang.items() if v.get("orte") and k not in ang}
        regional_stand = altdoc.get("regionalStand")
    alle = dict(ang)
    for k, v in regional.items():
        alle.setdefault(k, v)
    # Details (Laufzeiten, Beträge, Zinszahlung, Steuer): neu gelesen oder aus dem gespeicherten Stand
    details_neu = 0
    for pid, a in alle.items():
        d = lies(os.path.join(cache, f"fg/det-{pid}.json"))
        if isinstance(d, dict) and d.get("conditions"):
            details_neu += 1
            c, i = d.get("conditions") or {}, d.get("information") or {}
            iv = c.get("investmentAmountInterval") or {}
            a["min"], a["max"] = zahl(iv.get("min")), zahl(iv.get("max"))
            a["zahlung"] = text(i.get("interestSchedule"), 80)
            a["zz"] = bool(i.get("hasCompoundInterest")) or None
            st = text(i.get("taxation"), 120) or ""
            a["abzug"] = None if not st else not st.lower().startswith("keine")
            a["sicherung"] = text(i.get("depositInsurance"), 200)
            a["ident"] = "Video" if i.get("requiresVideoIdent") else "Post" if i.get("requiresPostIdent") else None
            info = text(i.get("specialInfo"), 600)
            if info:
                a["info"] = info
            for zeile in tabelle(c.get("interestRates")):
                mo = monate_von(zeile[0] if zeile else None)
                p = zahl(zeile[-1]) if zeile else None
                if mo in FG_LAUFZEITEN and p and 0 < p <= 15 and str(mo) not in a["z"]:
                    j = mo / 12
                    e = (1 + p / 100) ** j - 1 if (mo > 12 and a["zz"]) else p / 100 * j
                    a["z"][str(mo)] = [r2(p), r2(e, 6)]
        else:
            alt_a = alt_ang.get(pid) or {}
            for k in ("min", "max", "zahlung", "zz", "abzug", "sicherung", "ident", "info"):
                if k in alt_a and k not in a:
                    a[k] = alt_a[k]
            if a.get("orte") and not regional_neu:
                for mo, v in (alt_a.get("z") or {}).items():
                    a["z"].setdefault(mo, v)
    for a in alle.values():
        if a.get("info"):
            a.pop("hinweise", None)
        if (a.get("bank") or "").lower() in NICHT_REGIONAL:
            a.pop("orte", None)
        a["art"] = fg_art(a["bank"] or "", bool(a.get("orte")))
        for k in [k for k, v in a.items() if v in (None, [], "")]:
            del a[k]
    liste_ = sorted(alle.values(), key=lambda a: (-(a["z"].get("12") or [0])[0], a["bank"] or ""))
    doc = {"stand": jetzt(), "quelle": "biallo.de", "betrag": FG_BETRAG, "laufzeiten": FG_LAUFZEITEN,
           "orte": [{"id": o, "name": n, "plz": p, "bezirk": b} for o, n, p, b in ORTE],
           "regionalStand": regional_stand, "angebote": liste_}
    bund = sum(1 for a in liste_ if not a.get("orte"))
    if bund < 40:
        fehler.append(f"Zu wenige bundesweite Festgeld-Angebote gelesen ({bund}).")
    weit = sorted(((len(a["orte"]), a["bank"]) for a in liste_ if len(a.get("orte") or []) >= 20), reverse=True)
    info = {"angebote": len(liste_), "bundesweit": bund, "nurRegional": len(liste_) - bund,
            "arten": {k: sum(1 for a in liste_ if a["art"] == k) for k in ("bund", "broker", "bayern")},
            "regionalNeu": regional_neu, "detailsNeu": details_neu, "gelesen": gelesen,
            "regionalInVielenOrten": [f"{b} ({n} Orte)" for n, b in weit][:12]}
    return doc, info, fehler


# Flexibilitaet laut den Produktdetails: (Feld im Dokument, Feld der Quelle, Laenge)
RK_FLEX = (("pause", "loanBreaks", 120), ("sonder", "specialPayment", 200), ("vfe", "prePaymentPenalty", 160),
           ("kuend", "possibleCancellation", 160), ("rsv", "remainingDebtInsurance", 60))
NEIN = re.compile(r"^\s*(nein|keine?|nicht m\u00f6glich|-)\s*\.?\s*$", re.I)


def rk_plan(cache, altdoc):
    fehler = []
    alt_rk = {x.get("id"): x for x in (altdoc.get("raten") or []) if isinstance(x, dict)}
    prod = {}
    for b in RK_BETRAEGE:
        for m in RK_LAUFZEITEN:
            d = lies(os.path.join(cache, f"rk/calc-{b}-{m}.json"))
            if d is None:
                fehler.append(f"Ratenkredit {b} € / {m} Monate fehlt")
                continue
            for x in liste(d):
                eff = zahl(x.get("interestRate"))
                if eff is None or eff <= 0 or eff > 25:
                    continue
                pid = str(x["id"])
                a = prod.setdefault(pid, {"id": pid, "bank": text(x.get("providerName"), 80),
                                          "produkt": text(x.get("productName"), 80) or "Ratenkredit",
                                          "test": zahl(x.get("testRating")), "testLink": https(x.get("testLink")),
                                          "z": {}, "merkmale": []})
                von, bis = zahl(x.get("realInterestFrom")), zahl(x.get("realInterestTo"))
                a["z"].setdefault(str(b), {})[str(m)] = [r2(eff), r2(von), r2(bis)]
                if x.get("creditworthinessDependent"):
                    a["bonitaet"] = True
                for t in x.get("details") or []:
                    t = text(t, 60)
                    if t and t not in a["merkmale"]:
                        a["merkmale"].append(t)
    for pid, a in prod.items():
        d = lies(os.path.join(cache, f"rk/det-{pid}.json"))
        if isinstance(d, dict) and d.get("info"):
            i = d["info"]
            iv, tl = i.get("loanAmountInterval") or {}, i.get("termOfLoan") or {}
            a["min"], a["max"] = zahl(iv.get("min")), zahl(iv.get("max"))
            a["lzMin"], a["lzMax"] = zahl(tl.get("min")), zahl(tl.get("max"))
            a["voraus"] = text(i.get("prerequisites"), 200)
            a["info"] = text(i.get("specialty"), 700)
            for k, feld, n in RK_FLEX:
                a[k] = text(i.get(feld), n)
            soll = {}
            for zeile in tabelle((d.get("interests") or {}).get("interestsData")):
                mo = monate_von(zeile[0] if zeile else None)
                if mo and len(zeile) >= 4:
                    soll[str(mo)] = [r2(zahl(zeile[2])), r2(zahl(zeile[3]))]
            if soll:
                a["soll"] = soll
        else:
            for k in ("min", "max", "lzMin", "lzMax", "voraus", "info", "soll", *(f[0] for f in RK_FLEX)):
                if k in (alt_rk.get(pid) or {}):
                    a[k] = alt_rk[pid][k]
        txt = (a.get("info") or "") + " " + " ".join(a.get("merkmale") or [])
        sp, rp = a.get("sonder") or "", a.get("pause") or ""
        a["sondertilgung"] = bool((sp and not NEIN.match(sp)) or re.search(r"sondertilgung", txt, re.I))
        a["ratenpause"] = bool((rp and not NEIN.match(rp)) or re.search(r"ratenpause|zahlungspause|pausieren", txt, re.I))
        for k in [k for k, v in a.items() if v in (None, [], "")]:
            del a[k]
    if len(prod) < 3:
        fehler.append(f"Zu wenige Ratenkredite gelesen ({len(prod)}).")
    return sorted(prod.values(), key=lambda a: a["bank"] or ""), fehler


def bf_plan(cache, altdoc):
    fehler = []
    alt_bf = {x.get("id"): x for x in (altdoc.get("bau") or []) if isinstance(x, dict)}
    prod = {}
    for plz in BF_PLZ:
        for j in BF_BINDUNG:
            for bl in BF_BELEIHUNG:
                d = lies(os.path.join(cache, f"bf/calc-{plz}-{j}-{bl}.json"))
                if d is None:
                    fehler.append(f"Baufinanzierung {plz} {j} J. {bl} % fehlt")
                    continue
                for x in liste(d):
                    soll, eff = zahl(x.get("debitInterest")), zahl(x.get("effectivePercent"))
                    if soll is None or eff is None or not 0 < eff < 15:
                        continue
                    pid = str(x["id"])
                    a = prod.setdefault(pid, {"id": pid, "bank": text(x.get("providerName"), 80),
                                              "produkt": text(x.get("productName"), 80) or "Baufinanzierung",
                                              "test": zahl(x.get("testRating")), "testLink": https(x.get("testLink")),
                                              "bundesweit": bool(x.get("nationwide")), "z": {}, "merkmale": [], "plz": []})
                    zel = a["z"].setdefault(str(j), {})
                    if str(bl) not in zel or eff < zel[str(bl)][1]:
                        zel[str(bl)] = [r2(soll), r2(eff)]
                    if plz not in a["plz"]:
                        a["plz"].append(plz)
                    for t in x.get("details") or []:
                        t = text(t, 80)
                        if t and t not in a["merkmale"]:
                            a["merkmale"].append(t)
    for pid, a in prod.items():
        d = lies(os.path.join(cache, f"bf/det-{pid}.json"))
        if isinstance(d, dict) and d.get("forwardLoanConditions"):
            c = d["forwardLoanConditions"]
            a["laufzeit"] = text(c.get("runtime"), 120)
            a["bereit"] = text(c.get("providance"), 160)
            a["sonder"] = text(c.get("specialPayment"), 200)
            a["wechsel"] = text(c.get("paymentChange"), 160)
            a["gebiet"] = text(c.get("nationWideOffer"), 120)
        else:
            for k in ("laufzeit", "bereit", "sonder", "wechsel", "gebiet"):
                if k in (alt_bf.get(pid) or {}):
                    a[k] = alt_bf[pid][k]
        txt = " ".join(a.get("merkmale") or []) + " " + (a.get("sonder") or "")
        a["vermittler"] = bool(re.search(r"vermittler|makler", txt, re.I))
        for k in [k for k, v in a.items() if v in (None, [], "")]:
            del a[k]
    if len(prod) < 4:
        fehler.append(f"Zu wenige Baufinanzierungen gelesen ({len(prod)}).")
    return sorted(prod.values(), key=lambda a: a["bank"] or ""), fehler


def cmd_plan(a):
    os.makedirs(a.ops_dir, exist_ok=True)
    alt_fg = lade_docs(a.alt_festgeld)
    alt_dl = lade_docs(a.alt_darlehen)
    fg, fg_info, fehler = fg_plan(a.cache, alt_fg)
    altd = (alt_dl.get("liste") or ({}, None))[0] or {}
    rk, f2 = rk_plan(a.cache, altd)
    bf, f3 = bf_plan(a.cache, altd)
    fehler += f2 + f3
    dl = {"stand": jetzt(), "quelle": "biallo.de",
          "rk": {"betraege": RK_BETRAEGE, "laufzeiten": RK_LAUFZEITEN},
          "bf": {"bindung": BF_BINDUNG, "beleihung": BF_BELEIHUNG, "betrag": BF_BETRAG, "tilgung": BF_TILGUNG,
                 "orte": {"80331": "München", "90402": "Nürnberg"}},
          "raten": rk, "bau": bf}
    ops = []
    for col, doc, data, alt in (("festgeld", "liste", fg, alt_fg), ("darlehen", "liste", dl, alt_dl)):
        groesse = len(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode())
        if groesse > 250_000:
            fehler.append(f"{col}/{doc} ist zu groß ({groesse} Bytes).")
        vorher = alt.get(doc)
        fn = os.path.join(a.ops_dir, f"{len(ops):04d}-{col}_{doc}.json")
        with open(fn, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        e = {"op": "set", "collection": col, "doc_id": doc, "file_path": fn, "vorhanden": vorher is not None,
             "groesse": groesse}
        if vorher is not None and vorher[1] is not None:
            e["ifVersion"] = vorher[1]
        ops.append(e)
    print(json.dumps({"festgeld": fg_info, "ratenkredite": len(rk), "baufinanzierungen": len(bf),
                      "fehler": fehler, "dateien": [] if any("Zu wenige" in f or "zu groß" in f for f in fehler) else [ops]},
                     ensure_ascii=False, indent=1))


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sp = p.add_subparsers(dest="cmd", required=True)
    h = sp.add_parser("holen")
    h.add_argument("--cache", required=True)
    h.add_argument("--woche", action="store_true")
    h.add_argument("--woche-wenn-alt")
    h.add_argument("--pause", type=float, default=0.4)
    pl = sp.add_parser("plan")
    pl.add_argument("--cache", required=True)
    pl.add_argument("--ops-dir", required=True)
    pl.add_argument("--alt-festgeld")
    pl.add_argument("--alt-darlehen")
    a = p.parse_args()
    {"holen": cmd_holen, "plan": cmd_plan}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
