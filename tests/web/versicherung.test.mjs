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
  // Mit 67 zählen 17 %: von 300 € sind das 51 €, bei 20 % Steuersatz 10,20 €. Zählte alles, wären es 60 €
  const x = X.rentensteuer(300, R.ertragsanteil(67), 20);
  nah(x.pflichtig, 51, 1e-9); nah(x.frei, 249, 1e-9); nah(x.steuer, 10.2, 1e-9); nah(x.netto, 289.8, 1e-9); nah(x.vorteil, 49.8, 1e-9);
  nah(X.rentensteuer(300, R.ertragsanteil(63), 30).netto, 300 * (1 - .2 * .3), 1e-9); assert.equal(X.rentensteuer(300, 17, 0).netto, 300);
  // Rürup-Rente: Beginnt sie 2028, zählen 85 %, ab 2058 alles
  nah(X.rentensteuer(300, R.anteil(2028), 20).steuer, 300 * .85 * .2, 1e-9); nah(X.rentensteuer(300, R.anteil(2060), 20).steuer, 60, 1e-9);
});
test('Auf einmal: Steuer auf den halben Gewinn, sonst Abgeltungsteuer', () => {
  const p = {wert: 200000, ein: 100000, jahre: 30, alter: 67, satz: 30, abgelt: 26.375}, w = x => [x.gewinn, x.teilfrei, x.haelfte, x.frei, x.basis, x.steuer, x.netto, x.halb];
  // Beispiel von Finanztip: 15 % sind bei Fonds frei, vom Rest zählt die Hälfte
  const f = X.auszahlung({...p, fonds: 1});
  assert.deepEqual(w(f), [100000, 15000, 42500, 0, 42500, 12750, 187250, true]);
  nah(f.vorteil, 85000 * .26375 - 12750, .01, 'gegen Abgeltungsteuer auf den ganzen Gewinn');
  assert.deepEqual(w(X.auszahlung(p)), [100000, 0, 50000, 0, 50000, 15000, 185000, true]);
  // Nur die Hälfte vom Gewinn kommt aus Fonds
  assert.deepEqual(w(X.auszahlung({...p, fonds: .5})), [100000, 7500, 46250, 0, 46250, 13875, 186125, true]);
  // Vor zwölf Jahren oder vor 62
  const kurz = X.auszahlung({...p, fonds: 1, jahre: 11}); nah(kurz.steuer, 85000 * .26375, .01); assert.deepEqual([kurz.halb, kurz.haelfte, kurz.vorteil], [false, 0, 0]);
  nah(X.auszahlung({...p, alter: 61}).steuer, 26375, .01);
  assert.deepEqual(w(X.auszahlung({...p, wert: 90000, fonds: 1})), [0, 0, 0, 0, 0, 0, 90000, true]);
});
test('Auf einmal: Der Freibetrag geht vom halben Gewinn ab', () => {
  const p = {wert: 200000, ein: 100000, jahre: 30, alter: 67, satz: 30, abgelt: 26.375, fonds: 1, frei: 1000};
  const x = X.auszahlung(p); assert.deepEqual([x.frei, x.basis, x.steuer], [1000, 41500, 12450]); nah(x.vorteil, 84000 * .26375 - 12450, .01);
  nah(X.auszahlung({...p, jahre: 5}).steuer, 84000 * .26375, .01);
  // Ist der halbe Gewinn kleiner, bleibt vom Freibetrag etwas übrig
  const y = X.auszahlung({...p, wert: 101000}); assert.deepEqual([y.frei, y.basis, y.steuer, y.netto], [425, 0, 0, 101000]);
});
test('Rürup: Das Finanzamt gibt einen Teil vom Beitrag zurück', () => {
  const x = X.absetzen(150, 30); assert.deepEqual([x.jahr, x.zurueck, x.kostet], [1800, 540, 105]);
  // 2026 höchstens 30.826 € im Jahr
  const y = X.absetzen(3000, 42); nah(y.zurueck, 30826 * .42, .01); nah(y.kostet, 3000 - 30826 * .42 / 12, .01);
  assert.deepEqual({...X.absetzen(0, 30)}, {jahr: 0, zurueck: 0, kostet: 0});
});
test('Erbschaftsteuer auf die Auszahlung', () => {
  const w = (b, wer) => { const x = X.erbschaft(b, wer); return [x.freibetrag, x.frei, x.basis, x.satz, x.steuer, x.netto]; };
  // Finanztip: Von 300.000 € bleiben nach 20.000 € Freibetrag und 15.000 € Pauschale 265.000 €. Ohne Trauschein sind das 79.500 €
  assert.equal(X.erbschaft(285000, 'partner').steuer, 79500);
  assert.deepEqual(w(180000, 'partner'), [20000, 20000, 160000, 30, 48000, 132000]);
  assert.deepEqual(w(180000, 'ehe'), [500000, 180000, 0, 7, 0, 180000]);
  assert.deepEqual(w(600000, 'ehe'), [500000, 500000, 100000, 11, 11000, 589000]);
  assert.deepEqual(w(460000, 'kind'), [400000, 400000, 60000, 7, 4200, 455800]);
  assert.deepEqual(w(1e6, 'enkel'), [200000, 200000, 800000, 19, 152000, 848000]);
  assert.equal(X.erbschaft(6.02e6, 'partner').steuer, 1.8e6); assert.equal(X.erbschaft(30.02e6, 'partner').steuer, 15e6);
});
test('Erbschaftsteuer: Knapp über einer Stufe kostet der höhere Satz nur einen Teil von dem, was darüber geht', () => {
  // 76.000 € zu versteuern: 7 % auf 75.000 € und höchstens die Hälfte der 1.000 € darüber, statt 11 % auf alles (8.360 €)
  const x = X.erbschaft(476000, 'kind'); assert.deepEqual([x.steuer, x.satz, x.gemildert], [5750, 11, true]);
  // Bis 82.600 € greift das (Tabelle der Finanzverwaltung für die Steuerklasse I), danach gilt der Satz voll
  assert.equal(X.erbschaft(482600, 'kind').gemildert, true); assert.equal(X.erbschaft(482700, 'kind').gemildert, false); nah(X.erbschaft(482700, 'kind').steuer, 82700 * .11, .01);
});
test('Berufsunfähigkeit: Wie viel von der Rente zählt, hängt davon ab, wie lange sie läuft', () => {
  // § 55 EStDV. Mit 60 bis 67 sind es 8 %, mit 45 bis 67 schon 23 %
  assert.deepEqual([1, 2, 5, 7, 10, 14, 15, 17, 22, 30, 37, 52].map(X.zeitanteil), [0, 1, 5, 8, 12, 16, 16, 18, 23, 30, 36, 46]);
  // Finanztip: 1.500 € im Monat, noch sieben Jahre: 1.440 € im Jahr sind steuerpflichtig, das liegt unter dem Grundfreibetrag
  const x = X.buSteuer({rente: 1500, jahre: 7, staat: 0, kv: 0, jahr: 2026}); nah(x.pflichtig, 1440, 1e-9); nah(x.zve, 1440 - 138, 1e-9); assert.deepEqual([x.anteil, x.steuer], [8, 0]);
  // Mit der Rente vom Staat zusammen fällt Steuer an: 84 % davon zählen 2026, der eigene Beitrag zur Krankenkasse geht ab
  const y = X.buSteuer({rente: 2000, jahre: 37, staat: 1100, kv: 135, jahr: 2026}), zve = 24000 * .36 + 13200 * .84 - 138 - 1620;
  nah(y.zve, zve, 1e-6); nah(y.steuer, V.steuer(zve) / 12, 1e-9); assert.ok(y.steuer > 50, y.steuer);
  nah(X.buSteuer({rente: 2000, jahre: 37, staat: 1100, kv: 135, jahr: 2026, kirche: 9}).steuer, y.steuer * 1.09, 1e-9);
  // Was es ausmacht, dass nur ein Teil zählt: Zählte die ganze BU-Rente, wäre so viel mehr Steuer fällig
  nah(y.vorteil, V.steuer(24000 + 13200 * .84 - 138 - 1620) / 12 - y.steuer, 1e-9); assert.ok(y.vorteil > 200, y.vorteil);
  nah(x.vorteil, V.steuer(18000 - 138) / 12, 1e-9);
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
  nah(X.erben({...p, frei: 1000}).depot, x.depot + 280, .01, 'mit Freibetrag');
  nah(x.steuer, (w - 50000) * .7 * .28, .01, 'so viel zahlen die Erben beim Depot'); assert.equal(X.erben({...p, rendite: 0}).steuer, 0);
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
