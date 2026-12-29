/* Anlage-Vergleich: Rechenwerk für das Altersvorsorgedepot (window.anlageVorsorge), ohne Seite und ohne Daten.
   Förderung nach dem Altersvorsorgereformgesetz (ab 2027), Steuertarif 2026 (§ 32a EStG). Der Entwurf für 2027
   (BT-Drs. 21/8235) ist noch nicht beschlossen; kommt er, hier TARIF und REGEL.steuerjahr ändern.

   Alle Beträge in Euro, Sätze in Prozent. foerderung() rechnet mit Beträgen im Jahr, sparen() und depot() mit
   Beträgen im Monat. Die Beispiele aus den Quellen stehen in tests/web/vorsorge.test.mjs. */
(() => {
'use strict';
const REGEL = Object.freeze({
  mindest: 120,        // so viel muss im Jahr selbst eingezahlt werden, sonst gibt es keine Zulage
  stufe1: 360,         // bis hier 50 % Grundzulage, danach 25 %
  max: 1800,           // bis hier wird im Jahr gefördert
  vertrag: 6840,       // mehr nimmt ein Vertrag im Jahr nicht an
  kind: 300,           // höchste Kinderzulage je Kind und Jahr, 1 € je eigenem Euro
  bonus: 200, bonusBis: 25,  // Berufseinsteigerbonus: einmal, wenn der Vertrag vor diesem Geburtstag beginnt
  partner: 175,        // höchste Grundzulage für Ehepartner ohne eigenen Anspruch
  partnerMehr: 120,    // um so viel steigt mit ihnen der Höchstbetrag beim Sonderausgabenabzug
  einmal: 30,          // so viel Prozent gibt es zum Rentenbeginn höchstens auf einmal
  planBis: 85,         // so lange läuft ein Auszahlplan mindestens
  steuerjahr: 2026,
  sicher: 2.5,         // Annahme: Zins des sicheren Teils (Garantie, Umschichtung im Standarddepot)
  depotKosten: 0.2,    // Annahme: Kosten eines normalen ETF-Depots
  teilfrei: 30,        // Teilfreistellung für Aktienfonds im normalen Depot
});
// Einkommensteuer 2026 je Zone: bis zu diesem Einkommen, Rechnung
const TARIF = [
  [12348, () => 0],
  [17799, x => { const y = (x - 12348) / 10000; return (914.51 * y + 1400) * y; }],
  [69878, x => { const z = (x - 17799) / 10000; return (173.10 * z + 2397) * z + 1034.87; }],
  [277825, x => 0.42 * x - 11135.63],
  [Infinity, x => 0.45 * x - 19470.38]];
const GARANTIE = {g80: 0.8, g100: 1};
const zahl = (v, lo = 0, hi = 1e9) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };

function steuer(einkommen, paar) {
  if (paar) return 2 * steuer(zahl(einkommen) / 2);
  const x = Math.floor(zahl(einkommen));
  return Math.floor(TARIF.find(([bis]) => x <= bis)[1](x));
}
const grundzulage = e => e < REGEL.mindest ? 0 : 0.5 * Math.min(e, REGEL.stufe1) + 0.25 * Math.max(0, Math.min(e, REGEL.max) - REGEL.stufe1);
const kinderzulage = (e, n) => e < REGEL.mindest ? 0 : n * Math.min(e, REGEL.kind);

// Förderung in einem Jahr. p: {eigen, kinder, zve, paar, partner: null oder {art: 'selbst'|'mittelbar', eigen}}, Beträge im Jahr.
// steuer ist nur der Teil des Steuervorteils, der über die Zulagen hinausgeht (Günstigerprüfung, § 10a Abs. 2 EStG)
function foerderung(p) {
  const e = zahl(p.eigen, 0, REGEL.vertrag), P = p.partner, ep = P ? zahl(P.eigen, 0, REGEL.vertrag) : 0, n = zahl(p.kinder, 0, 20), max = REGEL.max;
  const ich = {grund: grundzulage(e), kinder: 0}, partner = {grund: 0, kinder: 0};
  let beitrag = e < REGEL.mindest ? 0 : Math.min(e, max), partnerBeitrag = 0;
  if (P?.art === 'selbst') {
    partner.grund = grundzulage(ep);
    if (ep >= REGEL.mindest) partnerBeitrag = Math.min(ep, max);
  } else if (P?.art === 'mittelbar' && beitrag && ep >= REGEL.mindest) {
    partner.grund = Math.min(REGEL.partner, 0.5 * beitrag);
    partnerBeitrag = Math.max(REGEL.partnerMehr, Math.min(ep, max + REGEL.partnerMehr - beitrag));
  }
  // Ein Kind zählt nur in einem Vertrag: in dem, der mehr Zulage bringt
  if (P?.art === 'selbst' && ep > e) partner.kinder = kinderzulage(ep, n); else ich.kinder = kinderzulage(e, n);
  const zulagen = ich.grund + ich.kinder + partner.grund + partner.kinder, abzug = beitrag + partnerBeitrag + zulagen, paar = !!(p.paar || P);
  const vorteil = zulagen ? steuer(p.zve, paar) - steuer(zahl(p.zve) - abzug, paar) - zulagen : 0;
  const st = Math.max(0, vorteil);
  return {ich, partner, zulagen, abzug, steuer: st, summe: zulagen + st, beitrag, partnerBeitrag};
}

// Wie ein Vertrag wächst, nach Kosten. g: garantierter Teil, i: Zins darauf, fonds(T): was in den letzten T Jahren aus 1 € in Fonds wird
function vertrag(o) {
  const k = zahl(o.kosten, 0, 20), r = Math.max(-0.9, ((Number(o.rendite) || 0) - k) / 100), s = (REGEL.sicher - k) / 100;
  // Standarddepot: ab 5 Jahren vor dem Ende mindestens 50 %, ab 2 Jahren mindestens 70 % im sicheren Teil
  const a = 1 + 0.5 * r + 0.5 * s, b = 1 + 0.3 * r + 0.7 * s;
  return {g: GARANTIE[o.art] || 0, i: Math.max(0, s),
    fonds: o.art === 'standard' ? T => (1 + r) ** Math.max(0, T - 5) * a ** Math.max(0, Math.min(T, 5) - 2) * b ** Math.min(T, 2) : T => (1 + r) ** T};
}
// Garantie: so viel liegt sicher, dass es bis zum Ende auf den garantierten Teil wächst. Nur der Rest steckt in Fonds
const sicherAnteil = ({g, i}, T) => g / (1 + i) ** T;
// Was aus 1 € wird, der noch T Jahre angelegt ist
const wachse = v => T => { T = Math.max(0, T); return v.g + (1 - sicherAnteil(v, T)) * v.fonds(T); };
const wachstum = (T, o) => wachse(vertrag(o))(T);

const monate = p => ({n: Math.max(0, Math.round(zahl(p.rente, 0, 120) - zahl(p.alter, 0, 120))), e: Math.min(REGEL.vertrag, 12 * zahl(p.eigen)), ep: p.partner ? Math.min(REGEL.vertrag, 12 * zahl(p.partner.eigen)) : 0});
// Durchschnittliches Wachstum der zwölf Beiträge eines Jahres (Einzahlung am Monatsende), wenn danach noch rest Jahre folgen
const jahresbeitrag = (rest, w) => { let s = 0; for (let m = 0; m < 12; m++) s += w(rest + m / 12); return s / 12; };

// Jahr für Jahr: was in die beiden Verträge fließt. ein: eigene Beiträge, beitrag: gefördert davon, zulage; steuer: Erstattung über die Zulagen hinaus
function zahlungen(p) {
  const {n, e, ep} = monate(p), K = Array.isArray(p.kinder) ? p.kinder : [], proKind = new Map();
  return Array.from({length: n}, (_, t) => {
    const kinder = K.filter(a => a + t < (p.kgBis || 18)).length;
    if (!proKind.has(kinder)) proKind.set(kinder, foerderung({eigen: e, kinder, zve: p.zve, paar: p.paar, partner: p.partner ? {art: p.partner.art, eigen: ep} : null}));
    const f = proKind.get(kinder), bonus = t === 0 && f.ich.grund && p.alter < REGEL.bonusBis ? REGEL.bonus : 0;
    return {ich: {ein: e, beitrag: f.beitrag, zulage: f.ich.grund + f.ich.kinder + bonus}, partner: {ein: ep, beitrag: f.partnerBeitrag, zulage: f.partner.grund + f.partner.kinder}, steuer: f.steuer};
  });
}

// Sparphase. p: {alter, rente, eigen, kinder: [Alter der Kinder], kgBis: 18|25, partner, paar, zve, anlegen, art, rendite, kosten,
// fix: feste Gebühr im Jahr je Vertrag}
// Zulagen und Steuererstattung kommen Mitte des Folgejahres; die letzten erst nach dem Rentenbeginn, dann ohne Ertrag.
function sparen(p) {
  const J = zahlungen(p), n = J.length, w = wachse(vertrag(p));
  const leer = () => ({eigen: 0, zulagen: 0, wert: 0, gefoerdert: {wert: 0, ein: 0}, frei: {wert: 0, ein: 0}});
  const ich = leer(), partner = leer(), fix = zahl(p.fix, 0, 1e4);
  let st = 0;
  const dazu = (v, topf, betrag, f) => { v[topf].wert += betrag * f; v[topf].ein += betrag; };
  for (const [t, j] of J.entries()) {
    const fb = jahresbeitrag(n - 1 - t, w), fz = t + 1.5 <= n ? w(n - t - 1.5) : 1;
    for (const [v, {ein, beitrag, zulage}] of [[ich, j.ich], [partner, j.partner]]) {
      dazu(v, 'gefoerdert', Math.min(ein, beitrag), fb);
      dazu(v, 'frei', Math.max(0, ein - beitrag), fb);
      dazu(v, 'gefoerdert', zulage, fz);
      if (ein) v.gefoerdert.wert -= fix * w(n - 1 - t);
      v.eigen += ein; v.zulagen += zulage;
    }
    st += j.steuer;
    if (p.anlegen) dazu(ich, 'frei', j.steuer, fz);
  }
  for (const v of [ich, partner]) {
    v.wert = Math.max(0, v.gefoerdert.wert + v.frei.wert);
    v.gefoerdert.wert = Math.max(0, v.gefoerdert.wert);
    v.frei.wert = v.wert - v.gefoerdert.wert;
  }
  const summe = topf => ({wert: ich[topf].wert + partner[topf].wert, ein: ich[topf].ein + partner[topf].ein});
  const gefoerdert = summe('gefoerdert'), frei = summe('frei'), wert = ich.wert + partner.wert, ein = gefoerdert.ein + frei.ein;
  return {jahre: n, wert, eigen: ich.eigen + partner.eigen, zulagen: ich.zulagen + partner.zulagen, steuer: st, ertrag: wert - ein,
    garantiert: (GARANTIE[p.art] || 0) * ein, gefoerdert, frei, ich, partner};
}

// Dieselbe Rechnung Monat für Monat, für Grafiken: Wert beider Verträge nach 0, 1, 2 … Monaten. Der letzte ist sparen(p).wert
function verlauf(p) {
  const J = zahlungen(p), M = 12 * J.length, fix = zahl(p.fix, 0, 1e4), v = vertrag(p), wert = Array(M + 1).fill(0);
  for (const wer of ['ich', 'partner']) {
    const dazu = Array(M + 1).fill(0);
    J.forEach((j, t) => {
      const {ein, zulage} = j[wer];
      for (let m = 1; m <= 12; m++) dazu[12 * t + m] += ein / 12;
      dazu[Math.min(M, 12 * t + 18)] += zulage + (p.anlegen && wer === 'ich' ? j.steuer : 0);
      if (ein) dazu[12 * t + 12] -= fix;
    });
    let sicher = 0, fonds = 0;
    for (let m = 1; m <= M; m++) {
      const T = (M - m) / 12, q = sicherAnteil(v, T);
      sicher = sicher * (1 + v.i) ** (1 / 12) + dazu[m] * q;
      fonds = fonds * v.fonds(T + 1 / 12) / v.fonds(T) + dazu[m] * (1 - q);
      wert[m] += Math.max(0, sicher + fonds);
    }
  }
  return wert;
}

// Auszahlplan: gleich hoher Betrag im Monat über so viele Jahre, der Rest bleibt mit q % im Jahr angelegt
function plan(wert, jahre, q) {
  const m = Math.round(zahl(jahre, 0, 100) * 12), i = (1 + zahl(q, -50, 50) / 100) ** (1 / 12) - 1;
  if (!m) return 0;
  return Math.abs(i) < 1e-12 ? wert / m : wert * i / (1 - (1 + i) ** -m);
}
// Steuerpflichtiger Teil einer lebenslangen Rente aus ungefördertem Geld, nach dem Alter beim Beginn (§ 22 EStG)
const ertragsanteil = alter => alter <= 66 ? 18 : alter === 67 ? 17 : alter === 68 ? 16 : 15;

// Auszahlung. o: {rente: Alter beim Beginn, form: 'plan'|'leib', bis, rendite (beim Plan), faktor (bei der Rente), einmal, satz, jahre: Laufzeit davor}
function rente(S, o) {
  const V = S.gefoerdert.wert + S.frei.wert, e = zahl(o.einmal, 0, REGEL.einmal) / 100, satz = zahl(o.satz, 0, 100) / 100, leib = o.form === 'leib';
  const einmal = V * e, rest = V - einmal, jahre = leib ? 0 : Math.max(0, zahl(o.bis, 0, 130) - o.rente);
  const monat = leib ? rest / 10000 * zahl(o.faktor, 0, 200) : plan(rest, jahre, o.rendite);
  // steuerpflichtig: geförderter Teil ganz, vom Rest beim Plan nur der Gewinn (ab 62 und 12 Jahren die Hälfte), bei der Rente der Ertragsanteil
  const anteil = V > 0 ? S.frei.wert / V : 0, halb = o.rente >= 62 && o.jahre >= 12 ? 0.5 : 1;
  const gewinn = (aus, ein) => aus > 0 ? Math.min(1, Math.max(0, 1 - ein / aus)) : 0;
  const freiMonat = leib ? ertragsanteil(o.rente) / 100 : gewinn(monat * 12 * jahre * anteil, S.frei.ein * (1 - e)) * halb;
  const netto = (b, x) => b * (1 - satz * (1 - anteil + anteil * x));
  return {einmal, einmalNetto: netto(einmal, gewinn(S.frei.wert, S.frei.ein) * halb), monat, monatNetto: netto(monat, freiMonat), rest, jahre, zurueck: leib && monat > 0 ? rest / (monat * 12) : 0};
}

// Zum Vergleich: dieselben eigenen Beiträge in einem normalen ETF-Depot, ohne Zulagen
function depot(p) {
  const {n, e, ep} = monate(p), o = {art: 'frei', rendite: p.rendite, kosten: REGEL.depotKosten}, w = T => wachstum(T, o);
  let wert = 0;
  for (let t = 0; t < n; t++) wert += (e + ep) * jahresbeitrag(n - 1 - t, w);
  return {wert, eigen: n * (e + ep)};
}
// Auszahlung daraus: Steuer nur auf Gewinne. o wie bei rente(), dazu abgelt (Satz mit Soli und Kirchensteuer) und frei (Freibetrag im Jahr).
// Eine lebenslange Rente kauft man sich hier aus dem versteuerten Vermögen (Rentenfaktor wie oben, Ertragsanteil).
function depotRente(d, o) {
  const e = zahl(o.einmal, 0, REGEL.einmal) / 100, satz = zahl(o.satz, 0, 100) / 100, einmal = d.wert * e, rest = d.wert - einmal, eigen = d.eigen * (1 - e);
  const steuerAuf = gewinn => Math.max(0, gewinn * (1 - REGEL.teilfrei / 100) - zahl(o.frei)) * zahl(o.abgelt, 0, 100) / 100;
  const einmalNetto = einmal - steuerAuf(einmal - d.eigen * e);
  if (o.form === 'leib') {
    const monat = (rest - steuerAuf(rest - eigen)) / 10000 * zahl(o.faktor, 0, 200);
    return {einmal, einmalNetto, monat, monatNetto: monat * (1 - satz * ertragsanteil(o.rente) / 100)};
  }
  const jahre = Math.max(0, zahl(o.bis, 0, 130) - o.rente), monat = plan(rest, jahre, o.rendite);
  return {einmal, einmalNetto, monat, monatNetto: jahre ? monat - steuerAuf(monat * 12 - eigen / jahre) / 12 : 0};
}

window.anlageVorsorge = {REGEL, steuer, grundzulage, kinderzulage, foerderung, wachstum, sparen, verlauf, plan, ertragsanteil, rente, depot, depotRente};
})();
