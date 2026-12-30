// versicherung-rechnen.js: das Rechenwerk der Versicherungen, ohne Browser (die Seiten selbst prüft tests/p1/versicherung.test.js).
// Beispiele: BaFin-Zahlen und Rentenfaktor nach Finanztip, Steuer nach Finanztip, BU-Beiträge nach Finanztip und Allianz. Der Rest ist unabhängig nachgerechnet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const window = {};
const welt = vm.createContext({window, Math, Number, Object, Array, String, JSON, Infinity, isFinite});
for (const datei of ['vorsorge-rechnen.js', 'rente-rechnen.js', 'versicherung-rechnen.js']) vm.runInContext(fs.readFileSync(path.join(REPO, datei), 'utf8'), welt);
const X = window.anlageVers, V = window.anlageVorsorge, R = window.anlageRente;
const LISTE = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/web/fixture/stand/versicherung/liste.json'), 'utf8')).angebote;
const nah = (a, b, tol = .01, was = '') => assert.ok(Math.abs(a - b) <= tol, `${was}: ${a} statt ${b}`);
const monatlich = r => (1 + r / 100) ** (1 / 12) - 1;
const endwert = (rate, r, jahre) => rate * ((1 + r / 100) ** jahre - 1) / monatlich(r);

test('Sparen ohne Kosten ist der gewöhnliche Sparplan', () => {
  const x = X.sparen({rate: 100, jahre: 30, rendite: 6, k: {}});
  nah(x.wert, endwert(100, 6, 30), .5); nah(x.ohne, x.wert, .001); nah(x.kosten, 0, .001); assert.equal(x.ein, 36000); nah(x.ertrag, x.wert - 36000, .001);
  nah(x.wert, 98000, 1000, 'BaFin: rund 98.000 €');
  nah(X.sparen({einmal: 10000, rate: 0, jahre: 10, rendite: 5, k: {}}).wert, 10000 * 1.05 ** 10, .5);
  nah(X.sparen({einmal: 5000, rate: 50, jahre: 0, rendite: 5, k: {}}).wert, 5000, .001);
});
test('Übliche Kosten: Beispiele der BaFin', () => {
  nah(X.sparen({rate: 100, jahre: 30, rendite: 6, k: {eff: 1.9}}).wert, 70000, 1000);   // im Schnitt 1,9 % bei 30 Jahren
  const kurz = X.sparen({rate: 100, jahre: 20, rendite: 6, k: {eff: 2.17}}).wert;       // 2,17 % bei 20 Jahren
  assert.ok(kurz < 36000 && kurz > 35000, kurz);
});
test('Kosten einer Police: Beitrag, Guthaben, feste Gebühr', () => {
  const ohne = endwert(100, 6, 30), i = monatlich(6);
  nah(X.sparen({rate: 100, jahre: 30, rendite: 6, k: {bp: 4.4}}).wert, .956 * ohne, 1, 'vom Beitrag');
  const q = (1 + i) * (1 - .003 / 12);
  nah(X.sparen({rate: 100, jahre: 30, rendite: 6, k: {gp: .3}}).wert, 100 * (q ** 360 - 1) / (q - 1), 1, 'vom Guthaben');
  nah(X.sparen({rate: 100, jahre: 5, rendite: 0, k: {fix: 36}}).wert, 6000 - 5 * 36, .001, 'fest');
  nah(X.sparen({einmal: 1000, rate: 0, jahre: 3, rendite: 0, k: {gp: .22, gpMin: 30}}).wert, 1000 - 90, .001, 'mindestens 30 € im Jahr');
  nah(X.sparen({einmal: 1e6, rate: 0, jahre: 1, rendite: 0, k: {gp: .22, gpMin: 30}}).wert, 1e6 * (1 - .0022 / 12) ** 12, .5, 'über dem Mindestbetrag');
  nah(X.sparen({rate: 500, jahre: 10, rendite: 0, k: {fix: 90, fixBis: 10000}}).wert, 60000 - 20 * 7.5, .001, 'Gebühr nur bis 10.000 €');
  nah(X.sparen({einmal: 10000, rate: 0, jahre: 10, rendite: 5, k: {zp: 1}}).wert, 9900 * 1.05 ** 10, .5, 'einmalige Zahlung');
  const x = X.sparen({rate: 100, jahre: 30, rendite: 6, k: {bp: 1, gp: .2, fix: 36}});
  nah(x.kosten, x.ohne - x.wert, .001); assert.ok(x.kosten > 5000 && x.kosten < 15000, x.kosten);
});
test('Der Verlauf läuft Monat für Monat bis zum Ende', () => {
  const x = X.sparen({einmal: 1000, rate: 100, jahre: 12, rendite: 5, k: {bp: 3, gp: .3}});
  assert.equal(x.pfad.length, 145); assert.equal(x.pfad[0], 1000); nah(x.pfad[144], x.wert, 1e-9);
  assert.ok(x.pfad.every((w, m) => !m || w > x.pfad[m - 1]));
  // Kosten können nicht mehr nehmen, als da ist
  assert.equal(X.sparen({rate: 1, jahre: 10, rendite: 0, k: {fix: 120}}).wert, 0);
});
test('Effektivkosten: so viel Rendite im Jahr nehmen die Kosten', () => {
  const p = {rate: 100, jahre: 30, rendite: 6};
  nah(X.effektiv({...p, k: {}}), 0, .001);
  nah(X.effektiv({...p, k: {eff: 1.9}}), 1.9, .001);
  nah(X.effektiv({...p, k: {gp: .3}}), 100 * (1.06 - 1.06 * (1 - .003 / 12) ** 12), .002);
  const bp = X.effektiv({...p, k: {bp: 4.4}});
  nah(endwert(100, 6 - bp, 30), .956 * endwert(100, 6, 30), 5);
  assert.ok(X.effektiv({...p, jahre: 10, k: {bp: 4.4}}) > bp, 'auf kurze Zeit wiegen sie schwerer');
});
test('Die günstigste Police hängt vom Beitrag ab', () => {
  const E = LISTE.filter(a => a.art === 'etf'), p = {jahre: 30, rendite: 6};
  const L = X.guenstig(E, {...p, rate: 100}), M = X.guenstig(E, {...p, rate: 150});
  assert.ok(L.every(z => z.a.min <= 100) && !L.some(z => z.a.id === 'rv-e6') && M.some(z => z.a.id === 'rv-e6'), 'Mindestbeitrag');
  assert.ok(L.every((z, n) => !n || z.x.wert <= L[n - 1].x.wert) && L.every(z => z.eff > 0 && z.eff < 3), JSON.stringify(L.map(z => [z.a.id, z.eff])));
  assert.equal(X.guenstig([{...E[0], gp: undefined, fix: undefined, bp: undefined}], {...p, rate: 100}).length, 0, 'ohne bekannte Kosten nicht dabei');
  assert.equal(X.guenstig(E, {...p, rate: 5}).length, 0);
});
test('Rentenfaktor: Beispiele von Finanztip', () => {
  assert.equal(X.rente(100000, 30), 300); assert.equal(X.rente(100000, 20), 200);
  nah(X.zurueck(100000, 300, 67), 94.8, .05); nah(X.zurueck(100000, 200, 67), 108.7, .05);
});
test('Von der lebenslangen Rente ist nur der Ertragsanteil steuerpflichtig', () => {
  nah(X.nachSteuern(300, 67, 20), 300 - 300 * .17 * .2, 1e-9); nah(X.nachSteuern(300, 63, 30), 300 * (1 - .2 * .3), 1e-9); assert.equal(X.nachSteuern(300, 67, 0), 300);
});
test('Auf einmal: Steuer auf den halben Gewinn, sonst Abgeltungsteuer', () => {
  const p = {wert: 200000, ein: 100000, jahre: 30, alter: 67, satz: 30, abgelt: 26.375};
  assert.deepEqual({...X.auszahlung({...p, fonds: true})}, {steuer: 12750, netto: 187250, halb: true});   // Beispiel von Finanztip
  assert.equal(X.auszahlung({...p, fonds: false}).steuer, 15000);
  nah(X.auszahlung({...p, fonds: true, jahre: 11}).steuer, 85000 * .26375, .01); assert.equal(X.auszahlung({...p, fonds: true, jahre: 11}).halb, false);
  nah(X.auszahlung({...p, fonds: false, alter: 61}).steuer, 26375, .01);
  assert.equal(X.auszahlung({...p, wert: 90000, fonds: true}).steuer, 0);
});
test('Wie lange ein Depot dieselbe Rente zahlen kann', () => {
  nah(X.reicht(100000, 500, 0), 200 / 12, 1e-9);
  nah(X.reicht(100000, V.plan(100000, 20, 3), 3), 20, 1e-6);
  assert.equal(X.reicht(100000, 100, 3), Infinity);
  assert.equal(X.reicht(0, 100, 3), 0); assert.equal(X.reicht(1000, 0, 3), Infinity);
});
test('Vermögen weitergeben: Versicherung gegen Depot', () => {
  const p = {einmal: 50000, jahre: 20, rendite: 6, kosten: 1.9, tod: 102, abgelt: 28}, x = X.erben(p), w = 50000 * 1.058 ** 20;
  nah(x.police, 50000 * 1.041 ** 20 * 1.02, .01); nah(x.depot, w - (w - 50000) * .7 * .28, .01);
  assert.ok(x.police < x.depot);
  // Bei diesen Kosten bekommt die Familie gleich viel
  const y = X.erben({...p, kosten: x.grenze}); nah(y.police, y.depot, 1); assert.ok(x.grenze > .8 && x.grenze < 1.3, x.grenze);
  assert.equal(X.erben({...p, jahre: 0}).police, 51000);
});
test('Risikoleben: Summe und Laufzeit', () => {
  const S = x => { const {summe, jahre, bis} = X.risiko({alter: 35, brutto: 50000, faktor: 4, schulden: 0, vorhanden: 0, kind: null, kredit: 0, ...x}); return [summe, jahre, bis]; };
  assert.deepEqual(S({brutto: 30000, faktor: 3}), [90000, 0, 35]); assert.deepEqual(S({brutto: 30000, faktor: 5})[0], 150000);  // Finanztip: das Drei- bis Fünffache
  assert.deepEqual(S({schulden: 150000, kind: 3, kredit: 15}), [350000, 22, 57]);
  assert.deepEqual(S({schulden: 150000, kind: 20, kredit: 15}), [350000, 15, 50]);
  assert.equal(S({brutto: 45500})[0], 190000, 'auf 10.000 € aufgerundet');
  assert.equal(S({vorhanden: 60000})[0], 140000); assert.equal(S({vorhanden: 1e6})[0], 0);
  assert.deepEqual(S({alter: 60, kind: 3}), [200000, 15, 75], 'höchstens bis 75');
});
test('Preisbeispiele: die ähnlichsten zuerst, je Anbieter und Laufart', () => {
  const L = LISTE.filter(a => a.b === 'rlv');
  const [a, b] = X.beispiele(L, {alter: 35, summe: 200000, jahre: 20});
  assert.deepEqual([a.a.id, a.p.euro], ['rlv-huk24', 7.28]); assert.deepEqual([b.a.id, b.p.euro], ['rlv-ergo', 7.59]);
  const jung = X.beispiele(L, {alter: 25, summe: 200000, jahre: 30})[0];
  assert.deepEqual([jung.a.id, jung.p.euro], ['rlv-allianz', 6.47]);
  assert.ok(X.beispiele(L, {alter: 40, summe: 200000, jahre: 20}).every(z => z.p.art !== 'fallend'), 'fallende Summen nur auf Wunsch');
  assert.equal(X.beispiele(L, {alter: 40, summe: 200000, jahre: 20, art: 'fallend'})[0].p.euro, 6.84);
  const ids = X.beispiele(L, {alter: 35, summe: 200000, jahre: 20}).map(z => z.a.id);
  assert.equal(new Set(ids).size, ids.length, 'jeder Anbieter einmal');
});
test('Berufsunfähigkeit: Beispielbeiträge nach Beruf, Alter und Rente', () => {
  assert.equal(X.buBeitrag('fliesen', 30, 1800), 279); assert.equal(X.buBeitrag('anwalt', 30, 1800), 58); assert.equal(X.buBeitrag('pflege', 30, 900), 121);
  nah(X.buBeitrag('it', 20, 1800), 63 * 63.54 / 72.37, .01); nah(X.buBeitrag('it', 40, 1800), 63 * 83.38 / 72.37, .01);
  nah(X.buBeitrag('it', 25, 1800), 63 * (1 + 63.54 / 72.37) / 2, .01);
  assert.equal(X.buBeitrag('it', 46, 1800), null, 'darüber gibt es kein Beispiel'); assert.equal(X.buBeitrag('gaertner', 30, 1800), null);
  assert.equal(X.BERUFE.length, 9);
});
test('Berufsunfähigkeit: 80 % vom Netto, höchstens 70 % vom Brutto', () => {
  assert.equal(X.buBedarf({netto: 2430, brutto: 45000}), 1940);  // auf 10 € gerundet
  assert.equal(X.buBedarf({netto: 3500, brutto: 45000}), 2620);
});
test('Erwerbsminderungsrente: was der Staat höchstens zahlt', () => {
  const w = R.werte('2026-12-29'), p = {heute: '2026-12-29', alter: 35, beginn: 20, brutto: w.durchschnitt, kinder: 1};
  const x = X.staat(p), soll = (15 + 66.25 - 35) * .892 * 42.52;
  nah(x.voll, soll, .01); nah(x.halb, soll / 2, .01); nah(x.netto, soll * (1 - (8.75 + 3.6) / 100), .01); assert.equal(x.warte, false);
  nah(X.staat({...p, brutto: 1e6}).voll, soll * w.bbg / w.durchschnitt, .01, 'höchstens bis zur Beitragsbemessungsgrenze');
  const neu = X.staat({...p, beginn: 32}); assert.deepEqual([neu.voll, neu.netto, neu.warte], [0, 0, true]);
});
