/* Anlage-Vergleich: Rechenwerk für die Versicherungen (window.anlageVers), ohne Seite und ohne Daten.
   Braucht vorsorge-rechnen.js und rente-rechnen.js (Auszahlplan, Ertragsanteil, Werte der Rentenversicherung).

   Beträge in Euro, Sätze in Prozent. Die Beispiele aus den Quellen stehen in tests/web/versicherung.test.mjs. */
(() => {
'use strict';
const V = window.anlageVorsorge, R = window.anlageRente;
const TEILFREI = 15;  // so viel Prozent vom Gewinn einer Fondspolice bleiben steuerfrei
const zahl = (v, lo = 0, hi = 1e9) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
const imMonat = r => (1 + r / 100) ** (1 / 12) - 1;

/* ---------- Ansparen ----------
   p: {einmal: am Anfang, rate: im Monat (am Monatsende), jahre, rendite: vor Kosten, k: Kosten}
   k: eff (% Rendite im Jahr) oder die Kosten einer Police: bp (% vom Beitrag), gp (% vom Guthaben im Jahr), gpMin (€ im Jahr), fix (€ im Jahr),
   fixBis (die feste Gebühr entfällt ab so viel eingezahltem Geld), zp (% von der einmaligen Zahlung)
   ohne: so viel wäre es ohne Kosten, pfad: Wert nach 0, 1, 2 … Monaten */
function sparen(p) {
  const k = p.k || {}, n = Math.round(zahl(p.jahre, 0, 100) * 12), einmal = zahl(p.einmal), rate = zahl(p.rate), r = Number(p.rendite) || 0;
  const i = imMonat(Math.max(-90, r - zahl(k.eff, 0, 50))), i0 = imMonat(Math.max(-90, r)), je = rate * (1 - zahl(k.bp, 0, 100) / 100);
  let w = einmal * (1 - zahl(k.zp, 0, 100) / 100), ohne = einmal, drin = w;
  const pfad = [w];
  for (let m = 1; m <= n; m++) {
    w *= 1 + i;
    if (k.gp || k.gpMin) w -= Math.max(w * zahl(k.gp) / 1200, zahl(k.gpMin) / 12);
    if (k.fix && !(k.fixBis && drin >= k.fixBis)) w -= k.fix / 12;
    w = Math.max(0, w + je);
    drin += je;
    ohne = ohne * (1 + i0) + rate;
    pfad.push(w);
  }
  const ein = einmal + rate * n;
  return {wert: w, ein, ohne, kosten: ohne - w, ertrag: w - ein, pfad};
}
// Alle Kosten zusammen als Rendite, die im Jahr verloren geht (Effektivkosten)
function effektiv(p) {
  const ziel = sparen(p).wert;
  let lo = 0, hi = 30;
  for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (sparen({...p, k: {eff: m}}).wert > ziel) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const hatKosten = a => ['bp', 'gp', 'fix'].some(k => typeof a[k] === 'number');
// Policen, für die der Beitrag reicht und deren Kosten bekannt sind; das meiste Geld am Ende zuerst
const guenstig = (L, p) => L.filter(a => hatKosten(a) && zahl(p.rate) >= (a.min || 0) && p.rate > 0).map(a => ({a, x: sparen({...p, k: a}), eff: effektiv({...p, k: a})})).sort((a, b) => b.x.wert - a.x.wert);

/* ---------- Auszahlen ---------- */
const rente = (wert, faktor) => zahl(wert) / 10000 * zahl(faktor, 0, 200);            // faktor: € im Monat je 10.000 €
const nachSteuern = (monat, alter, satz) => monat * (1 - zahl(satz, 0, 100) / 100 * R.ertragsanteil(Math.floor(alter)) / 100);
const zurueck = (wert, monat, ab) => monat > 0 ? ab + wert / (12 * monat) : Infinity;  // in diesem Alter ist das Geld wieder da
// Alles auf einmal: nach 12 Jahren und ab 62 zählt nur der halbe Gewinn, dafür mit dem eigenen Steuersatz. Sonst Abgeltungsteuer
function auszahlung({wert, ein, jahre, alter, fonds, satz, abgelt}) {
  const halb = jahre >= 12 && alter >= 62, gewinn = Math.max(0, wert - ein) * (fonds ? 1 - TEILFREI / 100 : 1);
  const steuer = halb ? gewinn / 2 * zahl(satz, 0, 100) / 100 : gewinn * zahl(abgelt, 0, 100) / 100;
  return {steuer, netto: wert - steuer, halb};
}
// So viele Jahre zahlt ein Vermögen jeden Monat denselben Betrag, der Rest bleibt mit zins % angelegt
function reicht(wert, monat, zins) {
  const i = imMonat(zahl(zins, 0, 50));
  if (!(monat > 0) || wert * i >= monat) return Infinity;
  return Math.max(0, i ? -Math.log(1 - wert * i / monat) / Math.log(1 + i) : wert / monat) / 12;
}
/* Einmal anlegen und vererben. p: {einmal, jahre, rendite, kosten: der Versicherung im Jahr, tod: Leistung im Todesfall in % vom Wert, abgelt}
   Von der Versicherung kommt alles ohne Einkommensteuer an, vom Depot nach der Steuer auf den Gewinn.
   grenze: Bei diesen Kosten im Jahr bekommt die Familie aus beiden gleich viel */
function erben(p) {
  const n = zahl(p.jahre, 0, 100), b = zahl(p.einmal), tod = zahl(p.tod, 0, 300) / 100, wert = k => b * (1 + (p.rendite - k) / 100) ** n;
  const w = wert(V.REGEL.depotKosten), depot = w - Math.max(0, w - b) * (1 - V.REGEL.teilfrei / 100) * zahl(p.abgelt, 0, 100) / 100;
  return {police: wert(p.kosten) * tod, depot, grenze: n && b ? p.rendite - 100 * ((depot / tod / b) ** (1 / n) - 1) : 0};
}

/* ---------- Risikoleben ---------- */
const bisZehn = v => Math.max(0, Math.ceil(v / 10000 - 1e-9)) * 10000;
// kind: Alter des jüngsten Kindes oder null, kredit: Jahre bis er abbezahlt ist. Geschützt wird, bis das Kind 25 und der Kredit weg ist, höchstens bis 75
function risiko({alter, brutto, faktor, schulden, vorhanden, kind, kredit}) {
  const jahre = Math.max(0, Math.min(75 - alter, Math.max(kind === null || kind === undefined ? 0 : 25 - kind, zahl(kredit, 0, 60))));
  return {summe: bisZehn(Math.max(0, zahl(brutto) * zahl(faktor, 0, 20) + zahl(schulden) - zahl(vorhanden))), jahre, bis: alter + jahre};
}
// Veröffentlichte Beispiele, die den Angaben am nächsten kommen: je Anbieter das ähnlichste. art: 'fallend' für fallende Summen
function beispiele(L, {alter, summe, jahre, art}) {
  const fern = p => Math.abs(p.alter - alter) / 5 + Math.abs(p.jahre - jahre) / 10 + Math.abs(Math.log2(p.summe / Math.max(1, summe)));
  return L.map(a => (a.preise || []).filter(p => (p.art || '') === (art || '')).map(p => ({a, p, fern: fern(p)})).sort((x, y) => x.fern - y.fern || x.p.euro - y.p.euro)[0])
    .filter(Boolean).sort((x, y) => x.fern - y.fern || x.p.euro - y.p.euro);
}

/* ---------- Berufsunfähigkeit ----------
   Durchschnittlicher Beitrag im Monat für 1.800 € Rente, 30 Jahre alt, bis 67, Nichtraucher (Morgen & Morgen für Finanztip, 29.4.2025) */
const BERUFE = [['fliesen', 'Fliesenleger:in', 279], ['pflege', 'Altenpfleger:in', 242], ['kfz', 'Kfz-Mechatroniker:in', 132], ['handel', 'Kaufleute im Einzelhandel', 115], ['mfa', 'Medizinische Fachangestellte', 113],
  ['marketing', 'Marketing-Manager:in', 76], ['it', 'Fachinformatiker:in', 63], ['arzt', 'Allgemeinmediziner:in', 60], ['anwalt', 'Rechtsanwalt, Rechtsanwältin', 58]];
// Wie der Beitrag mit dem Alter steigt: Beispiele der Allianz für denselben Beruf mit 20, 30 und 40 Jahren (Juni 2026)
const NACH_ALTER = [[20, 63.54], [30, 72.37], [40, 83.38]];
function buBeitrag(beruf, alter, rente) {
  const b = BERUFE.find(x => x[0] === beruf);
  if (!b || !(alter >= 15 && alter <= 45)) return null;
  const [[a0, e0], [a1, e1]] = alter < 30 ? NACH_ALTER.slice(0, 2) : NACH_ALTER.slice(1);
  return b[2] * rente / 1800 * (e0 + (alter - a0) / (a1 - a0) * (e1 - e0)) / 72.37;
}
// So viel Rente ist sinnvoll: 80 % vom Netto, versichern lassen sich höchstens etwa 70 % vom Brutto. Netto im Monat, Brutto im Jahr
const buBedarf = ({netto, brutto}) => Math.floor(Math.min(zahl(netto) * .8, zahl(brutto) / 12 * .7) / 10) * 10;
/* Volle und halbe Erwerbsminderungsrente. Angerechnet wird, als hätte man bis 66 Jahre und 3 Monate weitergearbeitet (2026, bis 2031 steigt das auf 67), minus 10,8 %.
   p: {heute, alter, beginn: Alter beim ersten Beitrag, brutto im Jahr, kinder}. warte: noch keine fünf Beitragsjahre */
const EM = {bis: 66.25, faktor: .892};
function staat(p) {
  const w = R.werte(p.heute), je = Math.min(w.bbg, zahl(p.brutto)) / w.durchschnitt, jahre = Math.max(0, p.alter - p.beginn), warte = jahre < R.REGEL.warte;
  const voll = warte ? 0 : je * (jahre + Math.max(0, EM.bis - p.alter)) * EM.faktor * w.rentenwert;
  return {voll, halb: voll / 2, netto: voll - R.kvpv({w, kv: 'pflicht', kinder: zahl(p.kinder, 0, 20), rente: voll}), warte};
}

window.anlageVers = {TEILFREI, BERUFE, sparen, effektiv, hatKosten, guenstig, rente, nachSteuern, zurueck, auszahlung, reicht, erben, risiko, beispiele, buBeitrag, buBedarf, staat};
})();
