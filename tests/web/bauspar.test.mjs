// bauspar-rechnen.js: das Rechenwerk für Bausparverträge, ohne Browser (die Seite selbst prüfen tests/p1/bauspar.test.js und lbs.test.js).
// Beispiele: Finanztip (Bewertungszahl), Tarifblätter von Schwäbisch Hall, Tarifseiten der LBS Süd und NordWest. Der Rest ist unabhängig nachgerechnet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const window = {};
vm.runInContext(fs.readFileSync(path.join(REPO, 'bauspar-rechnen.js'), 'utf8'), vm.createContext({window, Math, Number, Object, Array, String, JSON, isFinite, Infinity}));
const B = window.anlageBauspar;
const nah = (a, b, tol, was = '') => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, `${was}: ${a} statt ${b}`);

// Echte Tarife, Stand Dezember 2026
const NW = ['Nordrhein-Westfalen', 'Niedersachsen', 'Berlin', 'Bremen'], SUED = ['Bayern', 'Baden-Württemberg', 'Rheinland-Pfalz'];
const T = {
  xl: {id: 'sh-xl', kasse: 'Schwäbisch Hall', art: 'darlehen', ag: 1.6, spar: 3.6, gz: .2, mg: 40, msz: 0, k: 24.4, sz: 1.99, eff: [2.4, 2.4], ztb: 6.3},
  xe: {id: 'sh-xe', kasse: 'Schwäbisch Hall', art: 'energie', ag: 1.6, spar: 6.5, gz: .2, gzPlus: .25, mg: 50, msz: 0, k: 12.5, sz: 2.5, eff: [2.97, 2.97], ztb: 6},
  young: {id: 'lbs-nw-young', kasse: 'LBS NordWest', art: 'sparen', ag: 1, spar: 3, gz: 1, bonusEin: 10, gebuehr: 15, mg: 40, msz: 18, minBS: 10000, maxBS: 20000, bz: 170, bzTeil: 5, zf: 18, warte: 3, sz: 4.5, eff: [4.81, 4.81], ztb: 6, laender: NW, info: 'Nur für Einzelpersonen unter 30 Jahren. Unter 17 Jahren zahlst du kein Jahresentgelt.'},
  sprinter: {id: 'lbs-sued-sprinter', kasse: 'LBS Süd', art: 'darlehen', ag: 1.6, spar: 5.5, gz: .1, gebuehrProT: .3, gebuehrMax: 30, mg: 35, msz: 18, minBS: 10000, bz: 214, bzTeil: 4, zf: 467, warte: 3, sz: 2.69, eff: [3.12, 3.12], ztb: 7, laender: SUED},
  fin10: {id: 'lbs-nw-fin-10v1', kasse: 'LBS NordWest', art: 'darlehen', ag: 1.6, spar: 3.75, gz: .01, gebuehr: 15, mg: 40, msz: 18, minBS: 50000, bz: 170, bzTeil: 5, zf: 2200, warte: 3, sz: 1.9, eff: [2.22, 2.22], ztb: 5, laender: NW},
  plus: {id: 'lbs-nw-plus', kasse: 'LBS NordWest', art: 'sparen', ag: 1, spar: 4, gz: .25, gzPlus: .75, gzPlusAb: 0, gzPlusBis: 120, gebuehr: 15, mg: 40, msz: 84, minBS: 10000, maxBS: 50000, bz: 170, bzTeil: 5, zf: 100, warte: 3, sz: 3.99, eff: [4.28, 4.28], ztb: 6, laender: NW},
  f30: {id: 'si-f30', kasse: 'Signal Iduna', art: 'darlehen', ag: 1, spar: 3, gz: .2, mg: 30, msz: 24, minBS: 5000, sz: 2.48, eff: [2.74, 2.74], ztbDarl: 1},
  bhw: {id: 'bhw-fi1', kasse: 'BHW', art: 'darlehen', ag: 1.6, spar: 4, gz: .1, mg: null, msz: 0, minBS: 10000, sz: 1, eff: [1.23, 2.14], ztb: 6},
  trend: {id: 'wue-trend', kasse: 'Wüstenrot', art: 'sparen', ag: 1, spar: 5, gz: .2, mg: 40, msz: 12, minBS: 10000, agio: 2, sz: null, eff: null, ztb: 5},
  homem: {id: 'lbs-ht-home-m', kasse: 'LBS Hessen-Thüringen', art: 'darlehen', ag: 1.6, spar: 5, gz: .01, gebuehr: 12, agio: 1, mg: 40, msz: 18, minBS: 50000, bz: 224, bzTeil: 6, zf: 5200, warte: 3, sz: 1.54, eff: [2.15, 2.15], ztb: 6, laender: ['Hessen', 'Thüringen']},
  al: {id: 'al-klassik', kasse: 'Alte Leipziger', art: 'darlehen', ag: 1, spar: 5, gz: .5, mg: 40, msz: 0, k: 14.75, sz: 2.75, eff: [3.01, 3.01], ztb: 6},
  debeka: {id: 'debeka-fi1', kasse: 'Debeka', art: 'darlehen', ag: 1.25, spar: 4, gz: .1, mg: 40, msz: 0, minBS: 12000, k: 14.4, sz: 1.4, eff: [1.75, 2.07], ztbDarl: 2.25},
  sofort: {id: 'debeka-sf1', kasse: 'Debeka', art: 'sofort', ag: 1.25, spar: 4, gz: .1, mg: 45, msz: 0, k: 14.4, sz: 1.2, eff: [1.4, 1.5], ztbDarl: 1.09},
};
const alle = Object.values(T), BS = 50000;
const passt = t => Math.max(t.minBS || 0, Math.min(t.maxBS || BS, BS));

test('Bewertungszahl: das Beispiel von Finanztip', () => {
  // 50.000 €, 250 € im Monat, Ziel 8,1: nach 48 Monaten 5,88, erreicht nach 57 Monaten
  const r = B.rechne({art: 'darlehen', ag: 0, spar: 5, gz: 0, mg: 0, msz: 0, k: 8.1, sz: 2, ztb: 6}, BS, 250, 0);
  nah(r.bzPfad[48], 5.88 / 8.1 * 100, .01, 'nach 48 Monaten');
  assert.equal(r.tBz, 57);
  assert.equal(r.zut, 57);
});

test('Zuteilung und Tilgung wie auf den Tarifblättern', () => {
  const zeiten = (t, bs, ein) => { const r = B.rechne(t, bs, null, ein); return [r.zut, r.tilg]; };
  const [a, b] = zeiten(T.sprinter, BS, 800);  // LBS Süd, Gebühr vorab bezahlt: 71 und 98 Monate
  nah(a, 71, 2, 'Sprinter Ansparzeit'); nah(b, 98, 2, 'Sprinter Tilgung');
  const [c] = zeiten(T.xl, BS, 0);
  nah(c, 120, 2, 'FuchsImmo XL Ansparzeit');
  const s = B.rechne(T.xl, BS, 0, (.4 + .016) * BS);  // Mindestsparguthaben auf einmal: 61 Monate
  nah(s.zut, 61, 1, 'FuchsImmo XL mit Einmalzahlung');
});

test('Bonus der LBS NordWest liegt daneben', () => {
  const r = B.rechne(T.young, 20000, 60, 0);  // Beispiel der LBS: 143 Monate, 840 € Bonus, 496,14 € Zinsen
  assert.equal(r.zut, 143);
  nah(r.bonus, 840, .5, 'Bonus'); nah(r.zinsen, 496.14, 3, 'Zinsen');
  assert.equal(r.extra, true);
  nah(r.guthaben + r.darlehen, 20000, .01, 'Bonus steckt nicht in der Bausparsumme');
});

test('was zur Zuteilung fehlt: drei Bedingungen mit ihrem Monat', () => {
  for (const t of alle.filter(t => t.mg != null)) {
    const r = B.rechne(t, passt(t), null, 0);
    assert.ok(r.zut > 0, t.id);
    assert.ok(r.tMg > 0 && r.tMg <= r.zut, `${t.id} Mindestguthaben ${r.tMg}`);
    assert.equal(r.tMsz, t.msz || 0, t.id);
    if (t.k || t.bz) assert.ok(r.tBz > 0 && r.tBz <= r.zut, `${t.id} Bewertungszahl ${r.tBz}`);
    else { assert.equal(r.tBz, null, t.id); assert.equal(r.frueh, true, t.id); assert.equal(r.bzPfad, null, t.id); }
    assert.equal(Math.max(r.tMg, r.tBz || 0, r.tMsz) + (t.warte || 0), r.zut, `${t.id}: ${JSON.stringify([r.tMg, r.tBz, r.tMsz, t.warte, r.zut])}`);
  }
});

test('Verlauf: ein Wert je Monat, die Bewertungszahl wächst bis 100 %', () => {
  for (const t of alle.filter(t => t.mg != null)) {
    const r = B.rechne(t, passt(t), null, 0);
    assert.equal(r.pfad.length, r.zut + 1, t.id);
    nah(r.pfad[r.zut], r.guthaben + (r.extra ? r.bonus : 0), .01, t.id);
    if (!r.bzPfad) continue;
    assert.equal(r.bzPfad.length, r.zut + 1, t.id);
    assert.ok(r.bzPfad.every((v, i) => i === 0 || v >= r.bzPfad[i - 1] - 1e-9), t.id + ' fällt');
    assert.ok(r.bzPfad[r.tBz] >= 100 - 1e-6 && r.bzPfad[r.tBz - 1] < 100, t.id);
    assert.ok(Math.max(...r.bzPfad) <= 100, t.id);
  }
});

test('Sparrate zu niedrig: keine Zuteilung, kein Absturz', () => {
  const r = B.rechne(T.xl, BS, 1, 0);
  assert.equal(r.nie, true);
  assert.equal(r.zut, undefined);
  assert.equal(B.rechne(T.fin10, 20000, null, 0).weg.art, 'ab');
  assert.equal(B.rechne(T.young, 50000, null, 0).weg.art, 'bis');
});

test('voller Vertrag: Mehr als die Bausparsumme zahlt niemand ein', () => {
  // 40.000 € auf einmal und 300 € im Monat: Nach drei Jahren sind 50.000 € erreicht, die Mindestsparzeit läuft noch
  const t = {...T.xl, msz: 60, k: 1, gz: 0, ag: 1.6}, r = B.rechne(t, BS, 300, 40000);
  assert.equal(r.voll, Math.ceil((BS - 40000 + 800) / 300));
  assert.equal(r.zut, 60);
  nah(r.eingezahlt, BS + 800, .01, 'eingezahlt: Bausparsumme und Gebühr');
  nah(r.guthaben, BS, .01, 'Guthaben'); assert.equal(r.darlehen, 0);
  assert.ok(r.pfad.every(v => v <= BS + .01));
  nah(B.rendite(r) , -.3, .15, 'Die Gebühr drückt die Rendite ins Minus');
  nah(B.kosten(r), 800, .01, 'es kostet nur die Gebühr');
  // Mit Zinsen ist er früher voll; danach wächst er nur noch um die Zinsen
  const z = B.rechne({...t, gz: 1}, BS, 300, 40000);
  assert.ok(z.voll < r.voll && z.eingezahlt < BS && z.guthaben > BS && z.guthaben < BS * 1.03);
  nah(z.guthaben, z.eingezahlt - 800 + z.zinsen, .01, 'die Rechnung geht auf');
  // sonst ist kein Vertrag voll
  assert.equal(B.rechne(T.xl, BS, null, 0).voll, null);
  assert.equal(B.rechne(T.sprinter, BS, 700, 0).voll, null);
});

test('ohne Mindestguthaben: nur mit einer Annahme', () => {
  const a = B.rechne(T.bhw, BS, null, 0);
  assert.equal(a.zut, undefined);
  const b = B.rechne(T.bhw, BS, null, 0, {annahme: 50});
  assert.equal(b.annahme, 50);
  assert.ok(b.zut > 100 && b.zut < 140, String(b.zut));
  nah(b.guthaben, 25000, 300, 'Guthaben');
  assert.ok(b.tilg > 0);
  assert.equal(B.rechne(T.xl, BS, null, 0, {annahme: 50}).annahme, undefined);  // sonst zählt das Mindestguthaben des Tarifs
});

test('Rückzahlung: amtliches Beispiel und eigene Rate', () => {
  // LBS NordWest: 30.000 € Darlehen, 250 € im Monat, 134 Monate, 3.298 € Zinsen
  const r = B.rechne(T.fin10, BS, 0, 20870);
  nah(r.darlehen, 30000, 5, 'Darlehen');
  const a = B.tilge(r);
  assert.equal(a.monate, 134); nah(a.zinsen, 3298, 3, 'Zinsen'); nah(a.rate, 250, .01, 'Rate');
  assert.equal(a.pfad.length, 135);
  nah(a.pfad[0], r.darlehen, .01, 'Anfang'); assert.equal(a.pfad[134], 0);
  assert.ok(a.pfad.every((v, i) => !i || v < a.pfad[i - 1]));
  nah(a.gezahlt, r.darlehen + a.zinsen, .01, 'zusammen');
  const b = B.tilge(r, 500);
  assert.ok(b.monate < 65 && b.zinsen < a.zinsen / 2 + 50, JSON.stringify([b.monate, b.zinsen]));
  assert.equal(B.tilge(r, 40000).monate, 1);
  assert.equal(B.tilge(r, 10).rate, 250);  // weniger als vereinbart geht nicht
});

test('Rückzahlung: Darlehensgebühr wird mitfinanziert, unbekannter Zins bleibt offen', () => {
  const r = B.rechne(T.homem, BS, null, 0), a = B.tilge(r);
  nah(r.agio, r.darlehen / 100, .01, 'Gebühr'); nah(a.pfad[0], r.darlehen + r.agio, .01, 'Anfang');
  assert.equal(a.monate, r.tilg); nah(a.zinsen, r.zinsD, .01, 'Zinsen');
  assert.equal(B.tilge(B.rechne(T.trend, BS, null, 0)), null);
  assert.equal(B.tilge(B.rechne(T.xl, BS, 0, 60000)), null);  // kein Darlehen nötig
});

test('schnellstmöglich: nie langsamer als laut Anbieter, mindestens 40 % bleiben Darlehen', () => {
  for (const t of alle.filter(t => t.mg != null)) for (const ein of [0, 5000, 15000]) {
    const bs = passt(t), reg = B.rechne(t, bs, null, ein), s = B.schnell(t, bs, ein), r = B.rechne(t, bs, s, ein);
    assert.ok(r.zut <= reg.zut, `${t.id} mit ${ein}: ${r.zut} statt höchstens ${reg.zut}`);
    assert.ok(r.guthaben <= Math.max(.6 * bs, reg.guthaben) + s * 1.01 + 5, `${t.id} mit ${ein}: Guthaben ${r.guthaben} von ${bs}`);
  }
});

test('schnellstmöglich: schneller geht es mit keiner anderen Rate', () => {
  for (const t of [T.al, T.sprinter, T.young, T.f30, T.plus]) {
    const bs = passt(t), s = B.schnell(t, bs, 0), zut = B.rechne(t, bs, s, 0).zut, grenze = Math.max(.6 * bs, B.rechne(t, bs, null, 0).guthaben);
    let best = Infinity;
    for (let R = 1; R < bs / 8; R += 1) { const r = B.rechne(t, bs, R, 0); if (r.zut && r.guthaben <= grenze) best = Math.min(best, r.zut); }
    assert.equal(zut, best, t.id);
  }
});

test('schnellstmöglich ist deutlich schneller als der Regelsparbeitrag', () => {
  const s = B.schnell(T.al, BS, 0);
  assert.ok(s > 400 && s < 700, String(s));
  assert.ok(B.rechne(T.al, BS, s, 0).zut < 55 && B.rechne(T.al, BS, null, 0).zut > 75);
  assert.equal(s % 5, 0);  // runde Beträge
  assert.equal(B.schnell(T.bhw, BS, 0), null);
});

test('Wunschtermin: die kleinste Rate, mit der es klappt', () => {
  for (const [t, m] of [[T.al, 60], [T.sprinter, 48], [T.xl, 96], [T.homem, 84]]) {
    const n = B.noetig(t, BS, 0, m);
    assert.ok(B.rechne(t, BS, n, 0).zut <= m, `${t.id} ${n}`);
    const w = B.rechne(t, BS, n - 6, 0);
    assert.ok(!(w.zut <= m), `${t.id}: ginge auch mit ${n - 6}`);
  }
  assert.equal(B.noetig(T.sprinter, BS, 0, 12), null);  // vor Ablauf der Mindestsparzeit geht es nie
  assert.equal(B.noetig(T.bhw, BS, 0, 120), null);
});

test('Kosten und Rendite', () => {
  const r = B.rechne(T.homem, BS, null, 0);
  nah(B.kosten(r), r.gebuehr + 12 * r.zut / 12 + r.agio + r.zinsD - r.zinsen, .01, 'Kosten');
  // 100 € im Monat, 1.236 € nach zwölf Monaten: 1.200 € eingezahlt, 36 € Ertrag
  nah(B.rendite({ein: 0, rate: 100, zut: 12, guthaben: 1236, bonus: 0}), 5.6, .15, 'Rendite');
  nah(B.rendite({ein: 1000, rate: 0, zut: 24, guthaben: 1040.4, bonus: 0}), 2, .01, 'Rendite einmal');
  assert.ok(B.rendite(B.rechne(T.young, 20000, 60, 0)) > 1.5);
  assert.ok(B.rendite(r) < 0);  // Gebühr und fast keine Zinsen
});

/* ---------- Welcher Vertrag passt? ---------- */
const F = {zweck: 'kauf', bs: BS, ein: 0, modus: 'tarif', rate: 200, jahre: null, land: '', alter: 30, wichtig: 'zins'};
const wahl = x => B.waehle(alle, {...F, ...x}), ids = x => Array.from(wahl(x).liste, r => r.t.id);

test('Finder: nur, was man auch bekommt', () => {
  assert.ok(!ids({}).some(i => /^lbs/.test(i)), ids({}).join());                          // ohne Bundesland keine Landesbausparkasse
  assert.ok(ids({land: 'Bayern'}).includes('lbs-sued-sprinter') && !ids({land: 'Bayern'}).includes('lbs-nw-fin-10v1'));
  assert.ok(!ids({}).includes('debeka-sf1') && !ids({}).includes('sh-xe') && !ids({}).includes('bhw-fi1'));  // Sofortfinanzierung, nur energetisch, nicht berechenbar
  assert.ok(ids({zweck: 'energie'}).includes('sh-xe'));
  assert.ok(!ids({}).includes('wue-trend'));                                              // Spartarif
  const nw = {zweck: 'sparen', land: 'Berlin', bs: 20000};
  assert.ok(ids({...nw, alter: 25}).includes('lbs-nw-young') && !ids({...nw, alter: 30}).includes('lbs-nw-young'));  // nur unter 30
  assert.ok(!ids({land: 'Berlin', bs: 20000}).includes('lbs-nw-fin-10v1'));               // erst ab 50.000 €
});

test('Finder: das Wichtigste steht vorn', () => {
  const L = {land: 'Bayern'};
  const erst = (w, f) => { const l = wahl({...L, wichtig: w}).liste; return [f(l[0]), Math.min(...l.map(f))]; };
  for (const [w, f] of [['zins', r => r.t.eff[0]], ['rate', r => r.rateD], ['schnell', r => r.zut], ['kosten', r => B.kosten(r)]]) {
    const [a, b] = erst(w, f);
    nah(a, b, 1e-9, w);
  }
  assert.ok(!wahl({wichtig: 'schnell'}).liste.some(r => r.frueh));   // Termin nicht bekannt
  const s = wahl({zweck: 'sparen', land: 'Berlin', bs: 20000, alter: 25}).liste;
  nah(B.rendite(s[0]), Math.max(...s.map(B.rendite)), 1e-9, 'sparen');
  assert.equal(s[0].t.id, 'lbs-nw-young');
});

test('Finder: höchste Rate später', () => {
  const a = wahl({hoechst: 310});
  assert.ok(a.liste.length && a.liste.every(r => r.rateD <= 310.5) && a.liste.length < wahl({}).liste.length && !a.zuTeuer);
  const b = wahl({hoechst: 50});   // so wenig verlangt keiner: Vorn steht der mit der kleinsten Rate
  assert.equal(b.zuTeuer, true);
  nah(b.liste[0].rateD, Math.min(...wahl({}).liste.map(r => r.rateD)), 1e-9, 'kleinste Rate');
  assert.ok(!wahl({zweck: 'sparen', hoechst: 50}).zuTeuer);  // beim Sparen egal
});

test('schnellstmöglich ist auch schnell gerechnet', () => {
  // Gezählt werden die durchgerechneten Monate (jeder liest einmal den Guthabenzins), nicht die Zeit: Die hängt von der Maschine ab
  const je = [];
  for (const t of alle) for (const i of [0, 7, 40]) {
    const z = {...t}; let n = 0;
    Object.defineProperty(z, 'gz', {enumerable: true, get() { n++; return t.gz; }});
    B.schnell(z, passt(t) + 1000 * i, 0);
    je.push(n);
  }
  const mittel = Math.round(je.reduce((s, n) => s + n, 0) / je.length);
  assert.ok(mittel > 100 && mittel < 6000, mittel + ' Monate je Tarif');
  assert.ok(Math.max(...je) < 15000, 'höchstens ' + Math.max(...je));
});

test('Finder: so viel im Monat wie gewählt', () => {
  assert.ok(wahl({}).liste.every(r => r.rate === r.regel));
  assert.ok(wahl({modus: 'selbst', rate: 321}).liste.every(r => r.rate === 321));
  assert.ok(wahl({modus: 'schnell'}).liste.every(r => r.rate === B.schnell(r.t, BS, 0)));
});

test('Finder: Termin', () => {
  const zehn = wahl({jahre: 10});
  assert.ok(zehn.liste.length && zehn.liste.every(r => r.zut <= 120 && !r.frueh) && !zehn.noetig);
  // Mit 100 € im Monat klappt es in fünf Jahren nirgends: Vorgeschlagen wird die kleinste Rate, mit der es geht
  const eng = wahl({jahre: 5, modus: 'selbst', rate: 100});
  assert.equal(eng.zuSpaet, true);
  assert.ok(eng.noetig > 100, String(eng.noetig));
  assert.ok(B.rechne(eng.liste[0].t, BS, eng.noetig, 0).zut <= 60);
  const kleinste = Math.min(...alle.filter(t => ['darlehen'].includes(t.art) && !t.laender && (t.k || t.bz)).map(t => B.noetig(t, BS, 0, 60)));
  assert.equal(eng.noetig, kleinste);
  // In einem Jahr geht es mit keinem Betrag
  const nie = wahl({jahre: 1});
  assert.equal(nie.zuSpaet, true); assert.equal(nie.noetig, null); assert.ok(nie.liste.length > 0);
});
