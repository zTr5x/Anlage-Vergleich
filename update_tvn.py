#!/usr/bin/env python3
"""Aktualisierung des Tagesgeld-Vergleichs (öffentliche Seite über web/nacht.py, dazu die Datenbank des Artifacts).

Holt die Vergleichsliste von tagesgeldvergleich.net, die Produktseiten der Angebote, die dort
nicht in der Liste stehen, die EZB-Leitzinsen und Nachrichten rund um Zinsen (biallo.de, EZB). Vergleicht alles mit dem gespeicherten Stand und
gibt einen Plan als JSON aus. Der Stand kommt als Ordner mit einer JSON-Datei je Dokument (Export von
ArtifactData list mit out_dir; die Versionen nennt dann nur die Ausgabe des Exports) oder als Datei
von db_list mit as_file (JSONL mit id, data und version).

  ops       fertige db_write-Operationen (mit ifVersion): in dieser Reihenfolge senden,
            höchstens 50 je Aufruf, 2 Sekunden Pause dazwischen
  pruefen   Angebote mit von Hand gepflegten Zahlen, bei denen die Quelle etwas anderes zeigt: Quelle lesen und das
            Ergebnis in tagesgeld-geprueft.json eintragen, der nächste Lauf übernimmt es (siehe abgleichen)
  offen     Angebote, deren Produktseite eine Zinsänderung zeigt; sie gilt, wenn der nächste Lauf sie auch sieht
  neu       Angebote, die neu in der Liste sind (stecken schon in ops)
  log       Einträge für die Nachrichten der Seite (stecken schon in ops)
  news      neue Nachrichten (Sammlung "news", stecken schon in ops)
  fehler    Probleme beim Abruf; liest die Liste nicht, ändert ops keine Angebote

Aufrufe:
  python3 -I update_tvn.py plan  --angebote A.jsonl --meta M.jsonl --news N --ops-dir DIR [--heute JJJJ-MM-TT] \
          [--ohne-produktseiten] > plan.json
          Ohne Produktseiten fehlen nur die Angebote, die nicht in der Liste stehen (alle von Hand gepflegt).
  python3 -I update_tvn.py news  [--angebote A] [--news N] --ops-dir DIR > news.json   (nur Nachrichten)
  python3 -I update_tvn.py patch --angebote A.jsonl --id ID --felder '{"aktion": {...}}' --ops-dir DIR \
          --text "Aktionszins 4,00 % -> 3,50 %" [--url https://...] [--fp X | --pfp Y] > patch.json
Mit --ops-dir legt das Skript jede Operation als eigene Datei ab und schreibt in "dateien" die fertigen
Listen (je höchstens 50 Einträge, absolute Pfade): op, path, collection, doc_id, file_path, vorhanden und,
wenn bekannt, ifVersion. Bei "vorhanden": true ohne ifVersion die Version aus der Ausgabe des Exports nehmen.
  python3 -I update_tvn.py fp    --tvn-html liste.html [--prod-html slug=datei ...]

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import copy
import hashlib
import html
import itertools
import json
import os
import re
import subprocess
import sys
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

LISTE = "https://www.tagesgeldvergleich.net/tagesgeldvergleich/"
EZB = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html"
EZB_RSS = "https://www.ecb.europa.eu/rss/press.html"
NEWS_SEITEN = ("https://www.biallo.de/tagesgeld/news/", "https://www.biallo.de/festgeld/news/",
               "https://www.biallo.de/geldanlage/news/")
ZINSTHEMA = re.compile(r"zins|tagesgeld|festgeld|sparbuch|sparkonto|sparbrief|leitzins|\bEZB\b|notenbank|einlage", re.I)
ALLGEMEIN = {"deutsche", "bank", "banca", "banco", "volksbank", "sparkasse", "die", "der", "das", "neue"}
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
TZ = ZoneInfo("Europe/Berlin")
GEPRUEFT = Path(__file__).resolve().with_name("tagesgeld-geprueft.json")
TYPEN = ("Direktbank", "Filial-/Hausbank", "Neobank/Broker", "Zinsplattform")
TAGS = ("girokonto", "depot", "aktivitaet", "abo", "neugeld", "plattform", "steuer")
RATING = {"Deutschland": "AAA", "Niederlande": "AAA", "Schweden": "AAA", "Norwegen": "AAA",
          "Dänemark": "AAA", "Luxemburg": "AAA", "Liechtenstein": "AAA", "Österreich": "AA",
          "Belgien": "AA", "Finnland": "AA", "Tschechien": "AA", "Irland": "AA",
          "Frankreich": "A", "Spanien": "A", "Estland": "A", "Lettland": "A", "Litauen": "A",
          "Malta": "A", "Portugal": "A", "Polen": "A", "Italien": "BBB"}
MONAT = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}


# ---------------------------------------------------------------- Abruf und Text
def get(url):
    code = err = ""
    for n in range(3):
        r = subprocess.run(["curl", "-sSL", "--compressed", "--max-time", "60", "-A", UA,
                            "-w", "\n%{http_code}", url], capture_output=True)
        body, _, code = r.stdout.decode("utf-8", "replace").rpartition("\n")
        err = r.stderr.decode("utf-8", "replace")[:200]
        if r.returncode == 0 and code.strip() == "200":
            return body
        time.sleep(3 * (n + 1))
    raise RuntimeError(f"{url} nicht abrufbar (HTTP {code.strip() or '-'}) {err}".strip())


def clean(x):
    x = re.sub(r"<[^>]+>", " ", x)
    x = html.unescape(x).replace("\xad", "").replace("\xa0", " ")
    return re.sub(r"\s+", " ", x).strip()


def clean_p(x):
    return clean(re.sub(r"<br\s*/?>", " / ", x))


def num(s):
    s = (s or "").replace("Euro", "").replace("€", "").replace("%", "").strip()
    if not s or s.startswith("unbegrenzt") or s == "-":
        return None
    m = re.search(r"[\d.]+(,\d+)?", s)
    return float(m.group(0).replace(".", "").replace(",", ".")) if m else None


def sha(v):
    return hashlib.sha1(json.dumps(v, ensure_ascii=False).encode("utf-8")).hexdigest()[:12]


def komma(v):
    return f"{v:.2f}".replace(".", ",")


def pz(v):
    return "–" if v is None else komma(v) + " %"


def eur(v):
    return f"{v:,.0f}".replace(",", ".") + " €"


def dat(iso):
    y, m, d = iso.split("-")
    return f"{int(d)}.{int(m)}.{y}"


# ---------------------------------------------------------------- Quellen lesen
def parse_list(src):
    """Vergleichsliste -> (Angebote, Stand der Daten als JJJJ-MM-TT)."""
    parts = re.split(r'(<div class="produkt(?: empfehlung)?" id="box\d+">)', src)
    out = []
    for i in range(1, len(parts), 2):
        ch = parts[i] + parts[i + 1]
        d = {}
        m = re.search(r'tagesgeldvergleich/([a-z0-9\-]+)\.html" title="mehr Details und Test des ([^"]+)"', ch)
        d["slug"] = m.group(1) if m else None
        d["name"] = clean(m.group(2)) if m else None
        if not d["name"]:
            m = re.search(r'title="Jetzt (.+?) er(?:&ouml;|ö)ffnen!"', ch) or re.search(r'alt="([^"]{3,120})"', ch)
            d["name"] = clean(m.group(1)) if m else None
        vis = ch.split("invisible-fields")[0]
        for dt, dd in re.findall(r"<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>", vis, re.S):
            d["v_" + clean(dt)] = clean(dd)
        inv = ch.split("invisible-fields")[1] if "invisible-fields" in ch else ""
        m = re.search(r"<h4>Zinsen p\.a\.</h4>(.*?)</dl>", inv, re.S)
        d["tiers"] = [[clean(a), clean(b)] for a, b in
                      re.findall(r"<dt>(.*?)</dt><dd>(.*?)</dd>", m.group(1), re.S)] if m else []
        for dt, dd in re.findall(r"<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>", inv, re.S):
            k = clean(dt).rstrip(":").strip()
            if not k.startswith(("bis ", "unbegrenzt", "ab ")):
                d.setdefault(k, clean(dd))
        m = re.search(r"Anmerkung:\s*</dt>\s*<dd[^>]*>(.*?)</dd>", inv, re.S)
        if m:
            d["anmerkung"] = clean(m.group(1))
        if d["name"]:
            out.append(d)
    m = re.search(r"Stand der Daten:\s*(?:</strong>)?\s*(\d\d)\.(\d\d)\.(\d{4})", src)
    return out, (f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None)


def liste_inhalt(x):
    return [x.get("tiers") or [], x.get("minimal"), x.get("maximal")]


def fp(x):
    """Fingerabdruck der Zinsstufen eines Listeneintrags."""
    return sha(liste_inhalt(x))


def parse_prod(src):
    """Produktseite -> Zinstabellen, 'Für wen gilt der Zins?', Mindest-/Maximaleinlage."""
    rows = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", src, re.S):
        cells = [c for c in (clean_p(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)) if c]
        if 2 <= len(cells) <= 4:
            rows.append(cells)
    blocks, fuer, info, cur = [], [], {}, None
    for c in rows:
        if c[0] == "Anlagesumme" and len(c) >= 3:
            cur = []
            blocks.append(cur)
            continue
        if c[0].startswith("Für wen gilt"):
            fuer.append(c[1])
            cur = None
            continue
        if cur is not None and re.search(r"\d", c[0] + c[1]) and (
                "Euro" in c[0] or "EUR" in c[0] or "%" in c[1] or "unbegrenzt" in c[0].lower() or "ab " in c[0]):
            cur.append(c)
            continue
        cur = None
        if c[0] in ("Mindesteinlage", "Maximaleinlage", "Zinsgutschrift"):
            info.setdefault(c[0], c[1])
    return {"zinsen": blocks, "fuer": fuer, **info}


def seite_inhalt(p):
    return [p["zinsen"], p["fuer"][:2], p.get("Mindesteinlage"), p.get("Maximaleinlage")]


def pfp(p):
    """Fingerabdruck einer Produktseite."""
    return sha(seite_inhalt(p))


def parse_ezb(src):
    """EZB-Leitzinsseite -> [{ab, satz}] für den Einlagenzins, neueste zuerst (höchstens 2)."""
    i = src.find("<tbody")
    res, year = [], None
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", src[i:i + 30000] if i >= 0 else "", re.S):
        cells = [clean(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(cells) < 3:
            continue
        if re.fullmatch(r"\d{4}", cells[0]):
            year = cells[0]
        m = re.match(r"(\d{1,2}) ([A-Z][a-z]{2})", cells[1])
        try:
            satz = float(cells[2])
        except ValueError:
            continue
        if year and m and m.group(2) in MONAT:
            res.append({"ab": f"{year}-{MONAT[m.group(2)]:02d}-{int(m.group(1)):02d}", "satz": satz})
        if len(res) == 2:
            break
    return res


def parse_biallo(src):
    """News-Übersicht von biallo.de -> [{datum, titel, text, url}] (nur redaktionelle Beiträge, keine Werbung)."""
    out = []
    for blk in re.findall(r'<a class="teaserItem[^"]*"[^>]*>.*?</a>', src, re.S):
        h = re.search(r'href="(/[^"]+)"', blk)
        d = re.search(r'<p class="imageText">\s*(\d\d)\.(\d\d)\.(\d{4})\s*</p>', blk)
        t = re.search(r'<h3 class="teaserTitle">(.*?)</h3>', blk, re.S)
        if not (h and d and t):
            continue
        x = re.search(r'<p class="teaserText">(.*?)</p>', blk, re.S)
        out.append({"datum": f"{d.group(3)}-{d.group(2)}-{d.group(1)}", "titel": clean(t.group(1)),
                    "text": clean(x.group(1)) if x else "", "url": "https://www.biallo.de" + h.group(1)})
    return out


def parse_rss(src):
    """RSS-Feed -> [{datum, titel, url}]."""
    from email.utils import parsedate_to_datetime
    out = []
    for it in re.findall(r"<item>(.*?)</item>", src, re.S):
        def g(k):
            m = re.search(rf"<{k}[^>]*>(.*?)</{k}>", it, re.S)
            return clean(re.sub(r"<!\[CDATA\[(.*?)\]\]>", r"\1", m.group(1), flags=re.S)) if m else ""
        try:
            d = parsedate_to_datetime(g("pubDate")).astimezone(TZ).date().isoformat()
        except (TypeError, ValueError):
            continue
        out.append({"datum": d, "titel": g("title"), "url": re.sub(r"(?<!:)//+", "/", g("link"))})
    return out


def news_art(titel, text):
    t = f"{titel} {text}"
    if re.search(r"\bEZB\b|Leitzins|Notenbank|Zentralbank|Einlagenzins|\bFed\b", t):
        return "leitzins"
    if re.search(r"erhöht|senkt|hebt|steigen|sinken|Zinserhöhung|Zinssenkung", titel):
        return "zins"
    if re.search(r"Neukunden|\bneue[rs]?\b|Spitzenreiter|sichern|lockt|zahlt|zahlen|bietet", t):
        return "angebot"
    return "markt"


def bank_in(titel, angebote):
    """id des Angebots, dessen Bank im Titel zuerst genannt wird (oder None)."""
    best = None
    for i, d in angebote.items():
        b = str(d.get("bank") or "")
        if not b or d.get("aktiv") is False:
            continue
        erstes = b.split()[0]
        namen = [b] + ([erstes] if len(erstes) >= 4 and erstes.lower() not in ALLGEMEIN else [])
        for n in namen:
            m = re.search(r"(?<![\w-])" + re.escape(n) + r"(?![\w])", titel, re.I)
            if m and (best is None or m.start() < best[0] or (m.start() == best[0] and len(n) > best[2])):
                best = (m.start(), i, len(n))
    return best[1] if best else None


def ezb_news(items, ezb_rows):
    """Pressemitteilungen 'Monetary policy decisions' -> deutsche Nachricht mit Einlagenzins."""
    out = []
    for it in items:
        if it["titel"].strip().lower() != "monetary policy decisions":
            continue
        url, satz = it["url"], ""
        de = re.sub(r"\.en\.html$", ".de.html", url)
        if de != url:
            try:
                m = re.search(r"Der EZB-Rat hat heute beschlossen[^.]*\.", clean(get(de)))
                satz, url = (m.group(0) if m else ""), de
            except Exception:
                pass
        if re.search(r"anzuheben|zu erhöhen", satz):
            titel = "EZB erhöht die Leitzinsen"
        elif re.search(r"zu senken|herabzusetzen", satz):
            titel = "EZB senkt die Leitzinsen"
        elif "unverändert" in satz:
            titel = "EZB lässt die Leitzinsen unverändert"
        else:
            titel = "EZB-Rat entscheidet über die Leitzinsen"
        if ezb_rows:
            r0, d = ezb_rows[0], date.fromisoformat(it["datum"])
            ab = date.fromisoformat(r0["ab"])
            if d <= ab <= d + timedelta(days=14) and "unverändert" not in titel:
                titel += f": Einlagenzins ab {dat(r0['ab'])} bei {pz(r0['satz'])}"
            elif ab < d and "unverändert" in titel:
                titel += f": Einlagenzins bleibt bei {pz(r0['satz'])}"
        out.append({"datum": it["datum"], "titel": titel, "text": satz or "Beschlüsse des EZB-Rats zur Geldpolitik.",
                    "url": url, "quelle": "EZB", "art": "leitzins"})
    return out


def news_sammeln(heute, ezb_rows, angebote, vorhanden, fehler, tage=45, hoechstens=30):
    """Neue Nachrichten der letzten Tage -> [(doc_id, data)], neueste zuerst."""
    grenze = (date.fromisoformat(heute) - timedelta(days=tage)).isoformat()
    roh = []
    for u in NEWS_SEITEN:
        try:
            for n in parse_biallo(get(u)):
                if ZINSTHEMA.search(n["titel"] + " " + n["text"]):
                    n.update(quelle="biallo.de", art=news_art(n["titel"], n["text"]))
                    if "/festgeld/" not in n["url"] and "Festgeld" not in n["titel"]:
                        b = bank_in(n["titel"], angebote)
                        if b:
                            n["bank"] = b
                    roh.append(n)
            time.sleep(1)
        except Exception as e:
            fehler.append(f"Nachrichten {u}: {e}")
    try:
        neu = [x for x in parse_rss(get(EZB_RSS)) if grenze <= x["datum"] <= heute]
        roh += ezb_news(neu, ezb_rows)
    except Exception as e:
        fehler.append(f"Nachrichten EZB: {e}")
    out, ids = [], set()
    for n in sorted(roh, key=lambda n: n["datum"], reverse=True):
        i = "n" + hashlib.sha1(n["url"].encode("utf-8")).hexdigest()[:12]
        if not (grenze <= n["datum"] <= heute) or i in vorhanden or i in ids or not n["titel"]:
            continue
        ids.add(i)
        n["titel"], n["text"] = n["titel"][:200], n["text"][:400]
        out.append((i, n))
    return out[:hoechstens]


# ---------------------------------------------------------------- Zinsmodell
def parse_tiers(x):
    """Zinsstufen der Liste -> (aktion, stufen) im Format der Datenbank."""
    promo, base = [], []
    for label, rate in x.get("tiers") or []:
        r = num(rate)
        bound = None if label.startswith("unbegrenzt") else num(label.split("(")[0].replace("bis", ""))
        m = re.search(r"für (\d+) Monate", label)
        d = re.search(r"bis zum (\d\d)\.(\d\d)\.(\d{4})", label)
        if m or d:
            promo.append({"bound": bound, "zins": r, "monate": int(m.group(1)) if m else None,
                          "bis": f"{d.group(3)}-{d.group(2)}-{d.group(1)}" if d else None})
        else:
            base.append([bound, r])
    key = lambda b: float("inf") if b is None else b
    promo.sort(key=lambda p: key(p["bound"]))
    base.sort(key=lambda b: key(b[0]))
    aktion = None
    if promo:
        p = promo[0]
        aktion = {"zins": p["zins"], "max": p["bound"], "monate": p["monate"], "bis": p["bis"], "fuer": "Neukunden"}
        if len(promo) > 1 and promo[1]["zins"] is not None:
            aktion["rest"] = promo[1]["zins"]
    seen, stufen = set(), []
    for b, r in base:
        if b in seen or r is None:
            continue
        seen.add(b)
        stufen.append([b, r])
    return aktion, stufen


def basis(stufen):
    return stufen[0][1] if stufen else None


def dauer_text(a):
    if a.get("monate"):
        return f"für {a['monate']} Monate"
    if a.get("bis"):
        return f"bis {dat(a['bis'])}"
    return "ohne feste Laufzeit"


def aktion_text(a):
    t = f"{pz(a.get('zins'))} {dauer_text(a)}"
    return t + (f" bis {eur(a['max'])}" if a.get("max") else "")


def kurz(d):
    if d.get("aktion"):
        t = aktion_text(d["aktion"])
        b = basis(d.get("stufen"))
        return t + (f", danach {pz(b)}" if b is not None else "")
    return f"{pz(basis(d.get('stufen')))} Zins"


def beschreibe(alt, neu):
    t = []
    a, b = alt.get("aktion"), neu.get("aktion")
    if a and not b:
        t.append("Neukunden-Aktion beendet")
    elif b and not a:
        t.append("neue Aktion: " + aktion_text(b))
    elif a and b:
        if a.get("zins") != b.get("zins"):
            t.append(f"Aktionszins {pz(a.get('zins'))} → {pz(b.get('zins'))}")
        if a.get("monate") != b.get("monate") or a.get("bis") != b.get("bis"):
            t.append("Aktion jetzt " + dauer_text(b))
        if a.get("max") != b.get("max"):
            t.append("Aktion jetzt " + (f"bis {eur(b['max'])}" if b.get("max") else "ohne Höchstbetrag"))
    sa, sb = basis(alt.get("stufen")), basis(neu.get("stufen"))
    if sa != sb and sb is not None:
        t.append(f"Dauerzins {pz(sa)} → {pz(sb)}")
    if not t and (alt.get("min") != neu.get("min") or alt.get("max") != neu.get("max")):
        t.append("Mindest- oder Höchstanlage geändert")
    return "; ".join(t) or "Zinsstaffel geändert"


# ---------------------------------------------------------------- gespeichertes Angebot und Quelle
WERTE = ("aktion", "stufen", "min", "max")
SATZ = re.compile(r"((?<![\d.,])\d{1,2}(?:,\d{1,2})?(?=\s*%))")
SATZ_IM_TEXT = re.compile(r"(?<![\d.,])\d{1,2}(?:,\d{1,2})?(?=(?:\s*[–-]\s*\d{1,2}(?:,\d{1,2})?)?[\s-]*%)")  # auch „0,05–1,00 %“


def eigene_saetze(d):
    a = d.get("aktion") or {}
    return [z for z in (a.get("zins"), a.get("rest"), (a.get("folge") or {}).get("zins"), *(s[1] for s in d.get("stufen") or [])) if z is not None]


def nur_saetze(d, inhalt, abdruck):
    """Von Hand gepflegtes Angebot, dessen Quelle sich geändert hat: Sind dort nur Zinssätze anders als bei der letzten Prüfung
    (abdruck), und gehört jeder davon eindeutig zu einer Zahl des Angebots? Dann das Angebot mit den neuen Sätzen, auch in den Texten.
    Sonst None: ein Fall zum Prüfen von Hand.

    Der frühere Inhalt ist nicht gespeichert, aber der Fingerabdruck verrät ihn: Kommt er mit anderen Sätzen wieder heraus, waren es
    diese, und sonst hat sich nichts geändert. Probiert werden die Sätze des Angebots (höchstens 200.000 Möglichkeiten, das sind
    ein, zwei Sekunden) und für je einen Satz alle Werte bis 9,99 %."""
    eigene = eigene_saetze(d)
    teile = SATZ.split(json.dumps(inhalt, ensure_ascii=False))  # an jeder zweiten Stelle steht ein Satz
    jetzt = sorted(set(teile[1::2]))
    auswahl = sorted({komma(z) for z in eigene})
    for alt in itertools.chain(itertools.islice(itertools.product(*([s, *auswahl] for s in jetzt)), 200_000),
                               ([komma(n / 100) if s == einer else s for s in jetzt] for einer in jetzt for n in range(1000))):
        damals = dict(zip(jetzt, alt))
        if hashlib.sha1("".join(damals[t] if i % 2 else t for i, t in enumerate(teile)).encode("utf-8")).hexdigest()[:12] == abdruck:
            break
    else:
        return None
    wechsel = {}  # früherer Satz -> was heute an seinen Stellen steht
    for t in teile[1::2]:
        wechsel.setdefault(num(damals[t]), []).append(num(t))
    tausch = {}
    for alt, neu in wechsel.items():
        if set(neu) == {alt}:
            continue
        if alt not in eigene:
            if set(neu) <= set(eigene):  # die Quelle zieht nach, was hier schon steht
                continue
            return None
        if len(set(neu)) > 1 or eigene.count(alt) > len(neu):
            return None
        tausch[alt] = neu[0]
    nd = copy.deepcopy(d)
    a = nd.get("aktion") or {}
    if a.get("zins") in tausch and (a.get("bis") or a.get("start") or a.get("frist")):
        return None  # eine neue Aktion: Ihre Tage stehen nicht in der Quelle
    for o, k in ((a, "zins"), (a, "rest"), (a.get("folge") or {}, "zins")):
        if o.get(k) in tausch:
            o[k] = tausch[o[k]]
    nd["stufen"] = [[grenze, tausch.get(z, z)] for grenze, z in nd.get("stufen") or []]
    for k in ("bedingungen", "neukunde"):
        text = nd.get(k) or ""
        neu = SATZ_IM_TEXT.sub(lambda m: komma(tausch[num(m.group())]) if num(m.group()) in tausch else m.group(), text)
        if neu != text:
            if re.search(r"\d{1,2}\.\d{1,2}\.|\b20\d\d\b", text):
                return None  # der Text nennt ein Datum, die Zahl galt für diesen Tag
            nd[k] = neu
    return nd


def werte(x):
    """Was die Vergleichsliste zu einem Angebot sagt."""
    aktion, stufen = parse_tiers(x)
    return {"aktion": aktion, "stufen": stufen, "min": num(x.get("minimal")) or 0, "max": num(x.get("maximal"))}


def wie_liste(d, liste):
    """Steht im Angebot dasselbe wie in der Liste? Für wen eine Aktion gilt, sagt die Liste nicht."""
    kern = lambda a: {k: v for k, v in (a or {}).items() if k != "fuer" and v is not None}  # noqa: E731
    return kern(d.get("aktion")) == kern(liste["aktion"]) and all(d.get(k) == liste[k] for k in WERTE[1:])


SATZENDE = re.compile(r"(?<=[.!?])(?<!\d\.)(?<!\W\w\.)" + "".join(rf"(?<!\b{k}\.)" for k in ("bzw", "ggf", "inkl", "max", "mind")) + r"\s+(?=[A-ZÄÖÜ])")
BETRAG_IM_TEXT = re.compile(r"\d{1,3}(?:\.\d{3})+")


def texte_danach(alt, neu):
    """Bedingungen und Kundenkreis, nachdem sich die Zahlen geändert haben: Zinssätze, die eindeutig ersetzt wurden, wandern mit.
    Sätze mit Zahlen, die nicht mehr gelten oder zu keiner Zahl des Angebots gehören, fallen weg."""
    a, b = alt.get("aktion") or {}, neu["aktion"] or {}
    stufen_alt, stufen_neu = dict(alt.get("stufen") or []), dict(neu["stufen"])
    selbe_aktion = all(a.get(k) == b.get(k) for k in ("monate", "bis", "max")) and bool(a) == bool(b)
    paare = [(z, z) for z in eigene_saetze(neu) if z not in eigene_saetze(alt)]
    if selbe_aktion:
        paare += [(a.get("zins"), b.get("zins")), (a.get("rest"), b.get("rest"))]
    if stufen_alt.keys() == stufen_neu.keys():
        paare += [(z, stufen_neu[grenze]) for grenze, z in stufen_alt.items()]
    else:
        paare += [(z, z) for z in stufen_alt.values() if z in stufen_neu.values()]
    ziel = {}
    for x, y in paare:
        if x is not None and y is not None:
            ziel.setdefault(x, set()).add(y)
    if not selbe_aktion:
        ziel.pop(a.get("zins"), None)
    betraege = lambda d, aktion, stufen: {d.get("min"), d.get("max"), aktion.get("max"), *stufen}  # noqa: E731
    vorbei = betraege(alt, a, stufen_alt) - betraege(neu, b, stufen_neu)

    def gilt(satz):
        return (all(len(ziel.get(num(z), ())) == 1 for z in SATZ_IM_TEXT.findall(satz))
                and not any(num(z) in vorbei for z in BETRAG_IM_TEXT.findall(satz))
                and not (a.get("monate") != b.get("monate") and re.search(rf"\b{a.get('monate')} Monate\b", satz))
                and not (a and not b and re.search("aktion|danach|garantie", satz, re.I)))
    bedingungen, neukunde = (" ".join(SATZ_IM_TEXT.sub(lambda m: komma(min(ziel[num(m.group())])), satz) for satz in SATZENDE.split(alt.get(k) or "") if gilt(satz))
                             for k in ("bedingungen", "neukunde"))
    return {"bedingungen": bedingungen, "neukunde": neukunde if neukunde and bool(a) == bool(b) else None}


def abgleichen(d, abdruck, inhalt, geprueft, heute, liste=None):
    """Gespeichertes Angebot und was seine Quelle heute zeigt (inhalt und dessen Fingerabdruck) -> (Angebot, Nachricht für den Verlauf
    oder None, True = von Hand prüfen). liste sind die Werte der Vergleichsliste; ohne sie kommt der Inhalt von der Produktseite.

    - Angebote aus der Liste zeigen, was dort steht. Weicht etwas ab, wird es berichtigt, auch wenn sich die Liste nicht geändert hat.
    - Von Hand gepflegt sind nur Angebote, zu denen die Quelle nicht alles sagt. Hat sich dort nur ein Zinssatz geändert (nur_saetze),
      gilt er, sobald zwei Läufe hintereinander ihn sehen: Die Quelle zeigt beim Umstellen manchmal erst die halbe Wahrheit.
    - tagesgeld-geprueft.json hat das letzte Wort: {id: {"abdruck": …, "felder": {…}, "text": …}}. Der Eintrag gilt, solange die Quelle
      zeigt, was beim Prüfen dort stand (fp oder pfp aus dem Hinweis); ohne felder heißt er: geprüft, hier bleibt alles, wie es ist.
      Hinkt die Quelle hinterher, gehört "src": {"manuell": true} dazu: Dann gilt der geprüfte Wert, bis sie nachzieht."""
    nd = copy.deepcopy(d)
    src, art = nd.setdefault("src", {}), "pfp" if liste is None else "fp"
    vorher, wartet = src.get(art), src.pop("wartet", None)
    geprueft = geprueft if geprueft and geprueft["abdruck"] == abdruck else None
    felder = dict((geprueft or {}).get("felder") or {})
    src.update(felder.pop("src", {}))
    nd.update(felder)
    if liste is not None and (not src.get("manuell") or wie_liste(nd, liste)):
        src["manuell"] = False
        if not wie_liste(nd, liste):
            nd.update(copy.deepcopy(liste))
            if nd["aktion"] and (d.get("aktion") or {}).get("fuer"):
                nd["aktion"]["fuer"] = d["aktion"]["fuer"]
            nd.update(felder)
    elif not geprueft and vorher not in (None, abdruck):
        gleich = nur_saetze(nd, inhalt, vorher)
        if not gleich:
            return nd, None, True
        if wartet != abdruck:
            src["wartet"] = abdruck
            return nd, None, False
        nd = gleich
    nd["src"][art] = abdruck
    if all(nd.get(k) == d.get(k) for k in WERTE):
        return nd, None, False
    nd["stand"] = heute
    if liste is not None and not nd["src"].get("manuell"):
        nd.update({k: text for k, text in texte_danach(d, nd).items() if k not in felder})
    return nd, (geprueft or {}).get("text") or beschreibe(d, nd) + (" (Angabe berichtigt)" if abdruck == vorher else ""), False


# ---------------------------------------------------------------- Datensätze
def load_docs(path):
    """Gespeicherter Stand -> {id: (data, version)}. Liest einen Ordner mit einer JSON-Datei je Dokument
    (Version unbekannt: None) sowie Dateien von db_list/db_get mit JSON, JSON-Listen oder JSONL."""
    import os
    if os.path.isdir(path):
        docs = {}
        for fn in sorted(os.listdir(path)):
            if not fn.endswith(".json"):
                continue
            try:
                with open(os.path.join(path, fn), encoding="utf-8") as f:
                    d = json.load(f)
            except (OSError, json.JSONDecodeError):
                continue
            if isinstance(d, dict) and isinstance(d.get("data"), dict) and "version" in d:
                docs[d.get("id") or fn[:-5]] = (d["data"], d.get("version"))
            elif isinstance(d, dict):
                docs[fn[:-5]] = (d, None)
        return docs
    txt = open(path, encoding="utf-8").read().strip()
    recs = []
    try:
        v = json.loads(txt)
        if isinstance(v, dict):
            v = v.get("documents") or v.get("docs") or v.get("items") or [v]
        recs = v if isinstance(v, list) else []
    except json.JSONDecodeError:
        for line in txt.splitlines():
            line = line.strip()
            if line.startswith("{"):
                try:
                    recs.append(json.loads(line))
                except json.JSONDecodeError:
                    pass
    docs = {}
    for r in recs:
        if isinstance(r, dict) and isinstance(r.get("data"), dict):
            i = r.get("id") or str(r.get("path", "")).rstrip("/").split("/")[-1]
            docs[i] = (r["data"], r.get("version"))
    return docs


def sicherung_text(x):
    g = x.get("Sicherungssystem (gesetzlich)") or ""
    e = x.get("Sicherungssystem (erweitert)")
    amt = (x.get("Einlagensicherung (gesetzlich)") or "100.000 Euro").replace(" zu 100 Prozent", "")
    t = f"{amt} gesetzlich" + (f" ({g})" if g else "")
    return (t + (f" + freiwillig: {e}" if e else "")), bool(e)


def gut(s):
    s = (s or "").lower()
    for k in ("monatlich", "vierteljährlich", "halbjährlich", "jährlich", "täglich", "wöchentlich"):
        if s.startswith(k) or k in s[:20]:
            return k
    return s[:30] or None


def slugify(s):
    s = s.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:50] or "angebot"


def neues_dokument(x, heute, belegt):
    name = x["name"]
    m = re.match(r"(.+?)\s+(Tagesgeld.*|Zinskonto.*|Sparkonto.*|Festgeld.*|Girokonto.*)$", name)
    bank, produkt = (m.group(1), m.group(2)) if m else (name, "Tagesgeld")
    i = base = slugify(bank)
    n = 2
    while i in belegt:
        i, n = f"{base}-{n}", n + 1
    aktion, stufen = parse_tiers(x)
    sich, erw = sicherung_text(x)
    st = x.get("Automatische Abführung der Abgeltungssteuer")
    steuer = None if st is None else st == "ja"
    plattform = (x.get("Angebot eines Zinsmarktplatzes") or "nein").startswith("ja")
    tags = (["plattform"] if plattform else []) + (["steuer"] if steuer is False else [])
    land = x.get("Land")
    return {"id": i, "bank": bank, "produkt": produkt, "typ": "Zinsplattform" if plattform else "Direktbank",
            "aktion": aktion, "stufen": stufen, "stufenart": "teil", "min": num(x.get("minimal")) or 0,
            "max": num(x.get("maximal")), "gutschrift": gut(x.get("v_Zinsgutschrift")), "land": land,
            "rating": x.get("S&P-Rating") or RATING.get(land), "sicherung": sich, "erweitert": erw,
            "steuer": steuer, "tags": tags, "bedingungen": x.get("anmerkung") or "", "neukunde": None,
            "web": None, "quelle": LISTE + x["slug"] + ".html" if x.get("slug") else LISTE,
            "quelle_name": "tagesgeldvergleich.net",
            "src": {"tvn_name": name, "tvn_slug": x.get("slug"), "fp": fp(x), "manuell": False},
            "stand": heute, "aktiv": True}


def pruefe(d):
    """Grobe Formprüfung eines Angebots; wirft ValueError bei kaputten Feldern."""
    isnum = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
    for k in ("id", "bank", "produkt"):
        if not isinstance(d.get(k), str) or not d[k]:
            raise ValueError(f"{d.get('id')}: Feld {k} fehlt")
    if d.get("typ") not in TYPEN:
        raise ValueError(f"{d['id']}: typ muss einer von {TYPEN} sein")
    a = d.get("aktion")
    if a is not None:
        if not isinstance(a, dict) or not isnum(a.get("zins")):
            raise ValueError(f"{d['id']}: aktion braucht eine Zahl in zins")
        for k in ("max", "monate", "rest", "min"):
            if a.get(k) is not None and not isnum(a[k]):
                raise ValueError(f"{d['id']}: aktion.{k} muss Zahl oder null sein")
        for k in ("bis", "start", "frist"):
            if a.get(k) is not None and not re.fullmatch(r"\d{4}-\d\d-\d\d", str(a[k])):
                raise ValueError(f"{d['id']}: aktion.{k} muss JJJJ-MM-TT sein")
    st = d.get("stufen")
    if not isinstance(st, list) or any(not isinstance(s, list) or len(s) != 2 or not isnum(s[1])
                                       or (s[0] is not None and not isnum(s[0])) for s in st):
        raise ValueError(f"{d['id']}: stufen muss [[Grenze oder null, Zins], ...] sein")
    if not isnum(d.get("min")) or (d.get("max") is not None and not isnum(d["max"])):
        raise ValueError(f"{d['id']}: min/max müssen Zahlen sein")
    if not isinstance(d.get("tags"), list) or any(t not in TAGS for t in d["tags"]):
        raise ValueError(f"{d['id']}: tags nur aus {TAGS}")
    for k in ("quelle", "web"):
        if d.get(k) and not str(d[k]).startswith("https://"):
            raise ValueError(f"{d['id']}: {k} muss mit https:// beginnen")


VORLAGE = {"id": None, "bank": None, "produkt": "Tagesgeld", "typ": "Direktbank", "aktion": None, "stufen": [],
           "stufenart": "teil", "min": 0, "max": None, "gutschrift": None, "land": None, "rating": None,
           "sicherung": None, "erweitert": False, "steuer": None, "tags": [], "bedingungen": "",
           "neukunde": None, "web": None, "quelle": None, "quelle_name": None,
           "src": {"manuell": True}, "stand": None, "aktiv": True}


# ---------------------------------------------------------------- Befehle
def dateien(ops, ordner):
    """Legt jede Operation als JSON-Datei ab -> Listen für db_write_files (je höchstens 50)."""
    import os
    ordner = os.path.abspath(ordner)
    os.makedirs(ordner, exist_ok=True)
    out = []
    for n, o in enumerate(ops):
        fn = os.path.join(ordner, f"{n:03d}-{o['path'].replace('/', '_')}.json")
        with open(fn, "w", encoding="utf-8") as f:
            json.dump(o["data"], f, ensure_ascii=False)
        col, _, doc = o["path"].partition("/")
        e = {"op": o["op"], "path": o["path"], "collection": col, "doc_id": doc, "file_path": fn,
             "vorhanden": bool(o.get("vorhanden"))}
        if o.get("ifVersion"):
            e["ifVersion"] = o["ifVersion"]
        out.append(e)
    return [out[i:i + 50] for i in range(0, len(out), 50)]


def plan(a):
    jetzt = datetime.now(TZ)
    heute = a.heute or jetzt.date().isoformat()
    docs = load_docs(a.angebote)
    mdocs = load_docs(a.meta) if a.meta else {}
    meta, meta_v = mdocs.get("status", ({}, None))
    res = {"heute": heute, "ops": [], "pruefen": [], "neu": [], "log": [], "news": [], "fehler": [], "offen": []}
    sets, log, nops = {}, [], []
    geprueft = {}
    try:
        if GEPRUEFT.is_file():
            geprueft = json.loads(GEPRUEFT.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        res["fehler"].append(f"{GEPRUEFT.name}: {e}")

    liste, stand = None, None
    try:
        liste, stand = parse_list(get(LISTE))
        liste = [x for x in liste if x["tiers"] and all(num(zins) is not None for _, zins in x["tiers"])]  # sonst gilt es als nicht gelistet
        if len(liste) < 60:
            res["fehler"].append(f"Vergleichsliste: nur {len(liste)} Angebote gelesen, Seitenaufbau geändert? "
                                 "Angebote aus der Liste bleiben unverändert.")
            liste = None
    except Exception as e:
        res["fehler"].append(f"Vergleichsliste: {e}")

    if liste is not None:
        by_name, by_slug = {}, {}
        for i, (d, v) in docs.items():
            s = d.get("src") or {}
            if s.get("tvn_name"):
                by_name[s["tvn_name"]] = i
                if s.get("tvn_slug"):
                    by_slug[s["tvn_slug"]] = i
        ignoriert = set(meta.get("ignoriert") or [])
        gesehen = set()
        for x in liste:
            i = by_name.get(x["name"]) or (by_slug.get(x["slug"]) if x.get("slug") else None)
            if not i or i in gesehen:
                if x["name"] in ignoriert or i in gesehen:
                    continue
                nd = neues_dokument(x, heute, set(docs) | set(sets))
                sets[nd["id"]] = (nd, None)
                res["neu"].append({"id": nd["id"], "name": x["name"], "kurz": kurz(nd)})
                log.append({"id": nd["id"], "bank": nd["bank"], "text": "neu im Vergleich: " + kurz(nd), "url": nd["quelle"],
                            "art": "angebot"})
                continue
            gesehen.add(i)
            d, v = docs[i]
            alt = copy.deepcopy(d)
            if d.get("aktiv") is False and (d.get("src") or {}).get("fehlt_seit"):
                alt["aktiv"] = True
                del alt["src"]["fehlt_seit"]
                log.append({"id": i, "bank": d["bank"], "text": "wieder im Vergleich", "url": d.get("quelle"), "art": "angebot"})
            if alt["src"].get("pfp"):  # die Liste nennt hier nicht alles: Das Angebot folgt seiner Produktseite (unten)
                if alt != d:
                    sets[i] = (alt, v)
                continue
            nd, text, von_hand = abgleichen(alt, fp(x), liste_inhalt(x), geprueft.get(i), heute, werte(x))
            if von_hand:
                res["pruefen"].append({
                    "id": i, "bank": d["bank"], "grund": "tagesgeldvergleich.net zeigt neue Zinsstufen",
                    "gespeichert": {k: d.get(k) for k in (*WERTE, "stufenart")},
                    "liste": werte(x), "zinsstufen_roh": x.get("tiers"), "quelle": d.get("quelle"), "fp": fp(x)})
            if text:
                log.append({"id": i, "bank": d["bank"], "text": text, "url": nd.get("quelle"), "art": "zins"})
            if nd != d:
                sets[i] = (nd, v)
        weg = [i for i, (d, v) in docs.items()
               if (d.get("src") or {}).get("tvn_name") and i not in gesehen and d.get("aktiv") is not False]
        if len(weg) > 12:
            res["fehler"].append(f"{len(weg)} Angebote fehlen in der Liste, das ist verdächtig viel: nichts ausgeblendet.")
        else:
            for i in weg:
                d, v = docs[i]
                nd = copy.deepcopy(d)
                nd["aktiv"] = False
                nd.setdefault("src", {})["fehlt_seit"] = heute
                sets[i] = (nd, v)
                log.append({"id": i, "bank": d["bank"], "text": "nicht mehr im Vergleich gelistet, vorerst ausgeblendet",
                            "url": d.get("quelle"), "art": "zins"})

    # Angebote, die nicht oder nicht vollständig in der Liste stehen: Produktseite beobachten
    for i, (d, v) in docs.items():
        s = d.get("src") or {}
        if not s.get("tvn_slug") or (s.get("tvn_name") and not s.get("pfp")) or d.get("aktiv") is False or i in sets:
            continue
        url = LISTE + s["tvn_slug"] + ".html"
        if a.ohne_produktseiten:  # heute schon angesehen: Nur was seitdem geprüft wurde, gilt gleich
            if i not in geprueft or geprueft[i]["abdruck"] != s.get("pfp"):
                continue
            abdruck, inhalt = s["pfp"], None
        else:
            try:
                p = parse_prod(get(url))
                time.sleep(1)
            except Exception as e:
                res["fehler"].append(f"{d['bank']}: {e}")
                continue
            if not p["zinsen"]:
                res["fehler"].append(f"{d['bank']}: keine Zinstabelle auf {url} gefunden")
                continue
            abdruck, inhalt = pfp(p), seite_inhalt(p)
        nd, text, von_hand = abgleichen(d, abdruck, inhalt, geprueft.get(i), heute)
        if von_hand:
            res["pruefen"].append({
                "id": i, "bank": d["bank"], "grund": "Produktseite zeigt geänderte Zinsen",
                "gespeichert": {k: d.get(k) for k in (*WERTE, "stufenart")},
                "produktseite": p, "quelle": url, "pfp": abdruck})
        if nd["src"].get("wartet"):
            res["offen"].append(i)
        if text:
            log.append({"id": i, "bank": d["bank"], "text": text, "url": nd.get("quelle") or url, "art": "zins"})
        if nd != d:
            sets[i] = (nd, v)

    # EZB
    lz = meta.get("leitzins") or {}
    neu_meta, r = {}, []
    try:
        r = parse_ezb(get(EZB))
        if not r:
            res["fehler"].append("EZB: Tabelle nicht gefunden")
        elif r[0]["ab"] != lz.get("ab") or r[0]["satz"] != lz.get("satz"):
            vorher = r[1]["satz"] if len(r) > 1 else lz.get("satz")
            neu_meta["leitzins"] = {"satz": r[0]["satz"], "ab": r[0]["ab"], "vorher": vorher}
            wie = "erhöht" if vorher is not None and r[0]["satz"] > vorher else "senkt" if vorher is not None and r[0]["satz"] < vorher else "setzt"
            log.append({"id": None, "bank": "EZB", "art": "leitzins",
                        "text": f"{wie} den Einlagenzins ab {dat(r[0]['ab'])} " + (f"von {pz(vorher)} auf {pz(r[0]['satz'])}" if vorher is not None and wie != "setzt" else f"auf {pz(r[0]['satz'])}"),
                        "url": EZB})
    except Exception as e:
        res["fehler"].append(f"EZB: {e}")

    # Nachrichten
    if a.news is not None:
        vorhandene = set(load_docs(a.news)) if a.news and os.path.exists(a.news) else set()
        alle_angebote = {i: d for i, (d, v) in docs.items()}
        alle_angebote.update({i: nd for i, (nd, v) in sets.items()})
        for i, n in news_sammeln(heute, r, alle_angebote, vorhandene, res["fehler"]):
            res["news"].append({"id": i, "datum": n["datum"], "titel": n["titel"]})
            nops.append({"op": "set", "path": f"news/{i}", "data": n, "vorhanden": False})

    for i, (nd, v) in sets.items():
        pruefe(nd)
        op = {"op": "set", "path": f"angebote/{i}", "data": nd, "vorhanden": i in docs}
        if v:
            op["ifVersion"] = v
        res["ops"].append(op)
    if log:
        res["ops"].append({"op": "set", "path": f"log/{heute}-auto-{jetzt:%H%M}",
                           "data": {"datum": heute, "zeit": jetzt.isoformat(timespec="seconds"),
                                    "quelle": "automatisch", "eintraege": log}})
    res["ops"] += nops
    alle = {i: d for i, (d, v) in docs.items()}
    alle.update({i: nd for i, (nd, v) in sets.items()})
    m = {"geprueft": jetzt.isoformat(timespec="seconds"), "anzahl": sum(1 for d in alle.values() if d.get("aktiv") is not False),
         **neu_meta}
    if liste is not None:
        m["stand"] = heute
        if stand:
            m["quelle_stand"] = stand
    if "status" in mdocs:
        op = {"op": "update", "path": "meta/status", "data": m, "vorhanden": True}
        if meta_v:
            op["ifVersion"] = meta_v
    else:
        op = {"op": "merge", "path": "meta/status", "data": m}
    res["ops"].append(op)
    res["log"] = log
    if a.ops_dir:
        res["dateien"] = dateien(res["ops"], a.ops_dir)
    res["zusammenfassung"] = (
        f"Liste: {len(liste) if liste is not None else 'nicht gelesen'} Angebote; "
        f"{sum(1 for e in log if e['id'] and not e['text'].startswith(('neu im', 'nicht mehr')))} geändert, "
        f"{len(res['neu'])} neu, {sum(1 for e in log if e['text'].startswith('nicht mehr'))} ausgeblendet, "
        f"{len(res['pruefen'])} zu prüfen, {len(res['news'])} neue Nachrichten, {len(res['fehler'])} Fehler; "
        f"{len(res['ops'])} Schreibvorgänge.")
    json.dump(res, sys.stdout, ensure_ascii=False, indent=1)


def news_cmd(a):
    """Nur Nachrichten holen (z. B. zum ersten Befüllen)."""
    heute = a.heute or datetime.now(TZ).date().isoformat()
    fehler, rows = [], []
    try:
        rows = parse_ezb(get(EZB))
    except Exception as e:
        fehler.append(f"EZB: {e}")
    angebote = {i: d for i, (d, v) in load_docs(a.angebote).items()} if a.angebote else {}
    vorhandene = set(load_docs(a.news)) if a.news and os.path.exists(a.news) else set()
    neu = news_sammeln(heute, rows, angebote, vorhandene, fehler, tage=a.tage)
    ops = [{"op": "set", "path": f"news/{i}", "data": n, "vorhanden": False} for i, n in neu]
    res = {"news": [{"id": i, **n} for i, n in neu], "ops": ops, "fehler": fehler}
    if a.ops_dir:
        res["dateien"] = dateien(ops, a.ops_dir)
    json.dump(res, sys.stdout, ensure_ascii=False, indent=1)


def patch(a):
    jetzt = datetime.now(TZ)
    heute = a.heute or jetzt.date().isoformat()
    docs = load_docs(a.angebote)
    felder = json.loads(a.felder)
    if not isinstance(felder, dict):
        raise SystemExit("--felder muss ein JSON-Objekt sein")
    if a.id in docs:
        d, v = docs[a.id]
        nd = copy.deepcopy(d)
    else:
        v, nd = None, copy.deepcopy(VORLAGE)
        nd["id"] = a.id
    for k, val in felder.items():
        if k == "src" and isinstance(val, dict):
            nd.setdefault("src", {}).update(val)
        elif k != "id":
            nd[k] = val
    if a.fp:
        nd.setdefault("src", {})["fp"] = a.fp
    if a.pfp:
        nd.setdefault("src", {})["pfp"] = a.pfp
    nd["stand"] = heute
    if nd.get("quelle") and not nd.get("quelle_name"):
        nd["quelle_name"] = re.sub(r"^https://(www\.)?([^/]+).*$", r"\2", nd["quelle"])
    if not nd.get("rating") and nd.get("land"):
        nd["rating"] = RATING.get(nd["land"])
    pruefe(nd)
    op = {"op": "set", "path": f"angebote/{a.id}", "data": nd, "vorhanden": a.id in docs}
    if v:
        op["ifVersion"] = v
    ops = [op]
    if a.text:
        url = a.url or nd.get("quelle")
        ops.append({"op": "set", "path": f"log/{heute}-p-{a.id}-{jetzt:%H%M%S}",
                    "data": {"datum": heute, "zeit": jetzt.isoformat(timespec="seconds"), "quelle": "automatisch",
                             "eintraege": [{"id": a.id, "bank": nd.get("bank"), "text": a.text, "url": url, "art": "zins"}]}})
    res = {"ops": ops}
    if a.ops_dir:
        res["dateien"] = dateien(ops, a.ops_dir)
    json.dump(res, sys.stdout, ensure_ascii=False, indent=1)


def fingerprints(a):
    src = open(a.tvn_html, encoding="utf-8", errors="replace").read()
    liste, stand = parse_list(src)
    out = {"stand": stand, "liste": {x["name"]: {"slug": x["slug"], "fp": fp(x)} for x in liste}, "produkte": {}}
    for spec in a.prod_html or []:
        slug, _, path = spec.partition("=")
        out["produkte"][slug] = pfp(parse_prod(open(path, encoding="utf-8", errors="replace").read()))
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--angebote", required=True)
    p.add_argument("--meta")
    p.add_argument("--news", nargs="?", const="", help="Export der Sammlung news (Ordner oder Datei); leer = noch keine")
    p.add_argument("--heute")
    p.add_argument("--ohne-produktseiten", action="store_true")
    p.add_argument("--ops-dir")
    p = sub.add_parser("news")
    p.add_argument("--angebote")
    p.add_argument("--news")
    p.add_argument("--tage", type=int, default=45)
    p.add_argument("--heute")
    p.add_argument("--ops-dir")
    p = sub.add_parser("patch")
    p.add_argument("--angebote", required=True)
    p.add_argument("--id", required=True)
    p.add_argument("--felder", required=True)
    p.add_argument("--text")
    p.add_argument("--url")
    p.add_argument("--fp")
    p.add_argument("--pfp")
    p.add_argument("--heute")
    p.add_argument("--ops-dir")
    p = sub.add_parser("fp")
    p.add_argument("--tvn-html", required=True)
    p.add_argument("--prod-html", nargs="*")
    a = ap.parse_args()
    {"plan": plan, "patch": patch, "fp": fingerprints, "news": news_cmd}[a.cmd](a)


if __name__ == "__main__":
    main()
