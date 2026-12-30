#!/usr/bin/env python3
"""Aktualisierung der öffentlichen Seite: alle zwei Stunden, jeweils nur das, was neu sein kann (läuft in GitHub Actions).

Aufrufe:
  python3 -I web/nacht.py holen --stand STAND --arbeit ARBEIT [--teile alle|a,b] [--skripte DIR]
                                [--jetzt ISO] [--zeitlimit SEK]
        Führt die Update-Skripte Teil für Teil aus (tagesgeld, festgeld_darlehen, maerkte, edelmetalle,
        krypto, aktienanleihen, fonds, bauspar, vorsorge, versicherung, inflation), wendet ihre "dateien" auf STAND an
        (web/anwenden.py), kürzt log und news auf die 300 neuesten Dokumente und schreibt STAND/bericht.json. Druckt eine kurze
        Zusammenfassung (Markdown). Ein Teil, der scheitert, ändert nichts; die anderen laufen weiter.
        Jeder Befehl darf 15 Minuten laufen (Fonds holen 25); --zeitlimit ersetzt beide Werte. Exit 0.
        Bei jedem Lauf: Zinsen, Preise von Kryptowährungen und Edelmetallen, neue Fonds und die Fondskurse, die neu
        sein können (das entscheidet update_fonds.py). Seltener:
        - Aktien, Anleihen und Aktienanleihen nur, wenn es seit ihrem gespeicherten Stand Börsenhandel gab,
        - die Tagesgeld-Angebote, die nicht in der Vergleichsliste stehen, einmal am Tag (für jedes eine eigene Seite),
        - Hausbanken beim Festgeld einmal in der Woche (das entscheidet update_biallo.py),
        - Bausparen sonntags, wenn meta/bauspar.geprueft älter als 7 Tage ist oder wenn bauspar-tarife.json (neben den
          Skripten) andere Tarife enthält als der Datenstand; höchstens ein Versuch am Tag, nur eine geänderte
          Tarifdatei gilt sofort,
        - Altersvorsorge und Versicherungen einmal am Tag oder wenn sich vorsorge-fest.json bzw. versicherung-fest.json
          (neben den Skripten) geändert hat; kam beim Abruf nichts an, versucht es der nächste Lauf wieder,
        - die Zahlen für den Inflationsrechner einmal am Tag, bei einem Fehler wieder beim nächsten Lauf.
        Was dafür von Lauf zu Lauf zu merken ist, steht im Bericht beim jeweiligen Teil unter "merk".
  python3 -I web/nacht.py pruefe --stand STAND [--jetzt ISO]
        Exit 1 mit einer Zeile je Problem: Daten älter als erlaubt, letzter Erfolg eines Teils älter als
        48 Stunden (Aktienanleihen 4 Tage, Bausparen 8 Tage, Inflationsrechner 14 Tage). Sonst Exit 0.

Ein Teil gilt als gelungen, wenn jeder Befehl mit 0 endet, seine Ausgabe (letzte Zeilen) JSON ist, kein Abruf
"nichts geholt" meldet (Liste "ok" leer bzw. anzahl.ok 0 bei Fehlern), der Plan nicht Fehler ohne Dateien
meldet und das Anwenden klappt. Fehler der Skripte werden zu Warnungen (die ersten 5).

Nur Standardbibliothek.
"""
import argparse
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
import traceback
from datetime import datetime, time as dtime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import anwenden  # noqa: E402

try:
    from zoneinfo import ZoneInfo
    BERLIN = ZoneInfo("Europe/Berlin")
except Exception:  # noqa: BLE001 – ohne Zeitzonendaten gilt Winterzeit
    BERLIN = timezone(timedelta(hours=1))

REPO = Path(__file__).resolve().parents[1]
TEILE = ["tagesgeld", "festgeld_darlehen", "maerkte", "edelmetalle", "krypto", "aktienanleihen", "fonds", "bauspar", "vorsorge", "versicherung", "inflation"]
NAMEN = {"tagesgeld": "Tagesgeld", "festgeld_darlehen": "Festgeld und Darlehen", "maerkte": "Aktien und Anleihen",
         "edelmetalle": "Edelmetalle", "krypto": "Kryptowährungen", "aktienanleihen": "Aktienanleihen", "fonds": "Fonds",
         "bauspar": "Bausparen", "vorsorge": "Altersvorsorge", "versicherung": "Versicherungen", "inflation": "Inflationsrechner"}
HINWEISE = ("tagesgeld", "bauspar", "vorsorge", "versicherung", "inflation")
# Zwei Vergleiche derselben Seite, beide mit einer Datei von Hand neben den Skripten (<Teil>-fest.json): die Adressen für Hinweise
VERGLEICHE = {"vorsorge": "https://www.finanzfluss.de/vergleich/altersvorsorgedepot/",
              "versicherung": "https://www.finanzfluss.de/vergleich/etf-rentenversicherung/"}
ZEIT, ZEIT_FONDS_HOLEN = 15 * 60, 25 * 60
BEHALTE = 300
WARNUNGEN = 5
BAUSPAR_TAGE = 7
HANDEL_VON, HANDEL_BIS = dtime(8, 0), dtime(22, 30)  # deutsche Zeit, Montag bis Freitag
# Datenalter in Tagen: Sammlung, Dokument, Feld, Grenze, Name
ALTER = [("meta", "status", "stand", 4, "Tagesgeld"), ("festgeld", "liste", "stand", 4, "Festgeld"),
         ("darlehen", "liste", "stand", 4, "Darlehen"), ("aktienanleihen", "liste", "stand", 6, "Aktienanleihen"),
         ("edelmetalle", "liste", "stand", 6, "Edelmetalle"), ("krypto", "liste", "stand", 6, "Kryptowährungen"),
         ("maerkte", "movers", "stand", 6, "Top Movers"),
         ("maerkte", "anleihen", "stand", 6, "Anleihen"), ("meta", "bauspar", "geprueft", 10, "Bausparen"),
         ("vorsorge", "liste", "stand", 6, "Altersvorsorge"), ("versicherung", "liste", "stand", 6, "Versicherungen")]
FONDS_TAGE = 6
# Aktienanleihen pausieren am Wochenende; die Zahlen zur Inflation kommen monatlich, und die Seite kennt die letzten
ERFOLG_STUNDEN = {"bauspar": 8 * 24, "aktienanleihen": 4 * 24, "inflation": 14 * 24}
ERFOLG_STANDARD = 48


class TeilFehler(Exception):
    """Ein Teil ist gescheitert; der Text steht im Bericht."""


# ---------- kleine Helfer ----------

def kurz(wert, laenge=200) -> str:
    if isinstance(wert, dict):
        wert = ", ".join(f"{k}: {v}" for k, v in wert.items())
    text = " ".join(str(wert).split())
    return text if len(text) <= laenge else text[:laenge - 1] + "…"


def fehlerliste(j) -> list:
    f = j.get("fehler") if isinstance(j, dict) else None
    if f in (None, "", [], {}):
        return []
    return [kurz(x) for x in (f if isinstance(f, list) else [f]) if x not in (None, "")]


def lies_json(text: str):
    """JSON aus der Ausgabe eines Skripts: die ganze Ausgabe oder ihre letzten Zeilen ab einer Zeile mit '{'."""
    text = text.strip()
    if not text:
        return None
    try:
        return json.loads(text)
    except ValueError:
        pass
    zeilen = text.splitlines()
    for i in range(len(zeilen) - 1, -1, -1):
        if zeilen[i].startswith("{"):
            try:
                return json.loads("\n".join(zeilen[i:]))
            except ValueError:
                continue
    return None


def nichts_geholt(j) -> bool:
    """Ein Abruf meldet Fehler und keinen einzigen Erfolg (Liste "ok" leer oder anzahl.ok 0)."""
    if not fehlerliste(j):
        return False
    ok, anzahl = j.get("ok"), j.get("anzahl")
    if isinstance(ok, list):
        return not ok
    return isinstance(anzahl, dict) and anzahl.get("ok") == 0


def dateien_von(j) -> list:
    d = j.get("dateien") if isinstance(j, dict) else None
    aus = []
    for liste in d if isinstance(d, list) else []:
        if isinstance(liste, list):
            aus.extend(liste)
        elif isinstance(liste, dict):
            aus.append(liste)
    return aus


def lies_dok(pfad: Path):
    try:
        with open(pfad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def zeitpunkt(wert):
    """ISO-Datum oder -Zeit als Zeitpunkt; ohne Zeitzone gilt Europe/Berlin (ein reines Datum: 0 Uhr)."""
    if not isinstance(wert, str) or not wert.strip():
        return None
    s = wert.strip()
    if s[-1] in "Zz":
        s = s[:-1] + "+00:00"
    try:
        z = datetime.fromisoformat(s)
    except ValueError:
        return None
    return z if z.tzinfo else z.replace(tzinfo=BERLIN)


def handel_seit(stand, jetzt: datetime) -> bool:
    """Gab es seit `stand` Börsenhandel? Ohne lesbaren Stand ja. Feiertage zählen als Handelstage: Dann holt ein Lauf nur
    dieselben Kurse noch einmal."""
    von = zeitpunkt(stand)
    if von is None:
        return True
    von, bis = von.astimezone(BERLIN), jetzt.astimezone(BERLIN)
    tag = von.date()
    while tag <= bis.date():
        auf, zu = (datetime.combine(tag, z, BERLIN) for z in (HANDEL_VON, HANDEL_BIS))
        if tag.weekday() < 5 and max(von, auf) < min(bis, zu):
            return True
        tag += timedelta(days=1)
    return False


def nur_datum(wert) -> bool:
    return isinstance(wert, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", wert.strip()) is not None


def iso(z: datetime) -> str:
    return z.astimezone(BERLIN).isoformat(timespec="seconds")


def anzeige(wert) -> str:
    z = zeitpunkt(wert)
    if z is None:
        return str(wert)
    return z.strftime("%d.%m.%Y") if nur_datum(wert) else z.astimezone(BERLIN).strftime("%d.%m.%Y, %H:%M")


def zelle(text) -> str:
    """Text für eine Zelle einer Markdown-Tabelle (ohne Zeilenumbrüche, |, < und >)."""
    t = kurz(text, 160)
    return t.replace("\\", "\\\\").replace("|", "\\|").replace("<", "&lt;").replace(">", "&gt;")


def schreibe_json(pfad: Path, daten) -> None:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=pfad.parent, prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(daten, f, ensure_ascii=False, indent=1)
        os.replace(tmp, pfad)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


# ---------- ein Lauf ----------

def gemerkt(eintrag: dict) -> dict:
    return eintrag["merk"] if isinstance(eintrag.get("merk"), dict) else {}


class Teil:
    def __init__(self, name: str, ordner: Path, alt: dict, alt_hinweise: list):
        self.name, self.ordner = name, ordner
        self.ops = self.unter("ops")
        self.warnungen, self.hinweise, self.neu = [], [], []
        self.alt_merk, self.alt_hinweise = gemerkt(alt), alt_hinweise
        self.merk = {}  # für die nächsten Läufe, siehe oben

    def unter(self, name: str) -> str:
        p = self.ordner / name
        p.mkdir(parents=True, exist_ok=True)
        return str(p)

    def datei(self, name: str) -> str:
        return str(self.ordner / name)


class Lauf:
    def __init__(self, stand: Path, arbeit: Path, skripte: Path, jetzt: datetime, jetzt_gesetzt: bool, zeitlimit):
        self.stand, self.arbeit, self.skripte = stand, arbeit, skripte
        self.jetzt, self.heute = jetzt, jetzt.astimezone(BERLIN).date()
        self.jetzt_gesetzt, self.zeitlimit = jetzt_gesetzt, zeitlimit
        self.roh_maerkte = None

    def s(self, sammlung: str) -> str:
        return str(self.stand / sammlung)

    def gibt(self, sammlung: str) -> bool:
        return (self.stand / sammlung).is_dir()

    def handel_seit_stand(self, sammlung: str, dok: str) -> bool:
        d = lies_dok(self.stand / sammlung / f"{dok}.json")
        return handel_seit(d.get("stand") if isinstance(d, dict) else None, self.jetzt)

    def befehl(self, teil: Teil, skript: str, *args, zeit=None, datei=None, plan=False) -> dict:
        """Startet ein Update-Skript, wartet höchstens `zeit` Sekunden und gibt seine JSON-Ausgabe zurück."""
        pfad = str(self.skripte / skript)
        argv = ["node", pfad, *args] if skript.endswith(".js") else [sys.executable, "-I", pfad, *args]
        name = f"{skript} {args[0]}"
        zeit = self.zeitlimit or zeit or ZEIT
        proc = subprocess.Popen(argv, cwd=teil.ordner, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, start_new_session=True)
        try:
            out, err = proc.communicate(timeout=zeit)
        except subprocess.TimeoutExpired:
            beende(proc)
            raise TeilFehler(f"{name}: Zeitlimit von {zeit} s überschritten, abgebrochen") from None
        j = lies_json(out.decode("utf-8", "replace"))
        fehler = fehlerliste(j)
        if proc.returncode != 0:
            zeige_stderr(name, err)
            raise TeilFehler(f"{name}: beendet mit Code {proc.returncode}" + (f": {fehler[0]}" if fehler else ""))
        if not isinstance(j, dict):
            zeige_stderr(name, err)
            raise TeilFehler(f"{name}: keine lesbare Ausgabe")
        if nichts_geholt(j):
            raise TeilFehler(f"{name}: nichts geholt: {fehler[0]}")
        if plan and fehler and not dateien_von(j):
            raise TeilFehler(f"{name}: {fehler[0]}")
        teil.warnungen.extend(fehler)
        if datei:
            Path(datei).write_text(json.dumps(j, ensure_ascii=False), encoding="utf-8")
        return j


def beende(proc) -> None:
    """Beendet einen Befehl samt allen Prozessen, die er gestartet hat (eigene Prozessgruppe)."""
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        proc.kill()
    try:
        proc.communicate(timeout=10)
    except subprocess.TimeoutExpired:
        for strom in (proc.stdout, proc.stderr):
            try:
                strom.close()
            except OSError:
                pass
        proc.wait()


def zeige_stderr(name: str, err: bytes) -> None:
    zeilen = err.decode("utf-8", "replace").strip().splitlines()[-15:]
    if zeilen:
        print(f"--- {name}, letzte Fehlerausgabe:", *zeilen, sep="\n", file=sys.stderr)


# ---------- die Teile ----------

def teil_tagesgeld(lauf: Lauf, t: Teil):
    args = ["plan", "--angebote", lauf.s("angebote"), "--ops-dir", t.ops]
    if lauf.gibt("meta"):
        args += ["--meta", lauf.s("meta")]
    args += ["--news", lauf.s("news")] if lauf.gibt("news") else ["--news"]
    heute = lauf.heute.isoformat()
    if lauf.jetzt_gesetzt:
        args += ["--heute", heute]
    ohne_seiten = t.alt_merk.get("produktseiten") == heute
    if ohne_seiten:
        args.append("--ohne-produktseiten")
    j = lauf.befehl(t, "update_tvn.py", *args, plan=True)
    t.hinweise = [{k: p[k] for k in ("bank", "grund", "quelle") if isinstance(p.get(k), str)}
                  for p in j.get("pruefen") or [] if isinstance(p, dict)]
    if ohne_seiten:  # was die Produktseiten heute schon ergaben, gilt weiter
        t.hinweise += [h for h in t.alt_hinweise if isinstance(h, dict) and str(h.get("grund")).startswith("Produktseite")]
    elif not j.get("offen"):  # sonst sieht der nächste Lauf gleich noch einmal nach
        t.merk["produktseiten"] = heute
    return j


def teil_festgeld_darlehen(lauf: Lauf, t: Teil):
    cache = t.unter("cache")
    woche = ["--woche-wenn-alt", lauf.s("festgeld")] if lauf.gibt("festgeld") else ["--woche"]
    lauf.befehl(t, "update_biallo.py", "holen", "--cache", cache, *woche)
    args = ["plan", "--cache", cache, "--ops-dir", t.ops]
    if lauf.gibt("festgeld"):
        args += ["--alt-festgeld", lauf.s("festgeld")]
    if lauf.gibt("darlehen"):
        args += ["--alt-darlehen", lauf.s("darlehen")]
    return lauf.befehl(t, "update_biallo.py", *args, plan=True)


def teil_maerkte(lauf: Lauf, t: Teil):
    roh = t.datei("roh.json")
    alt = ["--alt", lauf.s("maerkte")] if lauf.gibt("maerkte") else []
    verlauf = [x for option, s in (("--alt-metall", "emkurse"), ("--alt-verlauf", "krkurse")) if lauf.gibt(s) for x in (option, lauf.s(s))]
    listen = [x for x in ("movers", "anleihen") if lauf.handel_seit_stand("maerkte", x)]
    j = lauf.befehl(t, "update_maerkte.js", "holen", "--aus", roh, "--teile", ",".join(["rohstoffe", "metallverlauf", "krypto", "kryptoverlauf", *listen]),
                    *alt, *verlauf)
    lauf.roh_maerkte = roh
    if listen:
        return lauf.befehl(t, "update_maerkte.js", "plan", "--roh", roh, "--ops-dir", t.ops, *alt, plan=True)
    if not (j.get("rohstoffe") or j.get("krypto")):
        raise TeilFehler("; ".join(fehlerliste(j)) or "keine Kurse gelesen")
    return None


def mit_marktpreisen(lauf: Lauf, t: Teil, skript: str, sammlung: str, kurse: str):
    """Edelmetalle und Kryptowährungen: eigene Abrufe, dazu die Preise aus dem Teil Märkte desselben Laufs."""
    cache = t.unter("cache")
    roh = ["--roh", lauf.roh_maerkte] if lauf.roh_maerkte and Path(lauf.roh_maerkte).is_file() else []
    lauf.befehl(t, skript, "holen", "--cache", cache, *roh)
    args = ["plan", "--cache", cache, "--ops-dir", t.ops, *roh]
    if lauf.gibt(sammlung):
        args += ["--alt", lauf.s(sammlung)]
    if lauf.gibt(kurse):
        args += ["--kurse", lauf.s(kurse)]
    return lauf.befehl(t, skript, *args, plan=True)


def teil_edelmetalle(lauf: Lauf, t: Teil):
    return mit_marktpreisen(lauf, t, "update_edelmetall.py", "edelmetalle", "emkurse")


def teil_krypto(lauf: Lauf, t: Teil):
    return mit_marktpreisen(lauf, t, "update_krypto.py", "krypto", "krkurse")


def teil_aktienanleihen(lauf: Lauf, t: Teil):
    roh = t.datei("roh.json")
    lauf.befehl(t, "update_aa.js", "holen", "--seiten", "10", "--aus", roh)
    args = ["plan", "--roh", roh, "--ops-dir", t.ops]
    if lauf.gibt("aktienanleihen"):
        args += ["--alt", lauf.s("aktienanleihen")]
    return lauf.befehl(t, "update_aa.js", *args, plan=True)


def teil_fonds(lauf: Lauf, t: Teil):
    isins, cache = t.datei("isins.json"), t.unter("cache")
    args = ["liste", "--fonds", lauf.s("fonds")]
    if lauf.gibt("fondswunsch"):
        args += ["--wunsch", lauf.s("fondswunsch")]
    extra = lauf.skripte / "fonds-extra.json"  # feste Zusatzliste neben den Skripten (ohne Grenze je Lauf)
    if extra.is_file():
        args += ["--extra", str(extra)]
    lauf.befehl(t, "update_fonds.py", *args, datei=isins)
    lauf.befehl(t, "update_fonds.py", "holen", "--isins", isins, "--cache", cache, "--parallel", "4", zeit=ZEIT_FONDS_HOLEN)
    try:
        j = lauf.befehl(t, "update_fonds.py", "neue", "--fonds", lauf.s("fonds"), "--cache", cache)
        t.neu = [str(x.get("name") or x.get("isin")) for x in j.get("neu") or [] if isinstance(x, dict)]
    except TeilFehler as e:  # ohne neue Fonds geht es mit den bekannten weiter
        t.warnungen.append(str(e))
    alt = ["--alt-fonds", lauf.s("fonds"), "--alt-kurse", lauf.s("kurse")] if lauf.gibt("fonds") and lauf.gibt("kurse") else []
    lauf.befehl(t, "update_fonds.py", "kurse", "--cache", cache, "--parallel", "4", *alt)
    args = ["plan", "--cache", cache, "--ops-dir", t.ops]
    for opt, sammlung in (("--fonds", "fonds"), ("--info", "fondsinfo"), ("--kurse", "kurse")):
        if lauf.gibt(sammlung):
            args += [opt, lauf.s(sammlung)]
    return lauf.befehl(t, "update_fonds.py", *args, plan=True)


def bauspar_datei(lauf: Lauf):
    """Feste Tarifdatei neben den Skripten (Werte aus den Tarifblättern) oder None."""
    datei = lauf.skripte / "bauspar-tarife.json"
    return datei if datei.is_file() else None


def bauspar_abweichung(lauf: Lauf) -> bool:
    """Steht in der Tarifdatei ein Tarif, der im Datenstand fehlt oder anders ist?"""
    datei = bauspar_datei(lauf)
    d = lies_dok(datei) if datei else None
    voll = lambda x: {k: v for k, v in x.items() if v is not None and k != "aktualisiert"}  # noqa: E731
    for t in (d.get("tarife") or []) if isinstance(d, dict) else []:
        if not isinstance(t, dict) or not re.fullmatch(r"[a-z0-9-]{2,40}", str(t.get("id"))):
            continue
        ist = lies_dok(lauf.stand / "bauspar" / (t["id"] + ".json"))
        if not isinstance(ist, dict) or voll(ist) != voll(t):
            return True
    return False


def pruefsumme(datei):
    return hashlib.sha256(datei.read_bytes()).hexdigest()[:16] if datei and datei.is_file() else None


def teil_bauspar(lauf: Lauf, t: Teil):
    t.merk = {"versuch": lauf.heute.isoformat(), "tarifdatei": pruefsumme(bauspar_datei(lauf))}
    pruef = t.datei("pruef.json")
    meta = ["--meta", lauf.s("meta")] if lauf.gibt("meta") else []
    tarife = str(bauspar_datei(lauf) or lauf.s("bauspar"))
    j = lauf.befehl(t, "update_bauspar.py", "pruefen", "--tarife", tarife, *meta,
                    "--ordner", t.unter("pdf"), datei=pruef)
    eintrag = lambda x, grund: {"name": x.get("name") or os.path.basename(str(x.get("url"))), "grund": grund,  # noqa: E731
                                "quelle": x.get("url")}
    geaendert = [x for x in j.get("geaendert") or [] if isinstance(x, dict)]
    neu = [x for x in j.get("neu") or [] if isinstance(x, dict)]
    weg = [u for u in j.get("weg") or [] if isinstance(u, str)]
    offen = [(x, int(x.get("anzahl") or 1)) for x in j.get("offen") or [] if isinstance(x, dict)]
    t.hinweise = ([eintrag(x, x.get("grund") or "Tarifblatt geändert") for x in geaendert]
                  + [eintrag(x, "Neues Tarifblatt") for x in neu]
                  + [eintrag(x, x.get("grund")) for x in j.get("hinweise") or [] if isinstance(x, dict)]
                  + [eintrag({"url": u}, "Nicht mehr auf der Tarifseite verlinkt") for u in weg]
                  + [eintrag(x, f"{n} Seite{' war' if n == 1 else 'n waren'} nicht prüfbar") for x, n in offen])
    if fehlerliste(j):
        raise TeilFehler("Prüfung der Tarifblätter unvollständig, Daten nicht aktualisiert")
    if geaendert or neu:
        t.warnungen.append(f"{len(geaendert) + len(neu)} Tarifblätter geändert oder neu: Daten nicht aktualisiert, "
                           "siehe Hinweise")
        return None
    return lauf.befehl(t, "update_bauspar.py", "plan", "--tarife", tarife, "--ops-dir", t.ops,
                       "--alt", lauf.s("bauspar"), *meta, "--quellen", pruef, plan=True)


def festdatei(lauf: Lauf, name: str):
    """Angaben von Hand neben den Skripten: Versicherung und Erstattungen, eigene Angebote."""
    return lauf.skripte / f"{name}-fest.json"


def teil_vergleich(lauf: Lauf, t: Teil):
    skript = f"update_{t.name}.py"
    j = lauf.befehl(t, skript, "holen", "--cache", t.unter("cache"))
    if not fehlerliste(j):
        t.merk = {"geholt": lauf.heute.isoformat(), "festdatei": pruefsumme(festdatei(lauf, t.name))}
    alt = ["--alt", lauf.s(t.name)] if lauf.gibt(t.name) else []
    j = lauf.befehl(t, skript, "plan", "--cache", t.unter("cache"), "--ops-dir", t.ops,
                    "--fest", str(festdatei(lauf, t.name)), *alt, plan=True)
    for w in j.get("warnungen") or []:
        name, _, grund = str(w).rpartition(": ")
        t.hinweise.append({"name": name, "grund": grund, "quelle": VERGLEICHE[t.name]})
    return j


def teil_inflation(lauf: Lauf, t: Teil):
    h = lauf.befehl(t, "update_inflation.py", "holen", "--cache", t.unter("cache"))
    if not fehlerliste(h):
        t.merk = {"geholt": lauf.heute.isoformat()}
    alt = ["--alt", lauf.s("inflation")] if lauf.gibt("inflation") else []
    j = lauf.befehl(t, "update_inflation.py", "plan", "--cache", t.unter("cache"), "--ops-dir", t.ops, *alt, plan=True)
    t.hinweise = [x for q in (h, j) for x in q.get("hinweise") or [] if isinstance(x, dict)]
    return j


AUFGABEN = {"tagesgeld": teil_tagesgeld, "festgeld_darlehen": teil_festgeld_darlehen, "maerkte": teil_maerkte,
            "edelmetalle": teil_edelmetalle, "krypto": teil_krypto, "aktienanleihen": teil_aktienanleihen,
            "fonds": teil_fonds, "bauspar": teil_bauspar, "vorsorge": teil_vergleich, "versicherung": teil_vergleich,
            "inflation": teil_inflation}


def bauspar_faellig(lauf: Lauf, merk: dict) -> bool:
    """Höchstens ein Versuch am Tag: Muss erst jemand ein geändertes Tarifblatt übertragen, bliebe die Prüfung sonst bei
    jedem Lauf fällig. Nur eine geänderte Tarifdatei gilt sofort."""
    heute_versucht = merk.get("versuch") == lauf.heute.isoformat()
    if bauspar_abweichung(lauf):
        return not heute_versucht or merk.get("tarifdatei") != pruefsumme(bauspar_datei(lauf))
    meta = lies_dok(lauf.stand / "meta" / "bauspar.json")
    z = zeitpunkt(meta.get("geprueft")) if isinstance(meta, dict) else None
    tage = None if z is None else (lauf.heute - z.astimezone(BERLIN).date()).days
    return not heute_versucht and (tage is None or tage > BAUSPAR_TAGE or lauf.heute.weekday() == 6 and tage > 0)


def wartet(lauf: Lauf, name: str, alt: dict) -> str:
    """Warum ein Teil diesmal nicht dran ist; leer heißt: fällig."""
    if name == "aktienanleihen" and not lauf.handel_seit_stand("aktienanleihen", "liste"):
        return "kein Börsenhandel seit dem letzten Abruf"
    if name == "bauspar" and not bauspar_faellig(lauf, gemerkt(alt)):
        return "einmal in der Woche"
    if name in VERGLEICHE and gemerkt(alt) == {"geholt": lauf.heute.isoformat(), "festdatei": pruefsumme(festdatei(lauf, name))}:
        return "einmal am Tag"
    if name == "inflation" and gemerkt(alt).get("geholt") == lauf.heute.isoformat():
        return "einmal am Tag"
    return ""


def fuehre_aus(lauf: Lauf, name: str, alt: dict, alt_hinweise: list):
    t = Teil(name, Path(tempfile.mkdtemp(prefix=name + "-", dir=lauf.arbeit)), alt, alt_hinweise)
    start, t0 = datetime.now(BERLIN), time.monotonic()
    ok, fehler, ops = False, "", 0
    try:
        j = AUFGABEN[name](lauf, t)
        try:
            ops = anwenden.wende_an(lauf.stand, dateien_von(j))
        except (anwenden.Fehler, OSError) as e:
            raise TeilFehler(f"Anwenden: {e}") from None
        ok = True
    except TeilFehler as e:
        fehler = str(e)
    except Exception as e:  # noqa: BLE001 – ein Programmfehler in einem Teil hält die anderen nicht auf
        traceback.print_exc()
        fehler = f"Interner Fehler: {type(e).__name__}: {e}"
    letzter = alt.get("letzterErfolg") if isinstance(alt.get("letzterErfolg"), str) else None
    eintrag = {"ok": ok, "start": iso(start), "dauer": round(time.monotonic() - t0, 1), "ops": ops,
               "warnungen": t.warnungen[:WARNUNGEN], "fehler": kurz(fehler, 300) if fehler else "",
               "letzterErfolg": iso(start) if ok else letzter}
    merk = {**t.alt_merk, **t.merk}
    if merk:
        eintrag["merk"] = merk
    return eintrag, t


def zusammenfassung(bericht: dict, nicht: dict, neue_fonds: list, jetzt: datetime) -> str:
    """nicht: {Teil: Grund} für alles, was diesmal nicht lief."""
    z = [f"### Aktualisierung vom {anzeige(iso(jetzt))}", "", "| Teil | Ergebnis | Änderungen | Dauer |", "| --- | --- | --- | --- |"]
    for name in TEILE:
        if name in nicht:
            z.append(f"| {NAMEN[name]} | nicht gelaufen ({nicht[name]}) | – | – |")
            continue
        e = bericht["teile"][name]
        if e["ok"]:
            w = len(e["warnungen"])
            erg = "in Ordnung" + (f" ({w} Warnung{'en' if w != 1 else ''})" if w else "")
        else:
            erg = "Fehler: " + e["fehler"]
        z.append(f"| {NAMEN[name]} | {zelle(erg)} | {e['ops']} | {round(e['dauer'])} s |")
    z.append("")
    if neue_fonds:
        z += ["Neu bei den Fonds: " + ", ".join(map(zelle, neue_fonds)), ""]
    zahl = {k: len(v) for k, v in bericht["hinweise"].items() if v}
    if zahl:
        teile = ", ".join(f"{NAMEN[k]} {n}" for k, n in zahl.items())
        z.append(f"Hinweise im Admin: {sum(zahl.values())} ({teile})")
    else:
        z.append("Keine Hinweise.")
    return "\n".join(z)


def holen(a) -> int:
    # volle Pfade: die Update-Skripte laufen in eigenen Arbeitsordnern (cwd), relative Angaben fänden dort nichts
    stand, arbeit = Path(a.stand).resolve(), Path(a.arbeit).resolve()
    if not stand.is_dir():
        print(f"Datenstand nicht gefunden: {stand}", file=sys.stderr)
        return 2
    wahl = TEILE if a.teile in (None, "", "alle") else [x.strip() for x in a.teile.split(",") if x.strip()]
    unbekannt = [x for x in wahl if x not in TEILE]
    if unbekannt:
        print(f"Unbekannte Teile: {', '.join(unbekannt)} (möglich: {', '.join(TEILE)})", file=sys.stderr)
        return 2
    jetzt = zeitpunkt(a.jetzt) if a.jetzt else datetime.now(BERLIN)
    if jetzt is None:
        print(f"--jetzt: keine Zeitangabe: {a.jetzt}", file=sys.stderr)
        return 2
    arbeit.mkdir(parents=True, exist_ok=True)
    lauf = Lauf(stand, arbeit, Path(a.skripte).resolve() if a.skripte else REPO, jetzt, bool(a.jetzt), a.zeitlimit)
    alt = lies_dok(stand / "bericht.json")
    alt = alt if isinstance(alt, dict) else {}
    alt_teile = alt.get("teile") if isinstance(alt.get("teile"), dict) else {}
    alt_hinweise = alt.get("hinweise") if isinstance(alt.get("hinweise"), dict) else {}
    bericht = {"lauf": iso(jetzt), "teile": {}, "hinweise": {}}
    nicht, neue_fonds = {}, []
    for name in TEILE:
        alt_e = alt_teile.get(name) if isinstance(alt_teile.get(name), dict) else {}
        alt_h = alt_hinweise.get(name) if isinstance(alt_hinweise.get(name), list) else []
        grund = wartet(lauf, name, alt_e) if name in wahl else "nicht ausgewählt"
        if grund:
            nicht[name] = grund
            if alt_e:
                bericht["teile"][name] = alt_e
            if name in HINWEISE:
                bericht["hinweise"][name] = alt_h
            print(f"{NAMEN[name]}: nicht gelaufen ({grund})", file=sys.stderr)
            continue
        print(f"{NAMEN[name]}: läuft …", file=sys.stderr, flush=True)
        eintrag, t = fuehre_aus(lauf, name, alt_e, alt_h)
        neue_fonds += t.neu if eintrag["ok"] else []
        bericht["teile"][name] = eintrag
        if name in HINWEISE:
            bericht["hinweise"][name] = t.hinweise if (eintrag["ok"] or t.hinweise) else alt_h
        erg = f"in Ordnung, {eintrag['ops']} Änderungen" if eintrag["ok"] else f"Fehler: {eintrag['fehler']}"
        print(f"{NAMEN[name]}: {erg} ({round(eintrag['dauer'])} s)", file=sys.stderr, flush=True)
    for sammlung in ("log", "news"):
        try:
            anwenden.kuerze(stand, sammlung, BEHALTE)
        except OSError as e:
            print(f"{sammlung} kürzen: {e}", file=sys.stderr)
    schreibe_json(stand / "bericht.json", bericht)
    print(zusammenfassung(bericht, nicht, neue_fonds, jetzt))
    return 0


# ---------- Prüfung ----------

def pruefe(a) -> int:
    stand = Path(a.stand)
    jetzt = zeitpunkt(a.jetzt) if a.jetzt else datetime.now(timezone.utc)
    if jetzt is None:
        print(f"--jetzt: keine Zeitangabe: {a.jetzt}", file=sys.stderr)
        return 2
    probleme = []
    for sammlung, dok, feld, grenze, name in ALTER:
        d = lies_dok(stand / sammlung / f"{dok}.json")
        wert = d.get(feld) if isinstance(d, dict) else None
        z = zeitpunkt(wert)
        if z is None:
            probleme.append(f"{name}: kein Datum gefunden ({sammlung}/{dok}.{feld})")
            continue
        alter = ((jetzt.astimezone(BERLIN).date() - z.date()).days if nur_datum(wert)
                 else (jetzt - z).total_seconds() / 86400)
        if alter > grenze:
            probleme.append(f"{name}: Daten vom {anzeige(wert)}, älter als {grenze} Tage ({sammlung}/{dok}.{feld})")
    neueste = None
    for p in sorted((stand / "fonds").glob("*.json")) if (stand / "fonds").is_dir() else []:
        d = lies_dok(p)
        z = zeitpunkt(d.get("aktualisiert")) if isinstance(d, dict) else None
        if z is not None and (neueste is None or z > neueste[0]):
            neueste = (z, d["aktualisiert"])
    if neueste is None:
        probleme.append("Fonds: kein Datum gefunden (fonds/*.aktualisiert)")
    elif jetzt - neueste[0] > timedelta(days=FONDS_TAGE):
        probleme.append(f"Fonds: neueste Daten vom {anzeige(neueste[1])}, älter als {FONDS_TAGE} Tage (fonds/*.aktualisiert)")
    bericht = lies_dok(stand / "bericht.json")
    if not isinstance(bericht, dict):
        probleme.append("Kein Bericht (bericht.json fehlt)")
    else:
        teile = bericht.get("teile") if isinstance(bericht.get("teile"), dict) else {}
        for name in TEILE:
            e = teile.get(name)
            if not isinstance(e, dict):
                continue
            grund = f" – {e['fehler']}" if isinstance(e.get("fehler"), str) and e["fehler"] else ""
            stunden = ERFOLG_STUNDEN.get(name, ERFOLG_STANDARD)
            z = zeitpunkt(e.get("letzterErfolg"))
            if z is None:
                probleme.append(f"{NAMEN[name]}: noch kein erfolgreicher Lauf{grund}")
            elif jetzt - z > timedelta(hours=stunden):
                frist = f"{stunden // 24} Tage" if stunden > ERFOLG_STANDARD else f"{stunden} Stunden"
                probleme.append(f"{NAMEN[name]}: letzter Erfolg am {anzeige(e['letzterErfolg'])}, länger als {frist} her{grund}")
    for p in probleme:
        print(p)
    return 1 if probleme else 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Aktualisierung der öffentlichen Seite")
    sub = ap.add_subparsers(dest="cmd", required=True)
    h = sub.add_parser("holen")
    h.add_argument("--stand", required=True)
    h.add_argument("--arbeit", required=True)
    h.add_argument("--teile", default="alle")
    h.add_argument("--skripte")
    h.add_argument("--jetzt")
    h.add_argument("--zeitlimit", type=int)
    p = sub.add_parser("pruefe")
    p.add_argument("--stand", required=True)
    p.add_argument("--jetzt")
    a = ap.parse_args(argv)
    return holen(a) if a.cmd == "holen" else pruefe(a)


if __name__ == "__main__":
    sys.exit(main())
