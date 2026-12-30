// versicherung-steuer.js: was im Steuerrechner der Versicherungen steht, ohne Browser. Die Steuerregeln selbst prüft versicherung.test.mjs,
// hier geht es darum, dass jede Aufstellung aufgeht, zur Kopfzahl passt und der Vorteil stimmt.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), window = {};
const welt = vm.createContext({window, Math, Number, Object, Array, String, JSON, Infinity, Intl, isFinite});
for (const datei of ['vorsorge-rechnen.js', 'rente-rechnen.js', 'versicherung-rechnen.js', 'versicherung-steuer.js']) vm.runInContext(fs.readFileSync(path.join(REPO, datei), 'utf8'), welt);
/* Geschützte Leerzeichen in den Texten stören nur beim Vergleichen */
const klar = x => typeof x === 'string' ? x.replace(/\u00a0/g, ' ') : Array.isArray(x) ? x.map(klar) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, klar(v)])) : x;
const T = Object.fromEntries(Object.entries(window.anlageVersSteuer).filter(([, f]) => typeof f === 'function').map(([k, f]) => [k, (...a) => klar(f(...a))])), VS = window.anlageVers, V = window.anlageVorsorge, R = window.anlageRente;
const ST = {kirche: true, satz: 9, frei: 1000}, OHNE = {kirche: false, satz: 9, frei: 1000};
const nah = (a, b, tol = .005, was = '') => assert.ok(Math.abs(a - b) <= tol, `${was}: ${a} statt ${b}`);
const c2 = v => Math.round(v * 100) / 100;
const euro = t => { const m = /(−)?\s*([\d.]+(?:,\d+)?)\s*€/.exec(t); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : null; };
const wort = (x, name) => x.tab.find(z => z[0].includes(name));
const texte = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texte) : [];
const SCHLIMM = /undefined|\bNaN\b|\bnull\b|\[object|Infinity|\$\{/;
/* Jede Aufstellung: Die letzte Zeile ist die Kopfzahl, und der erste Betrag plus alles mit Minus ergibt sie. Der Balken zeigt dieselben Teile.
   dazu: Beträge, die zum ersten noch dazukommen (Rente vom Staat) */
function geht_auf(x, dazu = 0) {
  for (const s of texte(x)) assert.ok(!SCHLIMM.test(s), s);
  const ende = x.tab[x.tab.length - 1];
  assert.equal(ende[2], 'end'); nah(euro(ende[1]), x.zahl, .005, 'letzte Zeile');
  const steuern = x.tab.filter(z => /^st /.test(z[2])).map(z => euro(z[1]));
  assert.ok(steuern.every(v => v < 0), 'Steuern stehen mit Minus da');
  nah(euro(x.tab[0][1]) + dazu + steuern.reduce((s, v) => s + v, 0), x.zahl, .005, 'Summe');
  nah(x.teile[0][2], x.zahl, .005, 'Balken'); assert.equal(x.teile[0][0], 'sn');
  nah(x.teile.slice(1).reduce((s, t) => s + t[2], 0), -steuern.reduce((s, v) => s + v, 0), .005, 'Balken und Zeilen');
  assert.ok(x.format(1234.5).includes('€'));
}

test('Rente im Monat: Nur ein kleiner Teil zählt', () => {
  const x = T.rente({brutto: 316.154, anteil: 17, satz: 20, ab: 67}, ST), zaehlt = c2(316.15 * .17), est = c2(zaehlt * .2), kist = c2(est * .09);
  geht_auf(x);
  nah(x.zahl, 316.15 - est - kist); nah(euro(wort(x, 'zählen')[1]), zaehlt); assert.match(wort(x, 'zählen')[0], /17 %/); assert.match(wort(x, 'zählen')[3], /67/);
  nah(euro(wort(x, 'Einkommensteuer')[1]), -est); assert.match(wort(x, 'Einkommensteuer')[0], /20 %/); nah(euro(wort(x, 'Kirchensteuer')[1]), -kist); assert.match(wort(x, 'Kirchensteuer')[0], /9 %/);
  // So viel mehr wäre es, zählte die ganze Rente
  nah(euro(x.vorteil.kopf), 316.15 * .2 * 1.09 - est - kist, .02); assert.match(x.vorteil.text, /17 %/);
  assert.equal(x.kirche, true); assert.equal(x.frei, false);
  assert.match(x.kopf, /im Monat/);
});
test('Rente im Monat: ohne Kirchensteuer und ohne Steuersatz', () => {
  const x = T.rente({brutto: 316.15, anteil: 17, satz: 20, ab: 67}, OHNE);
  geht_auf(x); nah(x.zahl, 316.15 - c2(c2(316.15 * .17) * .2)); assert.equal(wort(x, 'Kirchensteuer')[1], 'ausgeschaltet');
  const y = T.rente({brutto: 316.15, anteil: 17, satz: 0, ab: 67}, ST);
  geht_auf(y); nah(y.zahl, 316.15); assert.equal(y.vorteil, null); assert.match(y.text, /keine Steuer/i);
});
test('Rürup: Der Anteil richtet sich nach dem Jahr, das Finanzamt zahlt vorher etwas zurück', () => {
  const f = VS.absetzen(150, 30 * 1.09), x = T.rente({brutto: 316.15, anteil: 92, satz: 20, jahr: 2042, foerder: f, rate: 150, jahre: 16}, ST);
  geht_auf(x);
  assert.match(wort(x, 'zählen')[0], /92 %/); assert.match(wort(x, 'zählen')[3], /2042/);
  nah(euro(x.vorteil.kopf), 1800 * .3 * 1.09, .5); assert.match(x.vorteil.kopf, /Finanzamt/);
  assert.ok(x.vorteil.text.includes('100,95 € statt 150 € im Monat'), x.vorteil.text);  // 150 − 49,05
  assert.ok(x.vorteil.text.includes('9.400 €'), x.vorteil.text);                       // 16 Jahre mal 588,60, auf 100 € gerundet
  assert.match(x.hin, /30\.826/);
});

test('Alles auf einmal: Nach zwölf Jahren und ab 62 zählt nur der halbe Gewinn', () => {
  const x = T.einmal({wert: 117094.4, ein: 57600, jahre: 32, alter: 67, fonds: 1, satz: 20}, ST);
  geht_auf({...x, tab: x.tab.map(z => z)});
  const g = 117094 - 57600, tf = Math.round(g * .15), h = Math.round((g - g * .15) / 2), basis = g - tf - h - 1000, est = Math.round(basis * .2), kist = Math.round(est * .09);
  nah(x.zahl, 117094 - est - kist, 1.01);
  // Vom Gewinn bis zu dem, was zu versteuern ist, geht jede Zeile auf den Euro auf
  const ab = x.tab.filter(z => z[2] === 'ab').map(z => euro(z[1]));
  nah(euro(x.tab[0][1]) + ab.reduce((s, v) => s + v, 0), euro(wort(x, 'Zu versteuern')[1]), .005); nah(euro(wort(x, 'Gewinn')[1]), g);
  assert.match(wort(x, 'steuerfrei')[0], /15 %/); assert.ok(wort(x, 'halbe Gewinn')); assert.ok(wort(x, 'Freibetrag'));
  nah(euro(x.vorteil.kopf), (g * .85 - 1000) * (1.055 + .09) / 4.09 - est - kist, 2);
  assert.match(x.hin, /Steuererklärung/); assert.equal(x.frei, true); assert.equal(x.kirche, true);
});
test('Alles auf einmal: sonst Abgeltungsteuer wie im Steuerrechner', () => {
  const x = T.einmal({wert: 90000, ein: 60000, jahre: 20, alter: 60, fonds: 0, satz: 20}, ST), basis = 29000, kap = Math.round(basis / 4.09);
  geht_auf(x);
  nah(euro(wort(x, 'Abgeltungsteuer')[1]), -kap, 1); nah(euro(wort(x, 'Solidaritätszuschlag')[1]), -Math.round(kap * .055), 1); nah(euro(wort(x, 'Kirchensteuer')[1]), -Math.round(kap * .09), 1);
  assert.match(wort(x, 'Abgeltungsteuer')[0], /24,45 %/);
  assert.equal(x.vorteil, null); assert.ok(!wort(x, 'halbe Gewinn') && !wort(x, 'steuerfrei'));
  // So viel weniger wäre es später: halber Gewinn, minus Freibetrag, mit dem eigenen Satz
  const spaeter = (30000 / 2 - 1000) * .2 * 1.09, jetzt = 29000 * (1.055 + .09) / 4.09;
  assert.match(x.hin, /62/); nah(euro(x.hin.slice(x.hin.indexOf('wären es'))), Math.round(jetzt - spaeter), 2);
});
test('Alles auf einmal: gemischt, im Freibetrag und mit Verlust', () => {
  const m = T.einmal({wert: 100000, ein: 60000, jahre: 30, alter: 67, fonds: .7, satz: 20}, ST);
  geht_auf(m); nah(euro(wort(m, 'steuerfrei')[1]), -40000 * .7 * .15, 1); assert.match(wort(m, 'steuerfrei')[3], /Teil in Fonds/);
  const f = T.einmal({wert: 10900, ein: 10000, jahre: 30, alter: 67, fonds: 1, satz: 20}, ST);
  geht_auf(f); nah(f.zahl, 10900); assert.match(f.text, /Freibetrag/); nah(euro(wort(f, 'Zu versteuern')[1]), 0);
  const v = T.einmal({wert: 9000, ein: 10000, jahre: 30, alter: 67, fonds: 1, satz: 20}, ST);
  geht_auf(v); nah(v.zahl, 9000); assert.ok(wort(v, 'Verlust')); assert.equal(v.vorteil, null); assert.match(v.text, /Gewinn/);
  const nichts = T.einmal({wert: 100000, ein: 60000, jahre: 30, alter: 67, fonds: 1, satz: 20}, {...ST, frei: 0});
  geht_auf(nichts); assert.ok(!wort(nichts, 'Freibetrag'));
});

test('Im Todesfall: Erbschaftsteuer je nachdem, wer das Geld bekommt', () => {
  const ehe = T.erbe({betrag: 180000, wer: 'ehe'});
  geht_auf(ehe); nah(ehe.zahl, 180000); assert.match(ehe.text, /500\.000/); assert.equal(wort(ehe, 'Einkommensteuer')[1], 'keine'); assert.equal(ehe.kirche, false); assert.equal(ehe.frei, false);
  const p = T.erbe({betrag: 300000, wer: 'partner'});
  geht_auf(p); nah(p.zahl, 300000 - 84000); assert.match(wort(p, 'Erbschaftsteuer')[0], /30 %/); nah(euro(wort(p, 'Freibetrag')[1]), -20000); assert.equal(p.vorteil, null);
  const k = T.erbe({betrag: 900000, wer: 'kind'}); geht_auf(k); nah(k.zahl, 900000 - 500000 * .15);
});
test('Verträge über Kreuz: keine Erbschaftsteuer', () => {
  const ein = T.erbe({betrag: 300000, wer: 'partner', kreuz: false}), kreuz = T.erbe({betrag: 300000, wer: 'partner', kreuz: true});
  geht_auf(kreuz); nah(kreuz.zahl, 300000); nah(euro(kreuz.vorteil.kopf), 84000); assert.ok(!wort(kreuz, 'Freibetrag'));
  assert.match(ein.hin, /über Kreuz/i); nah(euro(ein.hin.slice(ein.hin.search(/über Kreuz/i))), 84000);
  // Ohne Steuer gibt es dabei nichts zu sparen
  const ehe = T.erbe({betrag: 180000, wer: 'ehe', kreuz: true}); geht_auf(ehe); assert.equal(ehe.vorteil, null);
  assert.ok(!/über Kreuz/i.test(T.erbe({betrag: 180000, wer: 'ehe', kreuz: false}).hin));
  assert.ok(!/über Kreuz/i.test(T.erbe({betrag: 300000, wer: 'partner'}).hin), 'nur wo es zur Wahl steht');
});
test('Vererben mit der Lebensversicherung: Der Vorteil ist die Steuer, die beim Depot abginge', () => {
  const x = T.erbe({betrag: 115000, wer: 'kind', depot: 21345.6});
  geht_auf(x); nah(euro(x.vorteil.kopf), 21346); assert.match(x.vorteil.text, /Depot/);
  assert.equal(T.erbe({betrag: 115000, wer: 'kind', depot: 0}).vorteil, null);
});

test('BU-Rente: Oft bleibt alles steuerfrei', () => {
  const x = T.bu({rente: 1500, jahre: 7, jahr: 2046, fall: 60}, ST);
  geht_auf(x); nah(x.zahl, 1500); assert.match(wort(x, 'zählen')[0], /8 %/); nah(euro(wort(x, 'zählen')[1]), 120); assert.match(x.text, /12\.348/);
  nah(euro(wort(x, 'Zu versteuern')[1]), 1440 - 138, .5);  // Beispiel von Finanztip: 1.440 € im Jahr, davon ab 138 € Pauschbeträge
  // So viel mehr wäre es, zählte die ganze Rente
  nah(euro(x.vorteil.kopf), V.steuer(18000 - 138) * 1.09 / 12, .02);
});
test('BU-Rente mit der Rente vom Staat: Kranken- und Pflegeversicherung und Steuern gehen ab', () => {
  const staat = VS.staat({heute: '2026-12-30', alter: 45, beginn: 20, brutto: 60000, kinder: 0}), kv = c2(staat.voll - staat.netto);
  const x = T.bu({rente: 2500, jahre: 22, jahr: 2041, fall: 45, staat}, ST), y = VS.buSteuer({rente: 2500, jahre: 22, staat: c2(staat.voll), kv, jahr: 2041, kirche: 9});
  geht_auf(x, c2(staat.voll));
  nah(x.zahl, 2500 + staat.voll - kv - y.steuer, .03); assert.ok(y.steuer > 50, y.steuer);
  assert.ok(wort(x, 'Rente vom Staat')); nah(euro(wort(x, 'Kranken')[1]), -kv); assert.match(x.tab.find(z => /vom Staat zählen/.test(z[0]))[0], new RegExp(String(R.anteil(2041)).replace('.', ',') + ' %'));
  nah(euro(x.vorteil.kopf), y.vorteil, .02);
});
test('BU-Rente: Noch keine fünf Jahre eingezahlt, dann gibt der Staat nichts dazu', () => {
  const x = T.bu({rente: 1000, jahre: 45, jahr: 2027, fall: 22, staat: {voll: 0, netto: 0, warte: true}}, ST);
  geht_auf(x); assert.match(wort(x, 'vom Staat')[1], /nichts/); assert.match(wort(x, 'vom Staat')[3], /fünf/);
});
