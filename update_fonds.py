#!/usr/bin/env python3
"""Aktualisierung des Fonds-Vergleichs (Datenbank des Artifacts "Anlage-Vergleich").

Quelle der Stammdaten ist das öffentliche Fonds-Informer-Angebot von finanzfluss.de (je Fonds eine
Seite mit Kosten, Risiko-Kennzahlen, Wertentwicklung, Ländern, Branchen und Dokumenten). Kursverläufe
und die zehn größten Positionen kommen, wenn der Host erreichbar ist, von hippoverse.finanzfluss.de.

Aufrufe:
  python3 -I update_fonds.py holen --isins LISTE.json --cache DIR [--parallel 4]
        LISTE.json: ["IE00B4L5Y983", ...] oder {"etf": [...], "fonds": [...]}
        legt je Fonds DIR/ISIN.json an (Seite entschlüsselt) und meldet Fehler als JSON
  python3 -I update_fonds.py liste --fonds F.jsonl [--wunsch W.jsonl] [--extra Z.json] > LISTE.json
        ISIN-Liste für "holen": alle Fonds aus dem Export der Sammlung fonds plus die vorgemerkten
        Wünsche aus der Sammlung fondswunsch (höchstens 50 neue je Lauf) plus alle Fonds der festen
        Zusatzliste Z.json ({"etf": [...], "fonds": [...]} oder eine einfache Liste = Fonds; ohne Grenze)
  python3 -I update_fonds.py kurse --cache DIR [--isins LISTE.json] [--parallel 4]
        Kursverlauf seit Auflage (die letzten 2 Jahre täglich, bis 5 Jahre wöchentlich, davor monatlich),
        Tagesverlauf des letzten Handelstags (ETFs) und Top-10-Positionen -> DIR/ISIN.kurse.json.
        Braucht DIR/ISIN.json aus "holen". Ohne --isins: alle Fonds in DIR.
        Ist hippoverse.finanzfluss.de gesperrt, bricht es ohne Fehler ab ("gesperrt": true).
  python3 -I update_fonds.py plan --cache DIR --ops-dir OPS [--fonds F.jsonl] [--info I.jsonl] [--kurse K.jsonl]
        baut die Dokumente fonds/ISIN, fondsinfo/ISIN, kurse/ISIN und schreibt nur, was sich geändert hat.
        F/I/K: Export der Sammlungen (db_list mit as_file, JSONL mit id, data, version) für den Vergleich.
        Fehlen für einen Fonds die Kurse (gesperrt oder Fehler), bleiben sein gespeicherter Kurs und
        seine Top-10 aus F/I erhalten; das Dokument kurse/ISIN wird dann nicht angefasst.
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen bzw. etwa 700 KB für db_write_files).

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import concurrent.futures as cf
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import time
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
TZ = ZoneInfo("Europe/Berlin")
WWW = "https://www.finanzfluss.de/informer/{art}/{isin}/"
API = "https://hippoverse.finanzfluss.de/api"
ASSETS = "https://assets.finanzfluss.de"
ISIN = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}[0-9]$")


# ------------------------------------------------------------------ Abruf
def curl(url, accept=None, timeout=60):
    cmd = ["curl", "-sS", "-L", "--compressed", "--max-time", str(timeout), "-A", UA, "-w", "\n%{http_code}"]
    if accept:
        cmd += ["-H", "Accept: " + accept]
    r = subprocess.run(cmd + [url], capture_output=True)
    body, _, code = r.stdout.decode("utf-8", "replace").rpartition("\n")
    return r.returncode, code.strip(), body, r.stderr.decode("utf-8", "replace")[:300]


def gesperrt(rc, err):
    return rc == 56 or "CONNECT tunnel failed" in err or "403" in err and "tunnel" in err


def get(url, tries=3, accept=None):
    last = ""
    for n in range(tries):
        rc, code, body, err = curl(url, accept)
        if rc == 0 and code == "200":
            return body
        if gesperrt(rc, err):
            raise PermissionError(url)
        if code == "404":
            return None
        last = f"HTTP {code or '-'} {err}".strip()
        time.sleep(2 * (n + 1))
    raise RuntimeError(f"{url}: {last}")


# ------------------------------------------------------------------ Nuxt-Daten entschlüsseln
def devalue(arr):
    memo = {}
    special = {-1: None, -2: None, -3: None, -4: None, -5: None, -6: 0}

    def g(i):
        if not isinstance(i, int):
            return i
        if i < 0:
            return special.get(i)
        if i in memo:
            return memo[i]
        v = arr[i]
        if isinstance(v, list):
            if v and isinstance(v[0], str) and v[0] in ("ShallowReactive", "Reactive", "Ref", "ShallowRef",
                                                         "NuxtError", "Island"):
                r = g(v[1])
                memo[i] = r
                return r
            if v and isinstance(v[0], str) and v[0] == "Date":
                memo[i] = v[1]
                return v[1]
            if v and isinstance(v[0], str) and v[0] in ("Set",):
                r = [g(x) for x in v[1:]]
                memo[i] = r
                return r
            if v and isinstance(v[0], str) and v[0] == "Map":
                r = {}
                memo[i] = r
                for k in range(1, len(v), 2):
                    r[str(g(v[k]))] = g(v[k + 1])
                return r
            if v and isinstance(v[0], str) and v[0] in ("EmptyRef", "EmptyShallowRef", "null", "undefined"):
                return None
            r = []
            memo[i] = r
            r.extend(g(x) for x in v)
            return r
        if isinstance(v, dict):
            r = {}
            memo[i] = r
            for k, x in v.items():
                r[k] = g(x)
            return r
        return v
    return g(0)


def nuxt(html_text):
    m = re.search(r'<script type="application/json"[^>]*id="__NUXT_DATA__"[^>]*>(.*?)</script>', html_text, re.S)
    if not m:
        return None
    return devalue(json.loads(m.group(1)))


def informer(isin, zuerst="etf"):
    """Holt die Informer-Seite (etf oder fonds) und gibt (produkt, url) zurück."""
    arten = [zuerst, "fonds" if zuerst == "etf" else "etf"]
    for art in arten:
        url = WWW.format(art=art, isin=isin.lower())
        body = get(url)
        if not body:
            continue
        d = nuxt(body) or {}
        p = (d.get("data") or {}).get("informer-product-" + isin)
        if isinstance(p, dict) and p.get("isin") == isin:
            return p, url
    return None, None


def lade_liste(pfad):
    x = json.load(open(pfad, encoding="utf-8"))
    if isinstance(x, dict):
        etf, fonds = x.get("etf") or [], x.get("fonds") or []
        return [(i, "etf") for i in etf] + [(i, "fonds") for i in fonds if i not in etf]
    return [(i, "etf") for i in x]


def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    liste = [(i.strip().upper(), art) for i, art in lade_liste(a.isins) if ISIN.match(i.strip().upper())]
    res = {"ok": [], "fehlt": [], "fehler": []}

    def eins(item):
        isin, art = item
        try:
            p, url = informer(isin, art)
        except PermissionError as e:
            return isin, "fehler", f"gesperrt: {e}"
        except Exception as e:  # noqa: BLE001
            return isin, "fehler", str(e)[:300]
        if not p:
            return isin, "fehlt", None
        with open(os.path.join(a.cache, isin + ".json"), "w", encoding="utf-8") as f:
            json.dump({"produkt": p, "url": url, "geholt": datetime.now(TZ).isoformat(timespec="seconds")},
                      f, ensure_ascii=False)
        return isin, "ok", None

    with cf.ThreadPoolExecutor(max_workers=max(1, min(a.parallel, 6))) as ex:
        for isin, st, info in ex.map(eins, liste):
            if st == "ok":
                res["ok"].append(isin)
            elif st == "fehlt":
                res["fehlt"].append(isin)
            else:
                res["fehler"].append({"isin": isin, "fehler": info})
    print(json.dumps(res, ensure_ascii=False, indent=1))



def lade_extra(pfad):
    """Feste Zusatzliste: {"etf": [...], "fonds": [...]} oder eine einfache Liste (= Fonds). Ohne Datei: leer."""
    if not pfad or not os.path.isfile(pfad):
        return set(), set()
    x = json.load(open(pfad, encoding="utf-8"))
    if isinstance(x, list):
        x = {"fonds": x}

    def saubere(lst):
        return {str(i).strip().upper() for i in (lst or []) if ISIN.match(str(i).strip().upper())}
    return saubere(x.get("etf")), saubere(x.get("fonds"))


def liste(a):
    """ISIN-Liste für 'holen' aus dem Export der Sammlung fonds, den Wünschen (Sammlung fondswunsch)
    und der festen Zusatzliste."""
    etf, fonds = set(), set()
    for k, v in lade_export(a.fonds).items():
        d = v.get("data") or {}
        i = str(d.get("isin") or k).strip().upper()
        if ISIN.match(i):
            (etf if d.get("typ") == "ETF" else fonds).add(i)
    extra_etf, extra_fonds = lade_extra(a.extra)
    extra_etf -= etf | fonds
    extra_fonds -= etf | fonds | extra_etf
    etf |= extra_etf
    fonds |= extra_fonds
    wuensche = set()
    for k, v in lade_export(a.wunsch).items():
        i = str((v.get("data") or {}).get("isin") or k).strip().upper()
        if ISIN.match(i) and i not in etf and i not in fonds:
            wuensche.add(i)
    wuensche = sorted(wuensche)[:50]
    print(json.dumps({"etf": sorted(etf), "fonds": sorted(fonds | set(wuensche)), "wuensche": wuensche,
                      "extra": sorted(extra_etf | extra_fonds)}, ensure_ascii=False))


# ------------------------------------------------------------------ Kurse
def hv(pfad):
    body = get(API + pfad, accept="application/json")
    return json.loads(body) if body else None


def zahl4(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(v) or v <= 0:
        return None
    return round(v, 4 if v < 10 else 3 if v < 1000 else 2)


def verduennen(punkte):
    """Die letzten 2 Jahre täglich, bis 5 Jahre der letzte Kurs je Woche, davor der letzte je Monat."""
    if not punkte:
        return []
    ende = punkte[-1][0]
    g2, g5 = ende - timedelta(days=731), ende - timedelta(days=1827)
    gruppen = {}
    for d, v in punkte:
        if d >= g2:
            k = ("d", d)
        elif d >= g5:
            k = ("w",) + tuple(d.isocalendar()[:2])
        else:
            k = ("m", d.year, d.month)
        gruppen[k] = (d, v)
    out = list(gruppen.values())
    if out[0][0] != punkte[0][0]:
        out.insert(0, punkte[0])
    return out


def zeitpunkt(ts):
    try:
        return datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
    except ValueError:
        return None


def tagesverlauf(isin):
    """Kurse des letzten Handelstags in 5-Minuten-Schritten: (tag, ab, punkte, vortag, bis) oder None."""
    d = hv(f"/v2/securities/intraday-prices/{isin}")
    if not isinstance(d, dict):
        return None
    roh = []
    for e in d.get("prices") or []:
        t, v = zeitpunkt(e.get("timestamp")), zahl4(e.get("price"))
        if t and v:
            roh.append((t, v))
    roh.sort()
    if len(roh) < 2:
        return None
    tag = roh[-1][0].astimezone(TZ).date()
    roh = [(t, v) for t, v in roh if t.astimezone(TZ).date() == tag]
    if len(roh) < 2:
        return None
    ab = roh[0][0].replace(second=0, microsecond=0)
    schritte = {}
    for t, v in roh:
        m = int((t - ab).total_seconds() // 60)
        schritte[m // 5] = (m, v)
    pkt = [[0, roh[0][1]]] + [[m, v] for m, v in schritte.values() if m > 0]
    if pkt[-1][0] != int((roh[-1][0] - ab).total_seconds() // 60):
        pkt.append([int((roh[-1][0] - ab).total_seconds() // 60), roh[-1][1]])
    vor = zahl4(((d.get("closingPriceDayBefore") or {}) or {}).get("price"))
    return tag, ab, pkt, vor, roh[-1][0]


# ------------------------------------------------------------------ Aktiensplits
SPLIT_FAKTOREN = (2, 3, 4, 5, 8, 10, 15, 20, 25, 40, 50, 100, 200, 250, 500, 1000)


def splits_bereinigen(punkte):
    """Erkennt Splits (Kurssprung um einen glatten Faktor von einem Handelstag zum nächsten) und rechnet
    die Kurse davor um. Die Quelle rechnet Splits nicht immer heraus; dann zeigen Chart und Wertentwicklung
    z. B. -99 %. Gibt die bereinigten Punkte und die gefundenen Splits [(datum, faktor), ...] zurück."""
    splits = {}
    for i in range(1, len(punkte)):
        a, b = punkte[i - 1][1], punkte[i][1]
        if not a or not b:
            continue
        r = a / b
        if 0.6 < r < 1.8:  # gewöhnliche Tagesbewegung
            continue
        for f in SPLIT_FAKTOREN:
            treffer = next((x for x in (f, 1 / f) if abs(r / x - 1) < 0.07), None)
            if treffer:
                splits[punkte[i][0]] = treffer
                break
    if not splits:
        return list(punkte), []
    out, faktor = [], 1.0
    for d, v in reversed(punkte):
        out.append((d, zahl4(v / faktor) if faktor != 1 else v))
        if d in splits:
            faktor *= splits[d]
    out.reverse()
    return out, sorted((d.isoformat(), round(f, 6)) for d, f in splits.items())


def minus_monate(d, n):
    m = d.month - 1 - n
    j, m = d.year + m // 12, m % 12 + 1
    tage = [31, 29 if j % 4 == 0 and (j % 100 or j % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return date(j, m, min(d.day, tage))


def kennzahlen_aus_reihe(punkte):
    """Wertentwicklung, Rendite p. a., Volatilität und größter Verlust aus einer täglichen Kursreihe."""
    import bisect
    tage = [d for d, _ in punkte]
    ende, wert = punkte[-1]

    def bis(d):
        i = bisect.bisect_right(tage, d) - 1
        return punkte[i] if i >= 0 and tage[0] <= d else None

    ziele = {"w1": ende - timedelta(days=7), "m1": minus_monate(ende, 1), "m3": minus_monate(ende, 3),
             "m6": minus_monate(ende, 6), "y1": minus_monate(ende, 12), "y3": minus_monate(ende, 36),
             "y5": minus_monate(ende, 60), "y10": minus_monate(ende, 120)}
    perf, pa, risk = {}, {}, {}
    for k, d in list(ziele.items()) + [("max", tage[0])]:
        p0 = bis(d) if k != "max" else punkte[0]
        if not p0 or not p0[1]:
            continue
        perf[k] = r2((wert / p0[1] - 1) * 100)
        jahre = (ende - p0[0]).days / 365.25
        if k in ("y1", "y3", "y5", "y10", "max") and jahre >= 0.9:
            pa[k] = r2(((wert / p0[1]) ** (1 / jahre) - 1) * 100)
        if k in ("y1", "y3", "y5", "y10", "max"):
            teil = [v for t, v in punkte if t >= p0[0]]
            rend = [math.log(b / a) for a, b in zip(teil, teil[1:]) if a and b]
            n = len(rend)
            rk = k[1:] if k != "max" else "max"
            if n > 20:
                mw = sum(rend) / n
                risk["v" + rk] = r2(math.sqrt(sum((x - mw) ** 2 for x in rend) / (n - 1)) * math.sqrt(252) * 100)
            spitze, dd = teil[0], 0.0
            for v in teil:
                spitze = max(spitze, v)
                dd = min(dd, v / spitze - 1)
            risk["dd" + rk] = r2(dd * 100)
    return perf, pa, risk


def kurse(a):
    if a.isins:
        isins = [i for i, _ in lade_liste(a.isins)]
    else:
        isins = sorted(fn[:-5] for fn in os.listdir(a.cache) if re.match(r"^[A-Z0-9]{12}\.json$", fn))
    res = {"ok": [], "ohne_kurse": [], "fehler": [], "gesperrt": False}
    heute_ = heute()

    def eins(isin):
        pf = os.path.join(a.cache, isin + ".json")
        if not os.path.exists(pf):
            return isin, "ohne", "nicht geholt"
        p = json.load(open(pf, encoding="utf-8")).get("produkt") or {}
        reihe_ = p.get("preferredPriceSeries") or {}
        sid = reihe_.get("id")
        if not sid:
            return isin, "ohne", "keine Kursreihe"
        mm = p.get("reinvestedMarketPricesMinMax") or {}
        start = mm.get("firstDate") or p.get("releaseDate") or "1990-01-01"
        d = hv(f"/v1/funds/{isin}/prices?startDate={start}&endDate={heute_.isoformat()}"
               f"&priceSeriesId={sid}&includeReinvested=false")
        punkte = []
        for e in (d or {}).get("prices") or []:
            try:
                t = date.fromisoformat(e.get("date"))
            except (TypeError, ValueError):
                continue
            v = zahl4(e.get("value"))
            if v and t <= heute_:
                punkte.append((t, v))
        punkte.sort()
        if len(punkte) < 2:
            return isin, "ohne", "keine Kurse"
        punkte, splits = splits_bereinigen(punkte)
        neu_kz = kennzahlen_aus_reihe(punkte) if splits else None
        kurs = {"wert": punkte[-1][1], "datum": punkte[-1][0].isoformat(), "vortag": punkte[-2][1]}
        intra = None
        if p.get("fundType") == "ETF" and p.get("hasIntradayPrices"):
            try:
                tv = tagesverlauf(isin)
            except PermissionError:
                raise
            except Exception:  # noqa: BLE001
                tv = None
            if tv and tv[0] >= punkte[-1][0] and (heute_ - tv[0]).days <= 7:
                tag, ab, pkt, vor, bis = tv
                punkte = [x for x in punkte if x[0] < tag] + [(tag, pkt[-1][1])]
                kurs = {"wert": pkt[-1][1], "datum": tag.isoformat(), "vortag": vor or punkte[-2][1],
                        "zeit": bis.astimezone(TZ).strftime("%H:%M")}
                intra = {"ab": ab.strftime("%Y-%m-%dT%H:%M:00Z"), "p": pkt, "vor": vor or punkte[-2][1]}
        duenn = verduennen(punkte)
        t0 = duenn[0][0]
        top = []
        try:
            for e in hv(f"/v2/securities/top-10-holdings/{isin}") or []:
                n, w = str(e.get("name") or "").strip(), e.get("weight")
                if n and isinstance(w, (int, float)) and math.isfinite(w) and w > 0:
                    top.append({"n": n[:80], "w": round(w, 2)})
        except PermissionError:
            raise
        except Exception:  # noqa: BLE001
            top = []
        boerse = (reihe_.get("stockExchange") or {}).get("name")
        art = "boerse" if p.get("fundType") == "ETF" and boerse and boerse != "XFMQ" else "nav"
        kurs["art"] = art
        out = {"whg": ((reihe_.get("currency") or {}).get("isoCode")) or "EUR",
               "art": art,
               "t0": t0.isoformat(), "p": [[(t - t0).days, v] for t, v in duenn],
               "punkte": [[t.isoformat(), v] for t, v in punkte[-2:]], "kurs": kurs,
               "top10": top[:10], "aktualisiert": datetime.now(TZ).isoformat(timespec="seconds")}
        if intra:
            out["intra"] = intra
        if splits:
            out["splits"] = splits
            out["perf"], out["pa"], out["risk"] = neu_kz
        with open(os.path.join(a.cache, isin + ".kurse.json"), "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        return isin, "ok", None

    def sicher(isin):
        try:
            return eins(isin)
        except PermissionError as e:
            return isin, "gesperrt", str(e)[:200]
        except Exception as e:  # noqa: BLE001
            return isin, "fehler", str(e)[:300]

    with cf.ThreadPoolExecutor(max_workers=max(1, min(a.parallel, 6))) as ex:
        for isin, st, info in ex.map(sicher, isins):
            if st == "ok":
                res["ok"].append(isin)
            elif st == "ohne":
                res["ohne_kurse"].append({"isin": isin, "grund": info})
            elif st == "gesperrt":
                res["gesperrt"] = True
            else:
                res["fehler"].append({"isin": isin, "fehler": info})
    res["anzahl"] = {"ok": len(res["ok"]), "ohne_kurse": len(res["ohne_kurse"]), "fehler": len(res["fehler"])}
    del res["ok"]
    print(json.dumps(res, ensure_ascii=False, indent=1))


# ------------------------------------------------------------------ Dokumente bauen
SEKTOR = {
    "Technologie": ["Hardware", "Semiconductors", "Software"],
    "Kommunikation": ["Interactive Media", "Media-Diversified", "Telecommunication Services"],
    "Gesundheit": ["Biotechnology", "Drug Manufacturers", "Healthcare Plans", "Healthcare Providers & Services",
                   "Medical Devices & Instruments", "Medical Diagnostics & Research", "Medical Distribution"],
    "Finanzen": ["Asset Management", "Banks", "Capital Markets", "Credit Services", "Diversified Financial Services",
                 "Insurance"],
    "Industrie": ["Aerospace & Defense", "Business Services", "Conglomerates", "Construction",
                  "Farm & Heavy Construction Machinery", "Industrial Distribution", "Industrial Products",
                  "Transportation", "Waste Management"],
    "Zyklischer Konsum": ["Furnishings, Fixtures & Appliances", "Homebuilding & Construction",
                          "Manufacturing - Apparel & Accessories", "Personal Services", "Restaurants",
                          "Retail -Cyclical", "Travel & Leisure", "Vehicles & Parts", "Packaging & Containers"],
    "Basiskonsum": ["Beverages - Alcoholic", "Beverages - Non-Alcoholic", "Consumer Packaged Goods",
                    "Retail - Defensive", "Tobacco Products", "Education"],
    "Grundstoffe": ["Agriculture", "Building Materials", "Chemicals", "Forest Products", "Metals & Mining", "Steel"],
    "Energie": ["Oil & Gas", "Other Energy Sources"],
    "Versorger": ["Utilities - Independent Power Producers", "Utilities - Regulated"],
    "Immobilien": ["REITs", "Real Estate"],
}
SEKTOR_VON = {i: s for s, lst in SEKTOR.items() for i in lst}
ANLAGE = {"stock": "Aktien", "bond": "Anleihen", "cash": "Liquidität", "other": "Sonstiges",
          "preferred": "Vorzugsaktien", "convertible": "Wandelanleihen"}
KLASSE = {"Equity": "aktien", "Fixed Income": "anleihen", "Allocation": "misch", "Property": "immobilien",
          "Money Market": "geldmarkt", "Commodities": "rohstoffe"}
MARKE = [  # Muster im Namen der Gesellschaft -> kurzer Name
    (r"^DWS", "DWS"), (r"^Pictet", "Pictet"), (r"^Union (Investment|Asset Management)", "Union Investment"),
    (r"^(FIL|Fidelity)", "Fidelity"), (r"^Nordea", "Nordea"), (r"^Allianz", "Allianz Global Investors"),
    (r"^Deka", "Deka"), (r"^Carmignac", "Carmignac"), (r"^Flossbach", "Flossbach von Storch"),
    (r"^BlackRock", "BlackRock"), (r"^ACATIS", "ACATIS"), (r"^Fundsmith", "Fundsmith"),
    (r"^(MSIM|Morgan Stanley)", "Morgan Stanley"), (r"^Robeco", "Robeco"), (r"^Commerz Real", "Commerz Real"),
    (r"^Comgest", "Comgest"), (r"^Baader", "Baader Bank"), (r"^ETHENEA", "ETHENEA"), (r"^DNB", "DNB"),
    (r"^Legal & General", "L&G"), (r"^JPMorgan|^J\.P\. Morgan", "J.P. Morgan"), (r"^Franklin", "Franklin Templeton"),
    (r"^Templeton", "Franklin Templeton"), (r"^Vanguard", "Vanguard"), (r"^SPDR|^State Street", "SPDR"),
    (r"^Sauren", "Sauren"), (r"^Eyb\s*&\s*Wallwitz", "Eyb & Wallwitz"), (r"^M&G", "M&G"), (r"^Lingohr", "Lingohr"),
    (r"^Seilern", "Seilern"), (r"^DNCA", "DNCA"), (r"^DJE", "DJE"),
    (r"^BNP Paribas", "BNP Paribas"), (r"^Schroder", "Schroders"), (r"^Goldman Sachs", "Goldman Sachs"),
    (r"^Eurizon", "Eurizon"), (r"^Neuberger Berman", "Neuberger Berman"), (r"^BLI\b|Banque de Luxembourg", "BLI"),
    (r"^Janus Henderson", "Janus Henderson"), (r"^ODDO BHF", "ODDO BHF"), (r"^Invesco", "Invesco"),
    (r"^Raiffeisen", "Raiffeisen"), (r"^(LBBW|Landesbank Baden-Württemberg)", "LBBW"), (r"^Algebris", "Algebris"),
    (r"^Swisscanto", "Swisscanto"), (r"^Feri\b", "FERI"), (r"^Lombard Odier", "Lombard Odier"),
    (r"^Swiss Life", "Swiss Life"), (r"^BlueBay", "BlueBay"), (r"^KEPLER", "KEPLER-FONDS"), (r"^Amundi", "Amundi"),
    (r"^Degroof", "Degroof Petercam"), (r"^Cr[eé]dit Mutuel", "Crédit Mutuel"), (r"^OFI\b", "Ofi Invest"),
    (r"^LGT\b", "LGT"), (r"^Vontobel", "Vontobel"), (r"^First Eagle", "First Eagle"), (r"^MFS\b", "MFS"),
    (r"^Capital (International|Group)", "Capital Group"), (r"^Eleva\b", "Eleva Capital"), (r"^LLB\b", "LLB"),
    (r"^MEAG", "MEAG"), (r"^SIGNAL IDUNA", "SIGNAL IDUNA"), (r"^Pax-Bank", "Pax-Bank"), (r"^IntReal", "IntReal"),
    (r"^KanAm Grund", "KanAm Grund"), (r"^Lazard", "Lazard"), (r"^Muzinich", "Muzinich"), (r"^Blackstone", "Blackstone"),
    (r"^Baring", "Barings"), (r"^(Federated )?Hermes", "Federated Hermes"),
    (r"^(Columbia )?Threadneedle", "Columbia Threadneedle"), (r"Julius B[aä]e?r", "Julius Bär"),
    (r"^T\. ?Rowe", "T. Rowe Price"), (r"^Edmond de Rothschild", "Edmond de Rothschild"), (r"^Natixis", "Natixis"),
    (r"^Quintet", "Quintet"), (r"^Evli", "Evli"), (r"^(AllianceBernstein|AB \()", "AllianceBernstein"),
    (r"^Generali", "Generali"), (r"^3 Banken", "3 Banken-Generali"),
    (r"^Kairos", "Kairos"), (r"^Axxion", "Axxion"), (r"^BNY Mellon", "BNY Mellon"), (r"^Nomura", "Nomura"),
    (r"^Polar Capital", "Polar Capital"), (r"^Ruffer", "Ruffer"), (r"^Triodos", "Triodos"),
    (r"^Global Evolution", "Global Evolution"), (r"^IPConcept", "IPConcept"), (r"^Clartan", "Clartan"),
    (r"^DZ PRIVATBANK", "DZ PRIVATBANK"), (r"^ABN AMRO", "ABN AMRO"), (r"^ANTEA", "antea"),
    (r"^Value Intelligence", "Value Intelligence"),
]
REGION_DE = {"North America": "Nordamerika", "Europe": "Europa", "Asia": "Asien", "Australia": "Australien",
             "South America": "Südamerika", "Africa": "Afrika"}


def marke(issuer):
    s = (issuer or "").strip()
    for pat, name in MARKE:
        if re.search(pat, s, re.I):
            return name
    s = re.sub(r"\s*\((Luxembourg|Ireland|Europe|Deutschland)\)", "", s)
    s = re.sub(r"\b(Kapitalverwaltungsgesellschaft|Investment Management|Asset Management|Investment Funds|"
               r"Fund Management|Independent Investors|Investment Services|Real Estate|Invest|Gestion|GmbH|mbH|"
               r"S\.A\.|SA|AG|BV|AS|Ltd|Limited|Intl|S\.à r\.l\.)\b\.?", "", s)
    return re.sub(r"\s{2,}", " ", s).strip(" ,-") or (issuer or "").strip()


def name_sauber(p, isin):
    """Fondsname aus der Quelle, aufgeräumt: kein Punkt am Ende ("UniAsia." -> "UniAsia"); der Zusatz -net-
    (Anteilklasse ohne Ausgabeaufschlag) entfällt, wenn die Quelle für die Klasse einen Ausgabeaufschlag nennt."""
    n = (p.get("name") or isin).strip()
    n = re.sub(r"(?<=[A-Za-z])\.$", "", n)
    if (p.get("purchaseCharge") or 0) > 0:
        n = re.sub(r"\s+-net-(?=\s|$)", "", n)
    return n or isin


def stutzen(n):
    """Leerzeichen und Bindestriche an den Enden weg, aber den Zusatz -net- am Ende ganz lassen."""
    net = n.rstrip().endswith("-net-")
    n = n.strip(" -")
    return n + "-" if net else n


def kurzname(name, brand):
    n = re.sub(r"^State Street (?=SPDR)", "", name.strip())
    if " - " in n:
        vorne, _, hinten = n.partition(" - ")
        if len(hinten) >= 6:
            woerter = re.findall(r"[A-Za-z]{3,}", brand) + (["JPM"] if brand == "J.P. Morgan" else [])
            if any(w.lower() in hinten.lower() for w in woerter):
                n = hinten
            elif len(vorne.split()) <= 2 and not re.search(r"Fund|SICAV|ICAV|Solutions|Lux", vorne):
                n = f"{vorne} {hinten}"
            else:
                # Fondshülle weg, aber Wörter behalten, ohne die der Name in die Irre führt
                # ("UBS (Lux) Real Estate Funds Selection - Global" ist kein "UBS Global")
                m = re.search(r"Real Estate|Strategy|Best Allocation", vorne)
                wort = m.group(0) + " " if m and m.group(0).lower() not in hinten.lower() else ""
                n = f"{brand} {wort}{hinten}"
    n = re.sub(r"\s*\((Acc|Dist|acc|dist)\)|\s+(Accumulating|Distributing|Acc|Dist)\b(?=\s*$|\s+EUR Hedged)", "", n)
    n = re.sub(r"\bUCITS ETF\b", "", n)
    n = re.sub(r"\b(ETF|UCITS)\b(?=\s*(\(|$))", "", n)
    n = re.sub(r"\((USD|EUR)\)", "", n)
    n = re.sub(r"\b(USD|EUR)\b\s*(?=\(|$)", "", n)
    n = stutzen(re.sub(r"\s{2,}", " ", n))
    # Anteilsklassen-Kürzel am Ende: 1C, 1D, A-acc, A-dis, USD acc, (C), (D)
    for muster in (r"\s+\d[CD]$", r"\s+[A-Z]-(acc|dis|dist|inc)$", r"\s+(USD|EUR|GBP|CHF)\s+(acc|dis|dist|inc)$", r"\s+\((C|D)\)$", r"\s+(acc|dist|dis)$"):
        n = stutzen(re.sub(muster, "", n, flags=re.I))
    return n or name


def r2(x, n=2):
    if x is None or isinstance(x, bool):
        return None
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    if math.isnan(x) or math.isinf(x):
        return None
    return round(x, n)


def gewichte(lst, key, wkey="weighting", min_w=0.005, top=None, umbenennen=None):
    out = []
    for e in lst or []:
        k, w = e.get(key), r2(e.get(wkey), 2)
        if k is None or w is None or w < min_w:
            continue
        if umbenennen:
            k = umbenennen(k)
        out.append([k, w])
    out.sort(key=lambda kw: -kw[1])
    return out[:top] if top else out


IMMO_NAME = re.compile(r"real estate|property|epra|nareit|\breits?\b|immobilien", re.I)
ROHSTOFF_NAME = re.compile(r"commodit|rohstoff|\bcmci\b", re.I)
RENTEN_NAME = re.compile(r"renta|renten|anleihen|\bbonds?\b", re.I)


def klasse_von(p):
    ac = (p.get("assetClasses") or [None])[0]
    # Immobilienaktien- und Rohstoff-ETFs führt die Quelle teils als Aktien: am Namen bzw. Index erkennen
    if ac in (None, "Equity"):
        txt = " ".join([p.get("name") or "", (p.get("baseIndex") or {}).get("name") or ""])
        if IMMO_NAME.search(txt):
            return "immobilien"
        if ROHSTOFF_NAME.search(txt):
            return "rohstoffe"
    if ac in KLASSE:
        return KLASSE[ac]
    al = {a.get("assetType"): a.get("weighting") or 0 for a in p.get("assetAllocations") or []}
    aktien = al.get("stock", 0) + al.get("preferred", 0)
    renten = al.get("bond", 0) + al.get("convertible", 0)
    if aktien >= 70:
        return "aktien"
    if renten >= 70:
        return "anleihen"
    # Laufzeitfonds gegen Ende: nur noch Anleihen und Kasse, keine Aktien (die Quelle nennt dann oft keine Klasse)
    if aktien < 0.5 and renten > 0 and renten + al.get("cash", 0) >= 90:
        return "anleihen"
    # ganz ohne Aufteilung (neue Fonds): am Namen erkennen
    if not al and RENTEN_NAME.search(p.get("name") or ""):
        return "anleihen"
    return "misch"


def region_von(p, laender, regionen):
    name = p.get("name") or ""
    reg = (p.get("baseIndex") or {}).get("region")
    land = dict(laender)
    rg = dict(regionen)
    if re.search(r"Emerging|\bEM\b|Schwellen", name) or reg == "emerging_markets":
        return "em"
    if land.get("DE", 0) >= 75:
        return "de"
    if land.get("US", 0) >= 80:
        return "us"
    if reg in ("europe", "eurozone") or rg.get("Europe", 0) >= 80:
        return "eu"
    if reg and reg.startswith("asia") or rg.get("Asia", 0) >= 70 or re.search(r"China|India|Japan|Asia|Pacific", name):
        return "asien"
    return "welt"


def heute():
    return datetime.now(TZ).date()


def stand_von(p):
    m = p.get("latestPerformanceMarketPrice") or {}
    d = m.get("endDate")
    try:
        dd = date.fromisoformat(d)
    except (TypeError, ValueError):
        return None
    dd = min(dd, heute())
    while dd.weekday() >= 5:  # Fonds werden nur an Werktagen bewertet
        dd -= timedelta(days=1)
    return dd.isoformat()


def perf_von(p):
    m = p.get("latestPerformanceMarketPrice") or {}
    keys = {"d1": "performance1Day", "w1": "performance1Week", "m1": "performance1Month",
            "m3": "performance3Months", "m6": "performance6Months", "y1": "performance1Year",
            "y3": "performance3Years", "y5": "performance5Years", "y10": "performance10Years",
            "max": "performanceSinceInception"}
    out = {k: r2(m.get(v)) for k, v in keys.items() if r2(m.get(v)) is not None}
    try:
        ende = date.fromisoformat(m.get("endDate"))
    except (TypeError, ValueError):
        ende = None
    if ende and (ende > heute() or ende.weekday() >= 5):
        out.pop("d1", None)  # Wert vom Wochenende oder aus der Zukunft: die Tagesänderung ist nicht belastbar
    return out


def pa_von(p):
    m = p.get("latestNominalMarketReturn") or {}
    keys = {"y1": "return1Year", "y3": "return3Years", "y5": "return5Years", "y10": "return10Years",
            "max": "returnSinceInception"}
    return {k: r2(m.get(v)) for k, v in keys.items() if r2(m.get(v)) is not None}


def risk_von(p):
    k = p.get("latestRiskKpis") or {}
    keys = {"v1": "volatilityOneYear", "v3": "volatilityThreeYears", "v5": "volatilityFiveYears",
            "v10": "volatilityTenYears", "vmax": "volatilitySinceInception",
            "dd1": "drawdownOneYear", "dd3": "drawdownThreeYears", "dd5": "drawdownFiveYears",
            "dd10": "drawdownTenYears", "ddmax": "drawdownSinceInception",
            "s1": "sharpeRatioOneYear", "s3": "sharpeRatioThreeYears", "s5": "sharpeRatioFiveYears",
            "s10": "sharpeRatioTenYears", "smax": "sharpeRatioSinceInception"}
    return {a: r2(k.get(b)) for a, b in keys.items() if r2(k.get(b)) is not None}


def dok_von(p):
    out = {}
    for d in p.get("documents") or []:
        u = (d.get("pdfUrl") or "").strip().lstrip("/")
        if not u or ".." in u or not re.match(r"^[A-Za-z0-9_./-]+\.pdf$", u):
            continue
        k = {"kiid": "kid", "kid": "kid", "factsheet": "factsheet"}.get(d.get("docType"))
        if k:
            out[k] = f"{ASSETS}/{u}"
    return out


def baue(isin, cache_eintrag, kurse=None):
    p = cache_eintrag["produkt"]
    brand = marke(p.get("issuer"))
    laender = gewichte(p.get("countryDistributions"), "iso2", min_w=0.01)
    regionen = gewichte(p.get("regionDistributions"), "name", umbenennen=lambda k: REGION_DE.get(k, k))
    sekt = {}
    for e in p.get("industryDistributions") or []:
        s = SEKTOR_VON.get(e.get("industry"), "Sonstige")
        sekt[s] = sekt.get(s, 0) + (e.get("weighting") or 0)
    sektoren = sorted(([s, round(w, 2)] for s, w in sekt.items() if w >= 0.01), key=lambda x: -x[1])
    anlage = gewichte(p.get("assetAllocations"), "assetType", umbenennen=lambda k: ANLAGE.get(k, k))
    whg = gewichte(p.get("currencyDistributions"), "isoCode", top=8)
    pref = p.get("preferredPriceSeries") or {}
    mm = p.get("reinvestedMarketPricesMinMax") or {}
    thes = p.get("distributionType") == "accumulating" or not p.get("isDistributing")
    broker = sorted({b.get("brokerName") for b in p.get("brokerSavingsPlans") or [] if b.get("savingsPlan")} - {None})
    fonds = {
        "isin": isin, "wkn": p.get("wkn") or "", "name": name_sauber(p, isin), "kurz": kurzname(name_sauber(p, isin), brand),
        "typ": "ETF" if p.get("fundType") == "ETF" else "Fonds", "kvg": brand,
        "klasse": klasse_von(p), "region": region_von(p, laender, regionen),
        "index": None if (p.get("baseIndex") or {}).get("name") in (None, "N/A", "") else p["baseIndex"]["name"],
        "ter": r2(p.get("totalExpenseRatio")), "aa": r2(p.get("purchaseCharge")), "rn": r2(p.get("redemptionFee")),
        "sri": p.get("summaryRiskIndicator") if p.get("summaryRiskIndicator") in range(1, 8) else None,
        "vol": r2(p.get("fundVolume"), 0), "auflage": p.get("releaseDate"),
        "ertrag": "thes" if thes else "aus", "intervall": p.get("distributionInterval"),
        "repl": p.get("replicationMethod"), "whg": ((p.get("currency") or {}).get("isoCode")),
        "dom": p.get("countryIso2"), "tfs": p.get("partialExemption"), "pos": p.get("positionsCount"),
        "top10": r2(p.get("topTenPositionsPercentage"), 1), "esg": bool(p.get("isSustainableInvestmentOverall")),
        "hedged": bool(p.get("currencyHedged")), "sparplan": len(broker),
        "perf": perf_von(p), "pa": pa_von(p), "risk": risk_von(p), "stand": stand_von(p),
        "kurswhg": ((pref.get("currency") or {}).get("isoCode")) or "EUR",
        "boerse": (pref.get("stockExchange") or {}).get("name") if p.get("fundType") == "ETF" else None,
        "quelle": cache_eintrag.get("url"),
        "land1": laender[0] if laender else None,
    }
    if thes and mm.get("lastValue") and mm.get("lastDate"):
        fonds["kurs"] = {"wert": r2(mm["lastValue"], 4), "datum": min(date.fromisoformat(mm["lastDate"]), heute()).isoformat()}
    info = {
        "isin": isin, "laender": laender, "regionen": regionen, "sektoren": sektoren, "anlage": anlage,
        "waehrungen": whg, "dok": dok_von(p), "depotbank": p.get("custodianBank"),
        "pruefer": p.get("revisionCompany"), "volDatum": p.get("fundVolumeDate"),
        "volKlasse": r2(p.get("shareClassVolume"), 0), "broker": broker,
        "aehnlich": [{"isin": s.get("isin"), "name": s.get("name"), "ter": r2(s.get("totalExpenseRatio")),
                      "aus": bool(s.get("isDistributing")), "auflage": s.get("releaseDate")}
                     for s in (p.get("similarProducts") or [])[:8] if s.get("isin") and ISIN.match(s["isin"])],
        "ausschuettung": [[y.get("year"), r2((y.get("dividendYield") or 0) * 100, 2)]
                          for y in (p.get("yearlyDividends") or []) if y.get("year") and y.get("dividendYield")][-8:],
        "anleihen": {"rating": gewichte(p.get("creditRatingDistributions"), "creditRating"),
                     "kupon": r2(p.get("bondStatsAvgCoupon"))} if p.get("bondsCount") else None,
        "sicherheitenleihe": bool(p.get("hasSecurityLending")),
        "struktur": p.get("fundStructure"), "ucits": bool(p.get("isUcitsCompliant")),
    }
    kdoc = None
    if kurse and kurse.get("punkte"):
        kdoc = {"isin": isin, **{k: kurse[k] for k in ("whg", "art", "t0", "p", "intra") if k in kurse}}
        if kurse.get("top10"):
            info["top10"] = kurse["top10"]
        letzte = kurse["punkte"][-1]
        vor = kurse["punkte"][-2] if len(kurse["punkte"]) > 1 else None
        fonds["kurs"] = kurse.get("kurs") or {"wert": letzte[1], "datum": letzte[0], **({"vortag": vor[1]} if vor else {})}
        if kurse.get("splits"):
            # Split in der Kursreihe: Kennzahlen aus der bereinigten Reihe statt der unbereinigten Werte der Quelle
            d1 = fonds["perf"].get("d1")
            fonds["perf"] = dict(kurse.get("perf") or {}, **({"d1": d1} if d1 is not None else {}))
            fonds["pa"] = kurse.get("pa") or {}
            fonds["risk"] = kurse.get("risk") or {}
            fonds["split"] = kurse["splits"][-1]
    return fonds, info, kdoc


def sha(v):
    return hashlib.sha1(json.dumps(v, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:12]


def lade_export(pfad):
    out = {}
    if not pfad or not os.path.exists(pfad):
        return out
    if os.path.isdir(pfad):
        for fn in os.listdir(pfad):
            if fn.endswith(".json"):
                try:
                    d = json.load(open(os.path.join(pfad, fn), encoding="utf-8"))
                except Exception:  # noqa: BLE001
                    continue
                out[fn[:-5]] = {"data": d.get("data", d), "version": d.get("version")}
        return out
    for line in open(pfad, encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("id"):
            out[str(d["id"]).split("/")[-1]] = {"data": d.get("data") or {}, "version": d.get("version")}
    return out


def dateien(ops, ordner, max_ops=50, max_bytes=700_000):
    """Schreibt je Operation eine Datei und teilt sie in Listen für db_write_files
    (höchstens 50 Operationen und etwa 700 KB je Liste)."""
    ordner = os.path.abspath(ordner)
    os.makedirs(ordner, exist_ok=True)
    out, teil, groesse = [], [], 0
    for n, o in enumerate(ops):
        fn = os.path.join(ordner, f"{n:04d}-{o['path'].replace('/', '_')}.json")
        text = json.dumps(o["data"], ensure_ascii=False, separators=(",", ":"))
        with open(fn, "w", encoding="utf-8") as f:
            f.write(text)
        b = len(text.encode("utf-8"))
        col, _, doc = o["path"].partition("/")
        e = {"op": "set", "path": o["path"], "collection": col, "doc_id": doc, "file_path": fn,
             "vorhanden": bool(o.get("vorhanden"))}
        if o.get("ifVersion"):
            e["ifVersion"] = o["ifVersion"]
        if teil and (len(teil) >= max_ops or groesse + b > max_bytes):
            out.append(teil)
            teil, groesse = [], 0
        teil.append(e)
        groesse += b
    if teil:
        out.append(teil)
    return out


def plan(a):
    alt = {"fonds": lade_export(a.fonds), "fondsinfo": lade_export(a.info), "kurse": lade_export(a.kurse)}
    jetzt = datetime.now(TZ).isoformat(timespec="seconds")
    ops, res = [], {"fonds": 0, "neu": [], "unveraendert": 0, "ohne_kurse": [], "dateien": []}
    for fn in sorted(os.listdir(a.cache)):
        if not re.match(r"^[A-Z0-9]{12}\.json$", fn):
            continue
        isin = fn[:-5]
        try:
            e = json.load(open(os.path.join(a.cache, fn), encoding="utf-8"))
            k = None
            kp = os.path.join(a.cache, isin + ".kurse.json")
            if os.path.exists(kp):
                k = json.load(open(kp, encoding="utf-8"))
            fonds, info, kdoc = baue(isin, e, k)
        except Exception as ex:  # noqa: BLE001
            res.setdefault("fehler", []).append({"isin": isin, "fehler": str(ex)[:300]})
            continue
        res["fonds"] += 1
        if not kdoc:
            res["ohne_kurse"].append(isin)
            # Kurse fehlen in diesem Lauf: den zuletzt gespeicherten Kurs und die Top-10 behalten,
            # außer die Stammdaten bringen einen neueren Kurs mit.
            alt_f = (alt["fonds"].get(isin) or {}).get("data") or {}
            ak, nk = alt_f.get("kurs"), fonds.get("kurs")
            if isinstance(ak, dict) and ak.get("datum") and (
                    not isinstance(nk, dict) or str(ak["datum"]) >= str(nk.get("datum") or "")):
                fonds["kurs"] = ak
            alt_i = (alt["fondsinfo"].get(isin) or {}).get("data") or {}
            if alt_i.get("top10") and not info.get("top10"):
                info["top10"] = alt_i["top10"]
        for col, doc in (("fonds", fonds), ("fondsinfo", info), ("kurse", kdoc)):
            if doc is None:
                continue
            h = sha(doc)
            vorher = alt[col].get(isin)
            if vorher:
                vd = vorher["data"] or {}
                # gleicher Fingerabdruck oder gleicher Inhalt (die Datenbank speichert z. B. 6.0 als 6)
                if vd.get("h") == h or {k: v for k, v in vd.items() if k not in ("h", "aktualisiert")} == doc:
                    res["unveraendert"] += 1
                    continue
            doc = dict(doc, h=h, aktualisiert=jetzt)
            op = {"op": "set", "path": f"{col}/{isin}", "data": doc, "vorhanden": bool(vorher)}
            if vorher and vorher.get("version"):
                op["ifVersion"] = vorher["version"]
            ops.append(op)
            if col == "fonds" and not vorher:
                res["neu"].append(isin)
    res["ops"] = len(ops)
    if a.ops_dir:
        res["dateien"] = dateien(ops, a.ops_dir)
    print(json.dumps(res, ensure_ascii=False, indent=1))


# ------------------------------------------------------------------ Aufruf
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    h = sub.add_parser("holen")
    h.add_argument("--isins", required=True)
    h.add_argument("--cache", required=True)
    h.add_argument("--parallel", type=int, default=4)
    k = sub.add_parser("kurse")
    k.add_argument("--cache", required=True)
    k.add_argument("--isins")
    k.add_argument("--parallel", type=int, default=4)
    li = sub.add_parser("liste")
    li.add_argument("--fonds", required=True)
    li.add_argument("--wunsch")
    li.add_argument("--extra")
    p = sub.add_parser("plan")
    p.add_argument("--cache", required=True)
    p.add_argument("--ops-dir")
    p.add_argument("--fonds")
    p.add_argument("--info")
    p.add_argument("--kurse")
    a = ap.parse_args()
    {"holen": holen, "kurse": kurse, "liste": liste, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    main()
