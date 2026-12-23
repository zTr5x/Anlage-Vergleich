#!/usr/bin/env python3
"""Edelmetalle für den "Anlage-Vergleich" (Datenbank des Artifacts).

Quellen:
  - Stammdaten und Kursverläufe der Edelmetall-ETCs (Xetra-Gold, EUWAX Gold II, iShares, Xtrackers, WisdomTree ...)
    von hippoverse.finanzfluss.de (Kurse in Euro an der Börse),
  - Euro-Referenzkurs der Europäischen Zentralbank (www.ecb.europa.eu),
  - Spotpreise in US-Dollar je Feinunze aus update_maerkte.js (comdirect.de), umgerechnet in Euro.

Aufrufe:
  python3 -I update_edelmetall.py holen --cache DIR
        je ETC DIR/ISIN.json (Stammdaten) und DIR/ISIN.kurse.json (Kursverlauf: die letzten 2 Jahre täglich,
        bis 5 Jahre wöchentlich, davor monatlich), dazu DIR/ezb.json. Ist ein Host gesperrt, bricht der
        jeweilige Teil ohne Fehler ab ("gesperrt" in der Ausgabe).
  python3 -I update_edelmetall.py wechselkurs --cache DIR
        nur DIR/ezb.json. Für die Kurse tagsüber: "plan" (auch das von update_krypto.py) nimmt dann neue Preise und
        behält Wertpapiere, Kursverläufe und alles andere aus --alt.
  python3 -I update_edelmetall.py plan --cache DIR --ops-dir OPS [--roh MAERKTE.json] [--alt EXPORT] [--kurse EXPORT]
        baut edelmetalle/liste (Preise, Produkte) und emkurse/ISIN (Kursverläufe) und schreibt nur, was sich
        geändert hat. EXPORT: Sammlung als Datei von db_list/db_get (as_file, JSONL mit id, data, version)
        oder Ordner mit einer JSON-Datei je Dokument. Fehlen Spotpreise (comdirect nicht erreichbar), bleiben
        die gespeicherten Preise stehen, wenn sie höchstens 7 Tage alt sind; sonst kommt der Goldpreis aus dem
        Kurs von Xetra-Gold (1 Anteil = 1 Gramm Gold).
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen für db_write_files).

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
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


def wechselkurs(a):
    os.makedirs(a.cache, exist_ok=True)
    res = {"ok": [], "ezb": None, "fehler": []}
    try:
        z = ezb_kurs()
        if not z:
            raise ValueError("nicht lesbar")
        with open(os.path.join(a.cache, "ezb.json"), "w", encoding="utf-8") as f:
            json.dump(z, f)
        res.update(ok=["ezb"], ezb=z)
    except Exception as ex:  # noqa: BLE001
        res["fehler"].append(f"Euro-Referenzkurs der EZB: {str(ex)[:200]}")
    print(json.dumps(res, ensure_ascii=False))


def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    res = {"ok": [], "fehler": [], "gesperrt": [], "ezb": None}
    bis = heute().isoformat()
    for isin, metall in PRODUKTE:
        try:
            p = hv(f"/v1/funds/{isin}")
            if not p or p.get("isin") != isin:
                res["fehler"].append({"isin": isin, "fehler": "keine Stammdaten"})
                continue
            with open(os.path.join(a.cache, isin + ".json"), "w", encoding="utf-8") as f:
                json.dump({"metall": metall, "produkt": p}, f, ensure_ascii=False)
            reihe = p.get("preferredPriceSeries") or {}
            sid = reihe.get("id")
            if not sid:
                res["fehler"].append({"isin": isin, "fehler": "keine Kursreihe"})
                continue
            mm = p.get("reinvestedMarketPricesMinMax") or {}
            start = mm.get("firstDate") or p.get("releaseDate") or "2000-01-01"
            d = hv(f"/v1/funds/{isin}/prices?startDate={start}&endDate={bis}&priceSeriesId={sid}&includeReinvested=false")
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
            duenn = verduennen(punkte)
            t0 = duenn[0][0]
            k = {"whg": ((reihe.get("currency") or {}).get("isoCode")) or "EUR", "t0": t0.isoformat(),
                 "p": [[(t - t0).days, v] for t, v in duenn],
                 "kurs": {"wert": punkte[-1][1], "datum": punkte[-1][0].isoformat(), "vortag": punkte[-2][1]},
                 "boerse": (reihe.get("stockExchange") or {}).get("name")}
            with open(os.path.join(a.cache, isin + ".kurse.json"), "w", encoding="utf-8") as f:
                json.dump(k, f, ensure_ascii=False)
            res["ok"].append(isin)
        except PermissionError:
            res["gesperrt"].append("hippoverse.finanzfluss.de")
            break
        except Exception as ex:  # noqa: BLE001
            res["fehler"].append({"isin": isin, "fehler": str(ex)[:200]})
    try:
        z = ezb_kurs()
        if z:
            with open(os.path.join(a.cache, "ezb.json"), "w", encoding="utf-8") as f:
                json.dump(z, f)
            res["ezb"] = z
    except PermissionError:
        res["gesperrt"].append("www.ecb.europa.eu")
    except Exception as ex:  # noqa: BLE001
        res["fehler"].append({"ezb": str(ex)[:200]})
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
    roh = None
    if a.roh and os.path.exists(a.roh):
        try:
            roh = json.load(open(a.roh, encoding="utf-8"))
        except ValueError:
            roh = None
    ezb = None
    ep = os.path.join(a.cache, "ezb.json")
    if os.path.exists(ep):
        try:
            ezb = json.load(open(ep, encoding="utf-8"))
        except ValueError:
            ezb = None
    alt_doc = (alt_l.get("liste") or {}).get("data") or {}
    eurusd, fx = None, None
    if ezb and isinstance(ezb.get("usd"), (int, float)):
        eurusd, fx = ezb["usd"], {"wert": ezb["usd"], "datum": ezb.get("datum"), "quelle": "EZB"}
    elif roh and isinstance(((roh.get("rohstoffe") or {}).get("eurusd")), (int, float)):
        eurusd = roh["rohstoffe"]["eurusd"]
        fx = {"wert": eurusd, "datum": (roh.get("zeit") or "")[:10], "quelle": "comdirect"}

    produkte, kdocs, res = [], {}, {"produkte": 0, "fehler": [], "unveraendert": 0, "dateien": []}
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
        if k and k.get("p"):
            kdocs[isin] = {"isin": isin, "whg": k.get("whg") or "EUR", "t0": k["t0"], "p": k["p"]}
    res["produkte"] = len(produkte)

    metalle = spot(roh, eurusd)
    spot_zeit = (roh or {}).get("zeit") if metalle else None
    if not metalle:
        # comdirect nicht erreichbar: gespeicherte Preise behalten, wenn sie nicht älter als 7 Tage sind
        try:
            az = datetime.fromisoformat(str(alt_doc.get("spotZeit")).replace("Z", "+00:00"))
            if jetzt - az <= timedelta(days=7) and isinstance(alt_doc.get("metalle"), dict):
                metalle, spot_zeit = alt_doc["metalle"], alt_doc["spotZeit"]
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
    for isin, kd in kdocs.items():
        vormerken("emkurse", isin, kd, alt_k.get(isin))
    res["ops"] = len(ops)
    res["metalle"] = {m: v.get("eur") for m, v in metalle.items()}
    if a.ops_dir:
        res["dateien"] = dateien(ops, a.ops_dir)
    print(json.dumps(res, ensure_ascii=False, indent=1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("holen", "wechselkurs"):
        sub.add_parser(name).add_argument("--cache", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--cache", required=True)
    p.add_argument("--ops-dir")
    p.add_argument("--roh")
    p.add_argument("--alt")
    p.add_argument("--kurse")
    a = ap.parse_args()
    {"holen": holen, "wechselkurs": wechselkurs, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
