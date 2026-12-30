// lib/schema.js: Einstellungen werden nur gespeichert, wenn sie genau passen; Text bleibt Text.
import test from 'node:test';
import assert from 'node:assert/strict';
import {saeubere, LEER, BEREICHE, THEMEN} from '../../lib/schema.js';

const mit = (pfad, wert) => {
  const x = structuredClone(LEER);
  const teile = pfad.split('.');
  let o = x;
  for (const t of teile.slice(0, -1)) o = o[t];
  o[teile.at(-1)] = wert;
  return x;
};
const fehlerZu = (r, stueck) => { assert.equal(r.ok, false, JSON.stringify(r)); assert.ok(r.fehler.some(f => f.includes(stueck)), JSON.stringify(r.fehler)); };

test('leer_gueltig', () => {
  assert.deepEqual(saeubere(structuredClone(LEER)), {ok: true, wert: LEER});
  assert.deepEqual(BEREICHE, ['start', 'tagesgeld', 'festgeld', 'bauspar', 'fonds', 'aktien', 'anleihen', 'aa', 'edelmetalle', 'krypto', 'rente', 'vorsorge', 'versicherungen', 'rv', 'lv', 'rlv', 'bu', 'darlehen']);
  assert.deepEqual(THEMEN, ['blau', 'gruen', 'orange', 'tuerkis', 'violett', 'pink']);
});
test('fehlendes_kommt_aus_leer', () => {
  const r = saeubere({v: 4, meldung: {an: true, titel: 'Hallo'}});
  assert.equal(r.ok, true);
  assert.equal(r.wert.v, 4);
  assert.deepEqual(r.wert.meldung, {...LEER.meldung, an: true, titel: 'Hallo'});
  assert.deepEqual(r.wert.impressum, LEER.impressum);
});
test('kein_objekt', () => { fehlerZu(saeubere(null), 'Objekt'); fehlerZu(saeubere([]), 'Objekt'); });
test('unbekannter_schluessel', () => {
  fehlerZu(saeubere({...LEER, extra: 1}), 'extra');
  fehlerZu(saeubere(mit('meldung.farbe', 'rot')), 'meldung.farbe');
});
test('typen', () => {
  fehlerZu(saeubere(mit('meldung.an', 'ja')), 'meldung.an');
  fehlerZu(saeubere(mit('meldung.titel', 5)), 'meldung.titel');
  fehlerZu(saeubere({...LEER, v: -1}), 'v');
  fehlerZu(saeubere({...LEER, v: 1.5}), 'v');
});
test('titel_121', () => {
  assert.equal(saeubere(mit('meldung.titel', 'x'.repeat(120))).ok, true);
  fehlerZu(saeubere(mit('meldung.titel', 'x'.repeat(121))), 'meldung.titel');
});
test('grenzen', () => {
  fehlerZu(saeubere(mit('meldung.text', 'x'.repeat(301))), 'meldung.text');
  fehlerZu(saeubere(mit('texte.fuss', 'x'.repeat(301))), 'texte.fuss');
  fehlerZu(saeubere(mit('aussehen.name', 'x'.repeat(41))), 'aussehen.name');
  fehlerZu(saeubere(mit('impressum.strasse', 'x'.repeat(121))), 'impressum.strasse');
  fehlerZu(saeubere(mit('impressum.telefon', '1'.repeat(41))), 'impressum.telefon');
  fehlerZu(saeubere(mit('texte.bereiche', {fonds: {titel: 'x'.repeat(81), intro: ''}})), 'texte.bereiche.fonds.titel');
  fehlerZu(saeubere(mit('texte.bereiche', {fonds: {titel: '', intro: 'x'.repeat(301)}})), 'texte.bereiche.fonds.intro');
});
test('link_javascript', () => {
  fehlerZu(saeubere(mit('meldung.link', 'javascript:alert(1)')), 'meldung.link');
  fehlerZu(saeubere(mit('meldung.link', 'http://example.com')), 'meldung.link');
  fehlerZu(saeubere(mit('meldung.link', 'https://user:pw@example.com')), 'meldung.link');
  fehlerZu(saeubere(mit('meldung.link', 'https://example.com/a b')), 'meldung.link');
});
test('link_https', () => {
  const r = saeubere(mit('meldung.link', 'https://www.example.com/zins?x=1'));
  assert.equal(r.ok, true);
  assert.equal(r.wert.meldung.link, 'https://www.example.com/zins?x=1');
  fehlerZu(saeubere(mit('meldung.link', 'https://example.com/' + 'x'.repeat(300))), 'meldung.link');
});
test('link_bereich', () => {
  assert.equal(saeubere(mit('meldung.link', '#tagesgeld')).ok, true);
  fehlerZu(saeubere(mit('meldung.link', '#xyz')), 'meldung.link');
});
test('thema_unbekannt', () => {
  fehlerZu(saeubere(mit('aussehen.thema', 'rot')), 'aussehen.thema');
  fehlerZu(saeubere(mit('aussehen.modus', 'nacht')), 'aussehen.modus');
  assert.equal(saeubere(mit('aussehen.thema', 'pink')).ok, true);
  assert.equal(saeubere(mit('aussehen.modus', 'dunkel')).ok, true);
});
test('bereich_unbekannt', () => {
  fehlerZu(saeubere(mit('texte.bereiche', {xyz: {titel: 'a', intro: ''}})), 'texte.bereiche.xyz');
  fehlerZu(saeubere(mit('steuerung', {aktien: {}})), 'steuerung.aktien');
});
test('id_ungueltig', () => {
  fehlerZu(saeubere(mit('steuerung', {tagesgeld: {'<x>': {weg: true}}})), '<x>');
  fehlerZu(saeubere(mit('steuerung', {fonds: {DE0005933931: {weg: 'ja'}}})), 'steuerung.fonds.DE0005933931.weg');
  fehlerZu(saeubere(mit('steuerung', {fonds: {DE0005933931: {oben: true}}})), 'steuerung.fonds.DE0005933931.oben');
});
test('flags_false_entfernt', () => {
  const r = saeubere(mit('steuerung', {tagesgeld: {a: {weg: false, hoch: false, pin: false}, b: {pin: true, weg: false}}}));
  assert.equal(r.ok, true);
  assert.deepEqual(r.wert.steuerung, {tagesgeld: {b: {pin: true}}, festgeld: {}, fonds: {}});
});
test('hoechstens_500_ids', () => {
  const viele = Object.fromEntries(Array.from({length: 501}, (_, i) => ['id' + i, {weg: true}]));
  fehlerZu(saeubere(mit('steuerung', {fonds: viele})), 'steuerung.fonds');
  delete viele.id500;
  assert.equal(saeubere(mit('steuerung', {fonds: viele})).ok, true);
});
test('leere_texte_entfernt', () => {
  const r = saeubere(mit('texte.bereiche', {fonds: {titel: '', intro: ''}, tagesgeld: {titel: ' Tagesgeld heute ', intro: ''}}));
  assert.equal(r.ok, true);
  assert.deepEqual(r.wert.texte.bereiche, {tagesgeld: {titel: 'Tagesgeld heute', intro: ''}});
});
test('bis_ungueltig', () => {
  fehlerZu(saeubere(mit('meldung.bis', '2026-13-40')), 'meldung.bis');
  fehlerZu(saeubere(mit('meldung.bis', '2026-02-30')), 'meldung.bis');
  fehlerZu(saeubere(mit('meldung.bis', '31.12.2026')), 'meldung.bis');
  assert.equal(saeubere(mit('meldung.bis', '2026-12-31')).ok, true);
});
test('impressum_felder', () => {
  fehlerZu(saeubere(mit('impressum.email', 'keine-adresse')), 'impressum.email');
  fehlerZu(saeubere(mit('impressum.telefon', '0123 <b>')), 'impressum.telefon');
  assert.equal(saeubere(mit('impressum.email', 'post@example.test')).ok, true);
  assert.equal(saeubere(mit('impressum.telefon', '+49 (0)89 / 123-45')).ok, true);
});
test('html_ist_text', () => {
  const r = saeubere(mit('meldung.titel', '<b>x</b>'));
  assert.equal(r.ok, true);
  assert.equal(r.wert.meldung.titel, '<b>x</b>');
});
test('mehrere_fehler_auf_einmal', () => {
  const x = mit('meldung.titel', 'x'.repeat(121));
  x.aussehen.thema = 'rot';
  const r = saeubere(x);
  assert.equal(r.ok, false);
  assert.equal(r.fehler.length, 2);
});
