#!/usr/bin/env python3
"""Aktualisierung des Fonds-Vergleichs (öffentliche Seite über web/nacht.py, dazu die Datenbank des Artifacts).

Quelle ist das öffentliche Fonds-Informer-Angebot von finanzfluss.de: Stammdaten (Kosten, Risiko-Kennzahlen,
Wertentwicklung, Länder, Branchen, Dokumente), Kursverläufe und die zehn größten Positionen von
hippoverse.finanzfluss.de. Ist dieser Host nicht erreichbar, kommen die Stammdaten von den Informer-Seiten.

Aufrufe:
  python3 -I update_fonds.py holen --isins LISTE.json --cache DIR [--parallel 4]
        LISTE.json: ["IE00B4L5Y983", ...] oder {"etf": [...], "fonds": [...]}
        legt je Fonds DIR/ISIN.json an (Stammdaten, je 50 Fonds eine Anfrage) und meldet Fehler als JSON
  python3 -I update_fonds.py liste --fonds F.jsonl [--wunsch W.jsonl] [--extra Z.json] > LISTE.json
        ISIN-Liste für "holen": alle Fonds aus dem Export der Sammlung fonds plus die vorgemerkten
        Wünsche aus der Sammlung fondswunsch (höchstens 50 neue je Lauf) plus alle Fonds der festen
        Zusatzliste Z.json ({"etf": [...], "fonds": [...]} oder eine einfache Liste = Fonds; ohne Grenze)
  python3 -I update_fonds.py neue --fonds F --cache DIR [--max 10] [--gesamt 1500]
        sucht Fonds und ETFs, die in den letzten sechs Monaten aufgelegt wurden, und legt für die passenden
        DIR/ISIN.json an wie "holen". Regeln: siehe ablehnung(). Störungen der Suche sind nur Hinweise.
  python3 -I update_fonds.py kurse --cache DIR [--isins LISTE.json] [--parallel 4]
                                   [--alt-fonds F --alt-kurse K] [--voll-max 120]
        Kursverlauf seit Auflage (die letzten 2 Jahre täglich, bis 5 Jahre wöchentlich, davor monatlich),
        Tagesverlauf des letzten Handelstags (ETFs) und Top-10-Positionen -> DIR/ISIN.kurse.json.
        Braucht DIR/ISIN.json aus "holen". Ohne --isins: alle Fonds in DIR.
        Mit dem gespeicherten Stand (F, K) wird nur geholt, was neu sein kann: Fonds, deren letzter Kurs älter ist
        als der letzte mögliche Kurstag, bekommen die Kurse der letzten zwei Wochen angehängt; ETFs mit laufenden
        Börsenkursen werktags den Tagesverlauf. Den ganzen Verlauf samt Top 10 gibt es einmal in der Woche
        (Feld "voll", je Lauf höchstens --voll-max, die ältesten zuerst), für neue Fonds und nach einem Split.
        Exit 1, wenn die Quelle für keinen von mindestens zehn Fonds antwortet.
        Ist hippoverse.finanzfluss.de gesperrt, bricht es ohne Fehler ab ("gesperrt": true).
  python3 -I update_fonds.py plan --cache DIR --ops-dir OPS [--fonds F.jsonl] [--info I.jsonl] [--kurse K.jsonl]
        baut die Dokumente fonds/ISIN, fondsinfo/ISIN, kurse/ISIN und schreibt nur, was sich geändert hat.
        F/I/K: Export der Sammlungen (Ordner oder db_list mit as_file, JSONL mit id, data, version) für den Vergleich.
        Gibt es für einen Fonds keine neuen Kurse, bleiben sein gespeicherter Kurs und seine Top-10 aus F/I
        erhalten; das Dokument kurse/ISIN wird dann nicht angefasst.
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen bzw. etwa 700 KB für db_write_files).

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import concurrent.futures as cf
import hashlib
import json
import math
import os
import random
import re
import subprocess
import sys
import time
from datetime import date, datetime, timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
TZ = ZoneInfo("Europe/Berlin")
WWW = "https://www.finanzfluss.de/informer/{art}/{isin}/"
API = "https://hippoverse.finanzfluss.de/api"
ASSETS = "https://assets.finanzfluss.de"
ISIN = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}[0-9]$")
BUENDEL = 50  # Fonds je Anfrage


def lies(pfad):
    with open(pfad, encoding="utf-8") as f:
        return json.load(f)


def jetzt():
    return datetime.now(TZ)


def heute():
    return jetzt().date()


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
    x = lies(pfad)
    if isinstance(x, dict):
        etf, fonds = x.get("etf") or [], x.get("fonds") or []
        return [(i, "etf") for i in etf] + [(i, "fonds") for i in fonds if i not in etf]
    return [(i, "etf") for i in x]


def buendel(isins):
    """Stammdaten für höchstens 50 Fonds mit einer Anfrage: {isin: produkt}, dieselben Daten wie auf den Informer-Seiten"""
    d = hv("/v1/funds?" + "&".join("isins%5B%5D=" + i for i in isins))
    return {p["isin"]: p for p in d if isinstance(p, dict) and p.get("isin") in isins} if isinstance(d, list) else {}


def stammdaten(isins, parallel=3):
    """Stammdaten beliebig vieler Fonds. Was die Quelle nicht kennt oder wegen einer Störung nicht liefert, fehlt."""
    def eins(teil):
        try:
            return buendel(teil)
        except Exception:  # noqa: BLE001 – dann hilft die einzelne Seite
            return {}

    aus = {}
    with cf.ThreadPoolExecutor(max_workers=max(1, min(parallel, 3))) as ex:
        for d in ex.map(eins, [isins[i:i + BUENDEL] for i in range(0, len(isins), BUENDEL)]):
            aus.update(d)
    return aus


def ablegen(cache, isin, p, url=None):
    url = url or WWW.format(art="etf" if p.get("fundType") == "ETF" else "fonds", isin=isin.lower())
    with open(os.path.join(cache, isin + ".json"), "w", encoding="utf-8") as f:
        json.dump({"produkt": p, "url": url, "geholt": jetzt().isoformat(timespec="seconds")}, f, ensure_ascii=False)


def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    liste = [(i.strip().upper(), art) for i, art in lade_liste(a.isins) if ISIN.match(i.strip().upper())]
    res = {"ok": [], "fehlt": [], "fehler": []}
    da = stammdaten([i for i, _ in liste], a.parallel)
    for isin, p in da.items():
        ablegen(a.cache, isin, p)
        res["ok"].append(isin)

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
        ablegen(a.cache, isin, p, url)
        return isin, "ok", None

    with cf.ThreadPoolExecutor(max_workers=max(1, min(a.parallel, 6))) as ex:
        for isin, st, info in ex.map(eins, [x for x in liste if x[0] not in da]):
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
    x = lies(pfad)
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


KURZ_TAGE, VOLL_TAGE = 14, 7
STICHPROBE = 40
ABENDKURS = 21          # ab dieser Stunde kann es schon den Kurs vom selben Tag geben
HANDEL_AB = (7, 30)     # Tagesverlauf der Quelle: werktags 7:30 bis 23 Uhr


def kurstag(z):
    """Der neueste Tag, für den es zum Zeitpunkt z schon einen Tageskurs geben kann"""
    d = z.date()
    if d.weekday() < 5 and z.hour >= ABENDKURS:
        return d
    d -= timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


def im_handel(z):
    """Werktags ab Handelsbeginn, auch noch nach dem Ende bis Mitternacht: Dann gibt es den letzten Kurs des Tages."""
    return z.weekday() < 5 and (z.hour, z.minute) >= HANDEL_AB


def reihe_holen(isin, reihe_id, ab, bis):
    """Tageskurse [(datum, kurs), ...] von `ab` bis `bis`"""
    d = hv(f"/v1/funds/{isin}/prices?startDate={ab}&endDate={bis}&priceSeriesId={reihe_id}&includeReinvested=false")
    punkte = []
    for e in (d or {}).get("prices") or []:
        try:
            t = date.fromisoformat(e.get("date"))
        except (TypeError, ValueError):
            continue
        v = zahl4(e.get("value"))
        if v and t <= bis:
            punkte.append((t, v))
    return sorted(punkte)


def top10_holen(isin):
    """Die zehn größten Positionen; None, wenn die Anfrage scheitert"""
    top = []
    try:
        for e in hv(f"/v2/securities/top-10-holdings/{isin}") or []:
            n, w = str(e.get("name") or "").strip(), e.get("weight")
            if n and isinstance(w, (int, float)) and math.isfinite(w) and w > 0:
                top.append({"n": n[:80], "w": round(w, 2)})
    except PermissionError:
        raise
    except Exception:  # noqa: BLE001
        return None
    return top[:10]


def gespeicherte_reihe(kf, kk):
    """Die Kursreihe aus dem Dokument kurse/ISIN; None, wenn sie oder der Kurs in fonds/ISIN fehlt"""
    try:
        t0 = date.fromisoformat(kk["t0"])
        punkte = [(t0 + timedelta(days=n), v) for n, v in kk["p"]]
        date.fromisoformat(kf["kurs"]["datum"])
    except (KeyError, TypeError, ValueError):
        return None
    return punkte if len(punkte) > 1 else None


def anhaengen(alt, neu):
    """Neue Tageskurse zur gespeicherten Reihe. None, wenn beides nicht zusammenpasst (Lücke, andere Kurse an alten
    Tagen, Split): Dann muss die ganze Reihe neu geholt werden."""
    werte = dict(neu)
    gleiche_tage = [(v, werte[d]) for d, v in alt if d in werte]
    if neu and (not gleiche_tage or any(abs(n / v - 1) > 0.03 for v, n in gleiche_tage)):
        return None
    aus = sorted({**dict(alt), **werte}.items())
    return None if splits_bereinigen(aus[-len(neu) - 1:])[1] else aus


class OhneKurse(Exception):
    pass


def bedarf(isin, cache, kf, kk, z, woche):
    """Was für diesen Fonds zu holen ist, entschieden ohne Anfrage. kf, kk: gespeicherte Dokumente fonds und kurse,
    woche: Der ganze Verlauf ist wieder an der Reihe. "ganz": alles neu; "kurz": Tageskurse der letzten zwei Wochen;
    "tag": Tagesverlauf; keins davon: Es kann noch nichts Neues geben."""
    pf = os.path.join(cache, isin + ".json")
    if not os.path.exists(pf):
        raise OhneKurse("nicht geholt")
    p = lies(pf).get("produkt") or {}
    reihe = p.get("preferredPriceSeries") or {}
    if not reihe.get("id"):
        raise OhneKurse("keine Kursreihe")
    etf = p.get("fundType") == "ETF"
    boerse = (reihe.get("stockExchange") or {}).get("name")
    b = {"isin": isin, "p": p, "sid": reihe["id"], "kf": kf, "kk": kk,
         "art": "boerse" if etf and boerse and boerse != "XFMQ" else "nav",
         "whg": ((reihe.get("currency") or {}).get("isoCode")) or "EUR",
         "laufend": etf and bool(p.get("hasIntradayPrices"))}  # Börsenkurse über den Tag
    b["alt"] = gespeicherte_reihe(kf, kk) if (kk.get("whg"), kk.get("art")) == (b["whg"], b["art"]) else None
    if not b["alt"]:
        return {**b, "ganz": True, "kurz": False, "tag": b["laufend"]}
    tag = b["laufend"] and im_handel(z)
    kurz = date.fromisoformat(kf["kurs"]["datum"]) < (z.date() if tag else kurstag(z))
    # nach einem Split ist die gespeicherte Reihe bereinigt und passt nicht zu den Kursen der Quelle
    ganz = woche or bool(kf.get("split") and (kurz or tag))
    hinweis = str((p.get("reinvestedMarketPricesMinMax") or {}).get("lastDate") or "") > kf["kurs"]["datum"]
    return {**b, "ganz": ganz, "kurz": kurz, "tag": tag, "probe": kurz and not ganz and not tag and not hinweis}


def abrufen(b, z):
    """Holt, was bedarf() bestimmt hat, und gibt den Inhalt von ISIN.kurse.json zurück; None: nichts Neues"""
    isin, p, alt, kf, kk, heute_ = b["isin"], b["p"], b["alt"], b["kf"], b["kk"], z.date()
    punkte, splits = alt, []
    if b["kurz"] and not b["ganz"]:
        punkte = anhaengen(alt, reihe_holen(isin, b["sid"], alt[-1][0] - timedelta(days=KURZ_TAGE), heute_))
    ganz = b["ganz"] or punkte is None
    if ganz:
        mm = p.get("reinvestedMarketPricesMinMax") or {}
        punkte = reihe_holen(isin, b["sid"], mm.get("firstDate") or p.get("releaseDate") or "1990-01-01", heute_)
        if len(punkte) < 2:
            raise OhneKurse("keine Kurse")
        punkte, splits = splits_bereinigen(punkte)
        kennzahlen = kennzahlen_aus_reihe(punkte) if splits else None
    kurs = {"wert": punkte[-1][1], "datum": punkte[-1][0].isoformat(), "vortag": punkte[-2][1]}
    intra = tv = None
    if b["tag"] or (ganz and b["laufend"]):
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
    elif alt and b["laufend"] and kk.get("intra") and kf["kurs"].get("zeit") and kf["kurs"]["datum"] >= kurs["datum"]:
        # nachts und an Feiertagen liefert die Quelle keinen Tagesverlauf: Der letzte Handelstag bleibt stehen
        kurs, intra = dict(kf["kurs"]), kk["intra"]
        tag = date.fromisoformat(kurs["datum"])
        punkte = [x for x in punkte if x[0] < tag] + [(tag, kurs["wert"])]
    kurs["art"] = b["art"]
    if not ganz and punkte == alt and kurs == kf["kurs"]:
        return None
    duenn = verduennen(punkte)
    t0 = duenn[0][0]
    out = {"whg": b["whg"], "art": b["art"], "t0": t0.isoformat(), "p": [[(t - t0).days, v] for t, v in duenn],
           "voll": heute_.isoformat() if ganz else kk.get("voll"),
           "punkte": [[t.isoformat(), v] for t, v in punkte[-2:]], "kurs": kurs,
           "aktualisiert": z.isoformat(timespec="seconds")}
    if intra:
        out["intra"] = intra
    if splits:
        out["splits"] = splits
        out["perf"], out["pa"], out["risk"] = kennzahlen
    top = top10_holen(isin) if ganz else None
    return out if top is None else {**out, "top10": top}


def kurse(a):
    if a.isins:
        isins = [i for i, _ in lade_liste(a.isins)]
    else:
        isins = sorted(fn[:-5] for fn in os.listdir(a.cache) if re.match(r"^[A-Z0-9]{12}\.json$", fn))
    z, erg = jetzt(), []
    alt_f = {i: v["data"] for i, v in lade_export(a.alt_fonds).items()}
    alt_k = {i: v["data"] for i, v in lade_export(a.alt_kurse).items()}
    voll = {i: str(alt_k.get(i, {}).get("voll") or "") for i in isins}
    grenze = (z.date() - timedelta(days=VOLL_TAGE)).isoformat()
    # einmal in der Woche der ganze Verlauf: die ältesten zuerst, damit sich die Arbeit über die Läufe verteilt
    woche = set(sorted((i for i in isins if voll[i] <= grenze), key=lambda i: (voll[i], i))[:max(0, a.voll_max)])

    def sicher(f, isin, *args):
        """(isin, Ergebnis von f, Art der Störung, Text)"""
        try:
            return isin, f(isin, *args), None, None
        except OhneKurse as e:
            return isin, None, "ohne", str(e)
        except PermissionError as e:
            return isin, None, "gesperrt", str(e)[:200]
        except Exception as e:  # noqa: BLE001
            return isin, None, "fehler", str(e)[:300]

    def holen_(isin):
        neu = abrufen(offen[isin], z)
        if neu:
            with open(os.path.join(a.cache, isin + ".kurse.json"), "w", encoding="utf-8") as f:
                json.dump(neu, f, ensure_ascii=False, separators=(",", ":"))
        return "neu" if neu else "gleich"

    offen, n = {}, {"neu": 0, "gleich": 0, "spaeter": 0}
    for isin in isins:
        x = sicher(bedarf, isin, a.cache, alt_f.get(isin) or {}, alt_k.get(isin) or {}, z, isin in woche)
        if x[2]:
            erg.append(x)
        elif x[1]["ganz"] or x[1]["kurz"] or x[1]["tag"]:
            offen[isin] = x[1]
        else:
            n["spaeter"] += 1
    # Fonds mit einem Kurs je Tag bekommen ihn abends oder nachts, alle etwa zur selben Zeit. Ohne Hinweis in den Stammdaten
    # genügt deshalb eine Stichprobe (jede Stunde eine andere): Erst wenn sie etwas Neues bringt, werden alle gefragt.
    probe = [i for i, b in offen.items() if b.get("probe")]
    random.Random(z.strftime("%Y%m%d%H")).shuffle(probe)
    rest = set(probe[STICHPROBE:])
    with cf.ThreadPoolExecutor(max_workers=max(1, min(a.parallel, 6))) as ex:
        erg += ex.map(lambda i: sicher(holen_, i), [i for i in offen if i not in rest])
        if any(st == "neu" for i, st, _, _ in erg if i in probe):
            erg += ex.map(lambda i: sicher(holen_, i), [i for i in offen if i in rest])
        else:
            n["spaeter"] += len(rest)
    for _, st, _, _ in erg:
        if st:
            n[st] += 1
    res = {"ohne_kurse": [{"isin": i, "grund": t} for i, _, f, t in erg if f == "ohne"],
           "fehler": [{"isin": i, "fehler": t} for i, _, f, t in erg if f == "fehler"],
           "gesperrt": any(f == "gesperrt" for _, _, f, _ in erg)}
    # ok: Fonds, deren Kurse auf dem neuesten Stand sind (geholt, geprüft oder noch nichts Neues möglich)
    res["anzahl"] = {"ok": sum(n.values()), **n, "ohne_kurse": len(res["ohne_kurse"]), "fehler": len(res["fehler"])}
    print(json.dumps(res, ensure_ascii=False, indent=1))
    return 1 if len(res["fehler"]) >= 10 and not n["neu"] and not n["gleich"] else 0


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
    (r"^(FIL|Fidelity)", "Fidelity"), (r"^Nordea", "Nordea"), (r"^(Allianz|Alliance Global)", "Allianz Global Investors"),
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


def marke(issuer, name=""):
    s = (issuer or "").strip()
    # aktive ETFs von Union Investment laufen über die Plattform von Allfunds: Die Gesellschaft steht nur im Namen
    if s.startswith("Allfunds") and re.match(r"UniActive\b", name or ""):
        return "Union Investment"
    for pat, name in MARKE:
        if re.search(pat, s, re.I):
            return name
    s = re.sub(r"\s*\((Luxembourg|Ireland|Europe|Deutschland)\)", "", s)
    s = re.sub(r"\b(Kapitalverwaltungsgesellschaft|Investment Management|Asset Management|Investment Funds|"
               r"Fund Management|Independent Investors|Investment Services|Real Estate|Invest|Gestion|GmbH|mbH|"
               r"S\.A\.|SA|AG|BV|AS|Ltd|Limited|Intl|S\.à r\.l\.)\b\.?", "", s)
    return re.sub(r"\s{2,}", " ", s).strip(" ,-") or (issuer or "").strip()


GROSS = re.compile(r"\b(?!(?:MSCI|UCITS|STOXX|FTSE|EPRA|SICAV|ICAV|TOPIX)\b)[A-ZÄÖÜ]{4,}\b")


def name_sauber(p, isin):
    """Fondsname aus der Quelle, aufgeräumt: kein Punkt am Ende ("UniAsia." -> "UniAsia"); der Zusatz -net-
    (Anteilklasse ohne Ausgabeaufschlag) entfällt, wenn die Quelle für die Klasse einen Ausgabeaufschlag nennt;
    Namen ganz in Großbuchstaben werden normal geschrieben (ab drei solchen Wörtern, Kürzel bleiben)."""
    n = (p.get("name") or isin).strip()
    n = re.sub(r"(?<=[A-Za-z])\.$", "", n)
    if len(GROSS.findall(n)) >= 3:
        n = GROSS.sub(lambda m: m.group(0).capitalize(), n)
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


IMMO_NAME = re.compile(r"real estate|property|epra|nareit|\breits?\b|immobilien|\bwohnen\b", re.I)
ROHSTOFF_NAME = re.compile(r"commodit|rohstoff|\bcmci\b", re.I)
RENTEN_NAME = re.compile(r"renta|renten|anleihen|\bbonds?\b|high yield|\baggregate\b|treasury|short duration|investment grade", re.I)
AKTIEN_NAME = re.compile(r"\bequit(y|ies)\b|aktien|\bstocks?\b", re.I)
GELD_NAME = re.compile(r"money market|geldmarkt|overnight|liquidity", re.I)
MISCH_NAME = re.compile(r"ausgewogen|balance|defensiv|multi[- ]?asset|allocation|misch", re.I)


def klasse_von(p):
    return klasse_sicher(p) or "misch"


def klasse_sicher(p):
    """Fondsklasse aus der Angabe der Quelle, der Aufteilung oder dem Namen. None, wenn sich nichts davon festlegt:
    Ganz neue Fonds haben oft noch keine Aufteilung."""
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
    if al:
        return "misch"
    # ganz ohne Aufteilung (neue Fonds): am Namen erkennen
    name = p.get("name") or ""
    if GELD_NAME.search(name):
        return "geldmarkt"
    renten_, aktien_ = RENTEN_NAME.search(name), AKTIEN_NAME.search(name)
    if renten_ or aktien_:
        return "misch" if renten_ and aktien_ else "anleihen" if renten_ else "aktien"
    return "misch" if MISCH_NAME.search(name) else None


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
    brand = marke(p.get("issuer"), p.get("name"))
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
        "avd": p["suitableForAvd"] if p.get("suitableForAvd") in (True, False) else None,  # darf ins Altersvorsorgedepot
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
        kdoc = {"isin": isin, **{k: kurse[k] for k in ("whg", "art", "t0", "p", "intra", "voll") if kurse.get(k)}}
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
                    d = lies(os.path.join(pfad, fn))
                except Exception:  # noqa: BLE001
                    continue
                out[fn[:-5]] = {"data": d.get("data", d), "version": d.get("version")}
        return out
    with open(pfad, encoding="utf-8") as f:
        zeilen = f.readlines()
    for line in zeilen:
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
    zeit = jetzt().isoformat(timespec="seconds")
    ops, res = [], {"fonds": 0, "neu": [], "unveraendert": 0, "ohne_neue_kurse": 0, "dateien": []}
    for fn in sorted(os.listdir(a.cache)):
        if not re.match(r"^[A-Z0-9]{12}\.json$", fn):
            continue
        isin = fn[:-5]
        try:
            e = lies(os.path.join(a.cache, fn))
            k = None
            kp = os.path.join(a.cache, isin + ".kurse.json")
            if os.path.exists(kp):
                k = lies(kp)
            fonds, info, kdoc = baue(isin, e, k)
        except Exception as ex:  # noqa: BLE001
            res.setdefault("fehler", []).append({"isin": isin, "fehler": str(ex)[:300]})
            continue
        res["fonds"] += 1
        alt_f, alt_i = ((alt[c].get(isin) or {}).get("data") or {} for c in ("fonds", "fondsinfo"))
        if not kdoc:
            res["ohne_neue_kurse"] += 1
            # keine neuen Kurse in diesem Lauf: den gespeicherten behalten, außer die Stammdaten bringen einen neueren mit
            ak, nk = alt_f.get("kurs"), fonds.get("kurs")
            if isinstance(ak, dict) and ak.get("datum") and (
                    not isinstance(nk, dict) or str(ak["datum"]) >= str(nk.get("datum") or "")):
                fonds["kurs"] = ak
            if alt_f.get("split"):  # nach einem Split gelten die Zahlen aus der bereinigten Reihe, nicht die der Quelle
                fonds.update({k: alt_f[k] for k in ("perf", "pa", "risk", "split") if k in alt_f})
        if "top10" not in (k or {}) and alt_i.get("top10"):  # die Positionen holt nur der ganze Abruf einmal in der Woche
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
            doc = dict(doc, h=h, aktualisiert=zeit)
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


# ------------------------------------------------------------------ neue Fonds
NEU_TAGE, NEU_KURS_TAGE = 183, 10
MINDEST = 10_000_000  # Euro
VORN = ("Union Investment", "Deka")  # kommen zuerst und auch ohne Mindestvolumen
VORN_NAME = re.compile(r"Uni[A-Z]|Deka")
HEBEL = re.compile(r"leverag|inverse|\bshort\b(?!.(duration|term|maturit|dated))|\b[2-9]x\b", re.I)
SUCHWORTE = (("Etf", "ETF"), ("Etf", "UCITS"), *(("Fund", w) for w in (
    "Fund", "Global", "EUR", "Equity", "Bond", "Invest", "Fonds", "Multi", "Income", "Aktien", "Renten", "Strategie",
    "Plus", "Uni", "Deka")))


def suche(typ, wort, ab):
    """Treffer der Suche, die neuesten zuerst, bis zum Auflagedatum `ab` (höchstens drei Seiten)"""
    aus = []
    for seite in (1, 2, 3):
        d = hv("/v2/funds/search?" + urlencode({"q": wort, "filter": json.dumps({"type": [typ]}),
                                                "sort": json.dumps({"releaseDate": "desc"}), "per": 250, "page": seite}))
        treffer = [t for t in (d or {}).get("results") or [] if isinstance(t, dict)]
        aus += [t for t in treffer if str(t.get("releaseDate") or "") >= ab]
        if len(treffer) < 250 or str(treffer[-1].get("releaseDate") or "") < ab:
            break
    return aus


def zu_klein(etf, fonds_vol, klasse_vol):
    """ETFs: zehn Millionen Euro in dieser Anteilsklasse. Fonds: zehn Millionen im Fonds und davon ein großer Teil in dieser
    Klasse, denn bei Fonds kommen laufend neue Anteilsklassen alter Fonds dazu, die keine neuen Fonds sind."""
    return klasse_vol < MINDEST if etf else fonds_vol < MINDEST or klasse_vol < 0.3 * fonds_vol


def ablehnung(p, anbieter):
    """Warum ein junger Fonds nicht auf die Seite kommt; leer, wenn alles passt. anbieter: Gesellschaften, die schon da sind"""
    kvg, etf = marke(p.get("issuer"), p.get("name")), p.get("fundType") == "ETF"
    fonds_vol, klasse_vol = p.get("fundVolume") or 0, p.get("shareClassVolume") or 0
    vor = lambda n: (heute() - timedelta(days=n)).isoformat()  # noqa: E731
    if p.get("isArchived") or p.get("investorType") != "retail" or not p.get("countryOfSalesGermany"):
        return "nicht für Privatanleger in Deutschland"
    if p.get("isLeveraged") or p.get("isInverseReplication") or HEBEL.search(p.get("name") or ""):
        return "Hebel oder Short"
    if str(p.get("releaseDate") or "") < vor(NEU_TAGE):
        return "nicht neu"
    if ((p.get("preferredPriceSeries") or {}).get("currency") or {}).get("isoCode") != "EUR":
        return "Kurs nicht in Euro"
    if not p.get("totalExpenseRatio") or p.get("summaryRiskIndicator") not in range(1, 8):
        return "Kosten oder Risikoklasse fehlen noch"
    if str((p.get("latestPerformanceMarketPrice") or {}).get("endDate") or "") < vor(NEU_KURS_TAGE):
        return "kein aktueller Kurs"
    if not klasse_sicher(p):
        return "Art noch nicht erkennbar"
    if kvg in VORN:
        return "nur eine neue Anteilsklasse" if klasse_vol < 0.3 * fonds_vol else ""
    if zu_klein(etf, fonds_vol, klasse_vol):
        return "zu klein oder nur eine neue Anteilsklasse"
    return "" if etf or kvg in anbieter else "Gesellschaft nicht auf der Seite"


def neue(a):
    os.makedirs(a.cache, exist_ok=True)
    da = {i: v["data"] or {} for i, v in lade_export(a.fonds).items()}
    anbieter = {d.get("kvg") for d in da.values()} | set(VORN)
    wie = lambda f: (str(f.get("kurz") or "").lower(), f.get("ertrag"), bool(f.get("hedged")))  # noqa: E731
    namen, treffer, fehler, gruende = {wie(d) for d in da.values()}, {}, [], {}
    ab = (heute() - timedelta(days=NEU_TAGE)).isoformat()

    def eins(wort):
        try:
            return suche(*wort, ab), None
        except Exception as e:  # noqa: BLE001 – dann eben beim nächsten Mal
            return [], f"Suche {wort[1]}: {type(e).__name__} {str(e)[:150]}"

    with cf.ThreadPoolExecutor(max_workers=3) as ex:
        for (typ, _), (liste_, f) in zip(SUCHWORTE, ex.map(eins, SUCHWORTE)):
            fehler += [f] if f else []
            for t in liste_:
                isin = str(t.get("isin") or "")
                # Vorauswahl nach den Angaben der Suche, damit nur wenige Stammdaten nötig sind
                if ISIN.match(isin) and isin not in da and t.get("countryOfSalesGermany") and t.get("totalExpenseRatio") and (
                        VORN_NAME.match(t.get("name") or "")
                        or not zu_klein(typ == "Etf", t.get("fundVolume") or 0, t.get("shareClassVolume") or 0)):
                    treffer[isin] = t
    passend = []
    for isin, p in sorted(stammdaten(sorted(treffer)).items()):
        grund = ablehnung(p, anbieter)
        if grund:
            gruende[grund] = gruende.get(grund, 0) + 1
            continue
        passend.append((p, baue(isin, {"produkt": p})[0]))
    # Union Investment und Deka zuerst, sonst die größten; je Fonds nur eine Anteilsklasse
    passend.sort(key=lambda x: (x[1]["kvg"] not in VORN, -(x[0].get("shareClassVolume") or 0), x[1]["isin"]))
    platz, aus = min(a.max, a.gesamt - len(da)), []
    for p, f in passend:
        if wie(f) in namen:
            gruende["gibt es schon"] = gruende.get("gibt es schon", 0) + 1
        elif len(aus) < platz:
            namen.add(wie(f))
            ablegen(a.cache, f["isin"], p)
            aus.append({"isin": f["isin"], "name": f["kurz"], "kvg": f["kvg"], "auflage": f["auflage"]})
    print(json.dumps({"neu": aus, "geprueft": len(treffer), "passend": len(passend), "abgelehnt": gruende, "fehler": fehler},
                     ensure_ascii=False, indent=1))


# ------------------------------------------------------------------ Aufruf
def main(argv=None):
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
    k.add_argument("--alt-fonds")
    k.add_argument("--alt-kurse")
    k.add_argument("--voll-max", type=int, default=120)
    n = sub.add_parser("neue")
    n.add_argument("--fonds", required=True)
    n.add_argument("--cache", required=True)
    n.add_argument("--max", type=int, default=10)
    n.add_argument("--gesamt", type=int, default=1500)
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
    a = ap.parse_args(argv)
    return {"holen": holen, "kurse": kurse, "liste": liste, "neue": neue, "plan": plan}[a.cmd](a) or 0


if __name__ == "__main__":
    sys.exit(main())
