// Tests für update_maerkte.js plan: Anleihen-Dokumente aus einem Rohlauf (ohne Netz)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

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

function plan(anleihen, mehr = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maerkte-'));
  const roh = path.join(dir, 'roh.json');
  fs.writeFileSync(roh, JSON.stringify({zeit: new Date().toISOString(), fehler: [], anleihen}));
  const out = execFileSync('node', [path.join(REPO, 'update_maerkte.js'), 'plan', '--roh', roh, '--ops-dir', path.join(dir, 'ops'), ...mehr], {encoding: 'utf8'});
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

/* ---------- Herausgeber-Gruppen: Bundesländer, EU und Förderbanken, Banken ---------- */
const land = n => Array.from({length: n}, (_, i) => zeile(700 + i, `BERLIN, LAND LANDESSCH.V.20${10 + (i % 15)}(2030)AUSG.${i}`, {emittent: 'Berlin, Land', land: 'DE'}));
const foerder = n => Array.from({length: n}, (_, i) => zeile(800 + i, `EUROPAEISCHE UNION EO-MEDIUM-TERM NOTES 20${10 + (i % 15)}(30)`, {emittent: 'Europäische Union', land: null}));
const banken = n => Array.from({length: n}, (_, i) => zeile(900 + i, `DEUTSCHE BANK AG FESTZINSANL. V.2025(2028/20${30 + (i % 20)})`, {emittent: 'Deutsche Bank AG', land: 'DE'}));
const alleGruppen = () => ({bund: bund(30), firmen: [...firmen(30), ...foerder(30), ...banken(30)], staaten: [...staaten(30), ...land(30)]});
const nach = (d, isin) => Object.values(d).filter(Array.isArray).flat().find(x => x.isin === isin);

test('Bundesländer, EU und Förderbanken und Banken stehen je in einem eigenen Dokument', () => {
  const a = alleGruppen();
  const f = [
    zeile(1000, 'NORDRHEIN-WESTFALEN, LAND MTN LSA V.18(28) REIHE 1456', {emittent: 'Nordrhein-Westfalen, Land', land: 'DE', isin: 'DE000NRW0K11'}),
    zeile(1001, 'SCHLESWIG-HOLSTEIN, LAND LANDESSCHATZANW.V.23(33) A.1', {emittent: '--', land: 'DE', isin: 'DE000SHFM8G9'.slice(0, 11) + '9'}),
    zeile(1002, 'SAARLAND, LAND LANDESSCHATZ R.1 V.2023(2030)', {emittent: 'Saarland', land: 'DE', isin: 'DE000A351QX5'}),
    zeile(1003, 'KONSORTIUM MV,RP,SH LAENDERSCH.NR.68 V.2026(2031)', {emittent: 'Emissionskonsortium der gemeinsamen Länderschatzanweisungen bestehend aus de', land: null, isin: 'DE000A3512L8'}),
    zeile(1004, 'LANDESHAUPTSTADT MUENCHEN INH.-SCHV. V.2026 (2036)', {emittent: 'Landeshauptstadt München', land: 'DE', isin: 'DE000A4DE9X7'}),
    zeile(1005, 'DORTMUND, STADT INH.-SCHULDV.V. 2026(2035)', {emittent: 'Dortmund, Stadt', land: 'DE', isin: 'DE000A4DFWZ3'}),
    zeile(1010, 'KREDITANST.F.WIEDERAUFBAU MED.TERM NTS. V.25(30)', {emittent: 'Kreditanstalt für Wiederaufbau', land: 'DE', isin: 'DE000A382475'}),
    zeile(1011, 'NRW.BANK MTN-IHS AUSG. 0AR V.22(32)', {emittent: '--', land: 'DE', isin: 'DE000NWB0AR8'}),
    zeile(1012, 'EUROPEAN INVESTMENT BANK EO-MEDIUM-TERM NOTES 2023(30)', {emittent: 'European Investment Bank (EIB)', land: null, isin: 'XS2587298204'}),
    zeile(1013, 'EFSF EO-MEDIUM-TERM NOTES 2020(27)', {emittent: 'European Financial Stability Facility [EFSF]', land: 'LU', isin: 'EU000A2SCAC2'}),
    zeile(1014, 'INTERNATIONAL BK REC. DEV. EO-MED.-TERM NTS 2020(30)', {emittent: 'International Bank for Reconstruction and Development', land: null, isin: 'XS2122895506'}),
    zeile(1015, 'LANDESKREDITBANK BAD.WUERTT.-FOERDERBANK MTN 23(30)', {emittent: 'Landeskreditbank Baden-Württemberg - Förderbank', land: 'DE', isin: 'DE000A30V2V0'}),
    zeile(1016, 'BAYERISCHE LANDESBODENKREDIT. IHS V.2024(2034)', {emittent: 'Bayerische Landesbodenkreditanstalt', land: 'DE', isin: 'DE000A0Z1UQ7'}),
    zeile(1017, 'INSTITUTO DE CREDITO OFICIAL EO-MED.-TERM NOTES 2024(30)', {emittent: 'Instituto de Credito Oficial', land: 'ES', isin: 'XS2793252060'}),
    zeile(1018, 'RABOBANK NEDERLAND EO-MED.-TERM NOTES 2010(30)', {emittent: 'Coöperatieve Rabobank U.A.', land: 'NL', isin: 'XS0557252417'}),
    zeile(1020, 'LANDESBANK BADEN-WUERTTEMBERG FESTZINS-ANLEIHE 26(29)', {emittent: '--', land: 'DE', isin: 'DE000LB5ZWA1'}),
    zeile(1021, 'DZ HYP AG MTN-HYP.PFBR.1254 23(32)', {emittent: 'DZ HYP AG', land: 'DE', isin: 'DE000A351XK8'}),
    zeile(1022, 'SPARKASSE HANNOVER OEFF.PFDBR.R.3 23(28)', {emittent: 'Sparkasse Hannover', land: 'DE', isin: 'DE000A351Y11'}),
    zeile(1023, '4.875% RCI BANQUE SA BDS 21.09.28 SEN(121770399)', {emittent: '--', land: 'FR', isin: 'FR001400F0U6'}),
    zeile(1024, 'GOLDMAN SACHS GROUP INC., THE EO-NOTES 2016(28)', {emittent: 'The Goldman Sachs Group Inc.', land: 'US', isin: 'XS1362373224'}),
    zeile(1025, 'DEUTSCHE PFANDBRIEFBANK AG MTN R.35438 V.26(29)', {emittent: 'Deutsche Pfandbriefbank AG', land: 'DE', isin: 'DE000A382616'}),
    zeile(1026, 'NORDDEUTSCHE LANDESBANK -GZ- MTN-PFBR.V.26(2033)', {emittent: '--', land: 'DE', isin: 'DE000NLB5AA1'})];
  a.firmen.push(...f);
  const {res, docs} = plan(a);
  const L = docs['maerkte/laender'], F = docs['maerkte/foerder'], B = docs['maerkte/banken'], U = docs['maerkte/anleihen'];
  assert.ok(L && F && B && U, 'Dokumente fehlen: ' + JSON.stringify(res));
  assert.equal(L.laender.length, 36);
  assert.equal(F.foerder.length, 38);
  assert.equal(B.banken.length, 38);
  assert.equal(U.firmen.length, 30, 'nur Unternehmen im Dokument anleihen');
  const e = (d, i) => { const x = nach(d, i); return x ? [x.ek, x.e] : null; };
  assert.deepEqual(e(L, 'DE000NRW0K11'), ['landnw', 'Nordrhein-Westfalen']);
  assert.deepEqual(e(L, f[1].isin), ['landsh', 'Schleswig-Holstein']);
  assert.deepEqual(e(L, 'DE000A351QX5'), ['landsl', 'Saarland']);
  assert.deepEqual(e(L, 'DE000A3512L8'), ['landgemeinsam', 'Mehrere Bundesländer']);
  assert.deepEqual(e(L, 'DE000A4DE9X7'), ['stadtmuenchen', 'Stadt München']);
  assert.deepEqual(e(L, 'DE000A4DFWZ3'), ['stadtdortmund', 'Stadt Dortmund']);
  assert.deepEqual(e(F, 'DE000A382475'), ['kfw', 'KfW']);
  assert.deepEqual(e(F, 'DE000A0Z1UQ7'), ['bayernlabo', 'BayernLabo']);
  assert.deepEqual(e(F, 'XS2793252060'), ['ico', 'ICO Spanien']);
  assert.deepEqual(e(B, 'XS0557252417'), ['rabobank', 'Rabobank']);
  assert.deepEqual(e(F, 'DE000NWB0AR8'), ['nrwbank', 'NRW.BANK']);
  assert.deepEqual(e(F, 'XS2587298204'), ['eib', 'Europäische Investitionsbank']);
  assert.deepEqual(e(F, 'EU000A2SCAC2'), ['efsf', 'EFSF']);
  assert.deepEqual(e(F, 'XS2122895506'), ['weltbank', 'Weltbank']);
  assert.deepEqual(e(F, 'DE000A30V2V0'), ['lbank', 'L-Bank']);
  assert.deepEqual(e(B, 'DE000LB5ZWA1'), ['lbbw', 'LBBW']);
  assert.deepEqual(e(B, 'XS1362373224'), ['goldman', 'Goldman Sachs']);
  assert.deepEqual(e(B, 'FR001400F0U6'), ['rci', 'RCI Banque']);
  assert.equal(nach(B, 'DE000A351XK8').pfand, 'h', 'Hypothekenpfandbrief');
  assert.equal(nach(B, 'DE000A351Y11').pfand, 'o', 'öffentlicher Pfandbrief');
  assert.equal(nach(B, 'DE000NLB5AA1').pfand, true, 'Pfandbrief ohne nähere Angabe');
  for (const i of ['DE000LB5ZWA1', 'DE000A382616']) assert.ok(!('pfand' in nach(B, i)), i + ' ist kein Pfandbrief');
  assert.equal(nach(B, 'XS1362373224').land, 'US');
  assert.deepEqual(res.anleihen, {bund: 30, firmen: 30, staaten: 30, laender: 36, foerder: 38, banken: 38});
});

test('Staaten außerhalb des Euroraums sind dabei, auch wenn der Finder sie als Unternehmen führt', () => {
  const a = alleGruppen();
  a.staaten.push(zeile(1100, 'POLEN, REPUBLIK EO-MEDIUM-TERM NOTES 2024(34)', {emittent: 'Polen, Republik', land: 'PL', isin: 'XS2746102479'}),
    zeile(1101, 'ISRAEL EO-MEDIUM-TERM NOTES 2023(26/27)', {emittent: 'Israel, Staat', land: 'IL', isin: 'XS1936100483'}),
    zeile(1102, 'UNBEKANNTES LAND EO-NOTES 2023(30)', {emittent: 'Unbekannt, Republik', land: null, isin: 'XS1936100491'}));
  a.firmen.push(zeile(1103, 'RUMAENIEN EO-MED.-TERM NTS 2019(49)REG.S', {emittent: 'Rumänien, Republik', land: 'RO', isin: 'XS1968706876'}),
    zeile(1104, 'BUNDESREP.DEUTSCHLAND ANL.V.2020 (2035)', {emittent: 'Deutschland, Bundesrepublik', land: 'DE', isin: 'DE0001102515'}),
    zeile(1105, a.bund[0].name, {emittent: 'Deutschland, Bundesrepublik', land: 'DE', isin: a.bund[0].isin}),
    zeile(1106, 'BUNDESREP.DEUTSCHLAND KUPONS PER 4.1.2037', {emittent: 'Deutschland, Bundesrepublik', land: 'DE', isin: 'DE0001142347'}));
  const {docs} = plan(a);
  const st = docs['maerkte/staaten'];
  assert.equal(nach(st, 'XS2746102479')?.land, 'PL');
  assert.equal(nach(st, 'XS1936100483')?.land, 'IL');
  assert.equal(nach(st, 'XS1968706876')?.land, 'RO');
  assert.ok(!nach(st, 'XS1936100491'), 'Staat ohne bekanntes Land bleibt draußen');
  const bu = docs['maerkte/anleihen'].bund;
  assert.ok(bu.some(x => x.isin === 'DE0001102515' && x.art === 'anl'), 'Bundesanleihe aus einer anderen Abfrage fehlt');
  assert.equal(bu.length, 31, 'dieselbe ISIN zählt nur einmal, abgetrennte Kupons gar nicht');
});

test('Regionen und Städte anderer Länder kommen in keine Gruppe, jede ISIN nur in eine', () => {
  const a = alleGruppen();
  a.firmen.push(zeile(1200, 'COMUNIDAD AUTÓNOMA DE MADRID EO-OBL. 2023(33)', {emittent: 'Comunidad Autónoma de Madrid', land: 'ES', isin: 'ES00001010M4'}),
    zeile(1201, 'JUNTA DE ANDALUCÍA EO-OBL. 2026(36)', {emittent: 'Junta de Andalucía', land: 'ES', isin: 'ES0000090981'}),
    zeile(1202, 'MAILAND, STADT EO-ANL. 2005(35)', {emittent: 'Mailand, Stadt', land: 'IT', isin: 'IT0003853021'}),
    zeile(1203, 'BERLIN, LAND LANDESSCH.V.2019(2029)AUSG.509', {emittent: 'Berlin, Land', land: 'DE', isin: 'DE000A2NB9P4'}));
  a.staaten.push(zeile(1204, 'BERLIN, LAND LANDESSCH.V.2019(2029)AUSG.509', {emittent: 'Berlin, Land', land: 'DE', isin: 'DE000A2NB9P4'}));
  const {docs} = plan(a);
  for (const i of ['ES00001010M4', 'ES0000090981', 'IT0003853021']) assert.ok(!Object.values(docs).some(d => nach(d, i)), i);
  const alle = Object.values(docs).flatMap(d => Object.values(d).filter(Array.isArray).flat()).map(x => x.isin);
  assert.equal(alle.filter(i => i === 'DE000A2NB9P4').length, 1);
  assert.equal(new Set(alle).size, alle.length);
});

test('Finanztöchter stehen unter dem Namen des Unternehmens, Rechtsformen fallen weg', () => {
  const a = alleGruppen();
  const N = [['BMW Finance N.V.', 'BMW'], ['BMW US Capital LLC', 'BMW'], ['Mercedes-Benz International Finance B.V.', 'Mercedes-Benz'], ['Mercedes-Benz Group AG', 'Mercedes-Benz'],
    ['Nestlé Finance International Ltd.', 'Nestlé'], ['Siemens Financieringsmaatschappij N.V.', 'Siemens'], ['EnBW International Finance B.V.', 'EnBW'], ['Grenke Finance PLC', 'Grenke'],
    ['E.ON International Finance B.V.', 'E.ON'], ['Alerion Cleanpower S.p.A.', 'Alerion Cleanpower'], ['Eleving Group', 'Eleving Group'], ['PROKON Regenerative Energien eG', 'PROKON Regenerative Energien'],
    ['Deutsche Effecten- und Wechsel-Beteiligungsgesellschaft AG', 'Deutsche Effecten- und Wechsel-Beteiligungsgesellschaft'],
    ['Toyota Motor Finance [Netherlands] B.V.', 'Toyota'], ['Homann Holzwerkstoffe GmbH', 'Homann Holzwerkstoffe'], ['SANHA GmbH & Co. KG', 'SANHA'], ['The Platform Group SE & Co. KGaA', 'The Platform Group']];
  N.forEach(([em], i) => a.firmen.push(zeile(1300 + i, em.toUpperCase() + ' EO-NOTES 2024(30)', {emittent: em, land: 'DE', isin: 'XS' + String(3000000000 + i)})));
  const {docs} = plan(a);
  assert.deepEqual(N.map((_, i) => nach(docs['maerkte/anleihen'], 'XS' + String(3000000000 + i))?.e), N.map(x => x[1]));
});

test('zu großes Dokument: die am wenigsten gehandelten Anleihen fallen weg, geschrieben wird trotzdem', () => {
  const a = alleGruppen();
  a.firmen.push(...Array.from({length: 1200}, (_, i) => zeile(2000 + i, `DEUTSCHE BANK AG FESTZINSANL. V.2025(2028/2030) ${i}`, {emittent: 'Deutsche Bank AG', land: 'DE',
    isin: 'DE' + String(2000000000 + i), v30: 1000 + i * 10})));
  const {res, docs} = plan(a);
  const B = docs['maerkte/banken'];
  assert.ok(B, JSON.stringify(res.fehler));
  assert.ok(Buffer.byteLength(JSON.stringify(B)) <= 250000);
  assert.ok(B.banken.length > 500 && B.banken.length < 1230, String(B.banken.length));
  const v = B.banken.map(x => x.v30);
  assert.ok(Math.min(...v) > 1000, 'die mit dem kleinsten Handelsvolumen fehlen');
  assert.ok(v.includes(1000 + 1199 * 10), 'die am meisten gehandelte ist dabei');
});

test('halb leerer Lauf: ein Dokument mit doppelt so vielen Anleihen wird nicht überschrieben', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maerkte-alt-'));
  const schreib = (id, data) => fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({id, version: 3, data}));
  const viele = (n, i0) => Array.from({length: n}, (_, i) => ({id: String(i0 + i), isin: 'DE' + String(4000000000 + i0 + i)}));
  schreib('banken', {stand: '2026-12-20T00:00:00Z', banken: viele(200, 0)});
  schreib('laender', {stand: '2026-12-20T00:00:00Z', laender: viele(50, 500)});
  const {res, docs} = plan(alleGruppen(), ['--alt', dir]);
  assert.ok(!docs['maerkte/banken'], 'banken darf nicht überschrieben werden');
  assert.ok(docs['maerkte/laender'], 'laender ist vollständig genug');
  assert.ok(res.fehler.some(f => /banken.*30.*200/.test(f)), JSON.stringify(res.fehler));
});

test('Dokumente ohne leere Felder', () => {
  const {docs} = plan(alleGruppen());
  for (const d of Object.values(docs)) for (const L of Object.values(d).filter(Array.isArray)) for (const x of L)
    assert.ok(!Object.values(x).some(v => v === null || v === undefined), JSON.stringify(x));
});

/* ---------- holen: Listen und Detailseiten, mit einer nachgemachten Seite statt Netz ---------- */
const {holeAnleihen} = createRequire(import.meta.url)(path.join(REPO, 'update_maerkte.js'));

function finder(antwort, details = {}) {
  let url = '';
  const log = {seiten: [], details: [], gleichzeitig: 0, hoechst: 0};
  const page = {
    goto: async u => { url = u; log.seiten.push(u); return {status: () => 200}; },
    waitForSelector: async () => {}, waitForTimeout: async () => {},
    evaluate: async () => { const q = new URL(url).searchParams; return antwort(q, Number(q.get('OFFSET') || 0)); },
    request: {get: async u => {
      const id = new URL(u).searchParams.get('ID_NOTATION');
      log.details.push(id); log.hoechst = Math.max(log.hoechst, ++log.gleichzeitig);
      await new Promise(r => setTimeout(r, 5));
      log.gleichzeitig--;
      const d = details[id] || {isin: 'DE' + String(1000000000 + Number(id))};
      return {url: () => u, text: async () => `<table><tr><th>ISIN</th><td>${d.isin}</td></tr><tr><th>WKN</th><td>${d.wkn || 'A1B2C3'}</td></tr><tr><th>Ausgabedatum</th><td>15.01.2020</td></tr></table>`};
    }},
  };
  return {page, log};
}
const fz = (idn, name, x = {}) => { const o = {idn: String(idn)}; for (const [k, v] of Object.entries({name, aktuell: '99,50', datum: '21.12.', rendite: '3,100 %', 'fälligkeit': '15.05.30', nominale: '2,50 %',
  emittent: 'Beispiel AG', sitzdesemittenten: 'Deutschland', handelsvolumen30tage: '1 Mio.', ...x})) o[k] = {t: v, ti: ''}; return o; };
const seitenVon = (L, n) => ({treffer: L.length, zeilen: L.slice(n * 20, n * 20 + 20)});

test('holen: nach Handelsvolumen nur so weit blättern, wie wirklich gehandelt wird', async () => {
  const L = Array.from({length: 200}, (_, i) => fz(5000 + i, `FIRMA ${i} EO-NOTES 2020(30)`, {handelsvolumen30tage: i < 50 ? '20.000' : '1.000'}));
  const {page, log} = finder((q, n) => (q.get('SORT') === 'VOLUME_4_WEEKS' ? seitenVon(L, n) : {treffer: 0, zeilen: []}));
  const erg = await holeAnleihen(page, {alt: {}, detailzeit: 60});
  assert.equal(erg.firmen.length, 50, 'nur Anleihen mit genug Umsatz');
  assert.equal(log.seiten.filter(u => u.includes('SORT=VOLUME_4_WEEKS')).length, 3, 'nach der dritten Seite ist Schluss');
  assert.ok(log.seiten.filter(u => u.includes('SORT=VOLUME_4_WEEKS')).every(u => u.includes('SORTDIR=DESCENDING')));
});

test('holen: was schon bei Bund oder Staaten steht, kommt nicht noch einmal, bekannte ISINs werden nicht nachgeschlagen', async () => {
  const st = [fz(6000, 'POLEN, REPUBLIK EO-NOTES 2024(34)', {emittent: 'Polen, Republik', sitzdesemittenten: 'Polen'}),
    fz(6001, 'NORDRHEIN-WESTFALEN, LAND MTN LSA V.18(28)', {emittent: 'Nordrhein-Westfalen, Land'})];
  const vol = [st[0], fz(6002, 'KREDITANST.F.WIEDERAUFBAU MED.TERM NTS. V.25(30)', {emittent: 'Kreditanstalt für Wiederaufbau'}), fz(6003, 'BNG BANK N.V. EO-NOTES 2024(30)', {emittent: 'BNG Bank N.V.', sitzdesemittenten: 'Niederlande'})];
  const {page, log} = finder((q, n) => (q.get('SORT') === 'VOLUME_4_WEEKS' ? seitenVon(vol, n) : q.get('ISSUER_TYPE') === 'STAATSANLEIHEN' && !q.get('SEARCH_VALUE') ? seitenVon(st, n) : {treffer: 0, zeilen: []}));
  const alt = {foerder: {data: {foerder: [{id: '6002', isin: 'DE000A382475', wkn: 'A38247', ausgabe: '2025-01-15'}]}}, banken: {data: {banken: [{id: '6003', isin: 'XS2500000001'}]}}};
  const erg = await holeAnleihen(page, {alt, detailzeit: 60});
  assert.deepEqual(erg.staaten.map(x => [x.id, x.land]), [['6000', 'PL'], ['6001', 'DE']]);
  assert.deepEqual(erg.firmen.map(x => x.id), ['6002', '6003']);
  assert.equal(erg.firmen[0].isin, 'DE000A382475');
  assert.equal(erg.firmen[0].wkn, 'A38247');
  assert.equal(erg.firmen[1].isin, 'XS2500000001');
  assert.deepEqual(log.details.sort(), ['6000', '6001'], 'nur unbekannte werden nachgeschlagen');
});

test('holen: Detailseiten laufen zu dritt und hören auf, wenn die Zeit um ist', async () => {
  const L = Array.from({length: 40}, (_, i) => fz(7000 + i, `FIRMA ${i} EO-NOTES 2020(30)`));
  const antwort = (q, n) => (q.get('SORT') === 'VOLUME_4_WEEKS' ? seitenVon(L, n) : {treffer: 0, zeilen: []});
  const a = finder(antwort);
  const erg = await holeAnleihen(a.page, {alt: {}, detailzeit: 60});
  assert.equal(a.log.details.length, 40);
  assert.equal(a.log.hoechst, 3);
  assert.ok(erg.firmen.every(x => /^DE\d{10}$/.test(x.isin) && x.wkn === 'A1B2C3' && x.ausgabe === '2020-01-15'));
  const b = finder(antwort);
  const erg2 = await holeAnleihen(b.page, {alt: {}, detailzeit: 0});
  assert.equal(b.log.details.length, 0);
  assert.equal(erg2.spaeter_firmen, 40);
});

const {holeKrypto} = createRequire(import.meta.url)(path.join(REPO, 'update_maerkte.js'));
// Zeile der Tabelle „Kryptowährungen“ bei comdirect: zuerst eine Zelle nur fürs Handy (Name und Preis), am Ende „Details“
const kz = (name, isin, kurs, d, m, j) => [{t: `${name} ${kurs}`, ti: '', href: '', label: ''},
  {t: name, ti: '', href: isin ? `https://www.comdirect.de/inf/kryptowaehrungen/${isin}` : '', label: 'Kürzel'},
  {t: kurs, ti: '', href: '', label: 'Aktuell'}, {t: d, ti: '', href: '', label: 'Perf.. Diff.%'}, {t: m, ti: '', href: '', label: 'Perf.. 1 Monat'},
  {t: j, ti: '', href: '', label: 'Perf.. 1 Jahr'}, {t: 'Details', ti: '', href: '', label: ''}];
const kryptoSeite = (...zeilen) => {
  const T = [{kopf: [], zeilen: [[{t: 'DAX 25.940 +0,593 %', ti: 'DAX', href: '', label: ''}]]}, {kopf: ['Zusammenfassung', 'Kürzel', 'Aktuell', 'Performance', 'Diff.%', '1 Monat', '1 Jahr'], zeilen}];
  const log = [];
  return {log, page: {goto: async u => { log.push(u); return {status: () => 200}; }, waitForSelector: async () => {}, waitForTimeout: async () => {}, $$eval: async () => T}};
};

test('Kryptowährungen: Kurs in US-Dollar und Veränderungen je Währung, auch ohne Link', async () => {
  const {page, log} = kryptoSeite(
    kz('Bitcoin (USD)', 'XC000A2YY636', '47.317,49', '-1,38 %', '-21,59 %', '-45,73 %'), kz('Ethereum (USD)', 'XC000A2YY651', '1.522,85', '-1,53\u00a0%', '-10,17 %', '-48,48 %'),
    kz('Ripple (USD)', 'XC000A2YY644', '0,7681', '-1,35 %', '-15,99 %', '-59,03 %'), kz('ChainLink (LINKUSD)', 'XC000A3DJUE9', '7,6660', '-2,74 %', '-10,70 %', '-37,37 %'),
    kz('TRON (TRX) USD', 'XC000A4AWCR6', '0,2848', '+0,41 %', '-7,31 %', '-0,42 %'), kz('Algorand (USD)', '', '0,1068', '-3,29 %', '+46,45 %', '-0,84 %'),
    kz('Irgendeine (USD)', 'XC000A0000X0', '1,00', '0,00 %', '0,00 %', '0,00 %'));
  const k = await holeKrypto(page);
  assert.deepEqual(log, ['https://www.comdirect.de/inf/maerkte/kryptowaehrungen.html']);
  // nur die Währungen, die die Seite zeigt
  assert.deepEqual(Object.keys(k).sort(), ['algo', 'btc', 'eth', 'trx', 'xrp']);
  assert.deepEqual(k.btc, {usd: 47317.49, diffPz: -1.38, m1: -21.59, y1: -45.73});
  assert.deepEqual(k.trx, {usd: 0.2848, diffPz: 0.41, m1: -7.31, y1: -0.42});
  assert.deepEqual(k.algo, {usd: 0.1068, diffPz: -3.29, m1: 46.45, y1: -0.84});
});

test('Kryptowährungen: nur Kurse in US-Dollar, leere Felder bleiben weg', async () => {
  const {page} = kryptoSeite(kz('Bitcoin (EUR)', 'XC000A2YY636', '44.263,32', '-1,38 %', '-21,59 %', '-45,73 %'),
    kz('Solana (USD)', 'XC000A3D1PB0', '58,835', '--', '--', '--'), kz('Cardano (USD)', 'XC000A3DJU27', '--', '-3,06 %', '-10,07 %', '-64,81 %'));
  assert.deepEqual(await holeKrypto(page), {sol: {usd: 58.835}});
});

test('Kryptowährungen: eine leere Seite ist ein Fehler, kein leeres Ergebnis', async () => {
  const {page} = kryptoSeite();
  await assert.rejects(() => holeKrypto(page), /keine Kurse/);
});

const {holeKryptoVerlauf, holeMetallVerlauf} = createRequire(import.meta.url)(path.join(REPO, 'update_maerkte.js'));
// Seite, die auf jeden Abruf der historischen Kurse antwortet wie comdirect: 100 Tage je Seite, neueste zuerst, Zahlen deutsch.
// reihen: {ID_NOTATION: [[ISO-Tag, Schlusskurs], …] aufsteigend}, sonst Fehlermeldung statt Datei
const verlaufSeite = (reihen, ort = 'https://www.comdirect.de/inf/maerkte/kryptowaehrungen.html', titel = () => 'Bitcoin (BTC/USD)(WKN: A2YY63 Börse: Bitstamp Currencies)') => {
  const log = [], de = v => v.toLocaleString('de-DE', {maximumFractionDigits: 4});
  return {log, page: {url: () => ort, goto: async u => { log.push(u); return {status: () => 200}; }, waitForSelector: async () => {}, waitForTimeout: async () => {},
    evaluate: async (_, url) => {
      const q = new URL(url, 'https://www.comdirect.de').searchParams, id = q.get('ID_NOTATION'), o = +q.get('OFFSET');
      log.push(`${id}/${o}`);
      if (!reihen[id]) return '<html>Fehler</html>';
      const z = [...reihen[id]].reverse().slice(o * 100, o * 100 + 100);
      return [`"${titel(id)}"`, '', '"Datum";"Eröffnung";"Hoch";"Tief";"Schluss";"Volumen"',
        ...z.map(([t, v]) => `"${t.split('-').reverse().join('.')}";"1,00";"9,00";"0,50";"${de(v)}";"45.213,00"`), ''].join('\r\n');
    }}};
};
const tageBis = (ende, n, wert = i => 1000 + i) => Array.from({length: n}, (_, i) => [new Date(Date.parse(ende) - (n - 1 - i) * 864e5).toISOString().slice(0, 10), wert(i)]);

test('Tageskurse der Kryptowährungen: ohne gespeicherten Verlauf alles, höchstens zehn Jahre', async () => {
  const btc = tageBis('2026-12-22', 4000), algo = tageBis('2026-12-22', 230, i => (1000 + i) / 1e4);
  const {page, log} = verlaufSeite({213086262: btc, 325191189: algo});
  const v = await holeKryptoVerlauf(page, {heute: '2026-12-23', nur: ['btc', 'algo']});
  assert.deepEqual(v.fehler, []);
  assert.equal(v.algo.length, 230);
  assert.deepEqual([v.algo[0], v.algo.at(-1)], [algo[0], algo.at(-1)]);
  // zehn Jahre und ein Monat, damit der Kurs von vor genau zehn Jahren dabei ist; ältere Seiten werden gar nicht erst geladen
  assert.equal(v.btc[0][0], '2016-11-23');
  assert.equal(v.btc.at(-1)[1], 4999);
  assert.equal(new Set(v.btc.map(x => x[0])).size, v.btc.length);
  assert.equal(log.filter(x => x.startsWith('213086262/')).length, 37);
  assert.equal(log.filter(x => x.startsWith('325191189/')).length, 3);
});

test('Tageskurse der Kryptowährungen: mit gespeichertem Verlauf nur die letzten Tage', async () => {
  const btc = tageBis('2026-12-22', 900);
  const {page, log} = verlaufSeite({213086262: btc});
  const alt = {btc: {data: {t0: '2016-12-01', p: [[0, 700], [3667, 41000], [3668, 42000]]}}};  // letzter Tag: 17.12.2026
  const v = await holeKryptoVerlauf(page, {heute: '2026-12-23', nur: ['btc'], alt});
  assert.deepEqual(log, ['213086262/0']);
  // zehn Tage Überschneidung: der letzte gespeicherte Kurs war vielleicht noch kein Schlusskurs
  assert.deepEqual([v.btc[0][0], v.btc.at(-1)[0]], ['2026-12-07', '2026-12-22']);
  // der Kurs von gestern ist schon da: Tagsüber fragt ein zweiter Lauf nicht noch einmal, und das ist kein Fehler
  const {page: p3, log: l3} = verlaufSeite({213086262: btc});
  const u = await holeKryptoVerlauf(p3, {heute: '2026-12-23', nur: ['btc'], alt: {btc: {data: {t0: '2026-12-20', p: [[0, 700], [2, 41000]]}}}});
  assert.deepEqual([l3, u], [[], {fehler: []}]);
  // eine lange Pause schließt die Lücke
  const lange = {btc: {data: {t0: '2026-01-01', p: [[0, 700], [60, 41000]]}}};
  const {page: p2, log: l2} = verlaufSeite({213086262: btc});
  const w = await holeKryptoVerlauf(p2, {heute: '2026-12-23', nur: ['btc'], alt: lange});
  assert.equal(l2.length, 4);
  assert.equal(w.btc[0][0], '2026-02-20');
});

test('Tageskurse der Kryptowährungen: eine Währung ohne Datei stört die anderen nicht, ganz ohne Kurse ist es ein Fehler', async () => {
  const {page, log} = verlaufSeite({213086262: tageBis('2026-12-22', 50)}, 'about:blank');
  const v = await holeKryptoVerlauf(page, {heute: '2026-12-23', nur: ['btc', 'eth']});
  assert.equal(log[0], 'https://www.comdirect.de/inf/maerkte/kryptowaehrungen.html');
  assert.equal(v.btc.length, 50);
  assert.equal(v.eth, undefined);
  assert.equal(v.fehler.length, 1);
  assert.match(v.fehler[0], /^eth: /);
  await assert.rejects(() => holeKryptoVerlauf(verlaufSeite({}).page, {heute: '2026-12-23', nur: ['btc', 'eth']}), /btc: .*eth: /s);
});

test('Tageskurse der Kryptowährungen: jede der zehn Währungen hat eine Kennung', async () => {
  const {page, log} = verlaufSeite(new Proxy({}, {get: () => tageBis('2026-12-22', 5)}));
  const v = await holeKryptoVerlauf(page, {heute: '2026-12-23'});
  assert.deepEqual(Object.keys(v).filter(k => k !== 'fehler').sort(), ['ada', 'algo', 'btc', 'dot', 'eth', 'ltc', 'sol', 'trx', 'uni', 'xrp']);
  assert.equal(new Set(log).size, 10);
});

// Edelmetalle: dieselben Dateien, aber „je Feinunze“ statt „USD“ in der ersten Zeile, und auch Zeilen für Samstag und Sonntag
const METALL = {gold: 1326189, silber: 1288094, platin: 1031430, palladium: 1031431};
const metallSeite = (reihen, titel = id => `${{1326189: 'Gold', 1288094: 'Silber', 1031430: 'Platin', 1031431: 'Palladium'}[id]} (Feinunze)(WKN: 965515 Börse: FactSet Forex Rates)`) =>
  verlaufSeite(reihen, 'https://www.comdirect.de/inf/maerkte/rohstoffe.html', titel);
const wochentag = t => new Date(t).getUTCDay();

test('Tagespreise der Edelmetalle: ohne gespeicherten Verlauf 20 Jahre, nur Werktage', async () => {
  const gold = tageBis('2026-12-29', 7600), silber = tageBis('2026-12-29', 260, i => 20 + i / 100);
  const {page, log} = metallSeite({1326189: gold, 1288094: silber});
  const v = await holeMetallVerlauf(page, {heute: '2026-12-30', nur: ['gold', 'silber']});
  assert.deepEqual(v.fehler, []);
  // zwanzig Jahre und ein Monat; ältere Seiten werden nicht geladen
  assert.equal(v.gold[0][0], '2006-11-30');
  assert.deepEqual(v.gold.at(-1), ['2026-12-29', 8599]);
  assert.equal(log.filter(x => x.startsWith('1326189/')).length, 74);
  assert.ok([...v.gold, ...v.silber].every(([t]) => ![0, 6].includes(wochentag(t))));
  assert.equal(v.gold.length, gold.filter(([t]) => t >= '2006-11-30' && ![0, 6].includes(wochentag(t))).length);
  assert.equal(v.silber.length, silber.filter(([t]) => ![0, 6].includes(wochentag(t))).length);
});

test('Tagespreise der Edelmetalle: mit gespeichertem Verlauf nur die letzten Tage', async () => {
  const gold = tageBis('2026-12-29', 900);
  const {page, log} = metallSeite({1326189: gold});
  const alt = {gold: {data: {metall: 'gold', t0: '2006-12-01', p: [[0, 480], [7328, 3300]]}}};  // letzter Tag: 24.12.2026
  const v = await holeMetallVerlauf(page, {heute: '2026-12-30', nur: ['gold'], alt});
  assert.deepEqual(log, ['1326189/0']);
  assert.deepEqual([v.gold[0][0], v.gold.at(-1)[0]], ['2026-12-14', '2026-12-29']);
  // von gestern ist alles da: kein Abruf, kein Fehler
  const {page: p2, log: l2} = metallSeite({1326189: gold});
  assert.deepEqual(await holeMetallVerlauf(p2, {heute: '2026-12-30', nur: ['gold'], alt: {gold: {data: {t0: '2026-12-28', p: [[0, 3000], [1, 3300]]}}}}), {fehler: []});
  assert.deepEqual(l2, []);
});

test('Tagespreise der Edelmetalle: am Wochenende fehlt nichts', async () => {
  // Sonntag: Der letzte Preis ist der vom Freitag. Danach zu fragen, bringt bis Montag nichts Neues
  const alt = {gold: {data: {t0: '2026-12-24', p: [[0, 3300], [1, 3310]]}}};  // Freitag, 25.12.2026
  for (const [heute, abrufe] of [['2026-12-26', 0], ['2026-12-27', 0], ['2026-12-28', 0], ['2026-12-29', 1]]) {
    const {page, log} = metallSeite({1326189: tageBis('2026-12-28', 60)});
    await holeMetallVerlauf(page, {heute, nur: ['gold'], alt});
    assert.equal(log.length, abrufe, heute);
  }
});

test('Tagespreise der Edelmetalle: ein anderes Papier unter der Kennung zählt nicht', async () => {
  const reihen = {1326189: tageBis('2026-12-29', 50), 1288094: tageBis('2026-12-29', 50)};
  const {page} = metallSeite(reihen, id => id === '1326189' ? 'Gold (Feinunze)(WKN: 965515)' : 'Irgendeine Aktie (WKN: 123456 Börse: Xetra)');
  const v = await holeMetallVerlauf(page, {heute: '2026-12-30', nur: ['gold', 'silber']});
  assert.ok(v.gold.length > 30);
  assert.equal(v.silber, undefined);
  assert.match(v.fehler[0], /^silber: /);
  await assert.rejects(() => holeMetallVerlauf(metallSeite({}).page, {heute: '2026-12-30'}), /gold: .*palladium: /s);
});

test('Tagespreise der Edelmetalle: jedes der vier Metalle hat seine Kennung', async () => {
  const {page, log} = metallSeite(new Proxy({}, {get: () => tageBis('2026-12-29', 5)}));
  const v = await holeMetallVerlauf(page, {heute: '2026-12-30'});
  assert.deepEqual(Object.keys(v).filter(k => k !== 'fehler'), Object.keys(METALL));
  assert.deepEqual(log, Object.values(METALL).map(id => id + '/0'));
});
