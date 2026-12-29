#!/usr/bin/env python3
"""Zahlen für den Inflationsrechner (inflation.js) holen.

Drei Angaben, jede aus ihrer eigenen Quelle:
  - Verbraucherpreisindex je Jahr seit 1991, 2020 = 100 (Statistisches Bundesamt, Tabelle bei www.zinsen-berechnen.de),
  - Inflation im letzten Monat gegenüber dem Vorjahr (Statistisches Bundesamt, aus dem fortgeschriebenen Artikel von www.test.de),
  - durchschnittlicher Zins auf Spareinlagen mit drei Monaten Kündigungsfrist (Bundesbank, bei www.tagesgeldvergleich.net).

Übernommen wird nur, was eindeutig ist:
  - Beim Index müssen Basisjahr, alle Jahre und die daneben stehenden Raten zusammenpassen.
  - Die Monatszahl müssen mindestens zwei Stellen des Artikels gleich nennen (Überschrift, Vorspann, Text).
  - Ein älterer Wert ersetzt nie einen neueren.
Fällt eine Quelle aus oder ist sie nicht eindeutig, bleibt ihr gespeicherter Wert stehen. Auf der Seite steht überall dabei, von wann er ist.
Bleibt einer zu lange stehen, meldet es der Lauf.

Aufrufe:
  python3 -I update_inflation.py holen --cache DIR
        legt DIR/zahlen.json ab. "fehler": nicht erreichbar, "hinweise": erreichbar, aber keine eindeutige Zahl.
  python3 -I update_inflation.py plan --cache DIR --ops-dir OPS [--alt EXPORT] [--heute JJJJ-MM-TT]
        baut inflation/zahlen: vpi {Jahr: Index}, monat und sparbuch {wert, monat}. Geschrieben wird nur, wenn sich etwas geändert hat.

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import html
import json
import os
import re
import sys
from collections import Counter
from datetime import date, datetime
from urllib.parse import urlsplit

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_edelmetall import TZ, dateien, get, heute, lade_export  # noqa: E402

PREISE = "https://www.zinsen-berechnen.de/inflation/tabelle-inflationsrate.php"
MONAT = "https://www.test.de/Inflationsrate-aktuell-Oelpreisschock-treibt-Inflation-6293503-0/"
SPARBUCH = "https://www.tagesgeldvergleich.net/zinsradar/deutschland.html"
MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]


# ------------------------------------------------------------------ Lesen
def klar(t):
    """Text ohne HTML. Ein < zählt nur vor einem Buchstaben als Tag: In den Tabellen steht auch „< 3 Monate“."""
    return " ".join(html.unescape(re.sub(r"<[a-zA-Z/!][^>]*>", " ", t)).replace("\u00ad", "").split())


def zeilen(seite):
    """Alle Tabellenzeilen als Listen ihrer Zellen."""
    return [[klar(z) for z in re.findall(r"(?is)<t[dh]\b[^>]*>(.*?)</t[dh]>", r)] for r in re.findall(r"(?is)<tr\b.*?</tr>", seite)]


def zahl(t):
    """„121,9“ oder „2,18 %“ als Zahl, sonst None."""
    m = re.fullmatch(r"([-−]?)(\d{1,3}(?:,\d+)?)\s*%?", t)
    return None if not m else float(m[2].replace(",", ".")) * (-1 if m[1] else 1)


def preise(seite):
    """Index je Jahr {Jahr: Wert}."""
    tabellen = [t for t in re.findall(r"(?is)<table\b.*?</table>", seite) if set(re.findall(r"Basisjahr\s*(\d{4})", klar(t))) == {"2020"}]
    if len(tabellen) != 1:
        raise ValueError("Tabelle mit dem Basisjahr 2020 nicht gefunden")
    w = {int(z[0]): (zahl(z[1]), zahl(z[2])) for z in zeilen(tabellen[0]) if len(z) == 4 and re.fullmatch(r"(?:19|20)\d\d", z[0]) and zahl(z[1])}
    if len(w) < 30:
        raise ValueError(f"nur {len(w)} Jahre gelesen")
    luecke = [j for j in range(min(w), max(w)) if j not in w]
    if luecke:
        raise ValueError(f"Lücke bei {luecke[0]}")
    if w[2020][0] != 100:
        raise ValueError(f"Index für 2020 ist {w[2020][0]} statt 100")
    for j in range(min(w) + 1, max(w) + 1):
        if w[j][1] is None or abs((w[j][0] / w[j - 1][0] - 1) * 100 - w[j][1]) > 0.06:
            raise ValueError(f"Index und Rate passen für {j} nicht zusammen")
    return {j: v for j, (v, _) in sorted(w.items())}


NAME = re.compile(r"\b(?:" + "|".join(MONATE) + r")\b")
PROZENT = re.compile(r"(?:(minus\s+|(?<=\s)[-−])|(?<![\d,.\-−–]))(\d{1,2}(?:,\d{1,2})?)\s*(?:Prozent\b|%)")
VON_AUF = re.compile(r"\bvon (?:minus )?[-−]?\d{1,2}(?:,\d+)?(?: ?(?:Prozent|%))? auf\b")
THEMA = re.compile(r"\b(?:Inflation|Inflationsrate|Teuerung|Teuerungsrate|Verbraucherpreise)\b")
# Sätze über etwas anderes: Kernrate, Veränderung zum Vormonat, andere Länder, ganze Jahre, Erwartungen
ANDERES = re.compile(r"kern|ohne energie|vormonat|euro-?raum|eurozone|währungsraum|\bEU\b|\bUSA\b|jahresschnitt|jahresdurchschnitt|erwart|prognos|dürfte|könnte|hätte|wäre", re.I)


def wert_zum_monat(satz, name, jahr):
    """Die Prozentzahl, die im Satz zu diesem Monat gehört: die nächste dahinter, sonst die nächste davor, nie über einen anderen Monat hinweg.
    Steht ein anderes Jahr dabei, ist der Monat nicht gemeint."""
    satz = VON_AUF.sub("auf", satz)
    m = re.search(rf"\b{name}\b(?: {jahr}\b|(?! \d{{4}}\b))", satz)
    if not m:
        return None
    t = PROZENT.search(NAME.split(satz[m.end():])[0]) or (list(PROZENT.finditer(NAME.split(satz[:m.start()])[-1])) or [None])[-1]
    v = float(t[2].replace(",", ".")) * (-1 if t[1] else 1) if t else None
    return v if v is not None and -3 <= v <= 15 else None


def jahr_zu(monat_, tag):
    """Das Jahr zu einem Monat, über den am `tag` geschrieben wird: Der Dezember gehört im Januar zum alten Jahr."""
    return tag.year - (monat_ > tag.month)


def monat(seite):
    """Die neueste Monatszahl, die mindestens zwei Stellen des Artikels gleich nennen: {wert, monat}."""
    kopf = {}
    for x in re.findall(r"(?is)<script[^>]*ld\+json[^>]*>(.*?)</script>", seite):
        try:
            d = json.loads(x)
        except ValueError:
            continue
        if isinstance(d, dict) and "Article" in str(d.get("@type")):
            kopf = d
            break
    m = re.match(r"\d{4}-\d\d-\d\d", str(kopf.get("dateModified") or ""))
    if not m:
        raise ValueError("Artikel oder Datum nicht gefunden")
    tag = date.fromisoformat(m[0])
    ab = seite.find("<h1")
    text = seite[max(ab, 0):].split('id="comments-area"')[0]  # ohne Menü und Kommentare
    stellen = {klar(str(kopf.get("headline") or ""))}
    for a in [str(kopf.get("articleBody") or ""), *re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", text)]:
        stellen.update(re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ„])", klar(a)))
    stellen = [s for s in stellen if THEMA.search(s) and not ANDERES.search(s)]
    for zurueck in range(3):
        n = (tag.month - 1 - zurueck) % 12 + 1
        jahr = jahr_zu(n, tag)
        werte = Counter(v for v in (wert_zum_monat(s, MONATE[n - 1], jahr) for s in stellen) if v is not None).most_common(2)
        if werte and werte[0][1] >= 2 and (len(werte) == 1 or werte[0][1] > werte[1][1]):
            return {"wert": werte[0][0], "monat": f"{jahr}-{n:02d}"}
    raise ValueError(f"keine eindeutige Monatszahl im Artikel vom {tag.strftime('%d.%m.%Y')}")


def sparbuch(seite):
    """Durchschnittlicher Zins auf Einlagen mit Kündigungsfrist: {wert, monat}."""
    abschnitt = ""
    for z in zeilen(seite):
        if len(z) == 1:
            abschnitt = z[0]
        elif abschnitt == "Nominalzinsen" and len(z) >= 3 and z[0].startswith("Einlagen mit Kündigungsfrist"):
            w, m = zahl(z[1]), re.fullmatch(r"(0[1-9]|1[0-2])\.(20\d\d)", z[2])
            if w is None or "%" not in z[1] or not 0 <= w <= 5 or not m:
                raise ValueError(f"Zins nicht lesbar: {z[1][:20]}, Stand {z[2][:20]}")
            return {"wert": w, "monat": f"{m[2]}-{m[1]}"}
    raise ValueError("Zeile „Einlagen mit Kündigungsfrist“ nicht gefunden")


QUELLEN = (("preise", "Preise im Jahr", PREISE, preise), ("monat", "Inflation zuletzt", MONAT, monat), ("sparbuch", "Zins auf Sparbüchern", SPARBUCH, sparbuch))


# ------------------------------------------------------------------ Abruf und Plan
def hinweis(k, grund):
    _, name, url, _ = next(q for q in QUELLEN if q[0] == k)
    return {"name": name, "grund": grund[:160], "quelle": url}


def holen(a):
    os.makedirs(a.cache, exist_ok=True)
    res, zahlen = {"ok": [], "fehler": [], "gesperrt": [], "hinweise": []}, {}
    for k, name, url, lesen in QUELLEN:
        try:
            seite = get(url)
        except PermissionError:
            res["gesperrt"].append(urlsplit(url).netloc)
            continue
        except Exception as e:  # noqa: BLE001
            res["fehler"].append(f"{name}: {e}"[:200])
            continue
        try:
            zahlen[k] = lesen(seite or "")
            res["ok"].append(k)
        except ValueError as e:
            res["hinweise"].append(hinweis(k, str(e)))
    if not res["ok"] and not res["fehler"]:
        res["fehler"].append("keine der Quellen lesbar")
    with open(os.path.join(a.cache, "zahlen.json"), "w", encoding="utf-8") as f:
        json.dump(zahlen, f, ensure_ascii=False)
    print(json.dumps(res, ensure_ascii=False))


def veraltet(doc, tag):
    """Werte, die länger stehen, als die Statistik bis zur nächsten Zahl braucht: Dann hat sich wohl die Quelle geändert."""
    aus = []
    if doc.get("vpi") and tag >= date(max(map(int, doc["vpi"])) + 2, 3, 1):
        aus.append(hinweis("preise", f"Jahreswert für {max(map(int, doc['vpi'])) + 1} fehlt noch"))
    for k, tage in (("monat", 95), ("sparbuch", 140)):
        if k in doc:
            j, m = map(int, doc[k]["monat"].split("-"))
            if (tag - date(j, m, 1)).days > tage:
                aus.append(hinweis(k, f"letzter Wert ist von {MONATE[m - 1]} {j}"))
    return aus


def lies(pfad):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def plan(a):
    res = {"fehler": [], "hinweise": [], "unveraendert": 0, "ops": 0, "dateien": []}
    neu, vorher = lies(os.path.join(a.cache, "zahlen.json")) or {}, lade_export(a.alt).get("zahlen")
    alt = {k: v for k, v in ((vorher or {}).get("data") or {}).items() if k in ("vpi", "monat", "sparbuch")}
    doc = dict(alt)
    if neu.get("preise") and set(alt.get("vpi") or ()) <= set(neu["preise"]):  # nie weniger Jahre als vorher
        doc["vpi"] = neu["preise"]
    for k in ("monat", "sparbuch"):
        if neu.get(k) and (k not in alt or neu[k]["monat"] >= alt[k]["monat"]):
            doc[k] = neu[k]
    if not doc:
        res["fehler"].append("keine Daten")
    elif doc == alt:
        res["unveraendert"] = 1
    else:
        op = {"op": "set", "path": "inflation/zahlen", "data": {**doc, "aktualisiert": datetime.now(TZ).isoformat(timespec="seconds")}, "vorhanden": bool(vorher)}
        if vorher and vorher.get("version"):
            op["ifVersion"] = vorher["version"]
        res["ops"] = 1
        if a.ops_dir:
            res["dateien"] = dateien([op], a.ops_dir)
    res["hinweise"] = veraltet(doc, date.fromisoformat(a.heute) if a.heute else heute())
    print(json.dumps(res, ensure_ascii=False, indent=1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("holen").add_argument("--cache", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--cache", required=True)
    for o in ("--ops-dir", "--alt", "--heute"):
        p.add_argument(o)
    a = ap.parse_args()
    {"holen": holen, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
