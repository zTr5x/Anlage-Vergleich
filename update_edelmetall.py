#!/usr/bin/env python3
"""Edelmetalle für den "Anlage-Vergleich" (Datenbank des Artifacts).

Quellen:
  - Preise der Metalle in US-Dollar je Feinunze aus update_maerkte.js (comdirect.de): der Preis von jetzt und der letzte
    Preis jedes Werktags, umgerechnet in Euro mit dem Referenzkurs der Europäischen Zentralbank vom selben Tag,
  - Stammdaten und Kurse der Edelmetall-ETCs (Xetra-Gold, EUWAX Gold II, iShares, Xtrackers, WisdomTree ...)
    von hippoverse.finanzfluss.de (Kurse in Euro an der Börse).

Chart und Kennzahlen eines Metalls kommen aus seinem eigenen Preis der letzten zwanzig Jahre (emkurse/gold, emkurse/silber, …).
Jeder Lauf hängt nur die neuen Tage an den gespeicherten Verlauf an.

Aufrufe:
  python3 -I update_edelmetall.py holen --cache DIR [--roh MAERKTE.json]
        je ETC DIR/ISIN.json (Stammdaten) und DIR/ISIN.kurse.json (letzter Kurs und Kurs vom Vortag), dazu DIR/ezb.json
        (Euro-Kurs von jetzt). Mit --roh auch DIR/ezb-verlauf.json: die Euro-Kurse zu den Tagen in "metallverlauf".
        Ist ein Host gesperrt, bricht der jeweilige Teil ohne Fehler ab ("gesperrt" in der Ausgabe).
  python3 -I update_edelmetall.py plan --cache DIR --ops-dir OPS [--roh MAERKTE.json] [--alt EXPORT] [--kurse EXPORT]
        baut edelmetalle/liste (Preise und Kennzahlen der Metalle, Produkte) und emkurse/gold, emkurse/silber, … (Verläufe) und
        schreibt nur, was sich geändert hat. Verläufe, die zu keinem Metall gehören, werden gelöscht. EXPORT: Sammlung als
        Datei von db_list/db_get (as_file, JSONL mit id, data, version) oder Ordner mit einer JSON-Datei je Dokument. Fehlen
        Spotpreise (comdirect nicht erreichbar), bleiben die gespeicherten Preise stehen, wenn sie höchstens 7 Tage alt sind;
        sonst kommt der Goldpreis aus dem Kurs von Xetra-Gold (1 Anteil = 1 Gramm Gold).
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen für db_write_files).

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import bisect
import calendar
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
API = "https://hippoverse.finanzfluss.de/api"
ASSETS = "https://assets.finanzfluss.de"
EZB = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"
EZB_VERLAUF = "https://www.ecb.europa.eu/stats/eurofxref/"  # die letzten 90 Tage oder alle Kurse seit 1999
EZB_ALT = 7  # so viele Tage alt darf der Euro-Kurs zu einem Tag sein (Wochenenden, Feiertage)
UNZE = 31.1034768  # Gramm je Feinunze
ISIN = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}[0-9]$")

# ETCs je Metall (die Einordnung für die Steuer steht mit Quellen in edelmetall.js)
PRODUKTE = [
    ("DE000A0S9GB0", "gold"),    # Xetra-Gold
    ("DE000EWG2LD7", "gold"),    # EUWAX Gold II
    ("GB00B00FHZ82", "gold"),    # Gold Bullion Securities (WisdomTree)
    ("IE00B4ND3602", "gold"),    # iShares Physical Gold ETC
    ("DE000A1E0HR8", "gold"),    # Xtrackers Physical Gold ETC (EUR)
    ("IE00B579F325", "gold"),    # Invesco Physical Gold
    ("FR0013416716", "gold"),    # Amundi Physical Gold ETC
    ("JE00B1VS3770", "gold"),    # WisdomTree Physical Gold
    ("DE000A2T0VU5", "gold"),    # Xtrackers IE Physical Gold ETC
    ("JE00B1VS3333", "silber"),  # WisdomTree Physical Silver
    ("DE000A1E0HS6", "silber"),  # Xtrackers Physical Silver ETC (EUR)
    ("IE00B4NCWG09", "silber"),  # iShares Physical Silver ETC
    ("IE00B43VDT70", "silber"),  # Invesco Physical Silver
    ("JE00B1VS2W53", "platin"),  # WisdomTree Physical Platinum
    ("JE00B1VS3002", "palladium"),  # WisdomTree Physical Palladium
]
METALLE = ("gold", "silber", "platin", "palladium")
ZEITRAEUME = {"m1": (0, 1), "m6": (0, 6), "y1": (1, 0), "y3": (3, 0), "y5": (5, 0)}
JAHRE = 20  # so weit reicht der Verlauf eines Metalls höchstens zurück (und einen Monat, für den Preis von vor zwanzig Jahren)


# ------------------------------------------------------------------ Abruf
def curl(url, accept=None, timeout=60):
    cmd = ["curl", "-sS", "-L", "--compressed", "--max-time", str(timeout), "-A", UA, "-w", "\n%{http_code}"]
    if accept:
        cmd += ["-H", "Accept: " + accept]
    r = subprocess.run(cmd + [url], capture_output=True)
    body, _, code = r.stdout.decode("utf-8", "replace").rpartition("\n")
    return r.returncode, code.strip(), body, r.stderr.decode("utf-8", "replace")[:300]


def gesperrt(rc, err):
    return rc == 56 or "CONNECT tunnel failed" in err or ("403" in err and "tunnel" in err)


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


def hv(pfad):
    body = get(API + pfad, accept="application/json")
    return json.loads(body) if body else None


def heute():
    return datetime.now(TZ).date()


def zahl4(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(v) or v <= 0:
        return None
    return round(v, 4 if v < 10 else 3 if v < 1000 else 2)


def r2(x, n=2):
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    return round(x, n) if math.isfinite(x) else None


def ezb_kurs():
    body = get(EZB, accept="application/xml")
    if not body:
        return None
    m_t = re.search(r"<Cube\s+time=['\"](\d{4}-\d\d-\d\d)['\"]", body)
    m_u = re.search(r"<Cube\s+currency=['\"]USD['\"]\s+rate=['\"]([\d.]+)['\"]", body)
    if not (m_t and m_u):
        return None
    v = float(m_u.group(1))
    if not (0.5 < v < 2.5):
        return None
    return {"datum": m_t.group(1), "usd": v}


# ------------------------------------------------------------------ Kursreihen (auch für update_krypto.py)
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


def verduennen(p):
    """Zehn Jahre (und ein Monat) jeder Tag, davor der letzte Preis jeder Woche. Älter als JAHRE fällt weg."""
    if not p:
        return []
    g, ab = vor(p[-1][0], 10, 1), vor(p[-1][0], JAHRE, 1)
    wochen = {tuple(d.isocalendar()[:2]): (d, v) for d, v in p if ab <= d < g}
    return list(wochen.values()) + [x for x in p if x[0] >= g]


def kennzahlen(p, preis, tag, zeitraeume):
    """Veränderungen bis zum Preis von jetzt (tag: von diesem Tag ist er), pro Jahr, größter Rückgang, erster Tag."""
    if tag and preis and tag >= p[-1][0]:
        p = [x for x in p if x[0] < tag] + [(tag, preis)]
    perf, pa = leistung(p, zeitraeume)
    perf.pop("d1", None)
    return {"perf": perf, "pa": pa, "dd": r2(rueckgang(p)), "ab": p[0][0].isoformat()}


def tag_von(zeit):
    """Tag in Berlin zu einem Zeitpunkt oder None."""
    try:
        return datetime.fromisoformat(str(zeit).replace("Z", "+00:00")).astimezone(TZ).date()
    except ValueError:
        return None


# ------------------------------------------------------------------ US-Dollar in Euro, Verläufe fortschreiben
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


def verlauf(gespeichert, neu, jahre=10):
    """Der gespeicherte Verlauf mit den neuen Tagen: Neue ersetzen gespeicherte, zu alte fallen weg."""
    punkte = {}
    try:
        t0 = date.fromisoformat(gespeichert["t0"])
        punkte = {t0 + timedelta(days=t): float(v) for t, v in gespeichert["p"]}
    except (TypeError, ValueError, KeyError):
        pass
    punkte.update(neu)
    p = sorted(punkte.items())
    return [x for x in p if x[0] >= vor(p[-1][0], jahre, 1)] if p else []


def lies(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def euro_kurse(res, ablegen, roh_verlauf):
    """ezb.json (Euro-Kurs von jetzt) und, wenn es neue Tage gibt, ezb-verlauf.json mit den Kursen dazu."""
    try:
        z = ezb_kurs()
        if z:
            ablegen("ezb.json", z)
            res["ezb"] = z
        adresse = ezb_datei(roh_verlauf, heute())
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


# ------------------------------------------------------------------ Abruf der Wertpapiere
def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    res = {"ok": [], "fehler": [], "gesperrt": [], "ezb": None}
    von, bis = (heute() - timedelta(days=30)).isoformat(), heute().isoformat()

    def ablegen(name, daten):
        with open(os.path.join(a.cache, name), "w", encoding="utf-8") as f:
            json.dump(daten, f, ensure_ascii=False)
    for isin, metall in PRODUKTE:
        try:
            p = hv(f"/v1/funds/{isin}")
            if not p or p.get("isin") != isin:
                res["fehler"].append({"isin": isin, "fehler": "keine Stammdaten"})
                continue
            ablegen(isin + ".json", {"metall": metall, "produkt": p})
            reihe = p.get("preferredPriceSeries") or {}
            sid = reihe.get("id")
            if not sid:
                res["fehler"].append({"isin": isin, "fehler": "keine Kursreihe"})
                continue
            d = hv(f"/v1/funds/{isin}/prices?startDate={von}&endDate={bis}&priceSeriesId={sid}&includeReinvested=false")
            punkte = []
            for e in (d or {}).get("prices") or []:
                try:
                    t = date.fromisoformat(e.get("date"))
                except (TypeError, ValueError):
                    continue
                v = zahl4(e.get("value"))
                if v and t <= heute():
                    punkte.append((t, v))
            punkte.sort()
            if len(punkte) < 2:
                res["fehler"].append({"isin": isin, "fehler": "keine Kurse"})
                continue
            ablegen(isin + ".kurse.json", {"whg": ((reihe.get("currency") or {}).get("isoCode")) or "EUR",
                                           "kurs": {"wert": punkte[-1][1], "datum": punkte[-1][0].isoformat(), "vortag": punkte[-2][1]},
                                           "boerse": (reihe.get("stockExchange") or {}).get("name")})
            res["ok"].append(isin)
        except PermissionError:
            res["gesperrt"].append("hippoverse.finanzfluss.de")
            break
        except Exception as ex:  # noqa: BLE001
            res["fehler"].append({"isin": isin, "fehler": str(ex)[:200]})
    euro_kurse(res, ablegen, (lies(a.roh) or {}).get("metallverlauf") if a.roh else None)
    print(json.dumps(res, ensure_ascii=False))


# ------------------------------------------------------------------ Dokumente bauen
def perf_von(p):
    m = p.get("latestPerformanceMarketPrice") or {}
    keys = {"d1": "performance1Day", "w1": "performance1Week", "m1": "performance1Month",
            "m3": "performance3Months", "m6": "performance6Months", "y1": "performance1Year",
            "y3": "performance3Years", "y5": "performance5Years", "y10": "performance10Years",
            "max": "performanceSinceInception"}
    return {k: r2(m.get(v)) for k, v in keys.items() if r2(m.get(v)) is not None}


def pa_von(p):
    m = p.get("latestNominalMarketReturn") or {}
    keys = {"y1": "return1Year", "y3": "return3Years", "y5": "return5Years", "y10": "return10Years",
            "max": "returnSinceInception"}
    return {k: r2(m.get(v)) for k, v in keys.items() if r2(m.get(v)) is not None}


def risk_von(p):
    k = p.get("latestRiskKpis") or {}
    keys = {"v1": "volatilityOneYear", "v3": "volatilityThreeYears", "v5": "volatilityFiveYears",
            "dd1": "drawdownOneYear", "dd3": "drawdownThreeYears", "dd5": "drawdownFiveYears",
            "ddmax": "drawdownSinceInception"}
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


def text(v, n=120):
    return v.strip()[:n] if isinstance(v, str) and v.strip() else None


def produkt(isin, e, k):
    p = e.get("produkt") or {}
    out = {
        "isin": isin, "wkn": text(p.get("wkn"), 8), "name": text(p.get("name"), 90), "metall": e.get("metall"),
        "emittent": text(p.get("issuer"), 60), "ter": r2(p.get("totalExpenseRatio")),
        "seit": text(p.get("releaseDate"), 10), "vol": r2(p.get("fundVolume"), 0),
        "sri": p.get("summaryRiskIndicator") if isinstance(p.get("summaryRiskIndicator"), int) else None,
        "verwahrer": text(p.get("custodianBank"), 80),
        "perf": perf_von(p), "pa": pa_von(p), "risk": risk_von(p), "dok": dok_von(p),
    }
    if k and k.get("kurs"):
        out["kurs"] = k["kurs"]
        out["whg"] = k.get("whg") or "EUR"
        if k.get("boerse"):
            out["boerse"] = text(k["boerse"], 40)
    return {a: b for a, b in out.items() if b not in (None, {}, [])}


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
    text_ = open(pfad, encoding="utf-8").read().strip()
    # einzelnes Dokument (db_get as_file) oder JSONL (db_list as_file)
    try:
        d = json.loads(text_)
        if isinstance(d, dict) and ("data" in d or "id" in d):
            i = str(d.get("id") or d.get("path") or "liste").split("/")[-1]
            return {i: {"data": d.get("data") or {}, "version": d.get("version")}}
    except ValueError:
        pass
    for line in text_.splitlines():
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
    ordner = os.path.abspath(ordner)
    os.makedirs(ordner, exist_ok=True)
    out, teil, groesse = [], [], 0
    for n, o in enumerate(ops):
        fn = os.path.join(ordner, f"{n:04d}-{o['path'].replace('/', '_')}.json")
        t = json.dumps(o["data"], ensure_ascii=False, separators=(",", ":"))
        with open(fn, "w", encoding="utf-8") as f:
            f.write(t)
        b = len(t.encode("utf-8"))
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


def spot(roh, eurusd):
    """Spotpreise aus update_maerkte.js in Euro je Unze und je Gramm."""
    r = (roh or {}).get("rohstoffe") or {}
    out = {}
    for m in METALLE:
        x = r.get(m) or {}
        usd = x.get("usd")
        if not (isinstance(usd, (int, float)) and usd > 0 and eurusd):
            continue
        eur = usd / eurusd
        e = {"usd": round(usd, 2), "eur": round(eur, 2), "eurG": round(eur / UNZE, 3 if eur / UNZE < 10 else 2)}
        if isinstance(x.get("diffPz"), (int, float)) and abs(x["diffPz"]) < 50:
            e["diffPz"] = round(x["diffPz"], 2)
        out[m] = e
    return out


def plan(a):
    alt_l = lade_export(a.alt)
    alt_k = lade_export(a.kurse)
    jetzt = datetime.now(TZ)
    roh = lies(a.roh) if a.roh else None
    ezb = lies(os.path.join(a.cache, "ezb.json"))
    alt_doc = (alt_l.get("liste") or {}).get("data") or {}
    eurusd, fx = None, None
    if ezb and isinstance(ezb.get("usd"), (int, float)):
        eurusd, fx = ezb["usd"], {"wert": ezb["usd"], "datum": ezb.get("datum"), "quelle": "EZB"}
    elif roh and isinstance(((roh.get("rohstoffe") or {}).get("eurusd")), (int, float)):
        eurusd = roh["rohstoffe"]["eurusd"]
        fx = {"wert": eurusd, "datum": (roh.get("zeit") or "")[:10], "quelle": "comdirect"}

    produkte, res = [], {"produkte": 0, "fehler": [], "unveraendert": 0, "dateien": []}
    for isin, _m in PRODUKTE:
        pf = os.path.join(a.cache, isin + ".json")
        if not os.path.exists(pf):
            # nicht geholt: gespeicherten Stand behalten
            altp = next((x for x in alt_doc.get("produkte") or [] if x.get("isin") == isin), None)
            if altp:
                produkte.append(altp)
            continue
        try:
            e = json.load(open(pf, encoding="utf-8"))
            kp = os.path.join(a.cache, isin + ".kurse.json")
            k = json.load(open(kp, encoding="utf-8")) if os.path.exists(kp) else None
        except Exception as ex:  # noqa: BLE001
            res["fehler"].append({"isin": isin, "fehler": str(ex)[:200]})
            continue
        produkte.append(produkt(isin, e, k))
    res["produkte"] = len(produkte)

    metalle = spot(roh, eurusd)
    spot_zeit = (roh or {}).get("zeit") if metalle else None
    if not metalle:
        # comdirect nicht erreichbar: gespeicherte Preise behalten, wenn sie nicht älter als 7 Tage sind
        try:
            az = datetime.fromisoformat(str(alt_doc.get("spotZeit")).replace("Z", "+00:00"))
            if jetzt - az <= timedelta(days=7) and isinstance(alt_doc.get("metalle"), dict):
                metalle, spot_zeit = {m: {k: x[k] for k in ("usd", "eur", "eurG", "diffPz", "quelle", "datum") if k in x}
                                      for m, x in alt_doc["metalle"].items() if m in METALLE and isinstance(x, dict)}, alt_doc["spotZeit"]
        except (TypeError, ValueError):
            pass
    if "gold" not in metalle:
        xg = next((p for p in produkte if p.get("isin") == "DE000A0S9GB0" and (p.get("kurs") or {}).get("wert")), None)
        if xg:
            g = xg["kurs"]["wert"]
            metalle["gold"] = {"eur": round(g * UNZE, 2), "eurG": round(g, 2), "quelle": "Xetra-Gold",
                               "datum": xg["kurs"].get("datum")}
            if eurusd:
                metalle["gold"]["usd"] = round(g * UNZE * eurusd, 2)
            if isinstance((xg.get("perf") or {}).get("d1"), (int, float)):
                metalle["gold"]["diffPz"] = xg["perf"]["d1"]

    # Verlauf und Kennzahlen je Metall aus seinem eigenen Preis; ohne neue Tage bleibt der gespeicherte
    kdocs = {}
    neue, kurse_ezb = (roh or {}).get("metallverlauf") or {}, lies(os.path.join(a.cache, "ezb-verlauf.json")) or {}
    for m in METALLE:
        p = verduennen(verlauf((alt_k.get(m) or {}).get("data"), in_euro(neue.get(m), kurse_ezb), JAHRE))
        if len(p) < 2:
            continue
        kdocs[m] = {"metall": m, "whg": "EUR", "t0": p[0][0].isoformat(), "p": [[(t - p[0][0]).days, v] for t, v in p]}
        if m in metalle:
            metalle[m].update(kennzahlen(p, metalle[m].get("eur"), tag_von(metalle[m].get("datum") or spot_zeit), {**ZEITRAEUME, "y10": (10, 0), "y20": (20, 0)}))

    liste = {"stand": jetzt.isoformat(timespec="seconds"), "metalle": metalle, "produkte": produkte}
    if spot_zeit:
        liste["spotZeit"] = spot_zeit
    if fx:
        liste["eurusd"] = fx
    if not produkte and not metalle:
        print(json.dumps({"fehler": "keine Daten", **res}, ensure_ascii=False))
        return

    ops = []

    def vormerken(col, doc_id, doc, vorher, vergleich_ohne=("h", "aktualisiert", "stand")):
        h = sha({k: v for k, v in doc.items() if k not in vergleich_ohne})
        if vorher:
            vd = vorher.get("data") or {}
            if vd.get("h") == h:
                res["unveraendert"] += 1
                return
        d = dict(doc, h=h, aktualisiert=jetzt.isoformat(timespec="seconds"))
        op = {"op": "set", "path": f"{col}/{doc_id}", "data": d, "vorhanden": bool(vorher)}
        if vorher and vorher.get("version"):
            op["ifVersion"] = vorher["version"]
        ops.append(op)

    vormerken("edelmetalle", "liste", liste, alt_l.get("liste"))
    for m, kd in kdocs.items():
        vormerken("emkurse", m, kd, alt_k.get(m))
    res["ops"] = len(ops)
    res["metalle"] = {m: v.get("eur") for m, v in metalle.items()}
    if a.ops_dir:
        res["dateien"] = dateien(ops, a.ops_dir)
        weg = [{"op": "delete", "path": f"emkurse/{i}", "collection": "emkurse", "doc_id": i} for i in sorted(alt_k) if i not in METALLE]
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
    p.add_argument("--ops-dir")
    p.add_argument("--roh")
    p.add_argument("--alt")
    p.add_argument("--kurse")
    a = ap.parse_args()
    {"holen": holen, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
