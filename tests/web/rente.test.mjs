// rente-rechnen.js: das Rechenwerk des Rentenrechners, ohne Browser (die Seite selbst prüft tests/p1/rente.test.js).
// Beispiele: Finanztip (Rente berechnen, Rente mit 63, Rentenlücke, Rente versteuern), test.de und TK (Betriebsrente). Der Rest ist unabhängig nachgerechnet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const window = {};
const welt = vm.createContext({window, Math, Number, Object, Array, String, JSON, isFinite});
for (const datei of ['vorsorge-rechnen.js', 'rente-rechnen.js']) vm.runInContext(fs.readFileSync(path.join(REPO, datei), 'utf8'), welt);
const R = window.anlageRente, V = window.anlageVorsorge;
const nah = (a, b, tol = .01, was = '') => assert.ok(Math.abs(a - b) <= tol, `${was}: ${a} statt ${b}`);
const HEUTE = '2026-12-29', NEU = '2027-01-01';
// 35 Jahre alt, 45.000 € brutto, seit 20 eingezahlt, drei Jahre Lücke
const A = {heute: HEUTE, geb: 1991, start: 0, art: 'schaetzen', brutto: 45000, beginn: 20, luecken: 3, kinder: 0, erzogen: true, info: 0, lange: false, steigt: 1.7, infl: 2,
  kv: 'pflicht', pkv: 0, paar: false, partner: 0, teile: [], bis: 95, zins: 2.5};
const rechne = x => R.rechne({...A, ...x});
// Geht in vier Monaten in Rente. Steigen Rente und Preise gleich schnell, bleibt alles in heutigem Geld
const JETZT = {geb: 1960, art: 'info', steigt: 2, infl: 2};

test('Werte gelten ab ihrem Stichtag', () => {
  const a = R.werte(HEUTE), b = R.werte(NEU);
  assert.deepEqual([a.rentenwert, a.durchschnitt, a.bbg, a.bbgKv, a.betrieb, a.kinderlos], [42.52, 51944, 101400, 5812.5, 197.75, 4.2]);
  assert.deepEqual([b.rentenwert, b.durchschnitt, b.bbg, b.bbgKv, b.betrieb, b.kinderlos], [42.52, 53452, 106200, 6375, 206.5, 4.5]);
  assert.equal(R.werte('2029-05-05').durchschnitt, 53452);  // bis neue Werte eingetragen sind, gelten die letzten
  assert.equal(R.werte('').durchschnitt, 51944);
});
test('Regelaltersgrenze je Jahrgang', () => {
  const soll = {1955: [65, 9], 1957: [65, 11], 1958: [66, 0], 1959: [66, 2], 1960: [66, 4], 1961: [66, 6], 1962: [66, 8], 1963: [66, 10], 1964: [67, 0], 1991: [67, 0], 2009: [67, 0]};
  for (const [j, [y, m]] of Object.entries(soll)) assert.equal(R.regelalter(+j), 12 * y + m, j);
});
test('Mit 45 Beitragsjahren zwei Jahre früher ohne Abschlag', () => {
  for (const [j, [y, m]] of Object.entries({1958: [64, 0], 1960: [64, 4], 1963: [64, 10], 1964: [65, 0], 1990: [65, 0]})) assert.equal(R.mit45(+j), 12 * y + m, j);
});
test('Zugangsfaktor: 0,3 % Abschlag und 0,5 % Zuschlag je Monat', () => {
  nah(R.zugang(804, 1991), 1, 1e-9);
  nah(R.zugang(780, 1991), .928, 1e-9);  // Hanna geht 24 Monate früher
  nah(R.zugang(760, 1991), .868, 1e-9);  // Paul 44 Monate
  nah(R.zugang(756, 1991), .856, 1e-9);  // mehr als 14,4 % gehen nie ab
  nah(R.zugang(756 - 24, 1991), .856, 1e-9);
  nah(R.zugang(840, 1991), 1.18, 1e-9);
  nah(R.zugang(780, 1991, true), 1, 1e-9);
  nah(R.zugang(779, 1991, true), .925, 1e-9);  // vor 65 hilft auch die 45-Jahre-Regel nicht, dann zählt der volle Abschlag
  nah(R.zugang(810, 1991, true), 1.03, 1e-9);
});
test('Rentenformel: Punkte mal Zugangsfaktor mal Rentenwert', () => {
  const info = (punkte, start) => rechne({art: 'info', info: punkte * 42.52, start}).gesetz;
  nah(info(40, 804).heute, 1700.8);
  // Gleich viele Punkte, aber zwei Jahre früher: Die Punkte der fehlenden Jahre gehen auch ab
  const p = 39 * 45 / 43;
  nah(info(p, 780).heute, 1538.88);
  nah(info(p, 780).punkte, 39);
});
test('Schätzen: 45.000 € brutto über 44 Jahre', () => {
  const g = rechne().gesetz;
  nah(g.jahre, 44, 1e-9);
  nah(g.punkte, 38.118, .001);
  nah(g.heute, 1620.78);
  nah(g.dann, 2779.67, .05);
  nah(g.real, 1474.99, .05);
  assert.deepEqual([rechne().alter, rechne().ab, rechne().bisRente, rechne().startjahr], [35, 67, 32, 2058]);
});
test('Früher oder später in Rente ändert Punkte und Zugangsfaktor', () => {
  nah(rechne({start: 756}).gesetz.heute, 1261.26);
  nah(rechne({start: 840}).gesetz.heute, 2042.91);
});
test('Über der Beitragsbemessungsgrenze gibt es keine weiteren Punkte', () => {
  nah(rechne({brutto: 101400}).gesetz.punkte, rechne({brutto: 300000}).gesetz.punkte, 1e-9);
  nah(rechne({brutto: 300000}).gesetz.punkte / 44, 1.9521, .0001);
  nah(rechne({brutto: 300000, heute: NEU}).gesetz.punkte / 44, 1.98683, .0001);
});
test('Kinder: drei Punkte je Kind, zusammen mit dem Gehalt höchstens bis zur Grenze', () => {
  nah(rechne({kinder: 2}).gesetz.punkte - rechne().gesetz.punkte, 6, 1e-9);
  nah(rechne({kinder: 2, erzogen: false}).gesetz.punkte - rechne().gesetz.punkte, 0, 1e-9);
  nah(rechne({kinder: 1, brutto: 90000}).gesetz.punkte - rechne({brutto: 90000}).gesetz.punkte, 3 * (101400 - 90000) / 51944, 1e-6);
  nah(rechne({kinder: 1, brutto: 200000}).gesetz.punkte - rechne({brutto: 200000}).gesetz.punkte, 0, 1e-9);
  // In der Renteninformation stehen sie schon drin
  nah(rechne({art: 'info', info: 1700.8, kinder: 3}).gesetz.heute, 1700.8);
});
test('45 Beitragsjahre werden beim Schätzen selbst erkannt', () => {
  const g = rechne({beginn: 18, luecken: 0, start: 780}).gesetz;
  assert.equal(g.lange, true);
  nah(g.faktor, 1, 1e-9);
  assert.equal(rechne({beginn: 24, luecken: 0, start: 780}).gesetz.lange, false);
  nah(rechne({art: 'info', info: 1700, lange: true, start: 780}).gesetz.faktor, 1, 1e-9);
});
test('Unter fünf Beitragsjahren gibt es keine Rente, Erziehungszeiten zählen mit', () => {
  assert.equal(rechne({beginn: 63, luecken: 0}).gesetz.heute, 0);
  assert.equal(rechne({beginn: 63, luecken: 0}).gesetz.warte, true);
  assert.ok(rechne({beginn: 63, luecken: 0, kinder: 1}).gesetz.heute > 0);
  assert.equal(rechne({brutto: 0}).gesetz.heute, 0);
});
test('Beispiel Carla: 1.752 € laut Renteninformation, 30 Jahre alt', () => {
  const r = rechne({geb: 1996, art: 'info', info: 1752});
  nah(r.gesetz.dann, 3268.96, .05);
  nah(r.gesetz.dann * .8765, 2865.24, .05);
  nah(2150 * 1.02 ** r.bisRente - r.gesetz.dann * .8765, 1608.23, .05);
  nah(rechne({geb: 1996, art: 'info', info: 1752, start: 780}).gesetz.heute, 1553.6);
});
test('Wer schon älter ist als der gewählte Beginn, geht jetzt in Rente', () => {
  const r = rechne({geb: 1961, start: 756});
  assert.deepEqual([r.alter, r.ab, r.bisRente, r.startjahr], [65, 65, 0, 2026]);
});
test('Steuerpflichtiger Teil nach dem Jahr des Rentenbeginns', () => {
  for (const [j, s] of [[2023, 82.5], [2026, 84], [2027, 84.5], [2040, 91], [2057, 99.5], [2058, 100], [2080, 100]]) assert.equal(R.anteil(j), s, j);
});
test('Ertragsanteil nach dem Alter beim Rentenbeginn', () => {
  for (const [a, s] of [[60, 22], [61, 22], [62, 21], [63, 20], [64, 19], [65, 18], [66, 18], [67, 17], [68, 16], [69, 15], [70, 15], [71, 14], [73, 13], [74, 12], [75, 11], [80, 8]]) assert.equal(R.ertragsanteil(a), s, a);
});

/* ---------- Abgaben und Steuern ---------- */
const kv = x => R.kvpv({w: R.werte(NEU), kv: 'pflicht', kinder: 1, pkv: 0, rente: 0, betrieb: 0, privat: 0, ...x});
test('Kranken- und Pflegeversicherung auf die gesetzliche Rente', () => {
  nah(kv({rente: 1000}), 123.5);
  nah(kv({rente: 1000, kinder: 0}), 132.5);
  nah(kv({rente: 1000, kinder: 0, w: R.werte(HEUTE)}), 129.5);
  nah(kv({rente: 1000, privat: 800}), 123.5);  // private Renten und Mieten zählen bei Pflichtversicherten nicht
  nah(kv({rente: 9000}), 6375 * .1235);
});
test('Betriebsrente: Freibetrag bei der Krankenversicherung, Freigrenze bei der Pflege', () => {
  nah(kv({betrieb: 350}), 25.11 + 12.6);
  assert.equal(kv({betrieb: 206.5}), 0);
  nah(kv({betrieb: 207}), .5 * .175 + 207 * .036, .001);
});
test('Freiwillig Versicherte zahlen auf alles bis zur Grenze', () => {
  nah(kv({kv: 'freiwillig', rente: 1000, privat: 500}), 123.5 + 500 * .205);
  nah(kv({kv: 'freiwillig', rente: 1000, betrieb: 200}), 123.5 + 200 * .211);
  nah(kv({kv: 'freiwillig', rente: 5000, privat: 5000}), 5000 * .1235 + 1375 * .205);
});
test('Privat Versicherte bekommen einen Zuschuss, höchstens den halben Beitrag', () => {
  nah(kv({kv: 'privat', rente: 2000, pkv: 600}), 600 - 175);
  nah(kv({kv: 'privat', rente: 2000, pkv: 200}), 100);
  assert.equal(kv({kv: 'privat', rente: 2000, pkv: 0}), 0);
});
test('Steuerfrei bleiben 2026 rund 17.484 € Rente im Jahr', () => {
  const r = rechne({...JETZT, info: 1457, kinder: 1}), b = r.bei(r.ab);
  assert.equal(r.startjahr, 2026);
  nah(b.brutto, 1457, .01);
  assert.ok(b.steuer <= 1, `Steuer im Monat ${b.steuer}`);
  nah(b.netto, 1276.64, .05);
});
test('Darüber gilt der Steuertarif', () => {
  const b = (info, x) => { const r = rechne({...JETZT, info, kinder: 1, ...x}); return r.bei(r.ab); };
  nah(b(2000).netto, 1681.17, .05);
  nah(b(3000).netto, 2377.42, .05);
  // Zu zweit wird zusammen versteuert: 3.000 € und 1.000 € wie zweimal 2.000 €
  const paar = b(3000, {paar: true, partner: 1000});
  nah(paar.brutto, 4000, .01);
  nah(paar.netto, 2 * 1681.17, .5);
});
test('Der steuerfreie Teil der Rente bleibt ein fester Eurobetrag', () => {
  const r = rechne({...JETZT, info: 2000, kinder: 1}), a = r.bei(r.ab), b = r.bei(r.ab + 20);
  nah(a.brutto, b.brutto, .01);
  assert.ok(b.steuer > a.steuer + 5, `${a.steuer} → ${b.steuer}`);
  // 320 € im Monat sind frei, nach 20 Jahren mit 2 % Inflation noch 215,35 €
  const z = 12 * (2000 - 320 / 1.02 ** 20) - 138 - 24000 * .1235;
  nah(b.steuer * 12, V.steuer(z), 1);
});

/* ---------- Weitere Renten ---------- */
const teil = (x, a, o = {}) => { const r = rechne({...o, teile: [x]}); return r.bei(a ?? r.ab).teile[0]; };
test('Private Rente in Euro von dann: verliert mit den Jahren an Kaufkraft', () => {
  const x = {art: 'rv', betrag: 500, basis: 'dann'};
  nah(teil(x), 500 / 1.02 ** 32);
  nah(teil(x, 85), 500 / 1.02 ** 50);
  nah(teil({...x, basis: 'heute'}), 500);
  nah(teil({...x, basis: 'heute'}, 85), 500 / 1.02 ** 18);
  nah(teil({...x, basis: 'heute', dyn: 2}, 85), 500);
});
test('Ein Auszahlplan endet, eine Rente nicht', () => {
  const x = {art: 'avd', betrag: 1000, basis: 'dann', bis: 85};
  assert.ok(teil(x, 84.9) > 0);
  assert.equal(teil(x, 85), 0);
  assert.ok(teil({...x, bis: 0}, 99) > 0);
});
test('Eine Rente, die erst später beginnt, zählt ab dann', () => {
  const x = {art: 'avd', betrag: 1000, basis: 'dann', von: 65, bis: 85}, r = rechne({start: 756, teile: [x]});  // mit 63 in Rente, das Depot zahlt erst ab 65
  assert.equal(r.bei(63).teile[0], 0);
  assert.equal(r.bei(64.9).teile[0], 0);
  nah(r.bei(65).teile[0], 1000 / 1.02 ** 30);  // Euro von dann heißt: aus dem Jahr, in dem sie beginnt
  nah(rechne({start: 756, teile: [{...x, basis: 'heute'}]}).bei(65).teile[0], 1000);
  nah(teil({...x, von: 60}), 1000 / 1.02 ** 32);  // früher als die gesetzliche Rente: zählt ab deren Beginn
});
test('Mieten steigen mit den Preisen', () => { nah(teil({art: 'miete', betrag: 500, basis: 'heute'}, 90), 500); });
test('Aus einem Betrag auf einmal wird ein Auszahlplan bis zum gewählten Alter', () => {
  const x = {art: 'lv', betrag: 50000, basis: 'dann'};
  nah(teil(x), 206.35 / 1.02 ** 32, .01);
  assert.equal(teil(x, 95), 0);
  nah(teil({art: 'depot', betrag: 50000, basis: 'heute'}), 206.35, .01);
  nah(teil(x, undefined, {bis: 85}), V.plan(50000, 18, 2.5) / 1.02 ** 32, .001);
});
test('Steuern je Art: voll, nur der Ertragsanteil oder gar nicht', () => {
  const voll = {...JETZT, info: 2000, kinder: 1};
  const steuer = x => { const r = rechne({...voll, teile: x ? [x] : []}); return 12 * r.bei(r.ab).steuer; };
  const zve = 24000 * .84 - 138 - 24000 * .1235, st = mehr => V.steuer(zve + mehr);
  const b = art => ({art, betrag: 500, basis: 'heute'});
  nah(steuer(), st(0), 1);
  for (const art of ['avd', 'riester', 'miete']) nah(steuer(b(art)), st(6000), 1.5, art);
  nah(steuer(b('ruerup')), st(6000 * .84), 1.5);
  nah(steuer(b('rv')), st(6000 * .18), 1.5);  // Beginn mit 66
  for (const art of ['sonst', 'lv', 'depot']) nah(steuer(b(art)), st(0), 1, art);
  const betrieb = 12 * ((500 - 197.75) * .175 + 500 * .036);
  nah(steuer(b('betrieb')), st(6000 - betrieb), 1.5);
});
test('Netto ist brutto minus Abgaben und Steuern', () => {
  const r = rechne({kinder: 1, teile: [{art: 'avd', betrag: 1000, basis: 'dann', bis: 85}, {art: 'betrieb', betrag: 400, basis: 'dann'}, {art: 'miete', betrag: 300, basis: 'heute'}]}), b = r.bei(70);
  nah(b.brutto, b.gesetz + b.partner + b.teile.reduce((s, v) => s + v, 0), 1e-6);
  nah(b.netto, b.brutto - b.kv - b.steuer, 1e-6);
  assert.ok(b.kv > 0 && b.steuer > 0);
});

/* ---------- Rentenlücke ---------- */
test('Rentenlücke: 500 € im Monat, wenn Zins und Inflation gleich sind', () => {
  const r = rechne({...JETZT, info: 1000, kinder: 1, teile: [{art: 'sonst', betrag: 200, basis: 'heute'}], bis: 96 + 1 / 3}), netto = r.bei(r.ab).netto;
  const l = R.luecke(r, netto + 500, {bis: r.ab + 30, zins: 2});
  nah(l.monat, 500, .5);
  nah(l.kapital, 500 * 360 * 1.02 ** (1 / 3), 600);  // der steuerfreie Teil schmilzt, das macht kaum etwas aus
  nah(l.heute, l.kapital / 1.02 ** (1 / 3), .01);
});
test('Rentenlücke: Reicht das Geld, fehlt nichts', () => {
  const r = rechne(), l = R.luecke(r, 500, {bis: 95, zins: 2.5});
  assert.ok(l.monat < 0);
  assert.equal(l.kapital, 0);
});
test('Rentenlücke: Eine Lücke, die erst später aufgeht, zählt mit', () => {
  const r = rechne({teile: [{art: 'avd', betrag: 3000, basis: 'heute', bis: 85}]}), l = R.luecke(r, 2200, {bis: 95, zins: 2.5});
  assert.ok(l.monat < 0 && l.kapital > 0);
  nah(l.ab, 85, .1);
});
test('Ein neuer Abschnitt beginnt, wo eine Rente dazukommt oder aufhört', () => {
  const r = rechne({start: 756, teile: [{art: 'miete', betrag: 300, basis: 'heute'}, {art: 'avd', betrag: 1000, basis: 'heute', von: 65, bis: 85}]}), P = R.phasen(r, 2000, 95);
  assert.deepEqual(JSON.parse(JSON.stringify(P.map(p => [p.ab, p.bis, p.dazu, p.weg]))), [[63, 65, [], []], [65, 85, [1], []], [85, 95, [], [1]]]);
  for (const p of P) nah(p.luecke, 2000 - r.bei(p.ab).netto, 1e-9);
  assert.ok(P[1].luecke < P[0].luecke - 500 && P[2].luecke > P[1].luecke + 500);
  assert.equal(R.phasen(rechne(), 2000, 95).length, 1);
  assert.equal(R.phasen(r, 2000, 80).length, 2);  // was erst danach endet, spielt keine Rolle
  // Zwei Renten enden zusammen: ein Abschnitt
  const z = R.phasen(rechne({teile: [{art: 'avd', betrag: 500, basis: 'dann', bis: 85}, {art: 'rv', betrag: 500, basis: 'dann', bis: 85}]}), 2000, 95);
  assert.deepEqual(JSON.parse(JSON.stringify(z.map(p => [p.ab, p.weg]))), [[67, []], [85, [0, 1]]]);
});
test('Erspartes wächst bis zur Rente, danach gehen Steuern auf den Gewinn ab', () => {
  nah(R.vermoegen({heute: 10000, rate: 100, jahre: 30, rendite: 6, abgelt: 26.375}), 129394.23, .01);
  nah(R.vermoegen({heute: 10000, rate: 100, jahre: 30, rendite: 6, abgelt: 0}), 148277.15, .01);
  assert.equal(R.vermoegen({heute: 10000, rate: 100, jahre: 0, rendite: 6, abgelt: 26.375}), 10000);
  nah(R.vermoegen({heute: 10000, rate: 100, jahre: 5, rendite: -3, abgelt: 26.375}), 14044.24, .01);  // ohne Gewinn keine Steuern
  assert.equal(R.vermoegen({}), 0);
  // Freibetrag: Er geht vom steuerpflichtigen Teil des Gewinns ab (70 %), nie darunter
  const p = {heute: 10000, rate: 100, jahre: 30, rendite: 6, abgelt: 26.375}; nah(R.vermoegen({...p, frei: 1000}), 129394.23 + 263.75, .01); nah(R.vermoegen({...p, frei: 1e6}), 148277.15, .01);
  // dasselbe rückwärts: Mit der Sparrate kommt genau das Kapital heraus
  nah(R.vermoegen({heute: 0, rate: R.sparrate(100000, 30, 6, 26.375), jahre: 30, rendite: 6, abgelt: 26.375}), 100000, .01);
});
test('Sparrate im ETF-Depot nach Kosten und Steuern', () => {
  nah(R.sparrate(100000, 30, 6, 26.375), 120.05, .01);
  nah(R.sparrate(100000, 30, 6, 0), 106.38, .01);
  nah(R.sparrate(12000, 1, .2, 0), 1000, .01);
  assert.equal(R.sparrate(100000, 0, 6, 26.375), null);
  assert.equal(R.sparrate(0, 30, 6, 26.375), 0);
});
test('Netto von heute, geschätzt aus dem Brutto', () => {
  nah(R.nettoHeute(50000, {heute: HEUTE, kinder: 0}), 2694, 3);  // Finanztip: 2.700 €
  nah(R.nettoHeute(45000, {heute: HEUTE, kinder: 0}), 2470, 3);
  assert.ok(R.nettoHeute(50000, {heute: HEUTE, kinder: 1}) > R.nettoHeute(50000, {heute: HEUTE, kinder: 0}));
  assert.equal(R.nettoHeute(0, {heute: HEUTE}), 0);
});
test('Punkte für Kinder stehen einzeln da und reichen neben dem Gehalt nur bis zur Grenze', () => {
  nah(rechne({kinder: 2}).gesetz.kinder, 6, 1e-9);
  nah(rechne({kinder: 2, brutto: 90000}).gesetz.kinder, 6 * (101400 - 90000) / 51944, 1e-9);
  for (const x of [{}, {kinder: 2, erzogen: false}, {kinder: 2, brutto: 150000}, {kinder: 2, art: 'info', info: 1500}]) assert.equal(rechne(x).gesetz.kinder, 0, JSON.stringify(x));
});
test('Zu versteuerndes Einkommen, geschätzt aus dem Brutto', () => {
  // 45.000 € minus Pauschbeträge (1.266 €), Rente 9,3 %, Krankenversicherung 8,75 % zu 96 %, Pflege 2,4 %
  nah(R.zve(45000, {heute: HEUTE, kinder: 0}), 34689, .01);
  assert.equal(R.zve(0, {heute: HEUTE}), 0);
});
test('Rentenlücke im Durchschnitt: gleich hoher Betrag in heutigem Geld mit demselben Kapital', () => {
  // Steigen Renten und Preise gleich schnell, ist die Lücke jeden Monat gleich groß
  const gleich = R.luecke(rechne({steigt: 2, brutto: 20000}), 1200, {bis: 95, zins: 2.5});
  nah(gleich.mittel, gleich.monat, 1);
  // Steigt die Rente langsamer, wächst die Lücke. Und wer am Anfang keine hat, kann im Durchschnitt trotzdem eine haben
  const l = R.luecke(rechne(), 1300, {bis: 95, zins: 2.5}), spaet = R.luecke(rechne(), 1200, {bis: 95, zins: 2.5});
  assert.ok(l.mittel > l.monat + 20 && l.mittel < l.monat + 110, `${l.mittel} zu ${l.monat}`);
  assert.ok(spaet.monat < 0 && spaet.mittel > 0);
  assert.equal(R.luecke(rechne(), 300, {bis: 95, zins: 2.5}).mittel, 0);
  assert.equal(R.luecke(rechne(), 2000, {bis: 60, zins: 2.5}).mittel, 0);  // Ende vor dem Anfang
});
test('Lücke mit Förderung füllen: bis 150 € im Monat ins Altersvorsorgedepot, der Rest ins ETF-Depot', () => {
  const o = {bis: 95, zins: 2.5, rendite: 6, zve: 34689, abgelt: 28}, wert = eigen => V.sparen({alter: 35, rente: 67, eigen, kinder: [], zve: 34689, art: 'frei', rendite: 6, kosten: .15}).wert;
  // Dieser Teil der Auszahlung bleibt nach Steuern und Kassenbeiträgen übrig
  const bleibt = (x, y = {}) => (rechne({...y, teile: [{art: 'avd', betrag: x.brutto, basis: 'heute', bis: 95}]}).bei(67).netto - rechne(y).bei(67).netto) / x.brutto;
  // kleine Lücke: Das geförderte Depot reicht allein
  const klein = R.mitFoerderung({...A}, 1300, o), lk = R.luecke(rechne(), 1300, o);
  assert.ok(klein.eigen > 10 && klein.eigen < 150 && klein.etf === 0, JSON.stringify(klein));
  nah(wert(klein.eigen) * bleibt(klein), lk.kapital, lk.kapital / 200);
  nah(klein.staat, V.foerderung({eigen: 12 * klein.eigen, kinder: 0, zve: 34689}).summe / 12, .01);
  assert.ok(klein.eigen < R.sparrate(lk.kapital, 32, 6, 28), 'mit Förderung reicht weniger eigenes Geld');
  // große Lücke: volle Förderung, dazu ein ETF-Depot für das, was dann noch fehlt
  const gross = R.mitFoerderung({...A}, 1918, o), lg = R.luecke(rechne(), 1918, o);
  assert.equal(gross.eigen, 150);
  nah(gross.brutto, lg.mittel * wert(150) / lg.kapital, .01);
  nah(gross.etf, R.sparrate(lg.kapital - wert(150) * bleibt(gross), 32, 6, 28), .01);
  assert.ok(150 + gross.etf < R.sparrate(lg.kapital, 32, 6, 28), 'zusammen weniger als nur mit dem ETF-Depot');
  // Freiwillig Versicherte zahlen auf das Altersvorsorgedepot auch Kassenbeiträge: Es deckt weniger
  assert.ok(R.mitFoerderung({...A, kv: 'freiwillig'}, 1918, o).etf > gross.etf);
  // Fehlt erst später etwas, kommt trotzdem eine Zahl heraus
  const spaet = R.mitFoerderung({...A}, 1200, o);
  assert.ok(spaet.eigen >= 10 && spaet.eigen < klein.eigen && spaet.etf === 0, JSON.stringify(spaet));
  // keine Lücke, Beginn vor 65, schon in Rente: keine Zahl
  for (const [y, bedarf] of [[{}, 300], [{start: 756}, 1918], [{geb: 1959, start: 804}, 1918]]) assert.equal(R.mitFoerderung({...A, ...y}, bedarf, o), null, JSON.stringify(y) + bedarf);
});
test('Wer schon ins Altersvorsorgedepot einzahlt, bekommt Förderung nur für den Rest bis 150 €', () => {
  const o = {bis: 95, zins: 2.5, rendite: 6, zve: 34689, abgelt: 28}, wert = eigen => V.sparen({alter: 35, rente: 67, eigen, kinder: [], zve: 34689, art: 'frei', rendite: 6, kosten: .15}).wert;
  const f = eigen => V.foerderung({eigen: 12 * eigen, kinder: 0, zve: 34689}).summe / 12, l = R.luecke(rechne(), 1918, o), x = R.mitFoerderung({...A}, 1918, {...o, schon: 50});
  assert.equal(x.eigen, 100);
  nah(x.staat, f(150) - f(50), .01);
  nah(x.brutto, l.mittel * (wert(150) - wert(50)) / l.kapital, .01);
  assert.ok(x.etf > R.mitFoerderung({...A}, 1918, o).etf, 'weniger Förderung, mehr ETFs');
  // kleine Lücke: weniger als der Rest genügt
  const k = R.mitFoerderung({...A}, 1300, {...o, schon: 50});
  assert.ok(k.eigen > 0 && k.eigen < 100 && k.etf === 0, JSON.stringify(k));
  nah(k.staat, f(50 + k.eigen) - f(50), .01);
  for (const schon of [150, 150.5, 400]) assert.equal(R.mitFoerderung({...A}, 1918, {...o, schon}), null, String(schon));
});
test('Vom Altersvorsorgedepot ist nur der geförderte Teil voll steuerpflichtig', () => {
  const t = pflichtig => rechne({teile: [{art: 'avd', betrag: 2000, basis: 'heute', pflichtig}]}).bei(67);
  nah(t(1).steuer, t(undefined).steuer, 1e-9);
  assert.ok(t(.5).steuer < t(1).steuer && t(0).steuer < t(.5).steuer);
  nah(t(0).steuer, rechne().bei(67).steuer, 1e-9);
  for (const x of [NaN, 'x', -3, 9]) assert.ok(isFinite(t(x).steuer), String(x));
});
test('Unsinnige Eingaben ergeben Zahlen, keine Fehler', () => {
  for (const x of [{geb: NaN}, {geb: 1900}, {geb: 2030}, {brutto: 'abc'}, {start: 9999}, {start: -5}, {beginn: 90}, {luecken: 99}, {steigt: NaN, infl: NaN}, {infl: -100}, {pkv: NaN, kv: 'privat'}, {kv: 'gibtsnicht'}, {teile: null},
    {teile: [{art: 'gibtsnicht', betrag: 5}, {art: 'rv', betrag: NaN}, {art: 'lv', betrag: 5e4, basis: 'dann'}, null]}, {bis: 0}, {heute: 'morgen'}]) {
    const r = rechne(x), b = r.bei(r.ab), l = R.luecke(r, 2000, {bis: 95, zins: 2.5});
    for (const v of [r.gesetz.heute, r.gesetz.dann, r.gesetz.real, b.brutto, b.kv, b.steuer, b.netto, l.monat, l.kapital]) assert.ok(typeof v === 'number' && isFinite(v), JSON.stringify(x) + ' ' + v);
  }
});
