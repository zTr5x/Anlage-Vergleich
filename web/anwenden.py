#!/usr/bin/env python3
"""Datenstand der öffentlichen Seite: eine JSON-Datei je Dokument unter STAND/<sammlung>/<id>.json.

Die Update-Skripte (update_*.py, update_*.js) lesen diesen Ordner wie einen Export der Artifact-Datenbank
("Ordner mit einer JSON-Datei je Dokument") und geben ihre Änderungen als "dateien" aus: Listen von
Einträgen mit op (set, update, merge, delete), collection, doc_id und file_path (bei delete ohne file_path). Dieses Werkzeug wendet sie an.

Aufrufe:
  python3 -I anwenden.py dateien --stand STAND PLAN.json
        wendet alle Listen aus PLAN["dateien"] der Reihe nach an
  python3 -I anwenden.py import --stand STAND --sammlung NAME DATEI
        liest einen Export von db_list (JSONL oder JSON mit id und data) in STAND/NAME ein
  python3 -I anwenden.py kuerzen --stand STAND --sammlung NAME --behalte N
        behält nur die N neuesten Dokumente (nach data.datum, dann id)

  set     ersetzt das Dokument
  update  setzt die obersten Felder (fehlt das Dokument, wird es angelegt)
  merge   führt verschachtelte Felder zusammen (fehlt das Dokument, wird es angelegt)

Nur Standardbibliothek.
"""
import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path

ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$")
MAX_BYTES = 5 * 1024 * 1024
OPS = ("set", "update", "merge", "delete")


class Fehler(Exception):
    """Ein Eintrag lässt sich nicht anwenden (ungültige id, unbekannte op, unlesbare Datei, zu groß)."""


def _name(wert, was):
    if not isinstance(wert, str) or not ID.match(wert) or ".." in wert:
        raise Fehler(f"ungültige {was}: {wert!r}")
    return wert


def _pfad(stand: Path, sammlung, doc_id) -> Path:
    return Path(stand) / _name(sammlung, "Sammlung") / (_name(doc_id, "Dokument-id") + ".json")


def _lies(pfad: Path):
    try:
        if pfad.stat().st_size > MAX_BYTES:
            raise Fehler(f"zu groß: {pfad.name}")
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return None
    except (OSError, json.JSONDecodeError) as e:
        raise Fehler(f"nicht lesbar: {pfad.name}: {e}") from None


def _schreibe(pfad: Path, daten) -> None:
    text = json.dumps(daten, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    if len(text.encode("utf-8")) > MAX_BYTES:
        raise Fehler(f"Dokument zu groß: {pfad.name}")
    pfad.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=pfad.parent, prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.replace(tmp, pfad)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _tief(alt, neu):
    if not isinstance(alt, dict) or not isinstance(neu, dict):
        return neu
    aus = dict(alt)
    for k, v in neu.items():
        aus[k] = _tief(aus.get(k), v) if isinstance(v, dict) and isinstance(aus.get(k), dict) else v
    return aus


def _pruefe(eintrag):
    """Prüft einen Eintrag vollständig, bevor irgendetwas geschrieben wird."""
    if not isinstance(eintrag, dict):
        raise Fehler("Eintrag ist kein Objekt")
    op = eintrag.get("op")
    if op not in OPS:
        raise Fehler(f"unbekannte op: {op!r}")
    sammlung, doc_id = eintrag.get("collection"), eintrag.get("doc_id")
    if (sammlung is None or doc_id is None) and isinstance(eintrag.get("path"), str):
        teile = eintrag["path"].split("/")
        if len(teile) != 2:
            raise Fehler(f"ungültiger Pfad: {eintrag['path']!r}")
        sammlung, doc_id = teile
    _name(sammlung, "Sammlung")
    _name(doc_id, "Dokument-id")
    if op == "delete":
        return op, sammlung, doc_id, None
    datei = eintrag.get("file_path")
    if not isinstance(datei, str) or not datei:
        raise Fehler("file_path fehlt")
    daten = _lies(Path(datei))
    if not isinstance(daten, dict):
        raise Fehler(f"Inhalt ist kein Objekt: {Path(datei).name}")
    return op, sammlung, doc_id, daten


def wende_an(stand: Path, eintraege) -> int:
    """Wendet die Einträge der Reihe nach an. Ein ungültiger Eintrag bricht ab, bevor er etwas schreibt."""
    stand = Path(stand)
    geprueft = [_pruefe(e) for e in eintraege]
    for op, sammlung, doc_id, daten in geprueft:
        ziel = _pfad(stand, sammlung, doc_id)
        if op == "delete":
            ziel.unlink(missing_ok=True)
            continue
        if op == "set":
            neu = daten
        else:
            alt = _lies(ziel)
            alt = alt if isinstance(alt, dict) else {}
            neu = {**alt, **daten} if op == "update" else _tief(alt, daten)
        _schreibe(ziel, neu)
    return len(geprueft)


def _datensaetze(text: str):
    text = text.strip()
    if not text:
        return []
    try:
        v = json.loads(text)
    except json.JSONDecodeError:
        v = None
    if v is not None:
        if isinstance(v, dict):
            v = v.get("documents") or v.get("docs") or v.get("items") or [v]
        return v if isinstance(v, list) else []
    aus = []
    for zeile in text.splitlines():
        zeile = zeile.strip()
        if zeile.startswith("{"):
            try:
                aus.append(json.loads(zeile))
            except json.JSONDecodeError:
                continue
    return aus


def importiere(stand: Path, datei: Path, sammlung: str) -> int:
    """Liest einen Export (JSONL oder JSON mit id und data) in STAND/<sammlung> ein; gibt die Zahl der Dokumente zurück."""
    _name(sammlung, "Sammlung")
    n = 0
    for r in _datensaetze(Path(datei).read_text(encoding="utf-8")):
        if not isinstance(r, dict) or not isinstance(r.get("data"), dict):
            continue
        _schreibe(_pfad(stand, sammlung, r.get("id")), r["data"])
        n += 1
    return n


def kuerze(stand: Path, sammlung: str, behalte: int) -> int:
    """Behält die `behalte` neuesten Dokumente (nach data.datum, dann id); gibt die Zahl der entfernten zurück."""
    ordner = Path(stand) / _name(sammlung, "Sammlung")
    if not ordner.is_dir():
        return 0
    docs = []
    for p in ordner.glob("*.json"):
        try:
            d = _lies(p)
        except Fehler:
            d = None
        datum = d.get("datum") if isinstance(d, dict) and isinstance(d.get("datum"), str) else ""
        docs.append((datum, p.stem, p))
    docs.sort()
    weg = docs[:-behalte] if behalte > 0 else docs
    for _, _, p in weg:
        p.unlink()
    return len(weg)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Datenstand der öffentlichen Seite pflegen")
    sub = ap.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("dateien")
    d.add_argument("--stand", required=True)
    d.add_argument("plan")
    i = sub.add_parser("import")
    i.add_argument("--stand", required=True)
    i.add_argument("--sammlung", required=True)
    i.add_argument("datei")
    k = sub.add_parser("kuerzen")
    k.add_argument("--stand", required=True)
    k.add_argument("--sammlung", required=True)
    k.add_argument("--behalte", type=int, required=True)
    a = ap.parse_args(argv)
    try:
        if a.cmd == "dateien":
            plan = json.loads(Path(a.plan).read_text(encoding="utf-8"))
            listen = plan.get("dateien") or [] if isinstance(plan, dict) else []
            n = sum(wende_an(a.stand, liste) for liste in listen)
            print(json.dumps({"angewendet": n}))
        elif a.cmd == "import":
            print(json.dumps({"importiert": importiere(a.stand, a.datei, a.sammlung)}))
        else:
            print(json.dumps({"entfernt": kuerze(a.stand, a.sammlung, a.behalte)}))
    except Fehler as e:
        print(json.dumps({"fehler": str(e)}, ensure_ascii=False))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
