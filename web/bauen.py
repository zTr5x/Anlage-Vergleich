#!/usr/bin/env python3
"""Baut die öffentliche Seite (Ordner für Cloudflare Pages) aus den Seitendateien und dem Datenstand.

  python3 -I bauen.py --stand STAND --aus PUBLIC

- kopiert index.html, die Seitenskripte, logos/ und karte/ und die Dateien der öffentlichen Seite aus web/
- baut index.html um: data-ort="web" am <html>, web/daten.js statt der Claude-Datenbank (Marke <!--web:kopf-->),
  die eigene Schrift statt Google Fonts (zwischen <!--web:schrift--> und <!--/web:schrift-->), ohne claude-daten.js
  (zwischen <!--claude:daten--> und <!--/claude:daten-->)
- schreibt die Daten nach PUBLIC/daten/: je Sammlung ein Bündel <sammlung>.json ({"docs": [{"id", "data"}]})
  und je Dokument <sammlung>/<id>.json; Kursverläufe (kurse, fondsinfo, emkurse, krkurse) nur einzeln
- schreibt version.json: wann gebaut wurde (daran merkt eine offene Seite, dass es Neues gibt) und wann die Daten
  zuletzt geholt wurden (steht unten auf der Seite)
- hängt an die Adressen der Skripte und CSS-Dateien eine Version (?v=…): Cloudflare lässt Browser sie bis zu vier Stunden
  behalten, die Seite selbst nicht, und nach einem Update passte sonst beides nicht zusammen
- schreibt _headers mit den Prüfsummen der eingebetteten Skripte (Content-Security-Policy ohne 'unsafe-inline')

Nur Standardbibliothek.
"""
import argparse
import base64
import hashlib
import json
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

REPO = Path(__file__).resolve().parents[1]
SEITE = ["index.html", "aa.js", "aktien.js", "anleihen.js", "bauspar.js", "bauspar-rechnen.js", "darlehen.js", "edelmetall.js",
         "festgeld.js", "firmen.js", "flug.js", "fonds.js", "inflation.js", "krypto.js", "rahmen.js", "rente-rechnen.js", "rente.js",
         "start.js", "steuer.js", "vergleich.js", "versicherung-rechnen.js", "versicherung-steuer.js", "versicherung-teile.js", "versicherung.js",
         "vorsorge-rechnen.js", "vorsorge.js", "wahlfeld.js"]
ORDNER = ("logos", "karte")
# Dateien der öffentlichen Seite: (Pfad unter web/, Pfad in PUBLIC)
WEB = [("robots.txt", "robots.txt"), ("daten.js", "daten.js"), ("404.html", "404.html"),
       ("impressum.html", "impressum.html"), ("datenschutz.html", "datenschutz.html"), ("recht.js", "recht.js"),
       ("schrift/InterVariable.woff2", "schrift/InterVariable.woff2"), ("schrift/inter.css", "schrift/inter.css"),
       ("schrift/OFL.txt", "schrift/OFL.txt"),
       ("admin/index.html", "admin/index.html"), ("admin/admin.js", "admin/admin.js"), ("admin/admin.css", "admin/admin.css")]
SAMMLUNGEN = ("angebote", "meta", "news", "log", "fonds", "fondsinfo", "kurse", "aktienanleihen", "bauspar",
              "maerkte", "edelmetalle", "emkurse", "krypto", "krkurse", "festgeld", "darlehen", "vorsorge", "versicherung", "inflation")
NUR_EINZELN = {"kurse", "fondsinfo", "emkurse", "krkurse"}
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$")
INLINE = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)
ADRESSE = re.compile(r'(<(?:script|link)\b[^>]*\b(?:src|href)=")([^"?#:]+\.(?:js|css))(?=")')
TZ = ZoneInfo("Europe/Berlin")


class BauFehler(Exception):
    """Der Bau ist nicht möglich (Marke fehlt, Ziel ungeeignet, Datei fehlt oder ist kaputt)."""


def umbauen(html: str) -> str:
    """index.html für die öffentliche Seite: data-ort, Daten-Anschluss, eigene Schrift."""
    for alt, neu in (('<html lang="de">', '<html lang="de" data-ort="web">'),
                     ("<!--web:kopf-->", '<script src="/daten.js"></script>')):
        if html.count(alt) != 1:
            raise BauFehler(f"index.html: {alt} fehlt oder steht mehrfach da")
        html = html.replace(alt, neu)
    auf, zu = "<!--web:schrift-->", "<!--/web:schrift-->"
    a, b = html.find(auf), html.find(zu)
    if html.count(auf) != 1 or html.count(zu) != 1 or b < a:
        raise BauFehler("index.html: Marken für die Schrift fehlen")
    html = html[:a] + '<link rel="stylesheet" href="/schrift/inter.css">' + html[b + len(zu):]
    if "fonts.googleapis" in html or "fonts.gstatic" in html:
        raise BauFehler("index.html lädt noch Google Fonts")
    html, n = re.subn(r"<!--claude:daten-->.*?<!--/claude:daten-->\n?", "", html, flags=re.S)
    if n != 1 or "claude:daten" in html:
        raise BauFehler("index.html: Marken für die Daten-Dateien der Claude-Version fehlen")
    return html


def skript_hashes(html: str) -> list:
    return ["'sha256-" + base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() + "'"
            for s in INLINE.findall(html)]


def _kurz(*dateien: Path) -> str:
    summe = hashlib.sha256()
    for p in dateien:
        summe.update(p.read_bytes())
    return summe.hexdigest()[:10]


def versionieren(aus: Path) -> None:
    """Version an jede Adresse eines Skripts oder einer CSS-Datei; die der nachgeladenen Logo-Pakete (firmen.js) ans <html>."""
    for seite in aus.rglob("*.html"):
        def mit(m):
            datei = aus / m[2].lstrip("/") if m[2].startswith("/") else seite.parent / m[2]
            if not datei.is_file():
                raise BauFehler(f"{seite.name}: {m[2]} fehlt")
            return f"{m[1]}{m[2]}?v={_kurz(datei)}"
        html = ADRESSE.sub(mit, seite.read_text(encoding="utf-8"))
        if seite == aus / "index.html":
            html = html.replace(' data-ort="web">', f' data-ort="web" data-logos="{_kurz(*sorted((aus / "logos").glob("*.css")))}">', 1)
        seite.write_text(html, encoding="utf-8")


def _json(pfad: Path, daten) -> None:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps(daten, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _ziel_pruefen(aus: Path, quelle: Path) -> Path:
    aus = Path(aus).resolve()
    q = Path(quelle).resolve()
    if aus in (q, REPO) or q.is_relative_to(aus) or REPO.is_relative_to(aus) or (aus / ".git").exists():
        raise BauFehler(f"ungeeignetes Ziel: {aus}")
    return aus


def daten_schreiben(stand: Path, aus: Path) -> dict:
    anzahl = {}
    for s in SAMMLUNGEN:
        ordner = Path(stand) / s
        if not ordner.is_dir():
            continue
        docs = []
        for p in sorted(ordner.glob("*.json"), key=lambda p: p.stem):
            if not ID.match(p.stem):
                continue
            try:
                d = json.loads(p.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as e:
                raise BauFehler(f"Datenstand kaputt: {s}/{p.name}: {e}") from None
            if not isinstance(d, dict):
                raise BauFehler(f"Datenstand kaputt: {s}/{p.name} ist kein Objekt")
            _json(aus / "daten" / s / p.name, d)
            docs.append({"id": p.stem, "data": d})
        if s not in NUR_EINZELN:
            _json(aus / "daten" / f"{s}.json", {"docs": docs})
        anzahl[s] = len(docs)
    return anzahl


def baue(stand: Path, aus: Path, quelle: Path = REPO) -> dict:
    quelle = Path(quelle)
    aus = _ziel_pruefen(aus, quelle)
    try:
        html = umbauen((quelle / "index.html").read_text(encoding="utf-8"))
        vorlage = (quelle / "web" / "_headers").read_text(encoding="utf-8")
    except OSError as e:
        raise BauFehler(str(e)) from None
    for name in SEITE[1:]:
        if not (quelle / name).is_file():
            raise BauFehler(f"Seitendatei fehlt: {name}")
    for von, _ in WEB:
        if not (quelle / "web" / von).is_file():
            raise BauFehler(f"Datei der öffentlichen Seite fehlt: web/{von}")
    if aus.exists():
        shutil.rmtree(aus)
    aus.mkdir(parents=True)
    (aus / "index.html").write_text(html, encoding="utf-8")
    for name in SEITE[1:]:
        shutil.copy2(quelle / name, aus / name)
    for d in ORDNER:
        shutil.copytree(quelle / d, aus / d)
    for von, nach in WEB:
        (aus / nach).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(quelle / "web" / von, aus / nach)
    versionieren(aus)
    anzahl = daten_schreiben(stand, aus)
    bericht, geholt = Path(stand) / "bericht.json", None
    if bericht.is_file():
        (aus / "admin").mkdir(exist_ok=True)
        shutil.copy2(bericht, aus / "admin" / "bericht.json")
        try:
            geholt = json.loads(bericht.read_text(encoding="utf-8")).get("lauf")
        except (json.JSONDecodeError, AttributeError):
            pass
    _json(aus / "version.json", {"gebaut": datetime.now(TZ).isoformat(timespec="seconds"), "daten": geholt})
    hashes = skript_hashes(html)
    (aus / "_headers").write_text(vorlage.replace("{SKRIPT_HASHES}", " ".join(hashes)), encoding="utf-8")
    return {"sammlungen": anzahl, "skripte": len(hashes),
            "dateien": sum(1 for p in aus.rglob("*") if p.is_file())}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Öffentliche Seite bauen")
    ap.add_argument("--stand", required=True)
    ap.add_argument("--aus", required=True)
    a = ap.parse_args(argv)
    try:
        print(json.dumps(baue(Path(a.stand), Path(a.aus)), ensure_ascii=False))
    except BauFehler as e:
        print(json.dumps({"fehler": str(e)}, ensure_ascii=False))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
