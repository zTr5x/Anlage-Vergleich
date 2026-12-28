#!/usr/bin/env python3
"""Baut die Daten-Dateien der Claude-Version aus dem Datenstand der öffentlichen Website.

  python3 -I claude_daten.py --stand STAND --aus DATEN

Die Claude-Version liest Fonds, Kurse, Anleihen, Gold, Krypto, Festgeld und Co. aus dem Ordner daten/ neben der Seite
(claude-daten.js), nicht aus ihrer Datenbank. Zum Aktualisieren: stand/ vom Zweig „seite“ holen, dieses Skript laufen
lassen und die Dateien mit der Seite im Artifact speichern. Tagesgeld (angebote, log, news, meta) steht weiter in der
Datenbank des Artifacts, weil „Jetzt prüfen“ dort hineinschreibt.

DATEN wird ganz neu geschrieben. Es darf nur JSON-Dateien von einem früheren Lauf enthalten, sonst bricht das Skript ab.
Ist der Datenstand unvollständig, entsteht nichts. Nur Standardbibliothek.
"""
import argparse
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
# Aufteilung der Sammlungen: steht nur einmal, in claude-daten.js
TEILE = json.loads(re.search(r"^  const TEILE = (\{.*\});$", (REPO / "claude-daten.js").read_text(encoding="utf-8"), re.M).group(1))
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,149}")


class DatenFehler(Exception):
    """Der Bau ist nicht möglich (Datenstand unvollständig oder kaputt, Ziel ungeeignet)."""


def fach(sammlung: str, id_: str) -> str:
    """Name der Datei (ohne Endung), in der ein Dokument liegt; rechnet wie fach() in claude-daten.js."""
    n = TEILE[sammlung]
    if n == 0:
        return sammlung
    if n == "id":
        return f"{sammlung}-{id_}"
    h = 0
    for z in id_:
        h = (h * 31 + ord(z)) % 65521
    return f"{sammlung}-{h % n:02d}"


def sammle(stand: Path) -> dict:
    """Dateiname → Dokumente, für alle Sammlungen aus TEILE."""
    dateien = {}
    for s, n in TEILE.items():
        if n != "id":
            dateien.update({f"{s}-{i:02d}": [] for i in range(n)} if n else {s: []})
        pfade = sorted((Path(stand) / s).glob("*.json"), key=lambda p: p.stem)
        if not pfade:
            raise DatenFehler(f"Datenstand unvollständig: {s} fehlt oder ist leer")
        for p in pfade:
            if not ID.fullmatch(p.stem):
                raise DatenFehler(f"ungültige Kennung: {s}/{p.name}")
            try:
                d = json.loads(p.read_text(encoding="utf-8"))
            except (OSError, ValueError) as e:
                raise DatenFehler(f"Datenstand kaputt: {s}/{p.name}: {e}") from None
            if not isinstance(d, dict):
                raise DatenFehler(f"Datenstand kaputt: {s}/{p.name} ist kein Objekt")
            dateien.setdefault(fach(s, p.stem), []).append({"id": p.stem, "data": d})
    return dateien


def letzter_lauf(stand: Path):
    """Zeit des letzten Laufs aus bericht.json; None, wenn sie fehlt."""
    try:
        lauf = json.loads((Path(stand) / "bericht.json").read_text(encoding="utf-8")).get("lauf")
    except (OSError, ValueError, AttributeError):
        return None
    return lauf if isinstance(lauf, str) else None


def baue(stand: Path, aus: Path) -> dict:
    """Schreibt die Dateien und gibt Dateiname → Größe in Byte zurück."""
    aus = Path(aus)
    dateien = sammle(stand)
    if aus.exists():
        fremd = [p.name for p in aus.iterdir() if not p.is_file() or p.suffix != ".json"]
        if fremd:
            raise DatenFehler(f"{aus} enthält Fremdes: {', '.join(sorted(fremd)[:5])}")
        for p in aus.iterdir():
            p.unlink()
    aus.mkdir(parents=True, exist_ok=True)
    groesse = {}
    for name, inhalt in [*((n, {"docs": d}) for n, d in dateien.items()), ("stand", {"daten": letzter_lauf(stand)})]:
        roh = json.dumps(inhalt, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        (aus / f"{name}.json").write_bytes(roh)
        groesse[name] = len(roh)
    return groesse


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--stand", required=True, type=Path)
    p.add_argument("--aus", required=True, type=Path)
    a = p.parse_args()
    try:
        g = baue(a.stand, a.aus)
    except DatenFehler as e:
        print(f"FEHLER: {e}", file=sys.stderr)
        return 1
    gross = max(g, key=g.get)
    print(f"{len(g)} Dateien, {sum(g.values()) / 1048576:.1f} MB, größte {gross}.json mit {g[gross] / 1024:.0f} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
