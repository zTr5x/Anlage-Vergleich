#!/usr/bin/env python3
"""Kryptowährungen für den "Anlage-Vergleich" (Datenbank des Artifacts).

Quellen:
  - Kurse der Währungen in US-Dollar aus update_maerkte.js (comdirect.de), der Preis von jetzt und die Schlusskurse je
    Tag, umgerechnet in Euro mit dem Referenzkurs der Europäischen Zentralbank vom selben Tag (www.ecb.europa.eu),
  - Stammdaten und Kursverläufe der Börsen-Wertpapiere auf Kryptowährungen von hippoverse.finanzfluss.de (in Euro),
  - Gebühren der Anbieter für echte Coins von www.finanzfluss.de/vergleich/krypto-boersen/ (feste Auswahl, nur mit
    Zulassung nach der EU-Verordnung MiCA).

Chart und Kennzahlen einer Währung kommen aus ihren eigenen Tageskursen der letzten zehn Jahre (krkurse/btc, krkurse/eth, …).
Jeder Lauf hängt nur die neuen Tage an den gespeicherten Verlauf an.

Die Kursverläufe der Wertpapiere haben Fehler: Kurse, die monatelang stehen bleiben, Ausreißer für einen Tag und Sprünge, wenn
Anteile umgestellt werden. saeubern() behält nur den sauberen Teil bis heute; Wertentwicklung, Rückgang und Schwankung
werden daraus selbst gerechnet (die fertigen Werte der Quelle enthalten dieselben Fehler).

Aufrufe:
  python3 -I update_krypto.py holen --cache DIR [--roh MAERKTE.json]
        je Wertpapier DIR/ISIN.json (Stammdaten) und DIR/ISIN.kurse.json (alle Tageskurse), dazu DIR/ezb.json und
        DIR/anbieter.json. Mit --roh auch DIR/ezb-verlauf.json: die Euro-Kurse zu den Tagen in "kryptoverlauf". Ist ein Host gesperrt, bricht der jeweilige Teil ohne Fehler ab ("gesperrt" in der Ausgabe).
  python3 -I update_krypto.py plan --cache DIR --ops-dir OPS [--roh MAERKTE.json] [--alt EXPORT] [--kurse EXPORT]
        baut krypto/liste (Preise, Wertpapiere, Anbieter) und krkurse/btc, krkurse/eth, … (Kursverläufe der Währungen) und
        schreibt nur, was sich geändert hat. Verläufe, die nicht zu einer Währung gehören, werden gelöscht. EXPORT wie bei update_edelmetall.py. Fehlen die Kurse von comdirect, bleiben die gespeicherten
        Preise stehen, wenn sie höchstens 7 Tage alt sind. Ohne Anbieterseite bleibt die gespeicherte Liste.
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen für db_write_files).

Nur Standardbibliothek; Abrufe laufen über curl (gemeinsame Helfer in update_edelmetall.py).
"""
import argparse
import bisect
import calendar
import concurrent.futures
import html
import json
import math
import os
import re
import statistics
import sys
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_edelmetall import (TZ, dateien, dok_von, ezb_kurs, get, heute, hv, lade_export, r2, sha,  # noqa: E402
                               text)

SEITE_ANBIETER = "https://www.finanzfluss.de/vergleich/krypto-boersen/"
EZB_VERLAUF = "https://www.ecb.europa.eu/stats/eurofxref/"  # die letzten 90 Tage oder alle Kurse seit 1999
COINS = {"btc": "Bitcoin", "eth": "Ethereum", "sol": "Solana", "xrp": "XRP", "ada": "Cardano", "ltc": "Litecoin",
         "link": "Chainlink", "dot": "Polkadot", "trx": "TRON", "uni": "Uniswap", "algo": "Algorand"}

# Börsen-Wertpapiere je Währung (korb: mehrere Währungen in einem Wertpapier), alle in Deutschland angeboten.
# Nicht dabei, weil ihre Kursreihen unbrauchbar sind: SE0007525332, SE0010296582, CH0593331561, GB00BMY36D37 u. a.
PRODUKTE = [
    ("GB00BLD4ZL17", "btc"),   # CoinShares Physical Bitcoin
    ("XS2940466316", "btc"),   # iShares Bitcoin ETP
    ("GB00BJYDH287", "btc"),   # WisdomTree Physical Bitcoin
    ("DE000A27Z304", "btc"),   # ETC Group (Bitwise) Physical Bitcoin
    ("CH0454664001", "btc"),   # 21shares Bitcoin
    ("CH1199067674", "btc"),   # 21shares Bitcoin Core
    ("DE000A28M8D0", "btc"),   # VanEck Bitcoin
    ("XS2434891219", "btc"),   # Fidelity Physical Bitcoin
    ("XS2376095068", "btc"),   # Invesco Physical Bitcoin
    ("DE000A4AER62", "btc"),   # Bitwise Core Bitcoin
    ("CH1315732250", "btc"),   # Xtrackers Galaxy Physical Bitcoin
    ("XS3332092090", "btc"),   # Amundi Bitcoin
    ("CH0454664027", "eth"),   # 21shares Ethereum Staking
    ("GB00BLD4ZM24", "eth"),   # CoinShares Physical Ethereum
    ("CH1209763130", "eth"),   # 21shares Ethereum Core Staking
    ("DE000A3GPSP7", "eth"),   # VanEck Ethereum
    ("DE000A3GMKD7", "eth"),   # Bitwise Physical Ethereum
    ("DE000A3G90G9", "eth"),   # Bitwise Ethereum Staking
    ("CH1315732268", "eth"),   # Xtrackers Galaxy Physical Ethereum
    ("GB00BJYDH394", "eth"),   # WisdomTree Ethereum
    ("CH1114873776", "sol"),   # 21Shares Solana
    ("GB00BNRRFY34", "sol"),   # CoinShares Solana Staking
    ("DE000A3GSUD3", "sol"),   # VanEck Solana
    ("GB00BNGJ9G01", "sol"),   # WisdomTree Physical Solana
    ("CH1385084384", "sol"),   # 21shares Solana Core Staking
    ("CH0454664043", "xrp"),   # 21shares XRP
    ("GB00BLD4ZN31", "xrp"),   # CoinShares XRP
    ("DE000A3GYNB0", "xrp"),   # Bitwise Physical XRP
    ("GB00BRXHQ425", "xrp"),   # WisdomTree Physical XRP
    ("CH1102728750", "ada"),   # 21shares Cardano
    ("GB00BNRRF659", "ada"),   # CoinShares Cardano Staking
    ("GB00BNGJ9J32", "ada"),   # WisdomTree Physical Cardano
    ("GB00BLD4ZP54", "ltc"),   # CoinShares Physical Litecoin
    ("DE000A3GN5J9", "ltc"),   # ETC Group (Bitwise) Physical Litecoin
    ("CH1100083471", "link"),  # 21shares Chainlink
    ("GB00BMWB4910", "link"),  # CoinShares Chainlink
    ("DE000A3GXNV0", "link"),  # VanEck Chainlink
    ("DE000A3GSUC5", "dot"),   # VanEck Polkadot
    ("GB00BNRRFW10", "dot"),   # CoinShares Polkadot Staking
    ("GB00BNGJ9H18", "dot"),   # WisdomTree Physical Polkadot
    ("DE000A3GSUE1", "trx"),   # VanEck TRON
    ("CH1135202096", "uni"),   # 21shares Uniswap
    ("GB00BNRRG624", "uni"),   # CoinShares Uniswap
    ("CH1146882316", "algo"),  # 21shares Algorand
    ("GB00BNRRF105", "algo"),  # CoinShares Algorand Staking
    ("DE000A3GWNE8", "algo"),  # VanEck Algorand
    ("CH0445689208", "korb"),  # 21shares Crypto Basket Index
    ("CH1135202179", "korb"),  # 21shares Crypto Basket 10 Core
    ("GB00BMTP1626", "korb"),  # WisdomTree Crypto Market
    ("DE000A3GWEU3", "korb"),  # VanEck Crypto Leaders
    ("DE000A3G3ZL3", "korb"),  # Bitwise MSCI Digital Assets Select 20
]
MARKE = {"BlackRock International Limited": "iShares", "Digital Assets S.à r.l.": "Amundi", "Bitwise Europe GmbH": "Bitwise",
         "Xtrackers Digital Markets ETC AG": "Xtrackers", "VanEck ETP AG": "VanEck", "21Shares": "21shares"}
# Anbieter für echte Coins: Name auf der Vergleichsseite -> ID
ANBIETER = {"Finst": "finst", "Bitvavo": "bitvavo", "Bitpanda Fusion": "bitpanda-fusion", "Kraken Pro": "kraken-pro", "BSDEX": "bsdex",
            "flatex": "flatex", "Trade Republic": "trade-republic", "Coinbase Advanced": "coinbase-advanced", "BISON": "bison",
            "Bitpanda": "bitpanda", "Coinbase": "coinbase", "Revolut": "revolut"}
MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]
FRISCH = 10          # so viele Tage alt darf der letzte Kurs eines Wertpapiers sein
STILL = 8            # so viele gleiche Kurse hintereinander sind ein Stillstand, kein Handel
LUECKE = 20          # Tage ohne Kurs, nach denen die Reihe neu beginnt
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


def ohne_ausreisser(p):
    """Kurse, die nur an einem Tag auf mehr als das Dreifache oder unter ein Drittel springen, fallen weg."""
    aus = []
    for i, (d, v) in enumerate(p):
        if aus and i + 1 < len(p):
            q, danach = v / aus[-1][1], p[i + 1][1] / aus[-1][1]
            if (q > 3 or q < 1 / 3) and 0.5 < danach < 2:
                continue
        aus.append((d, v))
    return aus


def verhaeltnis(p, von, bis):
    """Veränderung einer anderen Kursreihe zwischen zwei Tagen (jeweils letzter Kurs, höchstens 5 Tage alt) oder None."""
    tage = [x[0] for x in p]
    w = []
    for t in (von, bis):
        i = bisect.bisect_right(tage, t) - 1
        if i < 0 or (t - tage[i]).days > 5:
            return None
        w.append(p[i][1])
    return w[1] / w[0]


def saeubern(p, andere=()):
    """Der saubere Teil einer Kursreihe bis heute: ohne Ausreißer, ab dem letzten Stillstand, der letzten langen Lücke und
    dem letzten Sprung, den kein anderes Wertpapier auf dieselbe Währung zeigt (Umstellung der Anteile)."""
    p = ohne_ausreisser(p)
    andere = [ohne_ausreisser(a) for a in andere]
    start, gleich = 0, 1
    for i in range(1, len(p)):
        (d0, v0), (d1, v1) = p[i - 1], p[i]
        gleich = gleich + 1 if v1 == v0 else 1
        if gleich >= STILL:
            start = i + 1
            continue
        if (d1 - d0).days > LUECKE:
            start = i
            continue
        q = v1 / v0
        if 1 / 1.5 < q < 1.5:
            continue
        # Mit den anderen über einige Tage vergleichen: Schlusskurse stammen von verschiedenen Uhrzeiten, ein echter
        # Einbruch steht deshalb oft erst nach ein paar Tagen bei allen gleich. Ganz am Ende der Reihe gilt nur ein
        # sehr großer Unterschied als Umstellung.
        a, b = p[max(start, i - 4)], p[min(len(p) - 1, i + 3)]
        r = [x for x in (verhaeltnis(x, a[0], b[0]) for x in andere) if x]
        if r:
            grenze = 1.4 if i + 3 < len(p) else 2.5
            if not 1 / grenze < b[1] / a[1] / statistics.median(r) < grenze:
                start = i
        elif q < 0.15 or q > 7:
            start = i
    return p[start:]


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


def risiko(p):
    ende = p[-1][0]
    aus = {"ddmax": r2(rueckgang(p))}
    x = am(p, vor(ende, 1))
    if x:
        jahr = p[p.index(x):]
        aus["dd1"] = r2(rueckgang(jahr))
        s = [math.log(b[1] / a[1]) for a, b in zip(jahr, jahr[1:])]
        if len(s) >= 100:
            aus["v1"] = r2(statistics.pstdev(s) * math.sqrt(len(s) / ((ende - x[0]).days / 365.25)) * 100)
    return aus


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


# ------------------------------------------------------------------ Anbieter für echte Coins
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
def hole_produkt(isin, cache):
    p = hv(f"/v1/funds/{isin}")
    if not p or p.get("isin") != isin:
        raise ValueError("keine Stammdaten")
    reihe = p.get("preferredPriceSeries") or {}
    if not reihe.get("id"):
        raise ValueError("keine Kursreihe")
    start = (p.get("reinvestedMarketPricesMinMax") or {}).get("firstDate") or p.get("releaseDate") or "2015-01-01"
    d = hv(f"/v1/funds/{isin}/prices?startDate={start}&endDate={heute().isoformat()}&priceSeriesId={reihe['id']}&includeReinvested=false")
    kurse = []
    for e in (d or {}).get("prices") or []:
        v = kurszahl(e.get("value"))
        if v and re.fullmatch(r"\d{4}-\d\d-\d\d", str(e.get("date"))) and e["date"] <= heute().isoformat():
            kurse.append([e["date"], v])
    if len(kurse) < 2:
        raise ValueError("keine Kurse")
    with open(os.path.join(cache, isin + ".json"), "w", encoding="utf-8") as f:
        json.dump(p, f, ensure_ascii=False)
    with open(os.path.join(cache, isin + ".kurse.json"), "w", encoding="utf-8") as f:
        json.dump({"whg": (reihe.get("currency") or {}).get("isoCode") or "EUR", "boerse": (reihe.get("stockExchange") or {}).get("name"),
                   "p": sorted(kurse)}, f, ensure_ascii=False)


def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    res = {"ok": [], "fehler": [], "gesperrt": [], "ezb": None, "anbieter": 0}
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        lauf = {ex.submit(hole_produkt, isin, a.cache): isin for isin, _ in PRODUKTE}
        for f in concurrent.futures.as_completed(lauf):
            try:
                f.result()
                res["ok"].append(lauf[f])
            except PermissionError:
                if "hippoverse.finanzfluss.de" not in res["gesperrt"]:
                    res["gesperrt"].append("hippoverse.finanzfluss.de")
            except Exception as e:  # noqa: BLE001
                res["fehler"].append({"isin": lauf[f], "fehler": str(e)[:200]})
    res["ok"].sort()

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


def produkt(isin, coin, p, k, punkte):
    aus = {"isin": isin, "wkn": text(p.get("wkn"), 8), "name": text(p.get("name"), 90), "coin": coin,
           "marke": MARKE.get(p.get("issuer")) or text(p.get("issuer"), 60), "ter": r2(p.get("totalExpenseRatio")),
           "art": p.get("legalStructure") if p.get("legalStructure") in ("ETC", "ETN") else "ETP",
           "seit": text(p.get("releaseDate"), 10), "vol": r2(p.get("fundVolume"), 0),
           "sri": p.get("summaryRiskIndicator") if isinstance(p.get("summaryRiskIndicator"), int) else None,
           "verwahrer": text(p.get("custodianBank"), 80), "hinterlegt": p.get("replicationMethod") == "physical_full" or None,
           "dok": dok_von(p)}
    if punkte:
        perf, pa = leistung(punkte)
        aus.update({"perf": perf, "pa": pa, "risk": risiko(punkte), "ab": punkte[0][0].isoformat(), "whg": k.get("whg") or "EUR",
                    "kurs": {"wert": punkte[-1][1], "datum": punkte[-1][0].isoformat(), "vortag": punkte[-2][1]},
                    "boerse": text(k.get("boerse"), 40)})
    return {a: b for a, b in aus.items() if b not in (None, {}, [])}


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
    res = {"produkte": 0, "ohneKurse": [], "fehler": [], "unveraendert": 0, "dateien": []}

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

    # Kursreihen je Währung gegeneinander prüfen
    roh_p, roh_k, reihen = {}, {}, {}
    for isin, _ in PRODUKTE:
        p, k = lies(os.path.join(a.cache, isin + ".json")), lies(os.path.join(a.cache, isin + ".kurse.json"))
        if p:
            roh_p[isin], roh_k[isin] = p, k or {}
            reihen[isin] = [(date.fromisoformat(d), v) for d, v in ((x[0], kurszahl(x[1])) for x in (k or {}).get("p") or []) if v]
    produkte, refs = [], {}
    for isin, coin in PRODUKTE:
        if isin not in roh_p:
            # nicht geholt: gespeicherten Stand behalten
            altp = next((x for x in alt_doc.get("produkte") or [] if x.get("isin") == isin), None)
            if altp:
                produkte.append(altp)
            continue
        andere = [reihen[i] for i, c in PRODUKTE if c == coin and coin != "korb" and i != isin and reihen.get(i)]
        punkte = saeubern(reihen[isin], andere)
        if len(punkte) < 2 or (jetzt.date() - punkte[-1][0]).days > FRISCH:
            punkte = []
        y1usd = (((roh or {}).get("krypto") or {}).get(coin) or {}).get("y1")
        y1 = leistung(punkte)[0].get("y1") if punkte else None
        if y1 is not None and isinstance(y1usd, (int, float)) and y1usd > -100 and not 0.7 < (1 + y1 / 100) / (1 + y1usd / 100) < 1.45:
            res["fehler"].append({"isin": isin, "fehler": f"1 Jahr {y1} % passt nicht zur Währung ({y1usd} % in US-Dollar)"})
            punkte = []
        if not punkte:
            res["ohneKurse"].append(isin)
        produkte.append(produkt(isin, coin, roh_p[isin], roh_k[isin], punkte))
    res["produkte"] = len(produkte)
    # Wertpapier je Währung für den Rechner: das mit der längsten sauberen Kursreihe, bei Gleichstand das günstigere
    for p in sorted(produkte, key=lambda x: (x.get("ab") or "9999", x.get("ter") or 0)):
        if p.get("ab") and p["coin"] != "korb":
            refs.setdefault(p["coin"], p["isin"])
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
    coins = {c: {**preise.get(c, {}), **({"ref": refs[c]} if c in refs else {}), **zahlen[c]} for c in COINS if c in preise or c in refs or zahlen[c]}
    if not produkte and not coins:
        print(json.dumps({**res, "fehler": res["fehler"] + ["keine Daten"]}, ensure_ascii=False))
        return

    liste = {"stand": jetzt.isoformat(timespec="seconds"), "coins": coins, "produkte": produkte}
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
    res["ref"] = refs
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
