// inflation.js: das Rechenwerk des Inflationsrechners, ohne Browser (der Kasten selbst wird in tests/p1/inflation.test.js geprüft).
// Die Sollwerte sind unabhängig nachgerechnet; der Rückblick stützt sich auf den Verbraucherpreisindex des Statistischen Bundesamts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function laden(steuer) {
  const window = steuer ? {anlageSteuer: steuer} : {};
  vm.runInNewContext(fs.readFileSync(path.join(REPO, 'inflation.js'), 'utf8'), {window, Math, Number, Object, Array, String, JSON, Map, Set, WeakMap, RegExp, Date, Intl, isFinite});
  return window.anlageInflation;
}
const I = laden();
const nah = (a, b, was = '', tol = .006) => assert.ok(Math.abs(a - b) <= tol, `${was}: ${a} statt ${b}`);
const einmal = (A, p, jahre) => ({jahre, ein: () => A, wert: t => A * (1 + p / 100) ** t});
const plan = (R, jahre, wert) => ({jahre, ein: t => R * Math.round(t * 12), wert});

test('Kaufkraft: 100 € in 10 Jahren sind bei 2 % Inflation 82,03 € von heute', () => {
  nah(I.real(100, 10, 2), 82.03);
  nah(I.real(100, 0, 2), 100);
  nah(I.real(100, 10, 0), 100);
});
test('Einmal angelegt: Sparbuch und Anlage auf dem Konto, in heutiger Kaufkraft und der Unterschied', () => {
  const r = I.rechne(einmal(10000, 3, 10), {rate: 2, spar: .5, jahre: 10});
  nah(r.sparbuch.konto, 10511.4, 'Sparbuch auf dem Konto');
  nah(r.sparbuch.real, 8623.01, 'Sparbuch in heutiger Kaufkraft');
  nah(r.sparbuch.diff, -1376.99, 'verlorene Kaufkraft');
  nah(r.anlage.konto, 13439.16, 'Anlage auf dem Konto');
  nah(r.anlage.real, 11024.8, 'Anlage in heutiger Kaufkraft');
  nah(r.anlage.diff, 1024.8, 'gewonnene Kaufkraft');
  nah(r.mehr, 2401.78, 'Unterschied');
  assert.deepEqual([r.ein.konto, r.ein.real], [10000, 10000]);
  nah(r.preis, 121.9, 'was heute 100 € kostet');
});
test('Sparplan: Das Sparbuch bekommt dieselben Raten am selben Tag', () => {
  const r = I.rechne(plan(100, 1, t => 1200 * t), {rate: 2, spar: .5, jahre: 1});
  nah(r.sparbuch.konto, 1203.25, 'zwölf Raten am Monatsanfang');
  nah(r.sparbuch.real, 1179.65);
  assert.equal(r.ein.konto, 1200);
  nah(r.ein.real, 1189.18, 'Raten in der Kaufkraft ihres Tages');
  nah(r.sparbuch.diff, -9.52);
  const e = I.rechne({...plan(100, 1, t => 1200 * t), ende: true}, {rate: 2, spar: .5, jahre: 1});
  nah(e.sparbuch.konto, 1202.75, 'zwölf Raten am Monatsende');
  nah(e.ein.real, 1187.22);
});
test('Lange Sparpläne: 150 € im Monat über 32 Jahre', () => {
  const r = I.rechne(plan(150, 32, () => 100000), {rate: 2, spar: .5, jahre: 32});
  nah(r.sparbuch.konto, 62464.11); nah(r.sparbuch.real, 33145.54); nah(r.ein.real, 42699.25);
  assert.equal(r.ein.konto, 57600);
});
test('Ohne Inflation verliert das Sparbuch nichts, ohne Unterschied steht keiner da', () => {
  const r = I.rechne(einmal(10000, .5, 10), {rate: 0, spar: .5, jahre: 10});
  nah(r.sparbuch.diff, 511.4); nah(r.mehr, 0); nah(r.preis, 100);
});
test('Der Verlauf geht von heute genau bis zum Ende, auch mit angebrochenem Monat', () => {
  const r = I.rechne(einmal(10000, 3, 1.53), {rate: 2, spar: .5, jahre: 1.53});
  assert.deepEqual([...r.pts[0]], [0, 10000, 10000, 10000]);
  const l = r.pts[r.pts.length - 1];
  assert.equal(l[0], 1.53);
  nah(l[1], r.anlage.real); nah(l[2], r.sparbuch.real); nah(l[3], r.ein.real);
  nah(r.sparbuch.real, 9775.88);
  assert.ok(r.pts.every((p, i) => !i || p[0] > r.pts[i - 1][0]), 'Zeit läuft vorwärts');
  assert.equal(I.rechne(einmal(1000, 1, .5), {rate: 2, spar: .5, jahre: .5}).pts.length, 7);
});
test('Lange Verläufe bleiben schlank, der letzte Punkt ist immer dabei', () => {
  const r = I.rechne(einmal(10000, 3, 40), {rate: 2, spar: .5, jahre: 40});
  assert.ok(r.pts.length >= 40 && r.pts.length <= 170, String(r.pts.length));
  assert.equal(r.pts[r.pts.length - 1][0], 40);
});
test('Unsinnige Eingaben ergeben keine unsinnigen Zahlen', () => {
  for (const o of [einmal(0, 3, 10), einmal(10000, -100, 5), einmal(10000, 3, 0), {jahre: 5, ein: () => 100, wert: () => NaN}]) {
    const r = I.rechne(o, {rate: 2, spar: .5, jahre: o.jahre});
    const flach = JSON.stringify(r);
    assert.ok(!/null|NaN|Infinity/.test(flach), flach.slice(0, 200));
  }
});

test('Ist der Steuerrechner darüber offen (netto), zählt auf beiden Seiten, was nach Steuern bleibt', () => {
  // 25 % auf den Gewinn über 1.000 € je Jahr, der Freibetrag kommt aus freiJahre
  const J = laden({rechne: o => ({summe: Math.max(0, o.ertrag - 1000 * Math.max(1, o.freiJahre || 1)) * .25})});
  const o = {...einmal(50000, 5, 5), steuer: t => ({freiJahre: t})}, w = {rate: 2, spar: .5, jahre: 5};
  const r = J.rechne(o, {...w, netto: true});
  nah(r.anlage.konto, 61610.56, 'Anlage nach Steuern'); nah(r.anlage.real, 55802.58);
  nah(r.sparbuch.real, 46430.08, 'Zinsen auf dem Sparbuch liegen im Freibetrag');
  assert.equal(r.netto, true);
  nah(r.pts[0][1], 50000, 'der Verlauf fängt beim Einsatz an'); nah(r.pts[r.pts.length - 1][1], r.anlage.real);
  const v = J.rechne(o, w);
  nah(v.anlage.konto, 50000 * 1.05 ** 5); assert.equal(v.netto, false);
  // Bereiche ohne Steuerangabe (Altersvorsorge) rechnen immer vor Steuern, und ohne Steuerrechner geht es auch
  assert.equal(J.rechne(einmal(50000, 5, 5), {...w, netto: true}).netto, false);
  assert.equal(laden().rechne(o, {...w, netto: true}).netto, false);
});

test('Bausparen: Die Abschlussgebühr mindert die Steuer nicht, versteuert werden die ganzen Zinsen', () => {
  const st = {rechne: o => ({summe: Math.max(0, o.ertrag - 1000) * .25})}, w = {rate: 2, spar: .5, jahre: 5, netto: true};
  // 10.000 € eingezahlt, 1.000 € Gebühr gleich am Anfang, 1.500 € oder 800 € Zinsen bis zum Ende: Steuer auf 1.500 €, einmal mit Gewinn, einmal mit Verlust
  for (const [ende, soll] of [[10500, 10375], [9800, 9675]]) {
    const r = laden(st).rechne({jahre: 5, ein: () => 10000, wert: t => 9000 + (ende - 9000) * t / 5, steuer: () => ({ertrag: 1500})}, w);
    nah(r.anlage.konto, soll, 'nach Steuern');
    nah(r.pts[r.pts.length - 1][1], r.anlage.real, 'der Verlauf endet beim selben Wert');
    nah(r.pts[0][1], 9000, 'am Anfang ist noch keine Steuer fällig');
    assert.ok(r.pts.every(p => p[1] > 0 && p[1] < 10600), 'keine Ausreißer');
  }
});

test('Versicherungen: Die Steuer ist schon ausgerechnet und gilt genau so', () => {
  const st = {rechne: o => ({summe: Math.max(0, o.ertrag - 1000) * .25})}, w = {rate: 2, spar: .5, jahre: 5, netto: true};
  const r = laden(st).rechne({...einmal(50000, 5, 5), steuer: () => ({summe: 1200})}, w);
  nah(r.anlage.konto, 50000 * 1.05 ** 5 - 1200, 'fertige Steuer');
  nah(r.pts[r.pts.length - 1][1], r.anlage.real, 'der Verlauf endet beim selben Wert');
  nah(r.pts[0][1], 50000, 'am Anfang ist noch keine Steuer fällig');
  nah(laden(st).rechne({...einmal(50000, 5, 5), steuer: () => ({summe: 0})}, w).anlage.konto, 50000 * 1.05 ** 5, 'keine Steuer bleibt keine Steuer');
  nah(laden(st).rechne({...einmal(50000, 5, 5), steuer: () => ({summe: 1200})}, {...w, netto: false}).anlage.konto, 50000 * 1.05 ** 5, 'nur bei offenem Steuerrechner');
});

test('Rückblick mit dem Verbraucherpreisindex: so viel Kaufkraft ging wirklich verloren', () => {
  const r = I.rueckblick(10, 10000);
  assert.deepEqual([r.von, r.bis], [2015, 2025]);
  nah(r.wert, 7752.26); nah(r.rate, 2.58, 'im Schnitt pro Jahr', .01);
  nah(I.rueckblick(1, 10000).wert, 9786.71);
  assert.equal(I.rueckblick(.5, 100).von, 2024, 'weniger als ein Jahr zählt als eines');
  const alt = I.rueckblick(40, 10000);
  assert.deepEqual([alt.von, alt.jahre], [1991, 34], 'weiter zurück reicht die Reihe nicht');
  nah(alt.wert, 5077.93);
});
test('Die feste Reihe ist vollständig und stimmt mit den amtlichen Raten überein', () => {
  const v = I.daten().vpi, J = Object.keys(v).map(Number).sort((a, b) => a - b);
  assert.deepEqual([J[0], J[J.length - 1], J.length], [1991, 2025, 35]);
  assert.equal(v[2020], 100);
  // Destatis: 2022 +6,9 %, 2023 +5,9 %, 2024 +2,2 %, 2025 +2,2 %
  for (const [j, p] of [[2022, 6.9], [2023, 5.9], [2024, 2.2], [2025, 2.2]]) assert.equal(Math.round((v[j] / v[j - 1] - 1) * 1000) / 10, p, String(j));
});

test('Einstellungen: Startwerte, Grenzen und Schritte, Unsinn wird ignoriert', () => {
  const J = laden();
  assert.deepEqual({...J.zustand()}, {rate: 2, spar: .5});
  assert.equal(J.setzen({rate: 3.14159, spar: .7}), true);
  assert.deepEqual({...J.zustand()}, {rate: 3.1, spar: .7});
  // Früher stand auch „auf“ dabei: Das zählt nicht mehr, der Kasten ist immer erst zu
  for (const x of [{rate: 3.1}, {auf: true}, {rate: 3.1, spar: .7, auf: true}]) assert.equal(J.setzen(x), false, 'nichts geändert');
  for (const x of [null, 5, {rate: '4'}, {rate: NaN}, {rate: 8.5}, {rate: -1}, {spar: 0}, {spar: 1.2}]) J.setzen(x);
  assert.deepEqual({...J.zustand()}, {rate: 3.1, spar: .7});
  J.setzen(J.STD);
  assert.deepEqual({...J.zustand()}, {rate: 2, spar: .5});
  assert.throws(() => { 'use strict'; J.STD.rate = 9; });
});
test('Neue Zahlen: übernommen wird nur, was glaubhaft und nicht älter ist', () => {
  const J = laden(), vorher = JSON.stringify(J.daten());
  for (const x of [null, 'x', {}, {monat: {wert: 99, monat: '2027-01'}}, {monat: {wert: 2, monat: 'Januar'}}, {monat: {wert: 2.2, monat: '2025-01'}},
    {sparbuch: {wert: -1, monat: '2027-01'}}, {vpi: {2026: 12}}, {vpi: {2026: 'x'}}, {vpi: {2024: 119.3}}]) J.neu(x);
  assert.equal(JSON.stringify(J.daten()), vorher);
  J.neu({vpi: {2025: 121.9, 2026: 125.2}, monat: {wert: 2.4, monat: '2026-12'}, sparbuch: {wert: .81, monat: '2026-11'}});
  const d = J.daten();
  assert.equal(d.vpi[2026], 125.2); assert.equal(d.vpi[2015], 94.5);
  assert.deepEqual([d.monat.wert, d.monat.monat, d.sparbuch.wert], [2.4, '2026-12', .81]);
  assert.equal(J.rueckblick(10, 100).bis, 2026);
});
