#!/usr/bin/env python3
"""Aktualisierung des Bauspar-Vergleichs (Datenbank des Artifacts "Anlage-Vergleich").

Quelle sind die Tarifübersichten des Verbands der Privaten Bausparkassen (PDF auf bausparkassen.de):
die Gesamtübersicht "Bauspartarife_JJJJ.pdf" und einzelne Tarifblätter (z. B. BHW, Wüstenrot).
Alle PDFs sind auf der Tarifseite des Verbands verlinkt (TARIFSEITE unten).
Die Tabellen in diesen PDFs sind zu unregelmäßig für ein automatisches Auslesen. Deshalb prüft
dieses Werkzeug nur, ob sich ein PDF geändert hat oder ein neues dazugekommen ist; geänderte Werte
werden dann von Hand in eine Tarifdatei übertragen (Felder siehe unten) und mit "plan" in die
Datenbank geschrieben.

Die feste Tarifdatei des Repos ist bauspar-tarife.json: {"quellen": [...], "bekannt": {url: sha256}, "tarife": [...]}.
Ihre Prüfsummen sagen, aus welchem Stand der PDFs die Werte stammen. Nach einer Änderung also die Werte UND die neue
Prüfsumme eintragen (neue PDFs, die keine Quelle sind, unter "bekannt"); dann übernimmt der nächste Lauf den Stand.

Exporte (EXPORT): Datei von db_get/db_list mit as_file (JSONL mit id, data, version) oder ein Ordner
mit einer JSON-Datei je Dokument. Für META genügt der Export der ganzen Sammlung meta.

Aufrufe:
  python3 -I update_bauspar.py pruefen --tarife TARIFE --meta META [--ordner DIR]
        TARIFE: Tarifdatei oder Export der Sammlung bauspar; META: Export von meta/bauspar.
        Lädt die Quellen der Daten und alle PDFs der Tarifseite, vergleicht die Prüfsummen mit
        meta/bauspar und legt für geänderte und neue PDFs DIR/NAME.txt an (pdftotext -layout).
        Ausgabe: JSON mit "geaendert" und "neu" (je name/url/datum/text), "weg" (Quellen, die nicht
        mehr verlinkt sind), "fehler", sowie "quellen" und "bekannt" für "plan".
  python3 -I update_bauspar.py tarife --export EXPORT [--meta META] > TARIFE.json
        schreibt den gespeicherten Stand als bearbeitbare Tarifdatei ({"quellen": [...], "tarife": [...]}).
  python3 -I update_bauspar.py plan --tarife TARIFE --ops-dir OPS [--alt EXPORT] [--meta META] [--quellen Q.json]
        baut die Dokumente bauspar/ID und meta/bauspar und schreibt nur, was sich geändert hat.
        --alt: Export der Sammlung bauspar (Vergleich und Versionen); --meta: Export von meta/bauspar;
        Q.json: Ausgabe von "pruefen" (setzt Prüfsummen und Datum der Quellen in meta/bauspar).
        Ausgabe: JSON mit "dateien" (Listen zu je höchstens 50 Operationen für db_write_files, mit
        "vorhanden" und, wenn bekannt, "ifVersion") und "entfernen" (Tarife, die es in TARIFE nicht
        mehr gibt).

Felder eines Tarifs (Einheiten wie in den Tarifübersichten):
  id, kasse, tarif, art (darlehen | sparen | energie | sofort | riester)
  ag   Abschlussgebühr in % der Bausparsumme; vp Variantenpreis in %; gebuehr Kontoentgelt in € pro Jahr
  spar Regelsparbeitrag in ‰ der Bausparsumme pro Monat; gz Guthabenzins in %; gzPlus Zinsbonus in %
  mg   Mindestsparguthaben in % der Bausparsumme (null: keines, Zuteilung nur nach Bewertungszahl)
  msz  Mindestsparzeit in Monaten; k Saldensumme für die Zielbewertungszahl in Bausparsummen-Monaten
       (Summe der Monatsguthaben / Bausparsumme; null: nicht veröffentlicht)
  sz   Sollzins des Darlehens in %; eff [von, bis] effektiver Jahreszins in %; agio Darlehensgebühr in %
  ztb  Zins- und Tilgungsbeitrag in ‰ der Bausparsumme pro Monat, oder ztbDarl in % des Darlehens
  minBS, maxBS, tilg (Tilgungsdauer laut Tarifblatt in Monaten), zutRegel, zutSofort (Monate laut Tarifblatt)
  bonus, info, ztbText, szText, gzText: Texte; stand: "JJJJ-MM", wenn älter als die Übersicht
  bis: letzter Tag für neue Verträge (JJJJ-MM-TT, danach zeigt die Seite den Tarif nicht mehr)
  riester: Name der Riester-Variante, riesterBis: letzter Tag dafür (danach fällt nur dieser Hinweis weg)

meta/bauspar: quellen (Quellen der Daten, die erste ist die Gesamtübersicht: ihr Datum zeigt die Seite
als Tarifstand), bekannt ({url: sha256} aller PDFs der Tarifseite), anzahl, kassen, geprueft (JJJJ-MM-TT).

Nur Standardbibliothek; Abrufe laufen über curl.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import date, datetime
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Berlin")
UA = "Mozilla/5.0 (compatible; Anlage-Vergleich/1.0)"
TARIFSEITE = "https://www.bausparkassen.de/service/bauspartarife/"
PDF_LINK = re.compile(r'href="(https://www\.bausparkassen\.de/wp-content/uploads/[A-Za-z0-9_./-]+\.pdf)"', re.I)
ARTEN = {"darlehen", "sparen", "energie", "sofort", "riester"}
ZAHLEN = ("ag", "vp", "gebuehr", "spar", "gz", "gzPlus", "mg", "msz", "k", "sz", "agio", "ztb", "ztbDarl",
          "minBS", "maxBS", "tilg", "zutRegel", "zutSofort")
TEXTE = ("bonus", "info", "ztbText", "szText", "gzText", "stand", "riester")
TAGE = ("bis", "riesterBis")


def lade_docs(pfad):
    """Gespeicherter Stand -> {id: (data, version)}. Liest einen Ordner mit einer JSON-Datei je Dokument
    (Version unbekannt: None, außer die Datei enthält id, data und version) sowie Dateien von
    db_get/db_list (JSON, JSON-Liste oder JSONL mit id, data, version)."""
    docs = {}
    if not pfad or not os.path.exists(pfad):
        return docs
    if os.path.isdir(pfad):
        for fn in sorted(os.listdir(pfad)):
            if not fn.endswith(".json"):
                continue
            try:
                with open(os.path.join(pfad, fn), encoding="utf-8") as f:
                    d = json.load(f)
            except (OSError, json.JSONDecodeError):
                continue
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


def meta_lesen(pfad):
    """meta/bauspar aus einem Export (auch der ganzen Sammlung meta) -> (data, version); ({}, None) ohne."""
    docs = lade_docs(pfad)
    if "bauspar" in docs:
        return docs["bauspar"]
    if pfad and os.path.isfile(pfad):
        try:
            with open(pfad, encoding="utf-8") as f:
                d = json.load(f)
            if isinstance(d, dict) and isinstance(d.get("quellen"), list):
                return d, None
        except (OSError, json.JSONDecodeError):
            pass
    return {}, None


def lade_tarife(pfad):
    """Tarifdatei ({"tarife": [...], "quellen": [...]}) oder Export der Sammlung bauspar -> (tarife, quellen)."""
    if os.path.isfile(pfad):
        with open(pfad, encoding="utf-8") as f:
            text = f.read()
        try:
            d = json.loads(text)
        except json.JSONDecodeError:
            d = None
        if isinstance(d, dict) and isinstance(d.get("tarife"), list):
            return d["tarife"], d.get("quellen") or []
    tarife = []
    for i, (data, _) in sorted(lade_docs(pfad).items()):
        t = {k: v for k, v in data.items() if k != "aktualisiert"}
        t.setdefault("id", i)
        tarife.append(t)
    return tarife, []


def datei_bekannt(pfad):
    """Prüfsummen aus einer Tarifdatei: "bekannt" und die der Quellen -> {url: sha256}; {} bei einem Export."""
    if not os.path.isfile(pfad):
        return {}
    with open(pfad, encoding="utf-8") as f:
        try:
            d = json.load(f)
        except json.JSONDecodeError:
            return {}
    if not isinstance(d, dict) or not isinstance(d.get("tarife"), list):
        return {}
    out = {u: h for u, h in (d.get("bekannt") or {}).items() if isinstance(h, str)}
    for q in d.get("quellen") or []:
        if isinstance(q, dict) and q.get("url") and q.get("sha256"):
            out[q["url"]] = q["sha256"]
    return out


def pruefe_tarif(t):
    """Gibt einen bereinigten Tarif zurück oder wirft ValueError."""
    if not isinstance(t, dict):
        raise ValueError("kein Objekt")
    tid = str(t.get("id") or "")
    if not re.fullmatch(r"[a-z0-9-]{2,40}", tid):
        raise ValueError(f"ungültige id {tid!r}")
    for k in ("kasse", "tarif"):
        if not isinstance(t.get(k), str) or not t[k].strip():
            raise ValueError(f"{tid}: {k} fehlt")
    if t.get("art") not in ARTEN:
        raise ValueError(f"{tid}: art {t.get('art')!r}")
    out = {"id": tid, "kasse": t["kasse"].strip(), "tarif": t["tarif"].strip(), "art": t["art"]}
    for k in ZAHLEN:
        v = t.get(k)
        if v is None:
            if k in ("mg", "k", "sz"):
                out[k] = None
            continue
        if not isinstance(v, (int, float)) or isinstance(v, bool) or v < 0:
            raise ValueError(f"{tid}: {k} = {v!r}")
        out[k] = v
    for k in ("ag", "spar", "gz"):
        if k not in out:
            raise ValueError(f"{tid}: {k} fehlt")
    if out.get("sz") is not None and not 0 < out["sz"] < 15:
        raise ValueError(f"{tid}: Sollzins {out['sz']}")
    if out.get("mg") is not None and not 10 <= out["mg"] <= 80:
        raise ValueError(f"{tid}: Mindestsparguthaben {out['mg']}")
    if "ztb" not in out and "ztbDarl" not in out:
        raise ValueError(f"{tid}: ztb oder ztbDarl fehlt")
    e = t.get("eff")
    if e is not None:
        if not (isinstance(e, list) and len(e) == 2 and all(isinstance(x, (int, float)) for x in e) and 0 < e[0] <= e[1] < 15):
            raise ValueError(f"{tid}: eff {e!r}")
        out["eff"] = e
    else:
        out["eff"] = None
    for k in TEXTE:
        v = t.get(k)
        if isinstance(v, str) and v.strip():
            out[k] = v.strip()[:400]
    for k in TAGE:
        v = t.get(k)
        if v is None:
            continue
        try:
            if date.fromisoformat(v).isoformat() != v:
                raise ValueError
        except (TypeError, ValueError):
            raise ValueError(f"{tid}: {k} = {v!r} (JJJJ-MM-TT)") from None
        out[k] = v
    return out


def holen(url, ziel):
    r = subprocess.run(["curl", "-sSL", "--fail", "--max-time", "60", "-A", UA, "-o", ziel, url],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError((r.stderr or "").strip()[-300:] or f"curl {r.returncode}")


def pdf_datum(pfad):
    """Änderungsdatum des PDFs als JJJJ-MM-TT (sonst Erstellungsdatum, sonst None)."""
    try:
        r = subprocess.run(["pdfinfo", "-isodates", pfad], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return None
    werte = {}
    for zeile in r.stdout.splitlines():
        k, _, v = zeile.partition(":")
        werte[k.strip()] = v.strip()
    for k in ("ModDate", "CreationDate"):
        m = re.match(r"\d{4}-\d\d-\d\d", werte.get(k, ""))
        if m:
            return m.group(0)
    return None


def seite_links():
    """PDF-Links der Tarifseite des Verbands, in der Reihenfolge der Seite."""
    with tempfile.TemporaryDirectory() as tmp:
        ziel = os.path.join(tmp, "seite.html")
        holen(TARIFSEITE, ziel)
        with open(ziel, encoding="utf-8", errors="replace") as f:
            html = f.read()
    links = []
    for u in PDF_LINK.findall(html):
        if u not in links:
            links.append(u)
    return links


def pdf_holen(url, ordner, fehler):
    """Lädt ein PDF -> (datei, sha256, datum, bytes) oder None (der Grund steht dann in fehler)."""
    datei = os.path.join(ordner, re.sub(r"[^A-Za-z0-9_.-]", "_", os.path.basename(url)) or "quelle.pdf")
    try:
        holen(url, datei)
    except RuntimeError as e:
        fehler.append({"url": url, "fehler": str(e)})
        return None
    with open(datei, "rb") as f:
        inhalt = f.read()
    if not inhalt.startswith(b"%PDF"):
        fehler.append({"url": url, "fehler": "kein PDF"})
        return None
    return datei, hashlib.sha256(inhalt).hexdigest(), pdf_datum(datei), len(inhalt)


def als_text(datei):
    txt = datei[:-4] + ".txt"
    subprocess.run(["pdftotext", "-layout", datei, txt], capture_output=True)
    return txt if os.path.exists(txt) else None


def pruefen(a):
    _, quellen = lade_tarife(a.tarife)
    meta, _ = meta_lesen(a.meta)
    # Quellen der Daten: aus der Tarifdatei, dazu (bei einem Export der Sammlung nur) die aus meta/bauspar
    urls = {}
    for q in list(quellen) + list(meta.get("quellen") or []):
        if isinstance(q, dict) and isinstance(q.get("url"), str) and q["url"] not in urls:
            urls[q["url"]] = q
    # Prüfsummen vom letzten Lauf
    bekannt_alt = meta.get("bekannt") if isinstance(meta.get("bekannt"), dict) else None
    alt = {u: h for u, h in (bekannt_alt or {}).items() if isinstance(h, str)}
    for q in meta.get("quellen") or []:
        if isinstance(q, dict) and q.get("url") and q.get("sha256"):
            alt[q["url"]] = q["sha256"]
    # die Tarifdatei zählt mehr: Ihre Prüfsummen gehören zu ihren Werten
    datei = datei_bekannt(a.tarife)
    alt.update(datei)
    if bekannt_alt is None and datei:
        bekannt_alt = datei
    ordner = os.path.abspath(a.ordner or tempfile.mkdtemp(prefix="bauspar-"))
    os.makedirs(ordner, exist_ok=True)
    res = {"ordner": ordner, "seite": TARIFSEITE, "geaendert": [], "neu": [], "weg": [], "fehler": [],
           "quellen": [], "bekannt": {}}
    try:
        links = seite_links()
        if not links:
            res["fehler"].append({"url": TARIFSEITE, "fehler": "keine PDF-Links gefunden"})
    except RuntimeError as e:
        links = []
        res["fehler"].append({"url": TARIFSEITE, "fehler": str(e)})
    bekannt = dict(alt)
    for url in list(urls) + [u for u in links if u not in urls]:
        if not url.startswith("https://www.bausparkassen.de/"):
            res["fehler"].append({"url": url, "fehler": "nur PDFs von www.bausparkassen.de"})
            continue
        r = pdf_holen(url, ordner, res["fehler"])
        if not r:
            continue
        datei, h, datum, n = r
        bekannt[url] = h
        name = (urls.get(url) or {}).get("name") or os.path.basename(url)
        eintrag = {"name": name, "url": url, "sha256": h, "datum": datum}
        if url in urls:
            res["quellen"].append({**eintrag, "datum": datum or urls[url].get("datum"), "bytes": n})
        if url not in alt:
            # ohne Liste vom letzten Lauf sind die PDFs der Seite der Ausgangsstand, nicht "neu"
            if bekannt_alt is not None:
                res["neu"].append({**eintrag, "text": als_text(datei)})
            elif url in urls:
                res["geaendert"].append({**eintrag, "text": als_text(datei)})
        elif alt[url] != h:
            res["geaendert"].append({**eintrag, "text": als_text(datei)})
    if links:
        # nicht mehr verlinkte PDFs vergessen; Quellen der Daten bleiben und stehen dann in "weg"
        for u in list(bekannt):
            if u not in links and u not in urls:
                del bekannt[u]
        res["weg"] = [u for u in urls if u not in links]
    res["bekannt"] = bekannt
    print(json.dumps(res, ensure_ascii=False, indent=1))


def tarife(a):
    roh, quellen = lade_tarife(a.export)
    if not roh:
        sys.exit("keine Tarife im Export")
    if not quellen:
        meta, _ = meta_lesen(a.meta)
        quellen = [{k: q.get(k) for k in ("name", "url", "sha256", "datum") if q.get(k)}
                   for q in meta.get("quellen") or [] if isinstance(q, dict)]
    roh.sort(key=lambda t: (str(t.get("kasse")), str(t.get("id"))))
    meta, _ = meta_lesen(a.meta)
    bekannt = meta.get("bekannt") if isinstance(meta.get("bekannt"), dict) else {}
    print(json.dumps({"quellen": quellen, "bekannt": bekannt, "tarife": roh}, ensure_ascii=False, indent=1))


def quellen_mischen(basis, pruef):
    """Quellen der Daten mit Prüfsumme und Datum aus der Ausgabe von "pruefen"."""
    info = {}
    for q in (pruef.get("quellen") or []) + (pruef.get("geaendert") or []) + (pruef.get("neu") or []):
        if isinstance(q, dict) and q.get("url"):
            info.setdefault(q["url"], {}).update({k: q[k] for k in ("sha256", "datum") if q.get(k)})
    bek = pruef.get("bekannt") if isinstance(pruef.get("bekannt"), dict) else {}
    out = []
    for q in basis:
        if not isinstance(q, dict) or not q.get("url"):
            continue
        x = {k: q.get(k) for k in ("name", "url", "sha256", "datum") if q.get(k)}
        x.update(info.get(q["url"], {}))
        if "sha256" not in info.get(q["url"], {}) and isinstance(bek.get(q["url"]), str):
            x["sha256"] = bek[q["url"]]
        out.append(x)
    return out


def plan(a):
    roh, quellen = lade_tarife(a.tarife)
    alt = lade_docs(a.alt)
    meta_alt, meta_version = meta_lesen(a.meta)
    pruef = {}
    if a.quellen and os.path.exists(a.quellen):
        with open(a.quellen, encoding="utf-8") as f:
            pruef = json.load(f)
    jetzt = datetime.now(TZ).isoformat(timespec="seconds")
    tarife, fehler = [], []
    for t in roh:
        try:
            tarife.append(pruefe_tarif(t))
        except ValueError as e:
            fehler.append(str(e))
    if fehler or not tarife:
        print(json.dumps({"fehler": fehler or ["keine Tarife"]}, ensure_ascii=False, indent=1))
        sys.exit(1)
    ids = [t["id"] for t in tarife]
    if len(set(ids)) != len(ids):
        sys.exit("doppelte id in der Tarifdatei")
    ops = []
    for t in tarife:
        vorher, version = alt.get(t["id"], (None, None))
        if vorher is not None and {k: v for k, v in vorher.items() if k != "aktualisiert"} == t:
            continue
        ops.append({"path": f"bauspar/{t['id']}", "data": {**t, "aktualisiert": jetzt},
                    "vorhanden": vorher is not None, "version": version})
    basis = quellen or meta_alt.get("quellen") or []
    meta = {"quellen": quellen_mischen(basis, pruef), "anzahl": len(tarife),
            "kassen": len({t["kasse"] for t in tarife}), "geprueft": jetzt[:10]}
    bekannt = pruef.get("bekannt")
    if not isinstance(bekannt, dict) or not bekannt:
        bekannt = {**(meta_alt.get("bekannt") or {}), **datei_bekannt(a.tarife)}
    if bekannt:
        meta["bekannt"] = bekannt
    ops.append({"path": "meta/bauspar", "data": meta, "vorhanden": bool(meta_alt), "version": meta_version})
    ordner = os.path.abspath(a.ops_dir)
    os.makedirs(ordner, exist_ok=True)
    dateien, teil = [], []
    for n, o in enumerate(ops):
        fn = os.path.join(ordner, f"{n:04d}-{o['path'].replace('/', '_')}.json")
        with open(fn, "w", encoding="utf-8") as f:
            json.dump(o["data"], f, ensure_ascii=False, separators=(",", ":"))
        col, _, doc = o["path"].partition("/")
        if len(teil) >= 50:
            dateien.append(teil)
            teil = []
        e = {"op": "set", "collection": col, "doc_id": doc, "file_path": fn, "vorhanden": o["vorhanden"]}
        if o["version"] is not None:
            e["ifVersion"] = o["version"]
        teil.append(e)
    if teil:
        dateien.append(teil)
    entfernen = sorted(set(alt) - set(ids))
    print(json.dumps({"tarife": len(tarife), "geaendert": len(ops) - 1, "entfernen": entfernen, "dateien": dateien},
                     ensure_ascii=False, indent=1))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    a = s.add_parser("pruefen")
    a.add_argument("--tarife", required=True)
    a.add_argument("--meta")
    a.add_argument("--ordner")
    c = s.add_parser("tarife")
    c.add_argument("--export", required=True)
    c.add_argument("--meta")
    b = s.add_parser("plan")
    b.add_argument("--tarife", required=True)
    b.add_argument("--ops-dir", required=True)
    b.add_argument("--alt")
    b.add_argument("--meta")
    b.add_argument("--quellen")
    a = p.parse_args()
    {"pruefen": pruefen, "tarife": tarife, "plan": plan}[a.cmd](a)


if __name__ == "__main__":
    main()
