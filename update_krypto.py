#!/usr/bin/env python3
"""Kryptowährungen für den "Anlage-Vergleich" (Datenbank des Artifacts).

Quellen:
  - Kurse der Währungen in US-Dollar aus update_maerkte.js (comdirect.de), der Preis von jetzt und die Schlusskurse je
    Tag, umgerechnet in Euro mit dem Referenzkurs der Europäischen Zentralbank vom selben Tag (www.ecb.europa.eu),
  - Gebühren der Börsen und Apps von www.finanzfluss.de/vergleich/krypto-boersen/ (feste Auswahl, nur mit
    Zulassung nach der EU-Verordnung MiCA).

Chart und Kennzahlen einer Währung kommen aus ihren eigenen Tageskursen der letzten zehn Jahre (krkurse/btc, krkurse/eth, …).
Jeder Lauf hängt nur die neuen Tage an den gespeicherten Verlauf an.

Aufrufe:
  python3 -I update_krypto.py holen --cache DIR [--roh MAERKTE.json]
        DIR/ezb.json (Euro-Kurs von jetzt) und DIR/anbieter.json. Mit --roh auch DIR/ezb-verlauf.json: die Euro-Kurse zu den
        Tagen in "kryptoverlauf". Ist ein Host gesperrt, bricht der jeweilige Teil ohne Fehler ab ("gesperrt" in der Ausgabe).
  python3 -I update_krypto.py plan --cache DIR --ops-dir OPS [--roh MAERKTE.json] [--alt EXPORT] [--kurse EXPORT]
        baut krypto/liste (Preise, Anbieter) und krkurse/btc, krkurse/eth, … (Kursverläufe) und schreibt nur, was sich
        geändert hat. Verläufe, die zu keiner der Währungen gehören, werden gelöscht. EXPORT wie bei update_edelmetall.py.
        Fehlen die Kurse von comdirect, bleiben die gespeicherten Preise stehen, wenn sie höchstens 7 Tage alt sind. Ohne
        Anbieterseite bleibt die gespeicherte Liste.
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen für db_write_files).

Nur Standardbibliothek; Abrufe laufen über curl (gemeinsame Helfer in update_edelmetall.py).
"""
import argparse
import bisect
import calendar
import html
import json
import math
import os
import re
import sys
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_edelmetall import TZ, dateien, ezb_kurs, get, heute, lade_export, r2, sha  # noqa: E402

SEITE_ANBIETER = "https://www.finanzfluss.de/vergleich/krypto-boersen/"
EZB_VERLAUF = "https://www.ecb.europa.eu/stats/eurofxref/"  # die letzten 90 Tage oder alle Kurse seit 1999
COINS = {"btc": "Bitcoin", "eth": "Ethereum", "sol": "Solana", "xrp": "XRP", "ada": "Cardano", "ltc": "Litecoin",
         "dot": "Polkadot", "trx": "TRON", "uni": "Uniswap", "algo": "Algorand"}
# Börsen und Apps: Name auf der Vergleichsseite -> ID
ANBIETER = {"Finst": "finst", "Bitvavo": "bitvavo", "Bitpanda Fusion": "bitpanda-fusion", "Kraken Pro": "kraken-pro", "BSDEX": "bsdex",
            "flatex": "flatex", "Trade Republic": "trade-republic", "Coinbase Advanced": "coinbase-advanced", "BISON": "bison",
            "Bitpanda": "bitpanda", "Coinbase": "coinbase", "Revolut": "revolut"}
MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]
ZEITRAEUME = {"m1": (0, 1), "m6": (0, 6), "y1": (1, 0), "y3": (3, 0), "y5": (5, 0)}
VERLAUF_JAHRE = 10  # so weit reicht der Verlauf einer Währung höchstens zurück (und einen Monat, für den Kurs von vor zehn Jahren)
EZB_ALT = 7         # so viele Tage alt darf der Euro-Kurs zu einem Tag sein (Wochenenden, Feiertage)


# ------------------------------------------------------------------ Kursreihen
def kurszahl(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return float(f"{v:.6g}") if math.isfinite(v) and v > 0 else None


def vor(d, jahre=0, monate=0):
    """Derselbe Tag vor so vielen Jahren und Monaten (31. März minus ein Monat = letzter Tag im Februar)."""
    m = d.year * 12 + d.month - 1 - jahre * 12 - monate
    j, m = m // 12, m % 12 + 1
    return date(j, m, min(d.day, calendar.monthrange(j, m)[1]))


def am(p, stichtag, hoechstens=15):
    """Letzter Kurs am oder vor dem Stichtag (höchstens so viele Tage davor) oder None."""
    i = bisect.bisect_right([x[0] for x in p], stichtag) - 1
    return p[i] if i >= 0 and (stichtag - p[i][0]).days <= hoechstens else None


def leistung(p, zeitraeume=ZEITRAEUME):
    """Wertentwicklung in Prozent je Zeitraum, dazu pro Jahr."""
    ende, w = p[-1]
    perf, pa = {}, {}
    if len(p) > 1 and (ende - p[-2][0]).days <= 5:
        perf["d1"] = r2((w / p[-2][1] - 1) * 100)
    for k, (j, m) in zeitraeume.items():
        x = am(p, vor(ende, j, m))
        if not x:
            continue
        perf[k] = r2((w / x[1] - 1) * 100)
        if j > 1:
            pa[k] = r2(((w / x[1]) ** (1 / j) - 1) * 100)
    return perf, pa


def rueckgang(p):
    """Größter Rückgang vom Hoch zum späteren Tief in Prozent."""
    hoch, tief = 0.0, 0.0
    for _, w in p:
        hoch = max(hoch, w)
        tief = min(tief, (w / hoch - 1) * 100)
    return tief


# ------------------------------------------------------------------ Verlauf der Währungen
def ezb_tage(body):
    """Alle Referenzkurse US-Dollar je Euro aus einer Datei der EZB: {Tag: Kurs}."""
    aus = {}
    for tag, teil in re.findall(r"<Cube\s+time=['\"](\d{4}-\d\d-\d\d)['\"]>(.*?)</Cube>", body or "", flags=re.S):
        m = re.search(r"currency=['\"]USD['\"]\s+rate=['\"]([\d.]+)['\"]", teil)
        if m and 0.5 < float(m.group(1)) < 2.5:
            aus[tag] = float(m.group(1))
    return aus


def ezb_datei(roh_verlauf, heute_):
    """Adresse der Datei, die alle Tage des geholten Verlaufs abdeckt, oder None ohne Verlauf."""
    tage = [t[0][0] for t in (roh_verlauf or {}).values() if isinstance(t, list) and t]
    if not tage:
        return None
    return EZB_VERLAUF + ("eurofxref-hist-90d.xml" if min(tage) >= (heute_ - timedelta(days=80)).isoformat() else "eurofxref-hist.xml")


def in_euro(tage, kurse):
    """[[Tag, US-Dollar], …] als [(Datum, Euro), …] mit dem letzten Kurs der EZB an diesem Tag oder davor."""
    fx = sorted((date.fromisoformat(t), k) for t, k in kurse.items())
    fx_tage, aus = [t for t, _ in fx], []
    for tag, usd in tage or []:
        try:
            d = date.fromisoformat(str(tag))
        except ValueError:
            continue
        i = bisect.bisect_right(fx_tage, d) - 1
        if i >= 0 and (d - fx_tage[i]).days <= EZB_ALT and isinstance(usd, (int, float)) and kurszahl(usd / fx[i][1]):
            aus.append((d, kurszahl(usd / fx[i][1])))
    return aus


def verlauf(gespeichert, neu):
    """Der gespeicherte Verlauf einer Währung mit den neuen Tagen: Neue ersetzen gespeicherte, zu alte fallen weg."""
    punkte = {}
    try:
        t0 = date.fromisoformat(gespeichert["t0"])
        punkte = {t0 + timedelta(days=t): float(v) for t, v in gespeichert["p"]}
    except (TypeError, ValueError, KeyError):
        pass
    punkte.update(neu)
    p = sorted(punkte.items())
    return [x for x in p if x[0] >= vor(p[-1][0], VERLAUF_JAHRE, 1)] if p else []


# ------------------------------------------------------------------ Börsen und Apps
def zeilen(seite):
    t = re.sub(r"<script.*?</script>|<style.*?</style>|<svg.*?</svg>", "", seite, flags=re.S | re.I)
    t = re.sub(r"<(br|/p|/div|/li|/h\d|/span|/td|/tr|/a|/button)[^>]*>", "\n", t, flags=re.I)
    t = html.unescape(re.sub(r"<[^>]+>", "", t))
    return [z for z in (" ".join(x.split()) for x in t.split("\n")) if z]


def betrag(s):
    m = re.search(r"\d[\d.]*(?:,\d+)?", s or "")
    return float(m.group(0).replace(".", "").replace(",", ".")) if m else None


def anbieter(seite):
    """Feste Auswahl aus der Vergleichsseite: {stand, liste} oder None, wenn nichts zu lesen ist. Ohne Zulassung nie."""
    z = zeilen(seite)
    stand = None
    m = re.search(r"Aktualisiert am:\s*(\d{1,2})\.\s*([A-Za-zä]+)\s+(\d{4})", " ".join(z))
    if m and m.group(2) in MONATE:
        stand = date(int(m.group(3)), MONATE.index(m.group(2)) + 1, int(m.group(1))).isoformat()
    kopf = [i for i, x in enumerate(z) if x == "Gesamtkosten pro 500€" and i >= 6 and z[i - 4] == "Gebühren"]
    liste, da = [], set()
    for n, i in enumerate(kopf):
        name = z[i - 6]
        kid = ANBIETER.get(name)
        teil = z[i:kopf[n + 1] - 7 if n + 1 < len(kopf) else i + 60]

        def nach(wort, k=1):
            j = teil.index(wort) if wort in teil else -1
            return teil[j + k] if 0 <= j and j + k < len(teil) else ""
        lizenz = re.match(r"MiCA-Lizenz \((.+)\)$", nach("Regulierung (MiCa)", 2))
        kosten, gebuehr = betrag(z[i + 1]) if i + 1 < len(z) else None, z[i - 3]
        if not kid or kid in da or nach("Regulierung (MiCa)") != "enthalten" or not lizenz or kosten is None or not 0 <= kosten < 100:
            continue
        e = {"id": kid, "name": name, "kosten500": kosten, "lizenz": lizenz.group(1)[:30], "auszahlung": nach("Auszahlung Krypto") == "enthalten",
             "sparplan": nach("Sparplan") == "enthalten"}
        g = betrag(gebuehr)
        if g is not None:
            e["gebuehrPz" if "%" in gebuehr else "gebuehrEur"] = g
        if re.fullmatch(r"\d{1,5}\+?", z[i - 1]):
            e["coins"] = z[i - 1]
        for k, wort in (("auszahlungBtc", "Kosten Auszahlung von Bitcoin (€)"), ("min", "Mindestbetrag")):
            b = betrag(nach(wort)) if "€" in nach(wort) else None
            if b is not None:
                e[k] = b
        if nach("Firma") and len(nach("Firma")) <= 60:
            e["firma"] = nach("Firma")
        da.add(kid)
        liste.append(e)
    if not liste:
        return None
    liste.sort(key=lambda x: (x["kosten500"], x["name"].lower()))
    return {"stand": stand, "liste": liste} if stand else {"liste": liste}


# ------------------------------------------------------------------ Abruf
def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    res = {"fehler": [], "gesperrt": [], "ezb": None, "anbieter": 0}

    def ablegen(name, daten):
        with open(os.path.join(a.cache, name), "w", encoding="utf-8") as f:
            json.dump(daten, f, ensure_ascii=False)
    try:
        z = ezb_kurs()
        if z:
            ablegen("ezb.json", z)
            res["ezb"] = z
        adresse = ezb_datei((lies(a.roh) or {}).get("kryptoverlauf") if a.roh else None, heute())
        if adresse:
            tage = ezb_tage(get(adresse, accept="application/xml"))
            res["ezbTage"] = len(tage)
            if tage:
                ablegen("ezb-verlauf.json", tage)
            else:
                res["fehler"].append({"ezb": "Verlauf nicht lesbar"})
    except PermissionError:
        res["gesperrt"].append("www.ecb.europa.eu")
    except Exception as e:  # noqa: BLE001
        res["fehler"].append({"ezb": str(e)[:200]})
    try:
        x = anbieter(get(SEITE_ANBIETER) or "")
        res["anbieter"] = len(x["liste"]) if x else 0
        # nur eine brauchbare Liste übernehmen, sonst bleibt die gespeicherte stehen
        if res["anbieter"] >= len(ANBIETER) // 2 and x.get("stand"):
            ablegen("anbieter.json", x)
        else:
            res["fehler"].append({"anbieter": f"nur {res['anbieter']} Anbieter gelesen"})
    except PermissionError:
        res["gesperrt"].append("www.finanzfluss.de")
    except Exception as e:  # noqa: BLE001
        res["fehler"].append({"anbieter": str(e)[:200]})
    print(json.dumps(res, ensure_ascii=False))


# ------------------------------------------------------------------ Dokumente bauen
def spot(roh, eurusd, alt):
    """Preise der Währungen in Euro aus update_maerkte.js: ({id: {usd, eur, diffPz}}, Fehler). alt: die letzten Preise."""
    aus, fehler = {}, []
    for c in COINS:
        x = ((roh or {}).get("krypto") or {}).get(c) or {}
        usd = x.get("usd")
        if not (isinstance(usd, (int, float)) and usd > 0 and eurusd):
            continue
        eur = usd / eurusd
        vorher = (alt.get(c) or {}).get("eur")
        if vorher and not 1 / 3 < eur / vorher < 3:
            fehler.append(f"{c}: Preis {eur:.6g} € passt nicht zum letzten ({vorher:.6g} €), nicht übernommen")
            continue
        e = {"usd": usd, "eur": round(eur, 2) if eur >= 1000 else kurszahl(eur)}
        if isinstance(x.get("diffPz"), (int, float)) and abs(x["diffPz"]) < 80:
            e["diffPz"] = round(x["diffPz"], 2)
        aus[c] = e
    return aus, fehler


def lies(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def plan(a):
    alt_l, alt_k = lade_export(a.alt), lade_export(a.kurse)
    jetzt = datetime.now(TZ)
    roh = lies(a.roh) if a.roh else None
    ezb = lies(os.path.join(a.cache, "ezb.json"))
    alt_doc = (alt_l.get("liste") or {}).get("data") or {}
    res = {"fehler": [], "unveraendert": 0, "dateien": []}

    eurusd, fx = None, None
    if ezb and isinstance(ezb.get("usd"), (int, float)):
        eurusd, fx = ezb["usd"], {"wert": ezb["usd"], "datum": ezb.get("datum"), "quelle": "EZB"}
    alt_preise, alt_zeit = {}, None
    try:
        z = datetime.fromisoformat(str(alt_doc.get("spotZeit")).replace("Z", "+00:00"))
        if jetzt - z <= timedelta(days=7):
            alt_zeit = alt_doc["spotZeit"]
            alt_preise = {c: x for c, x in (alt_doc.get("coins") or {}).items() if isinstance(x, dict) and x.get("eur")}
    except (TypeError, ValueError):
        pass
    preise, fehler = spot(roh, eurusd, alt_preise)
    res["fehler"].extend(fehler)
    spot_zeit = (roh or {}).get("zeit") if preise else None
    if not preise and alt_preise:
        preise, spot_zeit = {c: {k: x[k] for k in ("usd", "eur", "diffPz") if k in x} for c, x in alt_preise.items()}, alt_zeit
        fx = alt_doc.get("eurusd") or fx

    # Verlauf und Kennzahlen je Währung aus ihren eigenen Tageskursen; ohne neue Tage bleibt der gespeicherte
    kdocs, zahlen = {}, {}
    neue, kurse_ezb = (roh or {}).get("kryptoverlauf") or {}, lies(os.path.join(a.cache, "ezb-verlauf.json")) or {}
    try:
        spot_tag = datetime.fromisoformat(str(spot_zeit).replace("Z", "+00:00")).astimezone(TZ).date()
    except ValueError:
        spot_tag = None
    for c in COINS:
        p = verlauf((alt_k.get(c) or {}).get("data"), in_euro(neue.get(c), kurse_ezb))
        if len(p) < 2:
            alt_c = (alt_doc.get("coins") or {}).get(c)
            zahlen[c] = {k: alt_c[k] for k in ("perf", "dd", "ab") if k in alt_c} if isinstance(alt_c, dict) else {}
            continue
        kdocs[c] = {"coin": c, "whg": "EUR", "t0": p[0][0].isoformat(), "p": [[(t - p[0][0]).days, v] for t, v in p]}
        # alle Veränderungen gehen bis zum Preis von jetzt
        if spot_tag and spot_tag >= p[-1][0] and (preise.get(c) or {}).get("eur"):
            p = [x for x in p if x[0] < spot_tag] + [(spot_tag, preise[c]["eur"])]
        perf = leistung(p, {**ZEITRAEUME, "y10": (10, 0)})[0]
        perf.pop("d1", None)
        zahlen[c] = {"perf": perf, "dd": r2(rueckgang(p)), "ab": p[0][0].isoformat()}
    coins = {c: {**preise.get(c, {}), **zahlen[c]} for c in COINS if c in preise or zahlen[c]}
    if not coins:
        print(json.dumps({**res, "fehler": res["fehler"] + ["keine Daten"]}, ensure_ascii=False))
        return

    liste = {"stand": jetzt.isoformat(timespec="seconds"), "coins": coins}
    if spot_zeit:
        liste["spotZeit"] = spot_zeit
    if fx:
        liste["eurusd"] = fx
    x = lies(os.path.join(a.cache, "anbieter.json")) or alt_doc.get("anbieter")
    if x and x.get("liste"):
        liste["anbieter"] = x

    ops = []

    def vormerken(col, doc_id, doc, vorher):
        h = sha({k: v for k, v in doc.items() if k not in ("h", "aktualisiert", "stand")})
        if vorher and (vorher.get("data") or {}).get("h") == h:
            res["unveraendert"] += 1
            return
        op = {"op": "set", "path": f"{col}/{doc_id}", "data": dict(doc, h=h, aktualisiert=jetzt.isoformat(timespec="seconds")), "vorhanden": bool(vorher)}
        if vorher and vorher.get("version"):
            op["ifVersion"] = vorher["version"]
        ops.append(op)
    vormerken("krypto", "liste", liste, alt_l.get("liste"))
    for c, kd in kdocs.items():
        vormerken("krkurse", c, kd, alt_k.get(c))
    res["ops"] = len(ops)
    res["coins"] = {c: v.get("eur") for c, v in coins.items()}
    if a.ops_dir:
        res["dateien"] = dateien(ops, a.ops_dir)
        weg = [{"op": "delete", "path": f"krkurse/{i}", "collection": "krkurse", "doc_id": i} for i in sorted(alt_k) if i not in COINS]
        if weg:
            res["dateien"].append(weg)
    print(json.dumps(res, ensure_ascii=False, indent=1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    h = sub.add_parser("holen")
    h.add_argument("--cache", required=True)
    h.add_argument("--roh")
    p = sub.add_parser("plan")
    p.add_argument("--cache", required=True)
    for o in ("--ops-dir", "--roh", "--alt", "--kurse"):
        p.add_argument(o)
    a = ap.parse_args()
    {"holen": holen, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
