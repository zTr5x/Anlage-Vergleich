// claude-daten.js: In der Claude-Version kommen die großen Sammlungen aus Dateien (daten/), alles andere aus der Datenbank.
// Hier läuft das Skript ohne Browser; fetch liest aus dem Ordner, den web/claude_daten.py aus der Fixture baut.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const STAND = path.join(REPO, 'tests', 'web', 'fixture', 'stand');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-daten-'));
process.on('exit', () => fs.rmSync(TMP, {recursive: true, force: true}));
execFileSync('python3', ['-I', path.join(REPO, 'web', 'claude_daten.py'), '--stand', STAND, '--aus', path.join(TMP, 'daten')], {stdio: 'pipe'});
const lies = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const klar = x => JSON.parse(JSON.stringify(x));   // aus dem anderen Kontext: nur der Inhalt zählt

// geladen: Liste aller Adressen (ohne daten/stand.json, die Uhrzeit holt das Skript gleich am Anfang); stoerung(adresse) darf eine Antwort vorgeben;
// db: was die Datenbank kann (null: keine da); stand: Uhrzeiten, die an die Seite gehen
function seite({stoerung = () => null, db = null} = {}) {
  const geladen = [], stand = [];
  const window = {claude: {use: async n => (n === 'db' ? db : null)}, anlageStand: x => stand.push(x)};
  const fetch = async url => {
    if (url !== 'daten/stand.json') geladen.push(url);
    const s = stoerung(url, geladen.length);
    if (s) return s;
    const f = path.join(TMP, url);
    return fs.existsSync(f) ? {ok: true, status: 200, json: async () => lies(f)} : {ok: false, status: 404, json: async () => null};
  };
  vm.runInNewContext(fs.readFileSync(path.join(REPO, 'claude-daten.js'), 'utf8'), {window, fetch, structuredClone, console});
  return {anlageDb: window.anlageDb, geladen, stand};
}
const einmal = x => new Promise((ok, nein) => x.onSnapshot(ok, nein));

test('jedes Dokument der Fixture ist über die Dateien zu lesen', async () => {
  const {anlageDb} = seite(), db = anlageDb();
  for (const s of ['aktienanleihen', 'bauspar', 'darlehen', 'edelmetalle', 'emkurse', 'festgeld', 'fonds', 'fondsinfo', 'inflation', 'krkurse', 'krypto', 'kurse', 'maerkte', 'versicherung', 'vorsorge'])
    for (const f of fs.readdirSync(path.join(STAND, s))) {
      const id = f.slice(0, -5), d = await db.doc(s + '/' + id).get();
      assert.equal(d.exists, true, s + '/' + id);
      assert.equal(d.id, id);
      assert.deepEqual(klar(d.data()), lies(path.join(STAND, s, f)), s + '/' + id);
    }
});

test('die Uhrzeit der letzten Aktualisierung geht gleich an die Seite', async () => {
  const warte = () => new Promise(r => setTimeout(r, 20));
  const a = seite();
  await warte();
  assert.deepEqual(a.stand, [lies(path.join(STAND, 'bericht.json')).lauf]);
  // fehlt die Datei, bleibt die Zeile leer, und nichts bricht ab
  const b = seite({stoerung: u => (u === 'daten/stand.json' ? {ok: false, status: 404, json: async () => { throw new Error('nein'); }} : null)});
  await warte();
  assert.deepEqual(b.stand, [undefined]);
  assert.equal((await b.anlageDb().collection('fonds').get()).empty, false);
});

test('eine Sammlung kommt als Schnappschuss wie aus der Datenbank', async () => {
  const {anlageDb, geladen} = seite();
  const snap = await einmal(anlageDb().collection('fonds'));
  const ids = fs.readdirSync(path.join(STAND, 'fonds')).map(f => f.slice(0, -5)).sort();
  assert.deepEqual(klar(snap.docs.map(d => d.id)), ids);
  assert.equal(snap.size, ids.length);
  assert.equal(snap.empty, false);
  assert.equal(snap.metadata.fromCache, false);
  // jede Abfrage ist eine eigene Kopie: Was die Seite daran ändert, bleibt bei ihr
  snap.docs[0].data().name = 'geändert';
  assert.notEqual(snap.docs[0].data().name, 'geändert');
  await anlageDb().collection('fonds').get();
  assert.deepEqual(geladen, ['daten/fonds.json']);
});

test('nach dem Abmelden kommt nichts mehr', async () => {
  const {anlageDb} = seite();
  let n = 0;
  anlageDb().collection('fonds').onSnapshot(() => n++)();
  await new Promise(r => setTimeout(r, 50));
  assert.equal(n, 0);
});

test('unbekanntes Dokument: gibt es nicht, ungültige Kennung: gar keine Anfrage', async () => {
  const {anlageDb, geladen} = seite();
  assert.equal((await anlageDb().doc('kurse/XX0000000000').get()).exists, false);
  assert.equal((await anlageDb().doc('maerkte/gibtsnicht').get()).exists, false);
  const vorher = geladen.length;
  for (const id of ['..', '../index', '', 'a b']) assert.equal((await anlageDb().doc('maerkte/' + id).get()).exists, false, id);
  assert.equal(geladen.length, vorher);
});

test('fehlt eine Datei oder antwortet sie nicht, gibt es eine Meldung, und der nächste Versuch lädt neu', async () => {
  for (const status of [404, 500]) {
    const {anlageDb, geladen} = seite({stoerung: (u, n) => (n === 1 ? {ok: false, status, json: async () => null} : null)});
    await assert.rejects(einmal(anlageDb().collection('krypto')), undefined, String(status));
    const snap = await einmal(anlageDb().collection('krypto'));
    assert.equal(snap.size, 1);
    assert.deepEqual(geladen, ['daten/krypto.json', 'daten/krypto.json']);
  }
});

test('alles andere kommt aus der Datenbank, die großen Sammlungen nie', async () => {
  const rufe = [];
  const teil = weg => ({
    orderBy: (...a) => teil([...weg, 'orderBy ' + a.join(' ')]), limit: n => teil([...weg, 'limit ' + n]),
    onSnapshot: ok => { rufe.push(weg.join(' > ')); ok({docs: [], echt: true}); return () => rufe.push('ab'); },
    get: async () => { rufe.push(weg.join(' > ') + ' get'); return {exists: true, echt: true}; },
    set: async x => { rufe.push(weg.join(' > ') + ' set ' + JSON.stringify(x)); },
  });
  const {anlageDb} = seite({db: {collection: n => teil(['collection ' + n]), doc: p => teil(['doc ' + p])}});
  const db = anlageDb();
  assert.equal((await einmal(db.collection('marktnews').orderBy('datum', 'desc').limit(40))).echt, true);
  assert.equal((await db.doc('meta/bauspar').get()).echt, true);
  await db.doc('fondswunsch/DE0008474024').set({isin: 'DE0008474024'});
  const ab = db.collection('marktnews').onSnapshot(() => {});
  await new Promise(r => setTimeout(r, 10));
  ab();
  await einmal(db.collection('fonds'));
  await db.doc('kurse/DE0008474024').get();
  assert.deepEqual(rufe, ['collection marktnews > orderBy datum desc > limit 40', 'doc meta/bauspar get',
    'doc fondswunsch/DE0008474024 set {"isin":"DE0008474024"}', 'collection marktnews', 'ab']);
});

test('ohne Datenbank: Fonds sind trotzdem da, nur der Rest meldet einen Fehler', async () => {
  const {anlageDb} = seite({db: null});
  await assert.rejects(einmal(anlageDb().collection('marktnews').orderBy('datum', 'desc').limit(40)));
  await assert.rejects(anlageDb().doc('meta/bauspar').get());
  assert.ok((await einmal(anlageDb().collection('fonds'))).size > 0);
});
