/* Anlage-Vergleich: Rechenwerk für den Rentenrechner (window.anlageRente), ohne Seite. Braucht vorsorge-rechnen.js (Steuertarif, Auszahlplan).

   Beträge sind Euro im Monat und Sätze Prozent, wenn nichts anderes dabeisteht. Ein Alter ist in Jahren, der Rentenbeginn in Monaten (804 = 67 Jahre).
   „heute“, „real“: in heutigem Geld. „dann“: so viel steht im Jahr des Rentenbeginns auf dem Konto.
   Gerechnet wird in heutigem Geld mit den Regeln und dem Steuertarif von heute. Die Beispiele aus den Quellen stehen in tests/web/rente.test.mjs. */
(() => {
'use strict';
const V = window.anlageVorsorge;
/* ---------- Werte der Rentenversicherung ----------
   Sie ändern sich zum 1. Januar (Durchschnittsentgelt, Grenzen) und zum 1. Juli (Rentenwert): neue Zeile anhängen.
   durchschnitt und bbg: Durchschnittsentgelt und Beitragsbemessungsgrenze der Rentenversicherung im Jahr. bbgKv: Grenze der Krankenversicherung.
   betrieb: Freibetrag (Krankenversicherung) und Freigrenze (Pflege) für Betriebsrenten. kinderlos: Pflegeversicherung ohne Kinder */
const WERTE = [
  {ab: '2026-07-01', rentenwert: 42.52, durchschnitt: 51944, bbg: 101400, bbgKv: 5812.5, betrieb: 197.75, kinderlos: 4.2},
  {ab: '2027-01-01', rentenwert: 42.52, durchschnitt: 53452, bbg: 106200, bbgKv: 6375, betrieb: 206.5, kinderlos: 4.5},
];
const REGEL = Object.freeze({
  frueh: 63, spaet: 70,         // so früh und so spät lässt sich der Beginn einstellen
  abschlag: 0.3, zuschlag: 0.5, hoechstens: 48,  // je Monat vor und nach der Regelaltersgrenze, höchstens 48 Monate Abschlag
  lang: 45, warte: 5,           // Beitragsjahre für die Rente ohne Abschlag und Mindestzeit für eine Rente überhaupt
  kind: 3,                      // Punkte je Kind für die Erziehung (Mütterrente 3, ab 2027 für alle Geburtsjahre)
  kv: 8.75,                     // Krankenversicherung auf die gesetzliche Rente: 7,3 % und der halbe Zusatzbeitrag von 2,9 %
  kvVoll: 17.5, kvPrivat: 16.9, // ganzer Satz auf Betriebsrenten, ermäßigter auf private Renten und Mieten (nur bei freiwillig Versicherten)
  pv: 3.6,                      // Pflegeversicherung mit Kindern
  pausch: 138,                  // im Jahr abgezogen: 102 € Werbungskosten und 36 € Sonderausgaben
});
const zahl = (v, lo = 0, hi = 1e9) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
const satz = v => { v = Number(v); return isFinite(v) ? Math.min(20, Math.max(-20, v)) / 100 : 0; };
const werte = tag => [...WERTE].reverse().find(w => w.ab <= String(tag)) || WERTE[0];

/* ---------- Wann und mit welchem Abschlag ---------- */
// Regelaltersgrenze in Monaten: 1958 sind es 66 Jahre, dann zwei Monate mehr je Jahrgang, ab 1964 67 Jahre
const regelalter = geb => geb >= 1964 ? 804 : geb >= 1958 ? 792 + 2 * (geb - 1958) : 780 + Math.max(0, geb - 1946);
const mit45 = geb => regelalter(geb) - 24;
function zugang(start, geb, lange) {
  const g = regelalter(geb);
  if (start >= g) return 1 + (start - g) * REGEL.zuschlag / 100;
  return lange && start >= mit45(geb) ? 1 : 1 - Math.min(REGEL.hoechstens, g - start) * REGEL.abschlag / 100;
}
// Steuerpflichtiger Teil der gesetzlichen Rente nach dem Jahr des Beginns (§ 22 EStG)
const anteil = jahr => Math.min(100, 84 + 0.5 * (jahr - 2026));
// Steuerpflichtiger Teil einer privaten Rente nach dem Alter beim Beginn: [bis zu diesem Alter, Prozent]
const ERTRAG = [[61, 22], [62, 21], [63, 20], [64, 19], [66, 18], [67, 17], [68, 16], [70, 15], [71, 14], [73, 13], [74, 12], [75, 11], [77, 10], [79, 9], [80, 8], [82, 7]];
const ertragsanteil = alter => (ERTRAG.find(([bis]) => alter <= bis) || [0, 6])[1];

/* ---------- Kranken- und Pflegeversicherung ----------
   p: {w: werte(), kv: 'pflicht'|'freiwillig'|'privat', kinder, pkv: Beitrag bei privat Versicherten, rente, betrieb, privat}. Was selbst zu zahlen ist */
function kvpv(p) {
  if (p.kv === 'privat') { const b = zahl(p.pkv, 0, 1e4); return b - Math.min(b / 2, zahl(p.rente) * REGEL.kv / 100); }
  const pv = p.kinder > 0 ? REGEL.pv : p.w.kinderlos;
  let platz = p.w.bbgKv;
  const bis = v => { const x = Math.min(platz, zahl(v)); platz -= x; return x; };  // nur bis zur Beitragsbemessungsgrenze
  const s = bis(p.rente) * (REGEL.kv + pv), b = bis(p.betrieb);
  return (s + (p.kv === 'freiwillig' ? b * (REGEL.kvVoll + pv) + bis(p.privat) * (REGEL.kvPrivat + pv)
    : b > p.w.betrieb ? (b - p.w.betrieb) * REGEL.kvVoll + b * pv : 0)) / 100;
}

/* ---------- Weitere Renten ----------
   voll: ganz steuerpflichtig, gleich: wie die gesetzliche Rente, ertrag: nur der Ertragsanteil. plan: Betrag auf einmal, der als Auszahlplan läuft.
   preise: steigt mit der Inflation. Was keine Steuerangabe hat, ist schon nach Steuern */
const ARTEN = {
  avd: {voll: true}, rv: {ertrag: true}, betrieb: {voll: true}, riester: {voll: true}, ruerup: {gleich: true},
  lv: {plan: true}, depot: {plan: true}, miete: {voll: true, preise: true}, sonst: {preise: true},
};

/* o: {heute: 'JJJJ-MM-TT', geb: Geburtsjahr, start: Monate oder 0 für die Regelaltersgrenze,
     art: 'schaetzen' {brutto im Jahr, beginn: Alter beim ersten Beitrag, luecken: Jahre ohne Beiträge, kinder, erzogen}
        | 'info' {info: Betrag aus der Renteninformation, lange: 45 Beitragsjahre},
     steigt: Rentenerhöhung im Jahr, infl: Inflation, kv, pkv, paar, partner: seine gesetzliche Rente in heutigen Werten,
     teile: [{art, betrag, basis: 'heute'|'dann', dyn: steigt im Jahr um, von: beginnt erst mit diesem Alter, bis: endet mit diesem Alter,
              pflichtig: steuerpflichtiger Teil beim Altersvorsorgedepot, 0 bis 1 (ohne Angabe alles)}],
     bis: Auszahlpläne laufen bis, zins: dabei}
   Ergebnis: {w, alter, ab: Alter beim Rentenbeginn, start, grenze, bisRente: Jahre, startjahr, anteil, gesetz: {…}, wechsel: was wann dazukommt oder aufhört, bei(alter)} */
function rechne(o) {
  const tag = /^\d{4}-\d\d-\d\d/.test(o.heute) ? o.heute : WERTE[0].ab, w = werte(tag), jahr = +tag.slice(0, 4);
  const geb = Math.round(zahl(o.geb, jahr - 90, jahr)), alter = jahr - geb, grenze = regelalter(geb), ewig = REGEL.lang;
  const start = Math.max(alter * 12, o.start > 0 ? Math.round(zahl(o.start, REGEL.frueh * 12, REGEL.spaet * 12)) : grenze), ab = start / 12, t = ab - alter;
  const i = 1 + satz(o.infl), s = 1 + satz(o.steigt), kinder = zahl(o.kinder, 0, 20), startjahr = Math.floor(geb + ab), pflichtig = anteil(startjahr) / 100;

  /* Gesetzliche Rente */
  const max = w.bbg / w.durchschnitt;
  let jahre = null, punkte, lange = !!o.lange, warte = false, kind = 0;  // kind: Punkte für die Erziehung
  if (o.art === 'info') {
    // Der Betrag gilt für die Regelaltersgrenze. Wer früher geht, dem fehlen die Punkte der letzten Jahre
    const p = zahl(o.info, 0, 1e5) / w.rentenwert;
    punkte = Math.max(0, p + (start - grenze) / 12 * p / ewig);
  } else {
    const je = Math.min(max, zahl(o.brutto) / w.durchschnitt), n = o.erzogen === false ? 0 : kinder;
    jahre = Math.max(0, ab - zahl(o.beginn, 0, 100) - zahl(o.luecken, 0, 100));
    kind = REGEL.kind * n * Math.min(1, max - je);  // neben dem Gehalt zählt die Erziehung höchstens bis zur Beitragsbemessungsgrenze
    punkte = je * jahre + kind;
    lange = jahre >= REGEL.lang - 1e-9;
    warte = jahre + REGEL.kind * n < REGEL.warte;
    if (warte) punkte = kind = 0;
  }
  const faktor = zugang(start, geb, lange), heute = punkte * faktor * w.rentenwert;
  const gesetz = {jahre, punkte, kinder: kind, lange, warte, faktor, heute, dann: heute * s ** t, real: heute * (s / i) ** t};
  const partner = o.paar ? zahl(o.partner, 0, 1e5) : 0, wer = o.paar ? 2 : 1;

  /* Weitere Renten: aus jeder wird eine Funktion ihres Betrags in heutigem Geld nach dem Alter */
  const bis = zahl(o.bis, ab, 120), wechsel = [];
  const teile = (Array.isArray(o.teile) ? o.teile : []).map((x, k) => {
    const A = x && Object.hasOwn(ARTEN, x.art) ? ARTEN[x.art] : null, betrag = A ? zahl(x.betrag) : 0;
    if (!betrag) return null;
    const von = Math.max(ab, zahl(x.von, 0, 120)), nenn = x.basis === 'heute' ? betrag * i ** (von - alter) : betrag;  // in Euro von dann
    if (von > ab) wechsel.push({ab: von, teil: k, dazu: true});
    if (A.preise) return {A, voll: 1, v: a => a < von - 1e-9 ? 0 : nenn / i ** (von - alter)};
    const ende = A.plan ? bis : zahl(x.bis) || Infinity, m = A.plan ? V.plan(nenn, bis - von, o.zins) : nenn, d = 1 + (A.plan ? 0 : satz(x.dyn));
    if (ende < 120) wechsel.push({ab: ende, teil: k, dazu: false});
    return {A, voll: x.pflichtig === undefined ? 1 : zahl(x.pflichtig, 0, 1), ertrag: ertragsanteil(Math.floor(von)) / 100, frei: A.gleich ? (1 - anteil(Math.floor(geb + von)) / 100) * m : 0,
      v: a => a < von - 1e-9 || a >= ende - 1e-9 ? 0 : m * d ** (a - von) / i ** (a - alter)};
  });

  // Alles zusammen in einem bestimmten Alter, in heutigem Geld
  function bei(a) {
    const T = a - alter, q = (s / i) ** T, r = heute * q, p = partner * q, L = teile.map(x => x ? x.v(a) : 0);
    // Steuerfrei bleibt bei der gesetzlichen Rente ein fester Eurobetrag. Er verliert mit der Inflation an Wert
    let steuerlich = Math.max(0, r + p - (1 - pflichtig) * (heute + partner) * s ** t / i ** T), betrieb = 0, privat = 0;
    teile.forEach((x, k) => {
      if (!x) return;
      const {A} = x, v = L[k];
      if (A.voll) steuerlich += v * x.voll;
      else if (A.gleich) steuerlich += Math.max(0, v - (v ? x.frei / i ** T : 0));
      else if (A.ertrag) steuerlich += v * x.ertrag;
      if (A === ARTEN.betrieb) betrieb += v;
      else if (A.voll || A.gleich || A.ertrag) privat += v;
    });
    const kv = kvpv({w, kv: o.kv, kinder, pkv: o.pkv, rente: r, betrieb, privat}) + (p ? kvpv({w, kv: 'pflicht', kinder, rente: p}) : 0);
    const steuer = V.steuer(Math.max(0, 12 * steuerlich - wer * REGEL.pausch - 12 * kv), wer > 1) / 12, brutto = r + p + L.reduce((x, v) => x + v, 0);
    return {brutto, gesetz: r, partner: p, teile: L, kv, steuer, netto: brutto - kv - steuer};
  }
  return {w, alter, ab, start, grenze, bisRente: t, startjahr, anteil: 100 * pflichtig, preise: i, gesetz, wechsel, bei};
}

/* ---------- Rentenlücke ----------
   r: rechne(), bedarf in heutigem Geld, o: {bis: so lange soll es reichen, zins: auf das Geld in der Rente}.
   monat: Lücke im ersten Rentenjahr in heutigem Geld (negativ: es bleibt etwas übrig), ab: Alter, ab dem etwas fehlt,
   kapital: so viel muss beim Rentenbeginn da sein, um jeden Monat die Lücke zu füllen, heute: davon der Wert in heutigem Geld,
   mittel: Lücke im Durchschnitt, also der gleich hohe Betrag in heutigem Geld, für den dasselbe Kapital reicht */
function luecke(r, bedarf, o) {
  const n = Math.max(0, Math.round((zahl(o.bis, 0, 120) - r.ab) * 12)), z = 1 + satz(o.zins), b = zahl(bedarf), monat = b - r.bei(r.ab).netto;
  let kapital = 0, ab = null, je = 0;  // je: Kapital für einen Euro im Monat
  for (let m = 0; m < n; m++) {
    const u = m / 12, d = b - r.bei(r.ab + u).netto, f = r.preise ** (r.bisRente + u) / z ** u;
    je += f;
    if (d < 0.5) continue;
    ab ??= r.ab + u;
    kapital += d * f;
  }
  return {monat, dann: monat * r.preise ** r.bisRente, ab, kapital, heute: kapital / r.preise ** r.bisRente, mittel: je ? kapital / je : 0};
}
/* Die Rente in Abschnitten: Ein neuer beginnt, wo etwas dazukommt oder aufhört. bis: so lange soll das Geld reichen.
   [{ab, bis: Alter, luecke am Anfang des Abschnitts, dazu und weg: Nummern der Teile, die sich hier ändern}] */
function phasen(r, bedarf, bis) {
  const W = r.wechsel.filter(x => x.ab > r.ab + 1e-9 && x.ab < bis - 1e-9), P = [r.ab, ...new Set(W.map(x => x.ab))].sort((a, b) => a - b);
  const wer = (ab, dazu) => W.filter(x => x.ab === ab && x.dazu === dazu).map(x => x.teil);
  return P.map((ab, k) => ({ab, bis: P[k + 1] ?? bis, luecke: zahl(bedarf) - r.bei(ab).netto, dazu: wer(ab, true), weg: wer(ab, false)}));
}
// Zins im Monat auf ein ETF-Depot nach Kosten, und was aus einem Euro im Monat nach n Monaten wird (Zahlung am Monatsende)
const monatszins = rendite => (1 + satz(rendite - V.REGEL.depotKosten)) ** (1 / 12) - 1;
const endwert = (i, n) => Math.abs(i) < 1e-12 ? n : ((1 + i) ** n - 1) / i;
const gewinnsteuer = abgelt => zahl(abgelt, 0, 100) / 100 * (1 - V.REGEL.teilfrei / 100);  // Teil vom Gewinn, der ans Finanzamt geht
// Was aus Erspartem wird: heute schon da und jeden Monat dazu, nach Kosten und Steuern. frei: Freibetrag, der noch übrig ist
function vermoegen(p) {
  const n = Math.round(zahl(p.jahre, 0, 100) * 12), i = monatszins(zahl(p.rendite, -20, 20)), h = zahl(p.heute), m = zahl(p.rate);
  const wert = h * (1 + i) ** n + m * endwert(i, n);
  return wert - zahl(p.abgelt, 0, 100) / 100 * Math.max(0, Math.max(0, wert - h - m * n) * (1 - V.REGEL.teilfrei / 100) - zahl(p.frei));
}
// So viel muss jeden Monat ins ETF-Depot, damit nach Kosten und Steuern das Kapital da ist. abgelt: Abgeltungsteuer mit Soli und Kirchensteuer
function sparrate(kapital, jahre, rendite, abgelt) {
  const n = Math.round(zahl(jahre, 0, 100) * 12);
  if (!(kapital > 0)) return 0;
  if (!n) return null;
  const f = endwert(monatszins(rendite), n);
  return kapital / (f - gewinnsteuer(abgelt) * Math.max(0, f - n));
}
/* Die Lücke mit Förderung füllen: bis 150 € im Monat ins Altersvorsorgedepot, mehr fördert der Staat nicht. Reicht das nicht, kommt der Rest ins ETF-Depot.
   Die Auszahlung aus dem Altersvorsorgedepot ist voll steuerpflichtig und deckt deshalb weniger, als sie groß ist.
   o: wie bei rechne(), z: {bis, zins, rendite, abgelt, zve: zu versteuerndes Einkommen im Jahr, schon: eigener Beitrag im Monat, der bereits ins Altersvorsorgedepot geht}
   Ergebnis: {eigen, staat, etf: Euro im Monat, brutto: Auszahlung im Monat in heutigem Geld}, bei schon nur das, was dazukommt.
   null: keine Lücke, Beginn vor 65, keine Zeit zum Sparen oder die Förderung ist schon ausgeschöpft */
function mitFoerderung(o, bedarf, z) {
  const r = rechne(o), l = luecke(r, bedarf, z), rente = Math.floor(r.ab), teile = Array.isArray(o.teile) ? o.teile : [], netto = r.bei(r.ab).netto;
  const schon = zahl(z.schon, 0, 1e6), frei = V.REGEL.max / 12 - schon;
  if (!(l.kapital > 0) || rente < 65 || rente <= r.alter || frei <= 0) return null;
  const wert = eigen => V.sparen({alter: r.alter, rente, eigen, kinder: [], zve: z.zve, art: 'frei', rendite: z.rendite, kosten: 0.15}).wert, da = schon ? wert(schon) : 0;
  const brutto = eigen => l.mittel / l.kapital * (wert(schon + eigen) - da), staat = eigen => V.foerderung({eigen: 12 * eigen, kinder: 0, zve: z.zve}).summe / 12;
  // Welchen Teil der Lücke dieser Beitrag nach Steuern und Kassenbeiträgen füllt
  const deckt = eigen => (rechne({...o, teile: [...teile, {art: 'avd', betrag: brutto(eigen), basis: 'heute', bis: z.bis}]}).bei(r.ab).netto - netto) / l.mittel;
  let eigen = frei, etf = 0;
  const voll = deckt(eigen);
  if (voll < 1) etf = sparrate(l.kapital * (1 - voll), r.bisRente, z.rendite, z.abgelt);
  else {
    let lo = Math.max(0, V.REGEL.mindest / 12 - schon);
    while (eigen - lo > 0.05) { const m = (lo + eigen) / 2; if (deckt(m) < 1) lo = m; else eigen = m; }
  }
  return {eigen, staat: staat(schon + eigen) - (schon ? staat(schon) : 0), etf, brutto: brutto(eigen)};
}
// Sozialabgaben eines Angestellten im Jahr. o: {heute, kinder}
function abgaben(brutto, o) {
  const w = werte(o.heute), b = zahl(brutto, 0, 1e7), r = Math.min(b, w.bbg), k = Math.min(b, 12 * w.bbgKv);
  return {b, rv: r * 0.093, av: r * 0.013, kv: k * REGEL.kv / 100, pv: k * (REGEL.pv / 2 + (o.kinder > 0 ? 0 : w.kinderlos - REGEL.pv)) / 100};
}
// Zu versteuerndes Einkommen im Jahr, grob: Brutto ohne Pauschbeträge und Vorsorgeaufwendungen
const zve = (brutto, o) => { const a = abgaben(brutto, o); return Math.max(0, a.b - 1230 - 36 - a.rv - 0.96 * a.kv - a.pv); };
// Netto eines Angestellten im Monat, grob
function nettoHeute(brutto, o) {
  const a = abgaben(brutto, o);
  return Math.max(0, a.b - a.rv - a.av - a.kv - a.pv - V.steuer(zve(brutto, o))) / 12;
}

window.anlageRente = {REGEL, werte, regelalter, mit45, zugang, anteil, ertragsanteil, kvpv, rechne, luecke, phasen, vermoegen, sparrate, mitFoerderung, zve, nettoHeute};
})();
