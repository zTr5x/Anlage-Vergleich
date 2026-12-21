// Tests für update_maerkte.js plan: Anleihen-Dokumente aus einem Rohlauf (ohne Netz)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HEUTE = new Date().toISOString().slice(0, 10);

function zeile(i, name, extra = {}) {
  const jahr = 2027 + (i % 20);
  return {id: String(100000 + i), name, emittent: null, kurs: 99 + (i % 5) / 10, datum: HEUTE, rendite: 2 + (i % 30) / 10,
    faellig: `${jahr}-0${1 + (i % 9)}-15`, kupon: 1 + (i % 7) / 4, kupontyp: 'Fest', zins: 'Jahr', naechster: null, v30: 1000,
    stz: 0.5, mdur: 3, min: 1000, stk: 1000, isin: 'XS' + String(1000000000 + i), wkn: null, ausgabe: '2020-01-15', volumen: 1e9, ...extra};
}
const bund = n => Array.from({length: n}, (_, i) => zeile(i, `BUNDESREP.DEUTSCHLAND ANL.V.20${10 + (i % 15)}(20${30 + (i % 20)})`, {isin: 'DE000' + String(1000000 + i)}));
const firmen = n => Array.from({length: n}, (_, i) => zeile(200 + i, `FIRMA ${i} SA EO-MEDIUM-TERM NOTES 2020(30)`, {emittent: `Firma ${i} S.A.`, land: i % 2 ? 'FR' : 'DE'}));
const staaten = n => Array.from({length: n}, (_, i) => i % 2
  ? zeile(400 + i, 'FRANKREICH EO-OAT 2020(30)', {land: 'FR', isin: 'FR' + String(1000000000 + i)})
  : zeile(400 + i, 'ITALIEN, REPUBLIK EO-B.T.P. 2019(27)', {land: 'IT', isin: 'IT' + String(1000000000 + i)}));

function plan(anleihen) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maerkte-'));
  const roh = path.join(dir, 'roh.json');
  fs.writeFileSync(roh, JSON.stringify({zeit: new Date().toISOString(), fehler: [], anleihen}));
  const out = execFileSync('node', [path.join(REPO, 'update_maerkte.js'), 'plan', '--roh', roh, '--ops-dir', path.join(dir, 'ops')], {encoding: 'utf8'});
  const res = JSON.parse(out);
  const docs = {};
  for (const e of (res.dateien || []).flat()) docs[e.path] = JSON.parse(fs.readFileSync(e.file_path, 'utf8'));
  return {res, docs};
}

test('Euro-Staaten kommen in ein eigenes Dokument, mit Land und ohne Inflations- und Strip-Anleihen', () => {
  const st = [...staaten(32),
    zeile(500, 'FRANKREICH EO-INFL.INDEX-LKD OAT 2018(29)', {land: 'FR', isin: 'FR0013341682'}),
    zeile(501, 'ITALIEN, REPUBLIK EO-B.T.P.ITALIA 2020(28)', {land: 'IT', isin: 'IT0005410912'}),
    zeile(502, 'FRANKREICH EO-OAT STRIPS 2020(30)', {land: 'FR', isin: 'FR0013508470'})];
  const {res, docs} = plan({bund: bund(30), firmen: firmen(30), staaten: st});
  assert.ok(docs['maerkte/anleihen'], 'maerkte/anleihen fehlt');
  const d = docs['maerkte/staaten'];
  assert.ok(d, 'maerkte/staaten fehlt: ' + JSON.stringify(res));
  assert.equal(d.staaten.length, 32);
  assert.ok(d.staaten.every(x => x.land === 'FR' || x.land === 'IT'));
  assert.ok(!d.staaten.some(x => ['FR0013341682', 'IT0005410912', 'FR0013508470'].includes(x.isin)));
  assert.equal(d.raus.staaten, 3);
  assert.ok(d.staaten.every((x, i, a) => !i || a[i - 1].faellig <= x.faellig), 'nach Fälligkeit sortiert');
  assert.match(d.quelle, /comdirect/);
  assert.equal(res.anleihen.staaten, 32);
  assert.ok(!('staaten' in docs['maerkte/anleihen']), 'Staaten nicht im alten Dokument');
});

test('Unternehmensanleihen behalten das Land des Emittenten', () => {
  const {docs} = plan({bund: bund(30), firmen: firmen(30), staaten: staaten(30)});
  const f = docs['maerkte/anleihen'].firmen;
  assert.equal(f.length, 30);
  assert.deepEqual([...new Set(f.map(x => x.land))].sort(), ['DE', 'FR']);
});

test('zu wenige Staatsanleihen: das Dokument wird nicht geschrieben', () => {
  const {res, docs} = plan({bund: bund(30), firmen: firmen(30), staaten: staaten(10)});
  assert.ok(docs['maerkte/anleihen']);
  assert.ok(!docs['maerkte/staaten']);
  assert.ok(res.fehler.some(f => /staaten/i.test(f)), JSON.stringify(res.fehler));
});

test('Rohlauf ohne Staaten (alter Stand): kein Staaten-Dokument und keine Meldung dazu', () => {
  const {res, docs} = plan({bund: bund(30), firmen: firmen(30)});
  assert.ok(docs['maerkte/anleihen']);
  assert.ok(!docs['maerkte/staaten']);
  assert.ok(!res.fehler.some(f => /staaten/i.test(f)), JSON.stringify(res.fehler));
});

test('Euro-Staaten: nur der Zentralstaat, keine Regionen und Städte', () => {
  const st = [...staaten(30),
    zeile(600, 'COMUNIDAD AUTÓNOMA DE MADRID EO-OBL. 2021(28)', {land: 'ES', isin: 'ES00001010G6', emittent: '--'}),
    zeile(601, 'MADRID, COMUNIDAD AUTONOMA EO-OBL. 2022(32)', {land: 'ES', isin: 'ES0000101123', emittent: 'Comunidad Autónoma de Madrid'}),
    zeile(602, 'JUNTA DE ANDALUCIA EO-BONOS 2020(30)', {land: 'ES', isin: 'ES0000090862', emittent: 'Junta de Andalucía'}),
    zeile(603, 'MAILAND, STADT EO-ANL. 2005(35)', {land: 'IT', isin: 'IT0003853021', emittent: 'Mailand, Stadt'}),
    zeile(604, '2.5% FRANCE BDS 24.09.27 SEN(132249726)', {land: 'FR', isin: 'FR001400NBC6', emittent: '--'}),
    zeile(605, '3,45% BUNDESANL. 2023-2030/4', {land: 'AT', isin: 'AT0000A38239', emittent: '--'}),
    zeile(606, 'SPANIEN EO-BONOS 2023(33)', {land: 'ES', isin: 'ES0000012L52', emittent: 'Spanien, Königreich'}),
    zeile(607, 'NIEDERLANDE EO-ANL. 2023(33)', {land: 'NL', isin: 'NL0015001AM2', emittent: 'Niederlande, Königreich der'})];
  const {docs} = plan({bund: bund(30), firmen: firmen(30), staaten: st});
  const isins = new Set(docs['maerkte/staaten'].staaten.map(x => x.isin));
  for (const i of ['ES00001010G6', 'ES0000101123', 'ES0000090862', 'IT0003853021']) assert.ok(!isins.has(i), i + ' ist kein Zentralstaat');
  for (const i of ['FR001400NBC6', 'AT0000A38239', 'ES0000012L52', 'NL0015001AM2']) assert.ok(isins.has(i), i + ' fehlt');
});

test('Hundertjährige Anleihen: das zweistellige Fälligkeitsjahr der Liste liegt im nächsten Jahrhundert', () => {
  // Der Finder zeigt die Fälligkeit als TT.MM.JJ: "20.09.17" ist bei einer gehandelten Anleihe 2117, nicht 2017
  const st = [...staaten(30), zeile(610, '2,10% BUNDESANL. 2017-2117/3', {land: 'AT', isin: 'AT0000A1XML2', emittent: 'Österreich, Republik',
    faellig: '2017-09-20', ausgabe: '2017-09-20', kurs: 57.9, rendite: 3.765})];
  const fi = [...firmen(30), zeile(611, 'ENGIE S.A. EO-MED.-TERM NOTES 2011(2111)', {land: 'FR', isin: 'FR0011022474', emittent: 'Engie S.A.',
    faellig: '2011-03-16', ausgabe: '2011-03-16'})];
  const {docs} = plan({bund: bund(30), firmen: fi, staaten: st});
  assert.equal(docs['maerkte/staaten'].staaten.find(x => x.isin === 'AT0000A1XML2')?.faellig, '2117-09-20');
  assert.equal(docs['maerkte/anleihen'].firmen.find(x => x.isin === 'FR0011022474')?.faellig, '2111-03-16');
  // gewöhnliche Fälligkeiten bleiben, wie sie sind
  assert.ok(docs['maerkte/staaten'].staaten.filter(x => x.isin !== 'AT0000A1XML2').every(x => /^20[2-4]\d-/.test(x.faellig)));
});

test('Kurs unter 40 %: lange Anleihen mit kleinem Kupon bleiben, Pleitekandidaten nicht', () => {
  const bu = [...bund(30), zeile(620, 'BUNDESREP.DEUTSCHLAND ANL.V.2021 (2052)', {isin: 'DE0001102572', kurs: 39.71, rendite: 3.637, faellig: '2052-08-15', kupon: 0})];
  const st = [...staaten(30), zeile(621, '0.5% FRANCE BDS 25.05.72 SEN(59524425)', {land: 'FR', isin: 'FR0013480613', emittent: 'Frankreich, Republik',
    kurs: 22.59, rendite: 4.572, faellig: '2072-05-25', kupon: 0.5})];
  const fi = [...firmen(30),
    zeile(622, 'PLATFORM GROUP SE & CO. KGAA ANLEIHE V.2024(2024/2028)', {isin: 'NO0013256834', kurs: 27.5, rendite: 165.43, faellig: '2028-07-11'}),
    zeile(623, 'GARFUNKELUX HOLDCO 3 S.A. EO-NOTES 2025(28) REG.S', {isin: 'XS3000000001', kurs: 0.05, rendite: null, faellig: '2028-11-01'}),
    zeile(624, 'BEISPIEL AG EO-ANL. 2021(31)', {isin: 'DE000A3E5000', kurs: 38, rendite: 22, faellig: '2031-05-01'})];
  const {docs} = plan({bund: bu, firmen: fi, staaten: st});
  assert.ok(docs['maerkte/anleihen'].bund.some(x => x.isin === 'DE0001102572'), 'Bund 2052 fehlt');
  assert.ok(docs['maerkte/staaten'].staaten.some(x => x.isin === 'FR0013480613'), 'Frankreich 2072 fehlt');
  const f = new Set(docs['maerkte/anleihen'].firmen.map(x => x.isin));
  for (const i of ['NO0013256834', 'XS3000000001', 'DE000A3E5000']) assert.ok(!f.has(i), i + ' sollte draußen bleiben');
});
