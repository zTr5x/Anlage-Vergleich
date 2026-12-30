"""Tests für web/nacht.py: Aktualisierung mit Stellvertretern der Update-Skripte, Bericht und Prüfung des Datenalters.

Die Stellvertreter liegen in einem eigenen Ordner (--skripte) und heißen wie die echten Skripte. Was sie tun,
steht in verhalten.json ("<skript> <befehl>": ausgabe, ops, exit, schlafen); jeder Aufruf wird in aufrufe.jsonl
mitgeschrieben.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from datetime import date, timedelta
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
NACHT = REPO / "web" / "nacht.py"
sys.path.insert(0, str(NACHT.parent))
import nacht  # noqa: E402

SONNTAG, MONTAG = "2026-12-20", "2026-12-21"

STELLVERTRETER = r'''
import json, os, sys, time
name, args = sys.argv[1], sys.argv[2:]
ordner = os.path.dirname(os.path.abspath(__file__))
sub = args[0] if args else ""
opts, i = {}, 1
while i < len(args):
    if args[i].startswith("--") and i + 1 < len(args) and not args[i + 1].startswith("--"):
        opts[args[i][2:]] = args[i + 1]
        i += 2
    else:
        opts[args[i].lstrip("-")] = True
        i += 1
with open(os.path.join(ordner, "aufrufe.jsonl"), "a", encoding="utf-8") as f:
    f.write(json.dumps([name] + args) + "\n")
with open(os.path.join(ordner, "verhalten.json"), encoding="utf-8") as f:
    v = json.load(f).get(name + " " + sub, {})
time.sleep(v.get("schlafen", 0))
aus = dict(v.get("ausgabe", {}))
if isinstance(opts.get("aus"), str):
    with open(opts["aus"], "w", encoding="utf-8") as f:
        json.dump({"roh": name}, f)
ops = opts.get("ops-dir")
if isinstance(ops, str) and "dateien" not in aus:
    os.makedirs(ops, exist_ok=True)
    liste = []
    for n, op in enumerate(v.get("ops", [])):
        datei = os.path.join(ops, "op%d.json" % n)
        with open(datei, "w", encoding="utf-8") as f:
            json.dump(op["daten"], f)
        liste.append({"op": op.get("op", "set"), "path": op["pfad"], "file_path": datei})
    aus["dateien"] = [liste] if liste else []
print("Fortschritt: fertig")
print(json.dumps(aus, ensure_ascii=False, indent=1))
sys.exit(v.get("exit", 0))
'''

PY_HUELLE = '''import os, sys
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "stellvertreter.py")
sys.argv.insert(1, os.path.basename(__file__))
exec(compile(open(p, encoding="utf-8").read(), p, "exec"))
'''

JS_HUELLE = '''const {spawnSync} = require('child_process');
const path = require('path');
const r = spawnSync(process.env.NACHT_TEST_PY || 'python3',
  ['-I', path.join(__dirname, 'stellvertreter.py'), path.basename(__filename), ...process.argv.slice(2)], {stdio: 'inherit'});
process.exit(r.status === null ? 1 : r.status);
'''

REIHENFOLGE = [
    ["update_tvn.py", "plan"],
    ["update_biallo.py", "holen"], ["update_biallo.py", "plan"],
    ["update_maerkte.js", "holen"], ["update_maerkte.js", "plan"],
    ["update_edelmetall.py", "holen"], ["update_edelmetall.py", "plan"],
    ["update_krypto.py", "holen"], ["update_krypto.py", "plan"],
    ["update_aa.js", "holen"], ["update_aa.js", "plan"],
    ["update_fonds.py", "liste"], ["update_fonds.py", "holen"], ["update_fonds.py", "neue"], ["update_fonds.py", "kurse"],
    ["update_fonds.py", "plan"],
    ["update_bauspar.py", "pruefen"], ["update_bauspar.py", "plan"],
    ["update_vorsorge.py", "holen"], ["update_vorsorge.py", "plan"],
    ["update_versicherung.py", "holen"], ["update_versicherung.py", "plan"],
    ["update_inflation.py", "holen"], ["update_inflation.py", "plan"],
]
TEILE = ["tagesgeld", "festgeld_darlehen", "maerkte", "edelmetalle", "krypto", "aktienanleihen", "fonds", "bauspar", "vorsorge", "versicherung", "inflation"]


def schreibe(pfad: Path, daten) -> Path:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps(daten, ensure_ascii=False), encoding="utf-8")
    return pfad


def lies(pfad: Path):
    return json.loads(pfad.read_text(encoding="utf-8"))


def grund_verhalten():
    return {
        "update_tvn.py plan": {
            "ops": [{"pfad": "angebote/neu1", "daten": {"bank": "Neu"}},
                    {"pfad": "log/2026-12-21", "daten": {"datum": "2026-12-21", "eintraege": []}}],
            "ausgabe": {"fehler": [], "pruefen": [{
                "id": "x1", "bank": "Bank X", "grund": "Produktseite zeigt geänderte Zinsen",
                "gespeichert": {"zins": 2.0}, "produktseite": "Zinsen …", "quelle": "https://example.test/x1", "pfp": "ab"}]}},
        "update_biallo.py plan": {"ops": [{"pfad": "festgeld/liste", "daten": {"stand": "neu"}},
                                          {"pfad": "darlehen/liste", "daten": {"stand": "neu"}}]},
        "update_maerkte.js holen": {"ausgabe": {"rohstoffe": ["gold"], "krypto": ["btc"], "fehler": []}},
        "update_maerkte.js plan": {"ops": [{"pfad": "maerkte/movers", "daten": {"stand": "neu"}}]},
        "update_edelmetall.py plan": {"ops": [{"pfad": "edelmetalle/liste", "daten": {"stand": "neu"}}]},
        "update_krypto.py plan": {"ops": [{"pfad": "krypto/liste", "daten": {"stand": "neu"}}]},
        "update_aa.js plan": {"ops": [{"pfad": "aktienanleihen/liste", "daten": {"stand": "neu"}}]},
        "update_fonds.py plan": {"ops": [{"pfad": "fonds/DE0000000001", "daten": {"name": "Neu"}}]},
        "update_bauspar.py pruefen": {"ausgabe": {"geaendert": [], "neu": [], "weg": [], "fehler": [],
                                                  "quellen": [], "bekannt": {}}},
        "update_bauspar.py plan": {"ops": [{"pfad": "bauspar/t1", "daten": {"name": "Tarif"}}]},
        "update_vorsorge.py holen": {"ausgabe": {"fehler": [], "gesperrt": [], "anzahl": 83}},
        "update_vorsorge.py plan": {"ops": [{"pfad": "vorsorge/liste", "daten": {"stand": "neu"}}]},
        "update_versicherung.py holen": {"ausgabe": {"fehler": [], "gesperrt": [], "anzahl": 15}},
        "update_versicherung.py plan": {"ops": [{"pfad": "versicherung/liste", "daten": {"stand": "neu"}}]},
        "update_inflation.py holen": {"ausgabe": {"ok": ["preise", "monat", "sparbuch"], "fehler": [], "gesperrt": [], "hinweise": []}},
        "update_inflation.py plan": {"ops": [{"pfad": "inflation/zahlen", "daten": {"monat": {"wert": 2.6, "monat": "2026-11"}}}],
                                     "ausgabe": {"fehler": [], "hinweise": []}},
    }


class NachtHolenTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.stand, self.arbeit, self.skripte = self.tmp / "stand", self.tmp / "arbeit", self.tmp / "skripte"
        schreibe(self.stand / "angebote" / "a1.json", {"bank": "Alt"})
        schreibe(self.stand / "meta" / "status.json", {"stand": "2026-12-20"})
        schreibe(self.stand / "meta" / "bauspar.json", {"geprueft": "2026-12-19"})
        self.skripte.mkdir()
        (self.skripte / "stellvertreter.py").write_text(STELLVERTRETER, encoding="utf-8")
        for name in ("update_tvn.py", "update_biallo.py", "update_edelmetall.py", "update_krypto.py", "update_fonds.py", "update_bauspar.py", "update_vorsorge.py",
                     "update_versicherung.py", "update_inflation.py"):
            (self.skripte / name).write_text(PY_HUELLE, encoding="utf-8")
        for name in ("update_maerkte.js", "update_aa.js"):
            (self.skripte / name).write_text(JS_HUELLE, encoding="utf-8")
        self.verhalten(grund_verhalten())

    def tearDown(self):
        self._tmp.cleanup()

    def verhalten(self, v):
        schreibe(self.skripte / "verhalten.json", v)

    def aendere(self, schluessel, **neu):
        v = lies(self.skripte / "verhalten.json")
        v[schluessel] = {**v.get(schluessel, {}), **neu}
        self.verhalten(v)

    def aufrufe(self):
        datei = self.skripte / "aufrufe.jsonl"
        if not datei.exists():
            return []
        return [json.loads(z) for z in datei.read_text(encoding="utf-8").splitlines() if z.strip()]

    def aufgerufen(self, name, sub):
        return any(a[:2] == [name, sub] for a in self.aufrufe())

    def holen(self, *extra, heute=MONTAG, uhr="12:41"):
        """Ein Lauf am Tag `heute` um `uhr` (deutsche Zeit); mitgeschrieben sind danach nur seine Aufrufe."""
        (self.skripte / "aufrufe.jsonl").unlink(missing_ok=True)
        env = {**os.environ, "NACHT_TEST_PY": sys.executable}
        r = subprocess.run([sys.executable, "-I", str(NACHT), "holen", "--stand", str(self.stand), "--arbeit", str(self.arbeit),
                            "--skripte", str(self.skripte), "--jetzt", f"{heute}T{uhr}:00+01:00", *extra],
                           capture_output=True, text=True, timeout=120, env=env)
        self.assertEqual(r.returncode, 0, r.stdout[-1500:] + r.stderr[-1500:])
        self.assertNotIn("Traceback", r.stderr)
        return r, lies(self.stand / "bericht.json")

    def wert(self, skript, was, option):
        """Was ein Skript für eine Option bekam; None, wenn sie fehlte."""
        a = next(a for a in self.aufrufe() if a[:2] == [skript, was])
        return a[a.index(option) + 1] if option in a else None

    def test_teil_ok_wendet_an(self):
        self.assertEqual(date.fromisoformat(SONNTAG).weekday(), 6)
        r, b = self.holen(heute=SONNTAG)
        self.assertEqual([a[:2] for a in self.aufrufe()], REIHENFOLGE)
        self.assertEqual(sorted(b["teile"]), sorted(TEILE))
        for teil in TEILE:
            t = b["teile"][teil]
            self.assertIs(t["ok"], True, teil)
            self.assertEqual(t["fehler"], "", teil)
            self.assertEqual(t["warnungen"], [], teil)
            self.assertEqual(t["letzterErfolg"], t["start"], teil)
            self.assertIsInstance(t["dauer"], (int, float))
        self.assertEqual({k: b["teile"][k]["ops"] for k in TEILE},
                         {"tagesgeld": 2, "festgeld_darlehen": 2, "maerkte": 1, "edelmetalle": 1, "krypto": 1,
                          "aktienanleihen": 1, "fonds": 1, "bauspar": 1, "vorsorge": 1, "versicherung": 1, "inflation": 1})
        self.assertEqual(lies(self.stand / "angebote" / "neu1.json"), {"bank": "Neu"})
        self.assertEqual(lies(self.stand / "angebote" / "a1.json"), {"bank": "Alt"})
        for pfad in ("festgeld/liste", "darlehen/liste", "maerkte/movers", "edelmetalle/liste", "krypto/liste",
                     "aktienanleihen/liste", "fonds/DE0000000001", "bauspar/t1", "vorsorge/liste", "versicherung/liste", "inflation/zahlen"):
            self.assertTrue((self.stand / (pfad + ".json")).exists(), pfad)
        self.assertEqual(b["hinweise"]["tagesgeld"],
                         [{"bank": "Bank X", "grund": "Produktseite zeigt geänderte Zinsen", "quelle": "https://example.test/x1"}])
        self.assertEqual(b["hinweise"]["bauspar"], [])
        self.assertTrue(b["lauf"].startswith("20"))
        # Edelmetalle und Kryptowährungen bekommen die Rohdaten der Märkte aus demselben Lauf
        for skript in ("update_edelmetall.py", "update_krypto.py"):
            em = next(a for a in self.aufrufe() if a[:2] == [skript, "plan"])
            self.assertIn("--roh", em)
            self.assertTrue(Path(em[em.index("--roh") + 1]).exists())
        ma = next(a for a in self.aufrufe() if a[:2] == ["update_maerkte.js", "holen"])
        self.assertEqual(ma[ma.index("--teile") + 1], "rohstoffe,metallverlauf,krypto,kryptoverlauf,movers,anleihen")
        tvn = next(a for a in self.aufrufe() if a[:2] == ["update_tvn.py", "plan"])
        self.assertEqual(tvn[tvn.index("--angebote") + 1], str(self.stand / "angebote"))
        self.assertIn("### Aktualisierung vom 20.12.2026, 12:41", r.stdout)
        self.assertIn("Tagesgeld", r.stdout)
        self.assertIn("in Ordnung", r.stdout)

    def test_preise_kennen_den_gespeicherten_stand(self):
        arten = {"update_krypto.py": ("krypto", "krkurse", "btc", "--alt-verlauf"), "update_edelmetall.py": ("edelmetalle", "emkurse", "gold", "--alt-metall")}
        self.holen()   # erster Lauf: noch nichts gespeichert
        aufruf = lambda skript, was: next(a for a in self.aufrufe() if a[:2] == [skript, was])  # noqa: E731
        for skript, (_, _, _, option) in arten.items():
            self.assertNotIn("--alt", aufruf(skript, "plan"))
            self.assertNotIn(option, aufruf("update_maerkte.js", "holen"))
        for _, kurse, doc, _ in arten.values():
            schreibe(self.stand / kurse / f"{doc}.json", {"t0": "2026-12-01"})
        self.holen()
        markt = aufruf("update_maerkte.js", "holen")
        for skript, (sammlung, kurse, _, option) in arten.items():
            plan, hol = aufruf(skript, "plan"), aufruf(skript, "holen")
            self.assertEqual(plan[plan.index("--alt") + 1], str(self.stand / sammlung))
            self.assertEqual(plan[plan.index("--kurse") + 1], str(self.stand / kurse))
            # Tagespreise: nur die Tage nach dem gespeicherten Verlauf, dazu die passenden Euro-Kurse
            self.assertEqual(markt[markt.index(option) + 1], str(self.stand / kurse))
            self.assertEqual(hol[hol.index("--roh") + 1], markt[markt.index("--aus") + 1])

    # ---------- alle zwei Stunden: geholt wird nur, was seit dem letzten Lauf neu sein kann ----------

    def boerse(self, zeit):
        """Aktien, Anleihen und Aktienanleihen wurden zuletzt zu dieser Zeit geholt."""
        for s, d in (("maerkte", "movers"), ("maerkte", "anleihen"), ("aktienanleihen", "liste")):
            schreibe(self.stand / s / f"{d}.json", {"stand": zeit})

    def test_ohne_boersenhandel_nur_preise(self):
        # Samstag, zuletzt am Freitag nach Börsenschluss geholt: neu sein können nur Kryptowährungen und Edelmetalle
        self.boerse("2026-12-18T22:41:00+01:00")
        alt = {"ok": True, "start": "2026-12-18T22:45:00+01:00", "dauer": 30, "ops": 1, "warnungen": [], "fehler": "",
               "letzterErfolg": "2026-12-18T22:45:00+01:00"}
        schreibe(self.stand / "bericht.json", {"lauf": "2026-12-18T22:41:00+01:00", "teile": {"aktienanleihen": alt}, "hinweise": {}})
        r, b = self.holen(heute="2026-12-19", uhr="10:41")
        self.assertEqual(self.wert("update_maerkte.js", "holen", "--teile"), "rohstoffe,metallverlauf,krypto,kryptoverlauf")
        self.assertFalse(self.aufgerufen("update_maerkte.js", "plan"))
        self.assertFalse(any(a[0] == "update_aa.js" for a in self.aufrufe()))
        for skript in ("update_edelmetall.py", "update_krypto.py"):
            self.assertEqual(self.wert(skript, "plan", "--roh"), self.wert("update_maerkte.js", "holen", "--aus"))
        self.assertEqual((b["teile"]["maerkte"]["ok"], b["teile"]["maerkte"]["ops"]), (True, 0))
        self.assertEqual(b["teile"]["aktienanleihen"], alt)
        self.assertIn("| Aktienanleihen | nicht gelaufen (kein Börsenhandel seit dem letzten Abruf) |", r.stdout)
        # Montag nach Handelsbeginn wieder alles
        self.holen(heute=MONTAG, uhr="08:41")
        self.assertEqual(self.wert("update_maerkte.js", "holen", "--teile"), "rohstoffe,metallverlauf,krypto,kryptoverlauf,movers,anleihen")
        self.assertTrue(self.aufgerufen("update_maerkte.js", "plan"))
        self.assertTrue(self.aufgerufen("update_aa.js", "plan"))

    def test_nur_eine_liste_ist_alt(self):
        # die Anleihen klappten beim letzten Mal nicht: Sie kommen auch ohne Handel nach
        self.boerse("2026-12-18T22:41:00+01:00")
        schreibe(self.stand / "maerkte" / "anleihen.json", {"stand": "2026-12-18T12:41:00+01:00"})
        self.holen(heute="2026-12-19")
        self.assertEqual(self.wert("update_maerkte.js", "holen", "--teile"), "rohstoffe,metallverlauf,krypto,kryptoverlauf,anleihen")
        self.assertTrue(self.aufgerufen("update_maerkte.js", "plan"))

    def test_ohne_handel_und_ohne_preise_ein_fehler(self):
        self.boerse("2026-12-18T22:41:00+01:00")
        self.aendere("update_maerkte.js holen", ausgabe={"fehler": ["rohstoffe: Zeitlimit", "krypto: keine Kurse gelesen"]})
        _, b = self.holen(heute="2026-12-19")
        self.assertIs(b["teile"]["maerkte"]["ok"], False)
        self.assertIn("rohstoffe: Zeitlimit", b["teile"]["maerkte"]["fehler"])
        # eine Störung bei nur einer Sorte ist nur eine Warnung
        self.aendere("update_maerkte.js holen", ausgabe={"krypto": ["btc"], "fehler": ["rohstoffe: Zeitlimit"]})
        _, b = self.holen(heute="2026-12-19", uhr="14:41")
        self.assertIs(b["teile"]["maerkte"]["ok"], True)
        self.assertEqual(b["teile"]["maerkte"]["warnungen"], ["rohstoffe: Zeitlimit"])

    def test_produktseiten_einmal_am_tag(self):
        # Für jedes Angebot außerhalb der Vergleichsliste ist eine eigene Seite zu laden: einmal am Tag genügt;
        # ihre Hinweise bleiben bis zur nächsten Prüfung stehen
        def pruefen(*gruende):
            self.aendere("update_tvn.py plan", ausgabe={"fehler": [], "pruefen": [{"bank": x, "grund": g} for x, g in gruende]})
        seite, liste = "Produktseite zeigt geänderte Zinsen", "tagesgeldvergleich.net zeigt neue Zinsstufen"
        ohne = lambda: "--ohne-produktseiten" in self.aufrufe()[0]  # noqa: E731
        pruefen(("Bank X", seite), ("Bank Y", liste))
        _, b = self.holen(uhr="02:41")
        self.assertFalse(ohne())
        self.assertEqual([h["bank"] for h in b["hinweise"]["tagesgeld"]], ["Bank X", "Bank Y"])
        pruefen(("Bank Z", liste))
        _, b = self.holen(uhr="04:41")
        self.assertTrue(ohne())
        self.assertEqual([h["bank"] for h in b["hinweise"]["tagesgeld"]], ["Bank Z", "Bank X"])
        pruefen()
        _, b = self.holen(uhr="22:41")
        self.assertTrue(ohne())
        self.assertEqual([h["bank"] for h in b["hinweise"]["tagesgeld"]], ["Bank X"])
        _, b = self.holen(heute="2026-12-22", uhr="00:41")
        self.assertFalse(ohne())
        self.assertEqual(b["hinweise"]["tagesgeld"], [])

    def test_produktseiten_gleich_noch_einmal(self):
        # Eine Änderung gilt erst, wenn die Quelle sie zweimal zeigt: Dann nicht bis morgen warten
        for offen, danach in ((["bank-x"], False), ([], True)):
            self.aendere("update_tvn.py plan", ausgabe={"fehler": [], "pruefen": [], "offen": offen})
            self.holen(uhr="02:41")
            self.holen(uhr="04:41")
            self.assertIs("--ohne-produktseiten" in self.aufrufe()[0], danach)

    def test_produktseiten_noch_einmal_nach_einem_fehler(self):
        self.aendere("update_tvn.py plan", exit=1)
        self.holen(uhr="02:41")
        self.aendere("update_tvn.py plan", exit=0)
        self.holen(uhr="04:41")
        self.assertNotIn("--ohne-produktseiten", self.aufrufe()[0])

    def test_alter_eintrag_der_kurse_verschwindet(self):
        # früher gab es tagsüber einen eigenen Lauf nur für die Kurse
        schreibe(self.stand / "bericht.json", {"lauf": "2026-12-20T03:23:00+01:00", "hinweise": {}, "teile": {
            "kurse": {"ok": True, "start": "2026-12-20T22:50:00+01:00", "letzterErfolg": "2026-12-20T22:50:00+01:00"}}})
        _, b = self.holen()
        self.assertNotIn("kurse", b["teile"])
        self.assertNotEqual(b["lauf"], "2026-12-20T03:23:00+01:00")

    # ---------- Fonds ----------

    def test_fonds_kennt_den_gespeicherten_stand(self):
        self.holen()
        self.assertEqual(self.wert("update_fonds.py", "neue", "--fonds"), str(self.stand / "fonds"))
        self.assertEqual(self.wert("update_fonds.py", "neue", "--cache"), self.wert("update_fonds.py", "holen", "--cache"))
        self.assertIsNone(self.wert("update_fonds.py", "kurse", "--alt-kurse"))   # noch nichts gespeichert: alles ganz holen
        schreibe(self.stand / "kurse" / "DE0000000001.json", {"isin": "DE0000000001"})
        self.holen()
        self.assertEqual(self.wert("update_fonds.py", "kurse", "--alt-fonds"), str(self.stand / "fonds"))
        self.assertEqual(self.wert("update_fonds.py", "kurse", "--alt-kurse"), str(self.stand / "kurse"))

    def test_neue_fonds_stehen_in_der_zusammenfassung(self):
        self.aendere("update_fonds.py neue", ausgabe={"neu": [{"isin": "IE000PBYDU26", "name": "UniActive Q Vorsorge Renten"},
                                                              {"isin": "LU0000000001", "name": "Neu | Fonds"}], "fehler": []})
        r, b = self.holen()
        self.assertIn("Neu bei den Fonds: UniActive Q Vorsorge Renten, Neu \\| Fonds", r.stdout)
        self.assertEqual(b["teile"]["fonds"]["warnungen"], [])
        self.aendere("update_fonds.py neue", ausgabe={"neu": [], "fehler": []})
        self.assertNotIn("Neu bei den Fonds", self.holen()[0].stdout)

    def test_suche_nach_neuen_fonds_haelt_die_kurse_nicht_auf(self):
        self.aendere("update_fonds.py neue", exit=1, ausgabe={"fehler": ["Suche antwortet nicht"]})
        _, b = self.holen()
        self.assertTrue(self.aufgerufen("update_fonds.py", "plan"))
        self.assertIs(b["teile"]["fonds"]["ok"], True)
        self.assertEqual(len(b["teile"]["fonds"]["warnungen"]), 1)
        self.assertIn("Suche antwortet nicht", b["teile"]["fonds"]["warnungen"][0])

    def test_fonds_zusatzliste(self):
        # ohne Datei fonds-extra.json neben den Skripten: kein --extra
        self.holen()
        li = next(a for a in self.aufrufe() if a[:2] == ["update_fonds.py", "liste"])
        self.assertNotIn("--extra", li)
        # mit Datei: der volle Pfad geht an "liste"
        extra = self.skripte / "fonds-extra.json"
        schreibe(extra, {"fonds": ["DE0008491051"]})
        self.holen()
        li = next(a for a in self.aufrufe() if a[:2] == ["update_fonds.py", "liste"])
        self.assertIn("--extra", li)
        self.assertEqual(li[li.index("--extra") + 1], str(extra.resolve()))

    def test_relative_pfade(self):
        # wie im GitHub-Ablauf: --stand stand usw. relativ zum Arbeitsverzeichnis; die Skripte laufen in eigenen Ordnern
        env = {**os.environ, "NACHT_TEST_PY": sys.executable}
        r = subprocess.run([sys.executable, "-I", str(NACHT), "holen", "--stand", "stand", "--arbeit", "arbeit",
                            "--skripte", "skripte", "--jetzt", SONNTAG + "T12:41:00+01:00"],
                           capture_output=True, text=True, timeout=120, env=env, cwd=self.tmp)
        self.assertEqual(r.returncode, 0, r.stdout[-1500:] + r.stderr[-1500:])
        b = lies(self.stand / "bericht.json")
        for teil in TEILE:
            self.assertIs(b["teile"][teil]["ok"], True, (teil, b["teile"][teil]["fehler"]))
        self.assertEqual(lies(self.stand / "angebote" / "neu1.json"), {"bank": "Neu"})
        pfad_optionen = {"--angebote", "--meta", "--news", "--woche-wenn-alt", "--alt-festgeld", "--alt-darlehen",
                         "--alt", "--kurse", "--fonds", "--wunsch", "--info", "--tarife", "--alt-fonds", "--alt-kurse"}
        geprueft = 0
        for a in self.aufrufe():
            for i, x in enumerate(a[:-1]):
                if x in pfad_optionen and not a[i + 1].startswith("--"):
                    self.assertTrue(Path(a[i + 1]).is_absolute(), f"{a[:2]} {x} {a[i + 1]}")
                    self.assertTrue(Path(a[i + 1]).exists(), f"{a[:2]} {x} {a[i + 1]}")
                    geprueft += 1
        self.assertGreaterEqual(geprueft, 8)  # so viele Ordner-Angaben ergibt der Datenstand dieses Tests

    def test_teil_fehler_isoliert(self):
        schreibe(self.stand / "bericht.json", {"lauf": "2026-12-20T03:30:00+01:00", "hinweise": {}, "teile": {
            "fonds": {"ok": True, "start": "2026-12-20T03:40:00+01:00", "dauer": 300, "ops": 4, "warnungen": [],
                      "fehler": "", "letzterErfolg": "2026-12-20T03:40:00+01:00"}}})
        self.aendere("update_fonds.py holen", exit=1, ausgabe={"fehler": ["finanzfluss.de antwortet nicht"]})
        _, b = self.holen()
        f = b["teile"]["fonds"]
        self.assertIs(f["ok"], False)
        self.assertIn("holen", f["fehler"])
        self.assertEqual(f["letzterErfolg"], "2026-12-20T03:40:00+01:00")
        self.assertEqual(f["ops"], 0)
        self.assertFalse(self.aufgerufen("update_fonds.py", "plan"))
        self.assertFalse((self.stand / "fonds" / "DE0000000001.json").exists())
        for teil in ("tagesgeld", "festgeld_darlehen", "maerkte", "edelmetalle", "krypto", "aktienanleihen"):
            self.assertIs(b["teile"][teil]["ok"], True, teil)
        self.assertTrue((self.stand / "aktienanleihen" / "liste.json").exists())

    def test_zeitlimit(self):
        self.aendere("update_fonds.py holen", schlafen=30)
        t0 = time.monotonic()
        _, b = self.holen("--zeitlimit", "2")
        self.assertLess(time.monotonic() - t0, 20)
        f = b["teile"]["fonds"]
        self.assertIs(f["ok"], False)
        self.assertIn("Zeitlimit", f["fehler"])
        self.assertFalse(self.aufgerufen("update_fonds.py", "plan"))
        self.assertIs(b["teile"]["aktienanleihen"]["ok"], True)

    def test_bauspar_nur_sonntags(self):
        self.assertEqual(date.fromisoformat(MONTAG).weekday(), 0)
        alt = {"ok": True, "start": "2026-12-13T03:50:00+01:00", "dauer": 20, "ops": 1, "warnungen": [], "fehler": "",
               "letzterErfolg": "2026-12-13T03:50:00+01:00"}
        schreibe(self.stand / "bericht.json", {"lauf": "2026-12-20T03:30:00+01:00", "teile": {"bauspar": alt},
                                               "hinweise": {"bauspar": [{"name": "T", "grund": "Neues Tarifblatt"}]}})
        _, b = self.holen(heute=MONTAG)
        self.assertFalse(any(a[0] == "update_bauspar.py" for a in self.aufrufe()))
        self.assertEqual(b["teile"]["bauspar"], alt)
        self.assertEqual(b["hinweise"]["bauspar"], [{"name": "T", "grund": "Neues Tarifblatt"}])
        # werktags, aber zuletzt vor mehr als 7 Tagen geprüft
        schreibe(self.stand / "meta" / "bauspar.json", {"geprueft": "2026-12-13"})
        _, b = self.holen(heute=MONTAG)
        self.assertTrue(self.aufgerufen("update_bauspar.py", "pruefen"))
        self.assertTrue(self.aufgerufen("update_bauspar.py", "plan"))
        self.assertNotEqual(b["teile"]["bauspar"]["start"], alt["start"])
        # sonntags immer
        schreibe(self.stand / "meta" / "bauspar.json", {"geprueft": "2026-12-19"})
        self.holen(heute=SONNTAG)
        self.assertTrue(self.aufgerufen("update_bauspar.py", "plan"))

    def test_bauspar_hoechstens_ein_versuch_am_tag(self):
        # Ein geändertes Tarifblatt muss von Hand übertragen werden. Bis dahin bliebe die Prüfung bei jedem Lauf fällig
        self.aendere("update_bauspar.py pruefen", ausgabe={"geaendert": [{"name": "BHW Tarifblatt", "url": "https://www.bausparkassen.de/bhw.pdf"}],
                                                          "neu": [], "weg": [], "fehler": [], "quellen": [], "bekannt": {}})
        schreibe(self.stand / "meta" / "bauspar.json", {"geprueft": "2026-12-13"})
        geprueft = lambda: self.aufgerufen("update_bauspar.py", "pruefen")  # noqa: E731
        _, b1 = self.holen(heute=SONNTAG, uhr="02:41")
        self.assertTrue(geprueft())
        r, b2 = self.holen(heute=SONNTAG, uhr="04:41")
        self.assertFalse(geprueft())
        self.assertEqual((b2["teile"]["bauspar"], b2["hinweise"]["bauspar"]), (b1["teile"]["bauspar"], b1["hinweise"]["bauspar"]))
        self.assertEqual(len(b2["hinweise"]["bauspar"]), 1)
        self.assertIn("| Bausparen | nicht gelaufen (", r.stdout)
        self.holen(heute=MONTAG, uhr="00:41")
        self.assertTrue(geprueft())
        # Auch ein Fehler wird erst am nächsten Tag wiederholt
        self.aendere("update_bauspar.py pruefen", exit=1)
        self.holen(heute="2026-12-22", uhr="02:41")
        self.assertTrue(geprueft())
        self.holen(heute="2026-12-22", uhr="04:41")
        self.assertFalse(geprueft())

    def test_bauspar_neue_tarifdatei_sofort(self):
        # Eine geänderte Tarifdatei gilt sofort, dieselbe Datei aber nicht bei jedem Lauf noch einmal
        datei = self.skripte / "bauspar-tarife.json"
        geprueft = lambda: self.aufgerufen("update_bauspar.py", "pruefen")  # noqa: E731
        for uhr, ag, soll in (("02:41", 1.0, True), ("04:41", 1.0, False), ("06:41", 1.6, True), ("08:41", 1.6, False)):
            schreibe(datei, {"quellen": [], "tarife": [{"id": "t9", "kasse": "K", "tarif": "T", "ag": ag}]})
            self.holen(uhr=uhr)
            self.assertIs(geprueft(), soll, uhr)

    def test_bauspar_aenderung_nur_hinweis(self):
        self.aendere("update_bauspar.py pruefen", ausgabe={
            "geaendert": [{"name": "BHW Tarifblatt", "url": "https://www.bausparkassen.de/bhw.pdf", "sha256": "1",
                           "datum": "2026-12-01", "text": "sehr langer Text"},
                          {"name": "LBS Süd Sprinter", "url": "https://www.lbs.de/s",
                           "grund": "Tarifseite geändert: Sollzins bisher 2,69, jetzt 2,79"}],
            "neu": [{"name": "neu.pdf", "url": "https://www.bausparkassen.de/neu.pdf", "sha256": "2", "text": "Text"}],
            "weg": [], "fehler": [], "quellen": [], "bekannt": {}})
        _, b = self.holen(heute=SONNTAG)
        self.assertFalse(self.aufgerufen("update_bauspar.py", "plan"))
        self.assertFalse((self.stand / "bauspar" / "t1.json").exists())
        self.assertEqual(b["hinweise"]["bauspar"], [
            {"name": "BHW Tarifblatt", "grund": "Tarifblatt geändert", "quelle": "https://www.bausparkassen.de/bhw.pdf"},
            {"name": "LBS Süd Sprinter", "grund": "Tarifseite geändert: Sollzins bisher 2,69, jetzt 2,79",
             "quelle": "https://www.lbs.de/s"},
            {"name": "neu.pdf", "grund": "Neues Tarifblatt", "quelle": "https://www.bausparkassen.de/neu.pdf"}])
        self.assertIs(b["teile"]["bauspar"]["ok"], True)
        self.assertEqual(b["teile"]["bauspar"]["ops"], 0)
        # Seiten, die sich gerade nicht prüfen ließen: Hinweis, die Daten werden trotzdem aktualisiert
        self.aendere("update_bauspar.py pruefen", ausgabe={
            "geaendert": [], "neu": [], "weg": [], "fehler": [], "quellen": [], "bekannt": {}, "offen": [
                {"name": "LBS Süd", "anzahl": 6, "url": "https://www.lbs.de/a", "fehler": "503"},
                {"name": "LBS Saar", "anzahl": 1, "url": "https://www.lbs.de/b", "fehler": "503"}]})
        _, b = self.holen(heute="2026-12-27")
        self.assertTrue(self.aufgerufen("update_bauspar.py", "plan"))
        self.assertEqual(b["hinweise"]["bauspar"], [
            {"name": "LBS Süd", "grund": "6 Seiten waren nicht prüfbar", "quelle": "https://www.lbs.de/a"},
            {"name": "LBS Saar", "grund": "1 Seite war nicht prüfbar", "quelle": "https://www.lbs.de/b"}])
        self.assertIs(b["teile"]["bauspar"]["ok"], True)
        # nur neue LBS-Tarife oder nicht mehr verlinkte Quellen: Hinweis, die Daten werden trotzdem aktualisiert
        self.aendere("update_bauspar.py pruefen", ausgabe={
            "geaendert": [], "neu": [], "weg": ["https://www.bausparkassen.de/alt.pdf"], "fehler": [],
            "hinweise": [{"name": "LBS Süd: sprinter 2027", "url": "https://www.lbs.de/n", "grund": "Neuer Tarif, hier noch nicht dabei"}],
            "quellen": [], "bekannt": {}})
        _, b = self.holen(heute="2027-01-03")
        self.assertTrue(self.aufgerufen("update_bauspar.py", "plan"))
        self.assertEqual(b["hinweise"]["bauspar"], [
            {"name": "LBS Süd: sprinter 2027", "grund": "Neuer Tarif, hier noch nicht dabei", "quelle": "https://www.lbs.de/n"},
            {"name": "alt.pdf", "grund": "Nicht mehr auf der Tarifseite verlinkt", "quelle": "https://www.bausparkassen.de/alt.pdf"}])

    def test_bauspar_tarifdatei(self):
        # feste Tarifdatei neben den Skripten: sie ist die Quelle, verglichen wird mit dem Datenstand
        tarif = {"id": "t1", "kasse": "K", "tarif": "T", "ag": 1.0, "k": None}
        datei = self.skripte / "bauspar-tarife.json"
        schreibe(datei, {"quellen": [], "tarife": [tarif]})
        schreibe(self.stand / "bauspar" / "t1.json", {**tarif, "eff": None, "aktualisiert": "2026-12-19"})
        self.holen(heute=SONNTAG)
        for sub in ("pruefen", "plan"):
            a = next(a for a in self.aufrufe() if a[:2] == ["update_bauspar.py", sub])
            self.assertEqual(a[a.index("--tarife") + 1], str(datei.resolve()), sub)
        self.assertEqual(a[a.index("--alt") + 1], str(self.stand / "bauspar"))
        # werktags, gerade erst geprüft und nichts Neues in der Datei: nicht fällig
        schreibe(self.stand / "bauspar" / "t1.json", {**tarif, "eff": None, "aktualisiert": "2026-12-19"})
        self.holen(heute=MONTAG)
        self.assertFalse(self.aufgerufen("update_bauspar.py", "plan"))
        # geänderter oder neuer Tarif in der Datei: sofort fällig, nicht erst am Sonntag
        for tarife in ([{**tarif, "ag": 1.6}], [tarif, {**tarif, "id": "t2"}]):
            schreibe(self.stand / "bauspar" / "t1.json", {**tarif, "eff": None, "aktualisiert": "2026-12-19"})
            schreibe(datei, {"quellen": [], "tarife": tarife})
            self.holen(heute=MONTAG)
            self.assertTrue(self.aufgerufen("update_bauspar.py", "plan"), tarife)

    def test_bauspar_pruefung_unvollstaendig(self):
        self.aendere("update_bauspar.py pruefen", ausgabe={
            "geaendert": [], "neu": [], "weg": [], "quellen": [], "bekannt": {},
            "fehler": [{"url": "https://www.bausparkassen.de/x.pdf", "fehler": "HTTP Error 403"}]})
        _, b = self.holen(heute=SONNTAG)
        self.assertFalse(self.aufgerufen("update_bauspar.py", "plan"))
        self.assertIs(b["teile"]["bauspar"]["ok"], False)
        self.assertIn("unvollständig", b["teile"]["bauspar"]["fehler"])

    def test_vorsorge_einmal_am_tag(self):
        # Die Angebote ändern sich selten: eine Anfrage am Tag reicht. Eine geänderte Datei mit den Angaben von Hand gilt sofort
        fest = schreibe(self.skripte / "vorsorge-fest.json", {"stand": "2026-12-28"})
        geholt = lambda: self.aufgerufen("update_vorsorge.py", "holen")  # noqa: E731
        r, b1 = self.holen(uhr="02:41")
        self.assertTrue(geholt())
        self.assertEqual(self.wert("update_vorsorge.py", "plan", "--fest"), str(fest.resolve()))
        self.assertEqual(self.wert("update_vorsorge.py", "plan", "--cache"), self.wert("update_vorsorge.py", "holen", "--cache"))
        self.assertIsNone(self.wert("update_vorsorge.py", "plan", "--alt"))  # noch kein Datenstand
        r, b2 = self.holen(uhr="04:41")
        self.assertFalse(geholt())
        self.assertEqual(b2["teile"]["vorsorge"], b1["teile"]["vorsorge"])
        self.assertIn("| Altersvorsorge | nicht gelaufen (einmal am Tag) |", r.stdout)
        schreibe(fest, {"stand": "2026-12-29"})
        self.holen(uhr="06:41")
        self.assertTrue(geholt())
        self.assertEqual(self.wert("update_vorsorge.py", "plan", "--alt"), str(self.stand / "vorsorge"))
        self.holen(uhr="08:41")
        self.assertFalse(geholt())
        self.holen(heute="2026-12-22", uhr="00:41")
        self.assertTrue(geholt())

    def test_vorsorge_noch_einmal_nach_einem_fehler(self):
        # Kam nichts an, bleibt der alte Stand, und der nächste Lauf versucht es wieder
        self.aendere("update_vorsorge.py holen", ausgabe={"fehler": ["nur 3 Angebote gelesen"], "gesperrt": [], "anzahl": 3})
        _, b = self.holen(uhr="02:41")
        self.assertEqual((b["teile"]["vorsorge"]["ok"], b["teile"]["vorsorge"]["warnungen"]), (True, ["nur 3 Angebote gelesen"]))
        self.assertTrue(self.aufgerufen("update_vorsorge.py", "plan"))
        self.aendere("update_vorsorge.py holen", ausgabe={"fehler": [], "gesperrt": [], "anzahl": 83})
        _, b = self.holen(uhr="04:41")
        self.assertTrue(self.aufgerufen("update_vorsorge.py", "holen"))
        self.assertEqual(b["teile"]["vorsorge"]["warnungen"], [])
        self.holen(uhr="06:41")
        self.assertFalse(self.aufgerufen("update_vorsorge.py", "holen"))

    def test_vorsorge_hinweise(self):
        # Was von Hand nachzusehen ist, steht im Admin und bleibt dort bis zum nächsten Abruf
        self.aendere("update_vorsorge.py plan", ausgabe={"fehler": [], "warnungen": [
            "Neue Bank: nicht geprüft, ob eine Versicherung dahintersteckt", "ING Relax: Stufe 2 (s13): Bedingungen haben sich geändert"]})
        soll = [{"name": "Neue Bank", "grund": "nicht geprüft, ob eine Versicherung dahintersteckt", "quelle": "https://www.finanzfluss.de/vergleich/altersvorsorgedepot/"},
                {"name": "ING Relax: Stufe 2 (s13)", "grund": "Bedingungen haben sich geändert", "quelle": "https://www.finanzfluss.de/vergleich/altersvorsorgedepot/"}]
        r, b = self.holen(uhr="02:41")
        self.assertEqual(b["hinweise"]["vorsorge"], soll)
        self.assertEqual(b["teile"]["vorsorge"]["warnungen"], [])
        self.assertIn("Altersvorsorge 2", r.stdout)
        _, b = self.holen(uhr="04:41")
        self.assertEqual(b["hinweise"]["vorsorge"], soll)

    def test_versicherung_einmal_am_tag(self):
        # wie bei der Altersvorsorge: eine Anfrage am Tag, eine geänderte Datei mit den Angaben von Hand gilt sofort
        fest = schreibe(self.skripte / "versicherung-fest.json", {"stand": "2026-12-28"})
        geholt = lambda: self.aufgerufen("update_versicherung.py", "holen")  # noqa: E731
        self.holen(uhr="02:41")
        self.assertTrue(geholt())
        self.assertEqual(self.wert("update_versicherung.py", "plan", "--fest"), str(fest.resolve()))
        self.assertIsNone(self.wert("update_versicherung.py", "plan", "--alt"))
        r, _ = self.holen(uhr="04:41")
        self.assertFalse(geholt())
        self.assertIn("| Versicherungen | nicht gelaufen (einmal am Tag) |", r.stdout)
        schreibe(fest, {"stand": "2026-12-29"})
        self.holen(uhr="06:41")
        self.assertTrue(geholt())
        self.assertEqual(self.wert("update_versicherung.py", "plan", "--alt"), str(self.stand / "versicherung"))

    def test_versicherung_noch_einmal_nach_einem_fehler(self):
        # Kam nichts an, gelten die eigenen Angebote und die Policen von gestern, und der nächste Lauf versucht es wieder
        self.aendere("update_versicherung.py holen", ausgabe={"fehler": ["nur 3 Angebote gelesen"], "gesperrt": [], "anzahl": 3})
        _, b = self.holen(uhr="02:41")
        self.assertEqual((b["teile"]["versicherung"]["ok"], b["teile"]["versicherung"]["warnungen"]), (True, ["nur 3 Angebote gelesen"]))
        self.assertTrue(self.aufgerufen("update_versicherung.py", "plan"))
        self.holen(uhr="04:41")
        self.assertTrue(self.aufgerufen("update_versicherung.py", "holen"))

    def test_versicherung_hinweise(self):
        self.aendere("update_versicherung.py plan", ausgabe={"fehler": [], "warnungen": ["Alte Leipziger HFR10: Kosten nicht lesbar (auf Anfrage)"]})
        r, b = self.holen(uhr="02:41")
        self.assertEqual(b["hinweise"]["versicherung"], [{"name": "Alte Leipziger HFR10", "grund": "Kosten nicht lesbar (auf Anfrage)",
                                                          "quelle": "https://www.finanzfluss.de/vergleich/etf-rentenversicherung/"}])
        self.assertIn("Versicherungen 1", r.stdout)

    def test_inflation_einmal_am_tag(self):
        # Neue Zahlen kommen einmal im Monat: ein Abruf am Tag reicht
        geholt = lambda: self.aufgerufen("update_inflation.py", "holen")  # noqa: E731
        _, b1 = self.holen(uhr="02:41")
        self.assertTrue(geholt())
        self.assertEqual(self.wert("update_inflation.py", "plan", "--cache"), self.wert("update_inflation.py", "holen", "--cache"))
        self.assertIsNone(self.wert("update_inflation.py", "plan", "--alt"))  # noch nichts gespeichert
        r, b2 = self.holen(uhr="04:41")
        self.assertFalse(geholt())
        self.assertEqual(b2["teile"]["inflation"], b1["teile"]["inflation"])
        self.assertIn("| Inflationsrechner | nicht gelaufen (einmal am Tag) |", r.stdout)
        self.holen(heute="2026-12-22", uhr="00:41")
        self.assertTrue(geholt())
        self.assertEqual(self.wert("update_inflation.py", "plan", "--alt"), str(self.stand / "inflation"))

    def test_inflation_noch_einmal_nach_einem_fehler(self):
        # Eine Quelle antwortet nicht: Die anderen gelten, der nächste Lauf versucht es wieder
        self.aendere("update_inflation.py holen", ausgabe={"ok": ["preise", "sparbuch"], "fehler": ["Inflation zuletzt: HTTP 503"], "gesperrt": [], "hinweise": []})
        _, b = self.holen(uhr="02:41")
        self.assertEqual((b["teile"]["inflation"]["ok"], b["teile"]["inflation"]["warnungen"], b["teile"]["inflation"]["ops"]), (True, ["Inflation zuletzt: HTTP 503"], 1))
        self.aendere("update_inflation.py holen", ausgabe={"ok": ["preise", "monat", "sparbuch"], "fehler": [], "gesperrt": [], "hinweise": []})
        _, b = self.holen(uhr="04:41")
        self.assertTrue(self.aufgerufen("update_inflation.py", "holen"))
        self.assertEqual(b["teile"]["inflation"]["warnungen"], [])
        self.holen(uhr="06:41")
        self.assertFalse(self.aufgerufen("update_inflation.py", "holen"))
        # Gar nichts lesbar: Der Teil gilt als gescheitert, das Gespeicherte bleibt
        self.aendere("update_inflation.py holen", ausgabe={"ok": [], "fehler": ["keine der Quellen lesbar"], "gesperrt": [], "hinweise": []})
        _, b = self.holen(heute="2026-12-22")
        self.assertIs(b["teile"]["inflation"]["ok"], False)
        self.assertFalse(self.aufgerufen("update_inflation.py", "plan"))
        self.assertTrue((self.stand / "inflation" / "zahlen.json").exists())

    def test_inflation_hinweise(self):
        # Beides steht im Admin: eine Seite ohne eindeutige Zahl und ein Wert, der zu lange steht
        a = {"name": "Inflation zuletzt", "grund": "keine eindeutige Monatszahl im Artikel vom 12.01.2027", "quelle": "https://example.test/artikel"}
        z = {"name": "Zins auf Sparbüchern", "grund": "letzter Wert ist von Juli 2026", "quelle": "https://example.test/zins"}
        self.aendere("update_inflation.py holen", ausgabe={"ok": ["preise", "sparbuch"], "fehler": [], "gesperrt": [], "hinweise": [a]})
        self.aendere("update_inflation.py plan", ausgabe={"fehler": [], "hinweise": [z]})
        r, b = self.holen(uhr="02:41")
        self.assertEqual(b["hinweise"]["inflation"], [a, z])
        self.assertEqual(b["teile"]["inflation"]["warnungen"], [])
        self.assertIn("Inflationsrechner 2", r.stdout)
        _, b = self.holen(uhr="04:41")
        self.assertEqual(b["hinweise"]["inflation"], [a, z])

    def test_nichts_geholt(self):
        self.aendere("update_edelmetall.py holen", ausgabe={"ok": [], "gesperrt": [], "ezb": None,
                                                            "fehler": [{"isin": "DE000A0S9GB0", "fehler": "HTTP Error 403"}]})
        self.aendere("update_fonds.py kurse", ausgabe={"anzahl": {"ok": 0, "ohne_kurse": 0, "fehler": 2},
                                                       "fehler": [{"isin": "A", "fehler": "x"}, {"isin": "B", "fehler": "y"}]})
        self.aendere("update_aa.js holen", ausgabe={"ok": ["seite 1"], "fehler": [{"seite": 2, "fehler": "Zeitüberschreitung"}]})
        _, b = self.holen()
        for teil in ("edelmetalle", "fonds"):
            self.assertIs(b["teile"][teil]["ok"], False, teil)
            self.assertIn("nichts geholt", b["teile"][teil]["fehler"], teil)
        self.assertFalse(self.aufgerufen("update_edelmetall.py", "plan"))
        self.assertFalse(self.aufgerufen("update_fonds.py", "plan"))
        aa = b["teile"]["aktienanleihen"]
        self.assertIs(aa["ok"], True)
        self.assertEqual(aa["warnungen"], ["seite: 2, fehler: Zeitüberschreitung"])

    def test_fehler_ohne_dateien(self):
        self.aendere("update_biallo.py plan", ausgabe={"fehler": ["Zu wenige Angebote gelesen (3)"], "dateien": []})
        self.aendere("update_maerkte.js plan", ausgabe={"fehler": [f"Papier {i}: kein Kurs" for i in range(7)]})
        _, b = self.holen()
        fd = b["teile"]["festgeld_darlehen"]
        self.assertIs(fd["ok"], False)
        self.assertIn("Zu wenige", fd["fehler"])
        self.assertFalse((self.stand / "festgeld" / "liste.json").exists())
        m = b["teile"]["maerkte"]
        self.assertIs(m["ok"], True)
        self.assertEqual(m["warnungen"], [f"Papier {i}: kein Kurs" for i in range(5)])
        self.assertTrue((self.stand / "maerkte" / "movers.json").exists())

    def test_kuerzt_log_news(self):
        start = date(2025, 1, 1)
        for i in range(305):
            schreibe(self.stand / "log" / f"l{i:03d}.json", {"datum": (start + timedelta(days=i)).isoformat()})
        for i in range(302):
            schreibe(self.stand / "news" / f"n{i:03d}.json", {"datum": (start + timedelta(days=i)).isoformat()})
        self.holen()
        log = sorted(p.stem for p in (self.stand / "log").glob("*.json"))
        news = sorted(p.stem for p in (self.stand / "news").glob("*.json"))
        self.assertEqual(len(log), 300)
        self.assertEqual(len(news), 300)
        self.assertIn("2026-12-21", log)
        self.assertNotIn("l005", log)
        self.assertIn("l006", log)
        self.assertNotIn("n001", news)
        self.assertIn("n002", news)


class HandelTest(unittest.TestCase):
    def test_handel_seit(self):
        for von, bis, soll in (
                ("2026-12-18T22:41:00+01:00", "2026-12-19T00:41:00+01:00", False),   # Freitag nach Schluss
                ("2026-12-18T20:41:00+01:00", "2026-12-19T00:41:00+01:00", True),    # der Freitagabend fehlt noch
                ("2026-12-18T22:41:00+01:00", "2026-12-21T06:41:00+01:00", False),   # Montag vor Handelsbeginn
                ("2026-12-18T22:41:00+01:00", "2026-12-21T08:41:00+01:00", True),
                ("2026-12-21T12:41:00+01:00", "2026-12-21T14:41:00+01:00", True),
                ("2026-12-21T21:45:00Z", "2026-12-22T01:41:00Z", False),             # 22:45 Uhr deutscher Zeit
                ("2026-12-15T23:50:00+01:00", "2026-12-20T02:41:00+01:00", True),    # tagelang nichts geholt
                (None, "2026-12-19T10:41:00+01:00", True), ("kaputt", "2026-12-19T10:41:00+01:00", True)):
            self.assertIs(nacht.handel_seit(von, nacht.zeitpunkt(bis)), soll, (von, bis))


class VeroeffentlichenTest(unittest.TestCase):
    """web/veroeffentlichen.sh, nur in einer Kopie des Projekts (Skript, functions/, lib/, stand/) in einem
    Temp-Ordner, deren origin ein leeres Git-Projekt im selben Temp-Ordner ist."""

    def test_veroeffentlichen_ein_commit(self):
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            projekt, origin = d / "projekt", d / "origin.git"
            (projekt / "web").mkdir(parents=True)
            shutil.copy(REPO / "web" / "veroeffentlichen.sh", projekt / "web" / "veroeffentlichen.sh")
            shutil.copytree(REPO / "functions", projekt / "functions")
            shutil.copytree(REPO / "lib", projekt / "lib")
            schreibe(projekt / "stand" / "angebote" / "a1.json", {"bank": "A"})
            subprocess.run(["git", "init", "-q", "--bare", str(origin)], check=True)
            subprocess.run(["git", "init", "-q", str(projekt)], check=True)
            subprocess.run(["git", "-C", str(projekt), "remote", "add", "origin", str(origin)], check=True)
            schreibe(d / "ausgabe" / "public" / "index.html", {"seite": 1})
            env = {**os.environ, "GIT_AUTHOR_NAME": "Test", "GIT_AUTHOR_EMAIL": "test@example.test",
                   "GIT_COMMITTER_NAME": "Test", "GIT_COMMITTER_EMAIL": "test@example.test"}
            for name in ("GITHUB_TOKEN", "GITHUB_ACTIONS", "STAND"):
                env.pop(name, None)
            skript = projekt / "web" / "veroeffentlichen.sh"
            for _ in range(2):
                r = subprocess.run(["bash", str(skript), str(d / "ausgabe")], capture_output=True, text=True,
                                   timeout=60, env=env)
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            git = ["git", "--git-dir", str(origin)]
            log = subprocess.run(git + ["log", "--format=%an %s", "seite"], capture_output=True, text=True, check=True)
            self.assertEqual(len(log.stdout.splitlines()), 1, log.stdout)
            self.assertTrue(log.stdout.startswith("Test Seite "), log.stdout)
            baum = subprocess.run(git + ["ls-tree", "-r", "--name-only", "seite"], capture_output=True, text=True,
                                  check=True).stdout.splitlines()
            self.assertIn("public/index.html", baum)
            self.assertIn("stand/angebote/a1.json", baum)
            self.assertIn("functions/api/einstellungen.js", baum)
            self.assertIn("lib/api.js", baum)
            self.assertFalse(any(p.startswith("web/") for p in baum), baum)
            # ein Ordner mit fremden Dateien (hier die Projekt-Kopie selbst) wird abgelehnt, nichts gelöscht
            r = subprocess.run(["bash", str(skript), str(projekt)], capture_output=True, text=True, timeout=60, env=env)
            self.assertNotEqual(r.returncode, 0)
            self.assertIn("fremde Dateien", r.stderr)
            self.assertTrue((projekt / "functions" / "api" / "einstellungen.js").exists())
            self.assertTrue((projekt / ".git").is_dir())


class NachtPruefeTest(unittest.TestCase):
    JETZT = "2026-12-21T04:00:00+01:00"

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.stand = Path(self._tmp.name) / "stand"
        s = self.stand
        schreibe(s / "meta" / "status.json", {"stand": "2026-12-20"})
        schreibe(s / "festgeld" / "liste.json", {"stand": "2026-12-21T03:06:13+01:00"})
        schreibe(s / "darlehen" / "liste.json", {"stand": "2026-12-21T03:22:12+01:00"})
        schreibe(s / "aktienanleihen" / "liste.json", {"stand": "2026-12-19T18:07:28.079Z"})
        schreibe(s / "edelmetalle" / "liste.json", {"stand": "2026-12-20T09:25:16+01:00"})
        schreibe(s / "krypto" / "liste.json", {"stand": "2026-12-20T09:25:40+01:00"})
        schreibe(s / "vorsorge" / "liste.json", {"stand": "2026-12-20T02:41:00+01:00"})
        schreibe(s / "versicherung" / "liste.json", {"stand": "2026-12-20T02:41:00+01:00"})
        schreibe(s / "maerkte" / "movers.json", {"stand": "2026-12-20T08:52:56.043Z"})
        schreibe(s / "maerkte" / "anleihen.json", {"stand": "2026-12-20T09:23:13.819Z"})
        schreibe(s / "fonds" / "DE0000000001.json", {"aktualisiert": "2026-12-10T18:04:18+01:00"})
        schreibe(s / "fonds" / "DE0000000002.json", {"aktualisiert": "2026-12-20T18:04:18+01:00"})
        schreibe(s / "meta" / "bauspar.json", {"geprueft": "2026-12-13"})
        frisch = {"ok": True, "start": "2026-12-21T03:30:00+01:00", "dauer": 10, "ops": 1, "warnungen": [], "fehler": "",
                  "letzterErfolg": "2026-12-21T03:30:00+01:00"}
        self.bericht = {"lauf": "2026-12-21T03:23:00+01:00", "hinweise": {"tagesgeld": [], "bauspar": []},
                        "teile": {t: dict(frisch) for t in TEILE}}
        self.bericht["teile"]["bauspar"]["letzterErfolg"] = "2026-12-14T03:50:00+01:00"
        schreibe(s / "bericht.json", self.bericht)

    def tearDown(self):
        self._tmp.cleanup()

    def pruefe(self):
        r = subprocess.run([sys.executable, "-I", str(NACHT), "pruefe", "--stand", str(self.stand), "--jetzt", self.JETZT],
                           capture_output=True, text=True, timeout=60)
        self.assertNotIn("Traceback", r.stderr)
        return r.returncode, [z for z in r.stdout.splitlines() if z.strip()]

    def test_pruefe_ok(self):
        code, zeilen = self.pruefe()
        self.assertEqual(code, 0, zeilen)

    def test_pruefe_alter_teil(self):
        t = self.bericht["teile"]
        t["fonds"]["letzterErfolg"] = "2026-12-18T03:40:00+01:00"
        t["bauspar"]["letzterErfolg"] = "2026-12-12T03:50:00+01:00"
        t["aktienanleihen"].update(ok=False, letzterErfolg=None, fehler="update_aa.js holen: beendet mit Code 1")
        schreibe(self.stand / "bericht.json", self.bericht)
        code, zeilen = self.pruefe()
        self.assertEqual(code, 1)
        self.assertEqual(len(zeilen), 3, zeilen)
        self.assertTrue(any(z.startswith("Fonds:") for z in zeilen), zeilen)
        self.assertTrue(any(z.startswith("Bausparen:") for z in zeilen), zeilen)
        self.assertTrue(any(z.startswith("Aktienanleihen:") for z in zeilen), zeilen)

    def test_pruefe_aktienanleihen_ueber_das_wochenende(self):
        # von Freitagabend bis Montag früh gibt es nichts Neues: kein Alarm
        self.bericht["teile"]["aktienanleihen"]["letzterErfolg"] = "2026-12-18T22:45:00+01:00"
        schreibe(self.stand / "bericht.json", self.bericht)
        code, zeilen = self.pruefe()
        self.assertEqual(code, 0, zeilen)
        self.bericht["teile"]["aktienanleihen"]["letzterErfolg"] = "2026-12-16T22:45:00+01:00"
        schreibe(self.stand / "bericht.json", self.bericht)
        code, zeilen = self.pruefe()
        self.assertEqual((code, len(zeilen)), (1, 1), zeilen)
        self.assertIn("länger als 4 Tage", zeilen[0])

    def test_pruefe_inflation_hat_mehr_zeit(self):
        # Die Zahlen kommen monatlich, und die Seite kennt die letzten: Erst nach zwei Wochen ohne Abruf gibt es eine Meldung
        for erfolg, soll in (("2026-12-08T04:00:00+01:00", 0), ("2026-12-06T04:00:00+01:00", 1)):
            self.bericht["teile"]["inflation"]["letzterErfolg"] = erfolg
            schreibe(self.stand / "bericht.json", self.bericht)
            code, zeilen = self.pruefe()
            self.assertEqual((code, len(zeilen)), (soll, soll), zeilen)
        self.assertIn("Inflationsrechner:", zeilen[0])
        self.assertIn("länger als 14 Tage", zeilen[0])

    def test_pruefe_alte_daten(self):
        schreibe(self.stand / "meta" / "status.json", {"stand": "2026-12-16"})
        schreibe(self.stand / "fonds" / "DE0000000002.json", {"aktualisiert": "2026-12-14T18:04:18+01:00"})
        schreibe(self.stand / "vorsorge" / "liste.json", {"stand": "2026-12-14T02:41:00+01:00"})
        schreibe(self.stand / "versicherung" / "liste.json", {"stand": "2026-12-14T02:41:00+01:00"})
        (self.stand / "maerkte" / "anleihen.json").unlink()
        code, zeilen = self.pruefe()
        self.assertEqual(code, 1)
        self.assertEqual(len(zeilen), 5, zeilen)
        self.assertTrue(any(z.startswith("Versicherungen:") for z in zeilen), zeilen)
        self.assertTrue(any(z.startswith("Altersvorsorge:") for z in zeilen), zeilen)
        self.assertTrue(any(z.startswith("Tagesgeld:") for z in zeilen), zeilen)
        self.assertTrue(any(z.startswith("Fonds:") for z in zeilen), zeilen)
        self.assertTrue(any(z.startswith("Anleihen:") for z in zeilen), zeilen)


if __name__ == "__main__":
    unittest.main()
