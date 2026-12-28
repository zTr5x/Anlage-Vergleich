// vorsorge-rechnen.js: Förderung, Sparphase und Auszahlung beim Altersvorsorgedepot, ohne Browser.
// Die Zulagen sind Beispiele aus den Quellen (Finanztip, biallo, Broschüre „Eigenheimrente“ der Bausparkassen);
// die Steuer aus der Einkommensteuertabelle 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(REPO, 'vorsorge-rechnen.js'), 'utf8'), {window, Math, Number, Object, Array, isFinite});
const V = window.anlageVorsorge;
const klar = x => JSON.parse(JSON.stringify(x));
const nah = (a, b, tol, was = '') => assert.ok(Math.abs(a - b) <= tol, `${was} ${a} statt ${b} (±${tol})`);
// ein Fall mit den Voreinstellungen der Seite; Beträge je Monat
const FALL = {alter: 35, rente: 67, eigen: 150, kinder: [], kgBis: 18, partner: null, zve: 45000, anlegen: false,
  art: 'frei', rendite: 6, kosten: 0};
const fall = x => ({...FALL, ...x});

test('Grundzulage: 50 % bis 360 €, danach 25 % bis 1.800 € im Jahr', () => {
  for (const [e, z] of [[120, 60], [300, 150], [360, 180], [600, 240], [1200, 390], [1800, 540], [6840, 540]]) assert.equal(V.grundzulage(e), z, `${e} €`);
});
test('Unter 120 € im Jahr gibt es keine Zulage', () => {
  assert.equal(V.grundzulage(119), 0);
  assert.equal(V.kinderzulage(119, 2), 0);
});
test('Kinderzulage: 1 € je eigenem Euro, höchstens 300 € je Kind', () => {
  for (const [e, n, z] of [[120, 2, 240], [120, 3, 360], [300, 3, 900], [360, 1, 300], [1800, 2, 600], [1800, 0, 0]]) assert.equal(V.kinderzulage(e, n), z, `${e} €, ${n} Kinder`);
});
test('Zulagen im Jahr wie in den Beispielen der Quellen', () => {
  const z = (eigen, n) => V.foerderung({eigen, kinder: n, zve: 0}).zulagen;
  for (const [e, n, soll] of [[120, 2, 300], [360, 1, 480], [120, 3, 420], [300, 3, 1050], [300, 2, 750], [360, 2, 780], [600, 2, 840], [1200, 2, 990], [1800, 2, 1140]]) assert.equal(z(e, n), soll, `${e} €, ${n} Kinder`);
});
test('Paar mit zwei eigenen Verträgen: jeder bekommt seine Grundzulage, die Kinder zählen einmal', () => {
  const f = V.foerderung({eigen: 1800, kinder: 0, partner: {art: 'selbst', eigen: 1800}, zve: 0});
  assert.deepEqual([f.ich.grund, f.partner.grund, f.zulagen], [540, 540, 1080]);
  const k = V.foerderung({eigen: 120, kinder: 2, partner: {art: 'selbst', eigen: 1800}, zve: 0});
  // die Kinderzulage zählt beim Vertrag mit dem höheren Beitrag: 2 × 300 € statt 2 × 120 €
  assert.deepEqual([k.ich.kinder, k.partner.kinder, k.zulagen], [0, 600, 60 + 540 + 600]);
});
test('Partner ohne eigenen Anspruch: 50 % der Beiträge des anderen, höchstens 175 €, ab 120 € Eigenbeitrag', () => {
  const f = V.foerderung({eigen: 1200, kinder: 2, partner: {art: 'mittelbar', eigen: 120}, zve: 0});
  assert.equal(f.partner.grund, 175);
  assert.equal(f.partner.grund + f.ich.kinder + f.partner.kinder, 775, 'Beispiel: 1.200 € und 120 €, zwei Kinder');
  assert.equal(V.foerderung({eigen: 240, kinder: 0, partner: {art: 'mittelbar', eigen: 120}, zve: 0}).partner.grund, 120);
  assert.equal(V.foerderung({eigen: 1200, kinder: 0, partner: {art: 'mittelbar', eigen: 100}, zve: 0}).partner.grund, 0);
  // zahlt der andere selbst nichts, gibt es auch für den mittelbaren Vertrag nichts
  assert.equal(V.foerderung({eigen: 0, kinder: 2, partner: {art: 'mittelbar', eigen: 120}, zve: 0}).zulagen, 0);
});
test('Einkommensteuer 2026: Werte aus der Grundtabelle, Splitting für Paare', () => {
  for (const [x, st] of [[0, 0], [12348, 0], [30000, 4217], [40000, 7209]]) assert.equal(V.steuer(x), st, `${x} €`);
  assert.equal(V.steuer(100000), Math.floor(0.42 * 100000 - 11135.63));
  assert.equal(V.steuer(300000), Math.floor(0.45 * 300000 - 19470.38));
  assert.equal(V.steuer(80000, true), 2 * V.steuer(40000));
  // die Stufen schließen ohne Sprung aneinander an
  for (const x of [12348, 17799, 69878, 277825]) assert.ok(V.steuer(x + 1) - V.steuer(x) <= 1, `Sprung bei ${x}`);
});
test('Steuervorteil: nur was über die Zulagen hinausgeht', () => {
  const f = V.foerderung({eigen: 1800, kinder: 0, zve: 45000});
  assert.equal(f.abzug, 2340, 'Beitrag und Zulagen zusammen');
  assert.equal(f.steuer, V.steuer(45000) - V.steuer(45000 - 2340) - 540);
  assert.ok(f.steuer > 200 && f.steuer < 330, String(f.steuer));
  assert.equal(f.summe, 540 + f.steuer);
  assert.equal(V.foerderung({eigen: 1800, kinder: 0, zve: 15000}).steuer, 0, 'kleines Einkommen: die Zulagen sind günstiger');
  assert.equal(V.foerderung({eigen: 1800, kinder: 3, zve: 45000}).steuer, 0, 'viele Kinder: die Zulagen sind günstiger');
  assert.equal(V.foerderung({eigen: 6000, kinder: 0, zve: 100000}).abzug, 2340, 'mehr als 1.800 € Beitrag zählen nicht');
});
test('Steuervorteil bei Paaren: Splitting, beide Verträge zählen zusammen', () => {
  const a = V.foerderung({eigen: 1800, kinder: 0, partner: {art: 'selbst', eigen: 1800}, zve: 120000});
  assert.equal(a.abzug, 4680);
  assert.equal(a.steuer, V.steuer(120000, true) - V.steuer(120000 - 4680, true) - 1080);
  const b = V.foerderung({eigen: 1800, kinder: 2, partner: {art: 'mittelbar', eigen: 120}, zve: 90000});
  assert.equal(b.abzug, 1920 + 540 + 175 + 600, 'mit mittelbarem Partner bis 1.920 €');
  const c = V.foerderung({eigen: 1200, kinder: 0, partner: {art: 'mittelbar', eigen: 1200}, zve: 90000});
  assert.equal(c.abzug, 1920 + 390 + 175, 'der Rest bis 1.920 € kommt vom Partner');
  assert.equal(V.foerderung({eigen: 1800, kinder: 0, paar: true, zve: 90000}).steuer, V.steuer(90000, true) - V.steuer(90000 - 2340, true) - 540, 'verheiratet, Partner spart nicht mit');
});

test('Sparen ohne Rendite: Einzahlungen und Zulagen, sonst nichts', () => {
  const s = V.sparen(fall({rendite: 0}));
  assert.equal(s.jahre, 32);
  assert.deepEqual([s.eigen, s.zulagen, s.wert], [32 * 1800, 32 * 540, 32 * 2340]);
  assert.equal(s.ertrag, 0);
  assert.equal(s.steuer, 32 * V.foerderung({eigen: 1800, kinder: 0, zve: 45000}).steuer);
  assert.equal(s.gefoerdert.wert, s.wert);
  assert.equal(s.frei.wert, 0);
});
test('Sparen mit Rendite: Beiträge am Monatsende, Zulagen Mitte des Folgejahres', () => {
  const s = V.sparen(fall({alter: 27, rente: 67}));
  const q = 1.06, eigen = 150 * (q ** 40 - 1) / (q ** (1 / 12) - 1), zul = 540 * (q ** 0.5 * (q ** 39 - 1) / (q - 1) + 1);
  nah(s.wert, eigen + zul, 0.5, 'Endwert');
  nah(s.ertrag, s.wert - 40 * 2340, 0.01, 'Ertrag');
});
test('Beispiel von biallo: 1.800 € im Jahr, Zulage und 326 € Erstattung angelegt, 40 Jahre, 6 % → über 405.000 €', () => {
  const q = 1.06, s = V.sparen(fall({alter: 27, anlegen: true, zve: 45000}));
  const st = V.foerderung({eigen: 1800, kinder: 0, zve: 45000}).steuer;
  // die Quelle rechnet mit 326 €; der Unterschied zur Steuer nach Tarif wird hier dazugezählt
  const wert = s.wert + (326 - st) * (q ** 0.5 * (q ** 39 - 1) / (q - 1) + 1);
  assert.ok(wert > 405000 && wert < 420000, String(wert));
});
test('Kosten gehen Jahr für Jahr von der Rendite ab', () => {
  nah(V.sparen(fall({rendite: 6, kosten: 1})).wert, V.sparen(fall({rendite: 5, kosten: 0})).wert, 1e-6);
  const ohne = V.sparen(fall({})).wert, mit = V.sparen(fall({kosten: 0.5})).wert;
  assert.ok(mit < ohne * 0.93 && mit > ohne * 0.88, `${mit} von ${ohne}`);
});
test('Feste Gebühr im Jahr: geht am Jahresende von jedem Vertrag ab', () => {
  const s = V.sparen(fall({rendite: 0, zve: 0, fix: 12}));
  assert.deepEqual([s.wert, s.ertrag, s.eigen, s.zulagen], [32 * (2340 - 12), -32 * 12, 32 * 1800, 32 * 540]);
  assert.equal(s.gefoerdert.ein, 32 * 2340, 'eingezahlt bleibt eingezahlt');
  nah(V.sparen(fall({})).wert - V.sparen(fall({fix: 12})).wert, 12 * (1.06 ** 32 - 1) / 0.06, 1e-6, 'mit Zinseszins');
  // zwei Verträge zahlen sie zweimal, ein Partner ohne eigenen Vertrag nicht
  const paar = x => V.sparen(fall({rendite: 0, zve: 0, partner: {art: 'selbst', eigen: 150}, ...x})).wert;
  assert.equal(paar({}) - paar({fix: 12}), 2 * 32 * 12);
  const ohne = x => V.sparen(fall({rendite: 0, zve: 0, partner: {art: 'selbst', eigen: 0}, ...x})).wert;
  assert.equal(ohne({}) - ohne({fix: 12}), 32 * 12);
  // mehr als da ist, kann nicht abgehen
  assert.equal(V.sparen(fall({eigen: 1, rendite: 0, zve: 0, fix: 60})).wert, 0);
});
test('Kinderzulage nur, solange es Kindergeld gibt', () => {
  const z = (kinder, kgBis) => V.sparen(fall({rendite: 0, zve: 0, kinder, kgBis})).zulagen - 32 * 540;
  assert.equal(z([3], 18), 15 * 300);
  assert.equal(z([3], 25), 22 * 300);
  assert.equal(z([0, 17], 18), 18 * 300 + 300);
  assert.equal(z([18], 18), 0);
});
test('Berufseinsteigerbonus: einmal 200 € vor dem 25. Geburtstag', () => {
  const z = alter => V.sparen(fall({alter, rendite: 0, zve: 0})).zulagen - (67 - alter) * 540;
  assert.equal(z(24), 200);
  assert.equal(z(25), 0);
  assert.equal(V.sparen(fall({alter: 20, eigen: 9, rendite: 0, zve: 0})).zulagen, 0, 'unter 120 € im Jahr auch kein Bonus');
});
test('Was über 1.800 € im Jahr geht, liegt ungefördert im Vertrag, höchstens 6.840 €', () => {
  const s = V.sparen(fall({eigen: 300, rendite: 0, zve: 0}));
  assert.deepEqual([s.gefoerdert.wert, s.frei.wert, s.frei.ein], [32 * 2340, 32 * 1800, 32 * 1800]);
  assert.equal(V.sparen(fall({eigen: 1000, rendite: 0, zve: 0})).eigen, 32 * 6840);
});
test('Steuererstattung mit anlegen: ungefördert, sonst nicht im Vertrag', () => {
  const st = V.foerderung({eigen: 1800, kinder: 0, zve: 45000}).steuer, s = V.sparen(fall({rendite: 0, anlegen: true}));
  assert.equal(s.wert, 32 * (2340 + st));
  assert.equal(s.frei.ein, 32 * st);
  assert.equal(s.steuer, 32 * st);
});
test('Partner mit eigenem Vertrag: zusammen und einzeln', () => {
  const s = V.sparen(fall({rendite: 0, zve: 90000, kinder: [2], partner: {art: 'mittelbar', eigen: 10}}));
  assert.equal(s.eigen, 32 * (1800 + 120));
  assert.equal(s.zulagen, 32 * (540 + 175) + 16 * 300);
  assert.equal(s.ich.wert + s.partner.wert, s.wert);
  assert.equal(s.partner.wert, 32 * (120 + 175));
});
test('Standarddepot: die letzten fünf Jahre schichtet es um', () => {
  const frei = V.sparen(fall({})).wert, std = V.sparen(fall({art: 'standard'})).wert;
  assert.ok(std < frei && std > frei * 0.85, `${std} von ${frei}`);
  // von Hand: 1 € über die ganze Zeit
  const s = V.REGEL.sicher / 100;
  nah(V.wachstum(32, {art: 'standard', rendite: 6, kosten: 0}), 1.06 ** 27 * (1 + 0.5 * 0.06 + 0.5 * s) ** 3 * (1 + 0.3 * 0.06 + 0.7 * s) ** 2, 1e-9);
  nah(V.wachstum(1, {art: 'standard', rendite: 6, kosten: 0}), 1 + 0.3 * 0.06 + 0.7 * s, 1e-9);
});
test('Garantie: weniger Ertrag, dafür steht ein Betrag fest', () => {
  const w = art => V.sparen(fall({art})), frei = w('frei'), g80 = w('g80'), g100 = w('g100');
  assert.ok(g100.wert < g80.wert && g80.wert < frei.wert);
  nah(g80.garantiert, 0.8 * (g80.eigen + g80.zulagen), 0.01);
  nah(g100.garantiert, g100.eigen + g100.zulagen, 0.01);
  assert.equal(frei.garantiert, 0);
  // auch wenn die Fonds nichts bringen oder verlieren, bleibt der garantierte Betrag
  for (const rendite of [0, -3]) for (const art of ['g80', 'g100']) { const s = V.sparen(fall({art, rendite})); assert.ok(s.wert >= s.garantiert - 0.01, `${art} ${rendite} %: ${s.wert} < ${s.garantiert}`); }
  // Formel: G + (1 − G ÷ (1 + i)^T) · (1 + r)^T
  const i = V.REGEL.sicher / 100;
  nah(V.wachstum(30, {art: 'g80', rendite: 6, kosten: 0}), 0.8 + (1 - 0.8 / (1 + i) ** 30) * 1.06 ** 30, 1e-9);
});
test('Hohe Kosten bei voller Garantie: für Fonds bleibt nichts, mehr als die Einzahlung gibt es nicht', () => {
  nah(V.wachstum(20, {art: 'g100', rendite: 8, kosten: V.REGEL.sicher + 1}), 1, 1e-9);
});

test('Auszahlplan: Beispiel von biallo, 150.000 € von 67 bis 85 mit 2 % → 826,20 € im Monat', () => {
  nah(V.plan(150000, 18, 2), 826.2, 0.1);
  nah(V.plan(120000, 20, 0), 500, 1e-9);
});
test('Lebenslange Rente: Vermögen ÷ 10.000 × Rentenfaktor', () => {
  const r = V.rente({gefoerdert: {wert: 150000, ein: 60000}, frei: {wert: 0, ein: 0}}, {rente: 67, form: 'leib', faktor: 25, einmal: 0, satz: 0, jahre: 30});
  assert.equal(r.monat, 375);
  nah(r.zurueck, 33.33, 0.01, 'Jahre, bis das eigene Vermögen zurück ist');
});
test('Auszahlung mit 30 % auf einmal und Steuer: der geförderte Teil wird voll versteuert', () => {
  const r = V.rente({gefoerdert: {wert: 200000, ein: 90000}, frei: {wert: 0, ein: 0}}, {rente: 67, form: 'plan', bis: 85, rendite: 3, einmal: 30, satz: 20, jahre: 30});
  assert.equal(r.einmal, 60000);
  nah(r.einmalNetto, 48000, 0.01);
  nah(r.monat, V.plan(140000, 18, 3), 1e-6);
  nah(r.monatNetto, r.monat * 0.8, 1e-6);
  assert.equal(V.rente({gefoerdert: {wert: 200000, ein: 1}, frei: {wert: 0, ein: 0}}, {rente: 67, form: 'plan', bis: 85, rendite: 3, einmal: 50, satz: 0, jahre: 30}).einmal, 60000, 'mehr als 30 % geht nicht');
});
test('Ungeförderter Teil: beim Plan der halbe Gewinn, bei der Rente der Ertragsanteil', () => {
  const S = {gefoerdert: {wert: 0, ein: 0}, frei: {wert: 100000, ein: 40000}};
  const p = V.rente(S, {rente: 67, form: 'plan', bis: 85, rendite: 0, einmal: 0, satz: 20, jahre: 30});
  nah(p.monat - p.monatNetto, p.monat * 0.6 * 0.5 * 0.2, 1e-6);
  const kurz = V.rente(S, {rente: 67, form: 'plan', bis: 85, rendite: 0, einmal: 0, satz: 20, jahre: 8});
  nah(kurz.monat - kurz.monatNetto, kurz.monat * 0.6 * 0.2, 1e-6, 'unter 12 Jahren der ganze Gewinn');
  const l = V.rente(S, {rente: 67, form: 'leib', faktor: 30, einmal: 0, satz: 20, jahre: 30});
  nah(l.monat - l.monatNetto, l.monat * 0.17 * 0.2, 1e-6, 'Ertragsanteil 17 % mit 67');
  assert.deepEqual([65, 66, 67, 68, 69, 70].map(V.ertragsanteil), [18, 18, 17, 16, 15, 15]);
});
test('Vergleich mit einem normalen ETF-Depot: gleiche Beiträge, ohne Zulagen, Steuer auf Gewinne', () => {
  const p = fall({kosten: 0.2}), d = V.depot(p);
  const q = 1 + (6 - V.REGEL.depotKosten) / 100;
  nah(d.wert, 150 * (q ** 32 - 1) / (q ** (1 / 12) - 1), 0.5);
  assert.equal(d.eigen, 32 * 1800);
  const o = {rente: 67, form: 'plan', bis: 85, rendite: 3, einmal: 0, satz: 20, jahre: 32, abgelt: 26.375, frei: 1000};
  const r = V.depotRente(d, o), brutto = V.plan(d.wert, 18, 3) * 12, gewinn = brutto - d.eigen / 18;
  nah(r.monat, brutto / 12, 1e-6);
  nah(r.monatNetto, (brutto - Math.max(0, gewinn * 0.7 - 1000) * 0.26375) / 12, 1e-6);
  const l = V.depotRente(d, {...o, form: 'leib', faktor: 25});
  assert.ok(l.monat < d.wert / 10000 * 25, 'vor der Rente geht Steuer auf den Gewinn ab');
  assert.ok(V.sparen(p).wert > d.wert * 1.25, 'mit Zulagen steht mehr da');
});
test('Paar im Vergleichsdepot: die Beiträge beider', () => {
  assert.equal(V.depot(fall({partner: {art: 'mittelbar', eigen: 10}})).eigen, 32 * 1920);
  nah(V.depot(fall({partner: {art: 'selbst', eigen: 150}})).wert, 2 * V.depot(fall({})).wert, 1e-6);
});

test('Ungewöhnliche Eingaben: keine Endlosschleifen, keine unmöglichen Zahlen', () => {
  for (const x of [{alter: 66, rente: 67}, {alter: 67, rente: 67}, {alter: 70, rente: 65}, {eigen: 0}, {eigen: NaN}, {rendite: 10, kosten: 3, alter: 16}, {zve: 0}, {zve: -5}, {kinder: null}, {fix: NaN}, {fix: -5}, {fix: 1e6}, {kinder: [0, 1, 2, 3, 4, 5]}, {partner: {art: 'selbst', eigen: NaN}}, {art: 'gibtsnicht'}]) {
    const s = V.sparen(fall(x));
    for (const k of ['wert', 'eigen', 'zulagen', 'steuer', 'ertrag', 'garantiert']) assert.ok(isFinite(s[k]), `${JSON.stringify(x)}: ${k} = ${s[k]}`);
    assert.ok(s.wert >= 0);
    const r = V.rente(s, {rente: 67, form: 'plan', bis: 85, rendite: 3, einmal: 10, satz: 20, jahre: s.jahre}), l = V.rente(s, {rente: 67, form: 'leib', faktor: 25, einmal: 10, satz: 20, jahre: s.jahre});
    for (const y of [r, l]) assert.ok(isFinite(y.monat) && isFinite(y.monatNetto) && y.monatNetto <= y.monat + 1e-9, JSON.stringify(x));
  }
  assert.equal(V.plan(100000, 0, 3), 0);
});
test('Alle Regeln stehen an einer Stelle', () => {
  const R = klar(V.REGEL);
  for (const [k, v] of Object.entries({mindest: 120, stufe1: 360, max: 1800, vertrag: 6840, kind: 300, bonus: 200, partner: 175, partnerMehr: 120, einmal: 30, planBis: 85, steuerjahr: 2026})) assert.equal(R[k], v, k);
});
