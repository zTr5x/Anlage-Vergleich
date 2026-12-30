/* Versicherungen: was die vier Unterbereiche unterscheidet. Rentenversicherung (rv), Lebensversicherung mit Kapital (lv), Risikoleben (rlv),
   Berufsunfähigkeit (bu). Aufbau, Eingaben, Speichern, Listen und Suche macht versicherung.js und gibt seine Helfer hier herein (H). Jeder Bereich hat:
   fragen    für „Dein Angebot“. art 'haken' ist freiwillig, wenn(q): nur dann fragen. Auch eine einzelne Antwort kann ein wenn(q) haben
   suche     (q, r) → {hart, B, ordnung, gruende}: welche Angebote infrage kommen, worauf es ankommt (das Unwichtigste zuerst) und warum
   r         die Felder des Rechners: typ, Grenzen, Anfangswert. oben: die Felder ganz oben, schritte: [Überschrift, Felder, HTML unter dem Ergebnis,
             HTML unter den Feldern], steuerfelder: die Felder im Steuerrechner
   sicht     (r, a) → welche Felder gerade nicht zu sehen sind, stufen(r) → [zu sehen?, Überschrift] je Schritt, grenzen(r) → bewegliche Grenzen
   nach      (name, r, a) nach einer Eingabe: Passt das gewählte Angebot (r.ang) nicht mehr dazu, ist es gelöst
   rechnen   (r, a) schreibt die Ergebnisse, auch in Steuer- und Inflationsrechner
   zurWahl   (a, r) → steht das Angebot gerade im Auswahlfeld? (fehlt: immer), inListe(a) → [kleine Zeile, Zahl rechts], angaben(a, r) → {zahlen, text} dazu
   nimm      (a, r, q) stellt den Rechner auf das Angebot ein, q: Antworten aus „Dein Angebot“. passt(a, r): Gehört es noch zu den Angaben?
             frisch(a, r): Was beim Anbieter neu ist, gilt auch für ein schon gewähltes Angebot
   arten, sortieren, spalten, zahlen: für Liste und Vorschlag. fakten: für den Vergleich. wissen: [Überschrift, Text mit Quellen] */
window.anlageVersTeile = H => {
'use strict';
const {esc, ok, NB, nf, eur0, eurG, eurR, rund, pz, pz0, und, link, hin, reihe, balken, vergleich, zeig, S, VS, R, real, steuern, heute} = H, VT = window.anlageVersSteuer;

/* ---------- Quellen ---------- */
const FT = 'https://www.finanztip.de/', Q = {
  rv: ['Finanztip, Private Rentenversicherung', FT + 'private-rentenversicherung/'],
  faktor: ['Finanztip, Rentenfaktor', FT + 'private-rentenversicherung/rentenfaktor/'],
  fonds: ['Finanztip, Rentenversicherung mit Fonds', FT + 'private-rentenversicherung/fondsgebundene-rentenversicherung/'],
  sofort: ['Finanztip, Sofortrente', FT + 'altersvorsorge/sofortrente/'],
  test: ['Stiftung Warentest, Sofortrente', 'https://www.test.de/Vergleich-Sofortrente-5250384-0/'],
  ruerup: ['Finanztip, Rürup-Rente', FT + 'ruerup-rente-basisrente/'],
  rueruptest: ['Finanztip, Rürup-Test', FT + 'ruerup-rente-basisrente/test-ruerup-rentenversicherung/'],
  ruerupab: ['LV 1871, Auszahlung der Rürup-Rente', 'https://www.lv1871.de/basisrente/fragen/auszahlung/'],
  kosten: ['Finanztip mit Zahlen der BaFin', FT + 'daily/wenn-eine-versicherung-als-altersvorsorge-mehrere-10000eur-kostet/'],
  gegen: ['Finanztip, Versicherung gegen ETF-Sparplan', FT + 'daily/das-hartnaeckigste-argument-der-versicherungsbranche-und-was-wirklich-dran-ist/'],
  steuer: ['Finanztip, Lebensversicherung versteuern', FT + 'lebensversicherung-versteuern/'],
  etf: ['Finanzfluss, ETF-Rentenversicherungen', 'https://www.finanzfluss.de/vergleich/etf-rentenversicherung/'],
  lv: ['Finanztip, Lebensversicherung', FT + 'lebensversicherung/'],
  klv: ['Finanztip, Kapitallebensversicherung', FT + 'kapitallebensversicherung/'],
  zins: ['Versicherungsbote, Verzinsung 2026', 'https://www.versicherungsbote.de/id/4948971/Lebensversicherung-2026-Verzinsung-Garantien-und-Markttrends-im-Ueberblick/'],
  erben: ['Finanztip, Erbschaftssteuer', FT + 'erbschaftssteuer/'],
  rlv: ['Finanztip, Risikolebensversicherung', FT + 'risikolebensversicherung/'],
  preise: ['Finanztip, Preisunterschiede', FT + 'presse/schutz-fuer-die-familie-bis-zu-3500-euro-preisunterschied-bei-risikolebensversicherungen/'],
  bu: ['Finanztip, Berufsunfähigkeit', FT + 'berufsunfaehigkeitsversicherung/'],
  bukosten: ['Finanztip, Kosten der BU', FT + 'berufsunfaehigkeitsversicherung/bu-kosten/'],
  bualter: ['Allianz, Beiträge nach Alter', 'https://www.allianz.de/vorsorge/berufsunfaehigkeitsversicherung/beitrag/'],
  bualt: ['Finanztip, Alternativen zur BU', FT + 'berufsunfaehigkeitsversicherung/bu-alternativen/'],
  busteuer: ['Finanztip, Steuern auf die BU-Rente', FT + 'berufsunfaehigkeitsversicherung/steuer/'],
  bukasse: ['LV 1871, BU-Rente und Krankenkasse', 'https://www.lv1871.de/berufsunfaehigkeitsversicherung/fragen/krankenversicherung/'],
  em: ['Finanztip, Erwerbsminderungsrente', FT + 'berufsunfaehigkeitsversicherung/erwerbsminderungsrente/'],
  schueler: ['Finanztip, BU für Schüler', FT + 'berufsunfaehigkeitsversicherung/schueler/'],
  azubi: ['Finanztip, BU für Azubis', FT + 'berufsunfaehigkeitsversicherung/auszubildende/'],
  stud: ['Finanztip, BU im Studium', FT + 'berufsunfaehigkeitsversicherung/studenten/'],
};
const quellen = (...k) => `<p class="avq">Quelle${k.length > 1 ? 'n' : ''}: ${k.map(x => link(...Q[x])).join(' · ')}</p>`;
const P = (...L) => L.map(t => `<p>${t}</p>`).join('');

/* ---------- Gemeinsames ---------- */
const jahreAlt = v => v + ' Jahre', prozent = v => nf(2, 0).format(v) + NB + '%', marken = (L, f = String) => L.map(v => [v, f(v)]);
const euroM = v => nf(0).format(v) + NB + '€';
const RENDITE = {typ: 'regler', name: 'Rendite der Fonds im Jahr', min: 0, max: 10, step: .1, wert: 6, text: prozent, marken: marken([0, 3, 6, 10], v => v + ' %'), unten: 'Vor Kosten. Finanztip rechnet bei Aktien mit 6 % im Jahr.'};
const ETF = {...RENDITE, name: 'Rendite des ETF im Jahr'};
const KOSTEN = {typ: 'regler', name: 'Kosten der Versicherung im Jahr', min: 0, max: 4, step: .05, wert: 1.9, text: prozent, marken: [[0, '0 %'], [1.9, 'Schnitt'], [4, '4 %']], unten: 'Die Effektivkosten stehen im Produktblatt. Im Schnitt sind es 1,9 %.'};
// Felder zurück auf den Anfangswert: Was der Anbieter nicht nennt, bleibt nicht vom Angebot davor stehen
const vorn = (T, r, ...F) => { for (const f of F) r[f] = T.r[f].wert; };
const gerundet = z => nf(1).format(z);
const teil = (a, name) => a.test?.teile?.find(t => t[0] === name)?.[1] ?? null;  // Teilnote aus dem Test
const zins = a => a.zins ? a.zins.l ?? a.zins.g ?? null : null;
const zinsArt = a => a.zins.l ? 'laufende Verzinsung' : 'Gesamtverzinsung';
const arten = a => a.anlage || [a.art === 'etf' ? 'fonds' : a.art];
const artPasst = (a, art) => a.art === art || (a.art !== 'ruerup' && !!a.anlage?.includes(art));
const ab = (v, wie) => ok(v) ? ['ab' + NB + eur0(v), wie] : null;
const note = a => ok(a.test?.note) ? [gerundet(a.test.note), 'Testnote'] : a.test?.wort ? [a.test.wort, 'im Test'] : null;
const testWort = a => a.test ? `${ok(a.test.note) ? `Testnote ${gerundet(a.test.note)} (${a.test.wort})` : `Im Test ${a.test.wort}`} in ${a.test.heft}` : '';
const wo = a => a.art === 'etf' ? 'Honorarberater' : a.online && a.ort ? 'Online und vor Ort' : a.online ? 'Online' : a.ort ? 'Vor Ort' : 'Vermittler';
const nummer = (x, y, sonst = Infinity) => (x ?? sonst) - (y ?? sonst) || 0;
const nachName = (a, b) => a.anbieter.localeCompare(b.anbieter, 'de') || a.name.localeCompare(b.name, 'de');
const reihen = (...F) => (a, b) => { for (const f of F) { const d = f(a, b); if (d) return d; } return 0; };
const nachMass = m => (a, b) => { const x = m(a), y = m(b); if (!x || !y) return (x ? 0 : 1) - (y ? 0 : 1); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = nummer(x[i], y[i]); if (d) return d; } return 0; };
const nachNote = (a, b) => nummer(a.test?.note, b.test?.note);

const WO = {id: 'wo', titel: 'Wo willst du abschließen?', art: 'chips', wahl: [['egal', 'Egal'], ['online', 'Online'], ['ort', 'Vor Ort'], ['vb', 'Volksbank']]};
const WO_PASST = {online: ['online abschließen', a => a.online === true], ort: ['Beratung vor Ort', a => a.ort === true], vb: ['Abschluss bei der Volksbank', a => a.anbieter === 'R+V']};
const ortSatz = (a, q) => q.wo === 'vb' && a.anbieter === 'R+V' ? 'Die R+V ist der Versicherer der Volksbanken und Raiffeisenbanken.'
  : /Beratung|Direktversicherer|Vermittler|Honorarberater/.test(a.text || '') ? '' : a.online ? 'Du kannst sie online abschließen.' : a.ort ? 'Mit Beratung vor Ort.' : (a.punkte || []).find(t => /anrufen/.test(t)) || 'Abschluss über einen Vermittler.';

/* ====================================================== Rentenversicherung */
// Was ein Angebot beim Wichtigsten taugt: [Gruppe, Wert], je kleiner desto besser. null: nichts veröffentlicht
function mass(prio, r) {
  const G = H.policen(), best = G[0]?.eff;
  return {
    // Fast gleich teure Policen (bis 0,05 Punkte über der günstigsten): Dann entscheidet die garantierte Rente
    kosten: a => { if (a.tip) return [0, -a.tip.kosten]; const x = G.find(y => y.a === a), t = teil(a, 'Kosten'); return x ? x.eff <= best + .05 + 1e-9 ? [0, 0, -(x.a.rfg || 0)] : [0, 1, x.eff] : t ? [1, t] : null; },
    rente: a => { if (a.tip) return [0, -a.tip.rente]; if (a.rente100) return [0, -a.rente100]; const x = G.find(y => y.a === a), t = teil(a, 'Garantierte Rente'); return x && x.a.rfg ? [0, -x.x.wert * x.a.rfg] : t ? [1, t] : null; },
    test: a => ok(a.test?.note) ? [0, a.test.note] : null,
  }[prio];
}
const zahlt = (a, wie) => a.zahlung === 'beides' || a.zahlung === wie;
const garantie = a => Array.isArray(a.garantie) ? `${a.garantie[0]} bis ${a.garantie[a.garantie.length - 1]}${NB}%` : ok(a.garantie) ? a.garantie + NB + '%' : '';
const RV_ART = {etf: 'ETF-Police', fonds: 'Mit Fonds', misch: 'Gemischt', klassisch: 'Klassisch', sofort: 'Sofortrente', ruerup: 'Rürup-Rente'};
// Rürup gibt es nur, wenn man jeden Monat spart
const rvArt = r => r.wie === 'sofort' ? 'sofort' : r.wie === 'monat' && r.vertrag === 'ruerup' ? 'ruerup' : 'privat';
const GELD = ['fonds', 'misch', 'klassisch'], legtAn = (a, geld) => { const L = arten(a).filter(x => GELD.includes(x)); return !L.length || L.includes(geld); };
/* Der Rechner: erst sparen, dann Rente oder alles auf einmal, daneben ein ETF-Sparplan, der dasselbe kostet.
   q: so viel vom Geld steckt in Fonds (0 bis 1), fonds: so viel vom Gewinn kommt daher. foerder: was es bei Rürup vom Finanzamt zurückgibt */
function rvWerte(r, a) {
  const {k, frei, abgelt} = steuern(), art = rvArt(r), satz = r.satz * (1 + k), t = art === 'sofort' ? 0 : r.ab - r.alter, alt = art === 'sofort' ? r.alters : r.ab, jahr = +heute().slice(0, 4) + t;
  const anteil = art === 'ruerup' ? R.anteil(jahr) : R.ertragsanteil(alt), nach = brutto => VS.rentensteuer(brutto, anteil, satz).netto;
  if (art === 'sofort') { const brutto = VS.rente(r.kapital, r.faktors), netto = nach(brutto); return {art, alt, anteil, brutto, netto, bis: alt + VS.reicht(r.kapital, netto, r.zinsr), zurueck: VS.zurueck(r.kapital, brutto, alt)}; }
  const q = {fonds: 1, misch: r.anteil / 100, klassisch: 0}[r.geld], rendite = q * r.rendite + (1 - q) * r.zins, fonds = rendite > 0 ? q * r.rendite / rendite : 0, p = r.wie === 'einmal' ? {einmal: r.einmal, rate: 0} : {einmal: 0, rate: r.rate};
  const s = VS.sparen({...p, jahre: t, rendite, k: a?.art === 'etf' ? a : {eff: q ? r.kosten : r.kostenk}}), brutto = VS.rente(s.wert, r.faktor), netto = nach(brutto), foerder = art === 'ruerup' ? VS.absetzen(r.rate, r.heute * (1 + k)) : null;
  const aus = VS.auszahlung({wert: s.wert, ein: s.ein, jahre: t, alter: alt, fonds, satz, abgelt, frei}), depot = R.vermoegen({heute: p.einmal, rate: foerder ? foerder.kostet : p.rate, jahre: t, rendite: q ? r.rendite : r.etf, abgelt, frei});
  return {...s, art, t, alt, jahr, anteil, q, fonds, p, foerder, brutto, netto, aus, depot, bis: alt + VS.reicht(depot, netto, r.zinsr), zurueck: VS.zurueck(s.wert, brutto, alt)};
}
const rv = {
  hash: 'rentenversicherung', name: 'Rentenversicherung', satz: 'Jeden Monat Geld, solange du lebst', titel: 'Was bringt es dir?',
  lead: {rechner: 'Stell ein, was du einzahlst, und sieh sofort, was du später bekommst.', angebote: 'Kosten und Renten, soweit die Anbieter oder Tests sie nennen.'},
  fragen: [
    {id: 'was', titel: 'Wie willst du einzahlen?', art: 'chips', wahl: [['monat', 'Jeden Monat sparen'], ['einmal', 'Einmal anlegen'], ['sofort', 'Sofort eine Rente']]},
    {id: 'ruerup', art: 'haken', titel: 'Ich bin selbstständig und will Steuern sparen (Rürup)', wenn: q => q.was === 'monat'},
    {id: 'geld', titel: 'Wie soll dein Geld angelegt sein?', art: 'seg', wahl: [['fonds', 'In Fonds'], ['misch', 'Gemischt'], ['klassisch', 'Sicher']], wenn: q => q.was !== 'sofort'},
    WO,
    {id: 'prio', titel: 'Was ist dir am wichtigsten?', art: 'chips', wahl: [['kosten', 'Niedrige Kosten', q => q.was !== 'sofort'], ['rente', 'Hohe garantierte Rente'], ['test', 'Gute Testnote']]},
  ],
  hinweis: 'Keine Beratung. Eine Rentenversicherung lohnt sich nur, wenn du eine Rente bis ans Lebensende willst. Nur zum Sparen ist ein ETF-Sparplan meist günstiger.',
  suche(q, r) {
    const sofort = q.was === 'sofort', ru = q.was === 'monat' && q.ruerup === true, m = mass(q.prio, r), [feld, betrag] = q.was === 'monat' ? ['min', r.rate] : ['minEinmal', sofort ? r.kapital : r.einmal];
    const hart = a => sofort ? a.art === 'sofort' : (ru ? a.art === 'ruerup' : a.art !== 'ruerup' && a.art !== 'sofort') && zahlt(a, q.was);
    const B = [[{kosten: 'die Kosten', rente: 'die garantierte Rente', test: 'die Testnote'}[q.prio], a => m(a) !== null, 'wert'], [a => `Mindestbetrag (ab ${eur0(a[feld])})`, a => !(a[feld] > betrag)]];
    if (WO_PASST[q.wo]) B.push(WO_PASST[q.wo]);
    if (!sofort) B.push([{fonds: 'Geld in Fonds', misch: 'gemischte Anlage', klassisch: 'sichere Anlage'}[q.geld], a => arten(a).includes(q.geld)]);
    const ordnung = reihen(nachMass(m), nachNote, (a, b) => nummer(-zins(a) || 0, -zins(b) || 0), (a, b) => nummer(a[feld], b[feld]), nachName);
    const gruende = (a, zahl) => {
      if (a.art === 'etf') return [q.prio === 'rente' ? 'Rechnerisch gibt sie die höchste garantierte Rente aller verglichenen Policen.'
        : 'Sie gehört zu den günstigsten Policen im Vergleich. Unter den fast gleich teuren hat sie die höchste garantierte Rente.',
        `Ohne Provision: Den Abschluss macht ein Honorarberater für einmalig ${eur0(a.einmalig || 299)}.`, 'Die Fonds können fallen. Garantiert ist nur, wie viel Rente es je 10.000 € im Vertrag gibt.'];
      const k = teil(a, 'Kosten'), g = teil(a, 'Garantierte Rente'), viele = zahl > 1, W = [a.text];
      if (q.prio === 'kosten' && a.tip) W.push(`Bei Finanztip ${nf(1, 0).format(a.tip.kosten)} von 100 Punkten für niedrige Kosten (Ende 2023).`);
      else if (q.prio === 'kosten' && k) W.push(k > 2.5 ? `Für die Kosten gibt es im Test nur die Note ${gerundet(k)}.${H.liste('rv').some(b => b.online && hart(b) && arten(b).includes(q.geld) && teil(b, 'Kosten') < k && teil(b, 'Kosten')) ? ' Online geht es günstiger.' : ''}` : `Note ${gerundet(k)} für die Kosten${viele ? ', die beste unter den passenden Angeboten' : ''}.`);
      if (q.prio === 'rente' && a.rente100) W.push(`${eurG(a.rente100)} im Monat für 100.000 €${viele ? ', mehr zahlt hier kein passendes Angebot' : ''}.`);
      else if (q.prio === 'rente' && a.tip) W.push(`Bei Finanztip ${nf(1, 0).format(a.tip.rente)} von 100 Punkten für die garantierte Rente (Ende 2023).`);
      else if (q.prio === 'rente' && g) W.push(`Note ${gerundet(g)} für die garantierte Rente${viele ? ', die beste unter den passenden Angeboten' : ''}.`);
      if (a.test && (q.prio === 'test' || W.length < 2)) W.push(testWort(a) + '.');
      W.push(ortSatz(a, q), a.art === 'ruerup' ? 'Nicht kündbar: Das Geld kommt nur als Rente zurück.' : {
        klassisch: 'Die Zinsen gibt es nur auf den Teil, der nach Kosten übrig bleibt, meist 80 bis 90 € von 100 €.', misch: 'Was sie kostet, steht nur im Angebot. Frag nach den Effektivkosten.',
        fonds: 'Die Fonds können fallen: Wie viel du später bekommst, ist nicht sicher.', sofort: 'Stirbst du früh, ist das Geld weg. Vereinbare eine Rentengarantiezeit.'}[a.art]);
      return W;
    };
    return {hart, B, ordnung, gruende};
  },
  r: {
    wie: {typ: 'chips', name: 'Wie zahlst du ein?', wert: 'monat', wahl: [['monat', 'Jeden Monat'], ['einmal', 'Einmal'], ['sofort', 'Sofort eine Rente']]},
    vertrag: {typ: 'seg', name: 'Welcher Vertrag?', wert: 'privat', wahl: [['privat', 'Private Rente'], ['ruerup', 'Rürup-Rente']]},
    rate: {typ: 'regler', name: 'Im Monat', min: 25, max: 1000, step: 25, wert: 150, text: eur0, marken: marken([25, 250, 500, 1000], euroM)},
    einmal: {typ: 'geld', name: 'Einmalige Einzahlung', max: 5e6, wert: 25000, chips: [1e4, 25e3, 5e4, 1e5]},
    alter: {typ: 'regler', name: 'Dein Alter', min: 16, max: 70, step: 1, wert: 35, text: jahreAlt, marken: marken([16, 30, 50, 70])},
    ab: {typ: 'regler', name: 'Rente ab', min: 60, max: 75, step: 1, wert: 67, text: jahreAlt, marken: marken([60, 67, 75])},
    geld: {typ: 'seg', name: 'Wie ist das Geld angelegt?', wert: 'fonds', wahl: [['fonds', 'In Fonds'], ['misch', 'Gemischt'], ['klassisch', 'Sicher']]},
    anteil: {typ: 'regler', name: 'Davon in Fonds', min: 10, max: 90, step: 10, wert: 50, text: prozent, marken: marken([10, 50, 90], v => v + ' %')},
    rendite: RENDITE, kosten: {...KOSTEN, unten: true},
    zins: {typ: 'regler', name: 'Verzinsung im Jahr', min: 0, max: 5, step: .05, wert: 2.6, text: prozent, marken: [[0, '0 %'], [2.6, 'Schnitt'], [5, '5 %']], unten: '2026 im Schnitt 2,62 %. Garantiert sind bei neuen Verträgen höchstens 1 %.'},
    kostenk: {...KOSTEN, wert: 1.1, marken: [[0, '0 %'], [1.1, 'Schnitt'], [4, '4 %']], unten: 'Kosten drückten die Rendite ähnlicher Verträge 2024 im Schnitt um 1,09 Punkte.'},
    heute: {typ: 'regler', name: 'Dein Steuersatz heute', min: 0, max: 45, step: 1, wert: 30, text: prozent, marken: marken([0, 30, 45], v => v + ' %'), unten: `Damit rechnet sich, was du vom Finanzamt zurückbekommst. Absetzen lassen sich 2026 bis zu ${eur0(VS.RUERUP)} im Jahr.`},
    kapital: {typ: 'geld', name: 'Einmalige Einzahlung', max: 5e6, wert: 100000, chips: [5e4, 1e5, 2e5, 3e5]},
    alters: {typ: 'regler', name: 'Dein Alter', min: 55, max: 85, step: 1, wert: 66, text: jahreAlt, marken: marken([55, 66, 75, 85])},
    faktors: {typ: 'regler', name: 'Rente im Monat je 10.000 €', min: 20, max: 80, step: .01, wert: 32, text: eurG, marken: marken([20, 40, 60, 80], euroM), unten: 'Mit 66 Jahren zahlten die Anbieter im Test 31,29 bis 33,45 €.'},
    faktor: {typ: 'regler', name: 'Rente im Monat je 10.000 €', min: 15, max: 45, step: .01, wert: 27, text: eurG, marken: marken([15, 25, 35, 45], euroM), unten: true},
    satz: {typ: 'regler', name: 'Dein Steuersatz in der Rente', min: 0, max: 45, step: 1, wert: 20, text: prozent, marken: marken([0, 20, 45], v => v + ' %'), unten: true},
    zinsr: {typ: 'regler', name: 'Zinsen, während du entnimmst', min: 0, max: 6, step: .1, wert: 3, text: prozent, marken: marken([0, 3, 6], v => v + ' %')},
    etf: ETF,
    nehmen: {typ: 'seg', name: 'Wie willst du dein Geld bekommen?', wert: 'rente', wahl: [['rente', 'Jeden Monat Rente'], ['einmal', 'Alles auf einmal']]},
  },
  oben: ['wie', 'vertrag'], steuerfelder: ['nehmen'],
  schritte: [['Was wird daraus?', ['rate', 'einmal', 'alter', 'ab', 'geld', 'anteil', 'rendite', 'kosten', 'zins', 'kostenk', 'heute']], ['Was bekommst du im Monat?', ['kapital', 'alters', 'faktors', 'faktor', 'satz'], `<p class="avmit"><button type="button" class="pill ghost" id="rv-dazu">In den Rentenrechner übernehmen</button></p>`], ['Oder doch ein ETF-Sparplan?', ['zinsr', 'etf']]],
  stufen: r => r.wie === 'sofort' ? [[false], [true, 'Was bekommst du im Monat?'], [true, 'Oder selbst jeden Monat etwas entnehmen?']] : [[true], [true, 'Was bekommst du im Monat?'], [true, r.wie === 'einmal' ? 'Oder doch ein ETF-Depot?' : 'Oder doch ein ETF-Sparplan?']],
  sicht(r, a) {
    const art = rvArt(r), so = art === 'sofort', f = r.geld !== 'klassisch';
    return {vertrag: r.wie === 'monat', rate: r.wie === 'monat', einmal: r.wie === 'einmal', alter: !so, ab: !so, geld: !so, anteil: !so && r.geld === 'misch', rendite: !so && f, kosten: !so && f && a?.art !== 'etf', zins: !so && r.geld !== 'fonds', kostenk: !so && !f, heute: art === 'ruerup',
      kapital: so, alters: so, faktors: so, faktor: !so, etf: !so && !f, nehmen: art === 'privat'};
  },
  // Eine Rürup-Rente beginnt frühestens mit 62, und die Rente nie vor dem heutigen Alter
  grenzen: r => { const min = Math.max(rvArt(r) === 'ruerup' ? 62 : 60, r.alter + 1); return {ab: {min, marken: marken([min, ...[67, 75].filter(v => v > min + 2)])}}; },
  // Zinsen oder Rente des Angebots selbst verstellt: Dann ist es nicht mehr dieses Angebot
  nach(name, r, a) { if (a && (!rv.passt(a, r) || (name === 'zins' && zins(a) !== null) || (a.rente100 && /^(faktors|alters)$/.test(name)))) r.ang = ''; },
  zurWahl(a, r) { const art = rvArt(r); return art === 'sofort' ? a.art === 'sofort' : a.art !== 'sofort' && zahlt(a, r.wie) && (a.art === 'ruerup') === (art === 'ruerup'); },
  passt: (a, r) => rv.zurWahl(a, r) && (a.art === 'sofort' || legtAn(a, r.geld)),
  nimm(a, r, q = {}) {
    if (a.art === 'sofort') { r.wie = 'sofort'; vorn(rv, r, 'alters', 'faktors'); }
    else {
      r.wie = [q.was, r.wie, 'einmal'].find(w => w !== 'sofort' && zahlt(a, w)) || 'monat';
      r.vertrag = a.art === 'ruerup' ? 'ruerup' : 'privat';
      r.geld = [q.geld, r.geld, ...arten(a), 'fonds'].find(g => GELD.includes(g) && legtAn(a, g));
      vorn(rv, r, 'faktor', ...(a.art === 'etf' ? [] : ['kosten', 'kostenk', 'zins']));
      if (a.rfg) r.faktor = a.rfg;
    }
    rv.frisch(a, r);
  },
  frisch(a, r) { if (a.rente100) Object.assign(r, {alters: 66, faktors: a.rente100 / 10}); else if (zins(a) !== null) r.zins = zins(a); },
  inListe(a) {
    const art = rv.artName(a), z = zins(a);
    return a.art === 'etf' ? ['ETF-Police, Kosten im Jahr', pz(H.eff(a))] : a.rente100 ? ['Sofortrente im Monat für 100.000 €', eur0(a.rente100)] : z !== null ? [`${art}, ${zinsArt(a)} ${a.zins.jahr}`, pz0(z)]
      : ok(a.test?.note) ? [`${art}, Testnote`, gerundet(a.test.note)] : [art, ''];
  },
  wahltext: 'Mit üblichen Kosten rechnen',
  angaben(a, r) {
    const min = r.wie === 'monat' ? [a.min, r.rate, ' im Monat'] : [a.minEinmal, r.wie === 'einmal' ? r.einmal : r.kapital, ''], T = [], f = r.geld !== 'klassisch', feld = f ? 'kosten' : 'kostenk';
    if (min[0] > min[1]) T.push(`${a.art === 'etf' ? 'Diese Police' : 'Diesen Vertrag'} gibt es erst ab ${eur0(min[0])}${min[2]}.`);
    if (a.art === 'etf') T.push(a.rfa ? `Garantiert sind ${eurG(a.rfg)} Rente je 10.000 €, heute wären es ${eurG(a.rfa)}.` : '', `Dazu kommen einmalig ${eur0(a.einmalig || 299)} für den Honorarberater.`);
    else if (a.art === 'sofort') T.push(a.rente100 ? 'Der Betrag gilt für 66-Jährige mit zehn Jahren Rentengarantiezeit.' : 'Wie viel Rente es gibt, nennt der Anbieter hier nicht. Gerechnet wird mit einem üblichen Wert für 66-Jährige.');
    else {
      if (r.geld !== 'fonds') T.push(zins(a) !== null ? 'Die Verzinsung ist nicht garantiert und ändert sich jedes Jahr.' : `Die Verzinsung nennt der Anbieter hier nicht, gerechnet wird mit ${prozent(r.zins)}.`);
      T.push(`Was der Vertrag kostet, nennt der Anbieter hier nicht. Gerechnet wird mit ${prozent(r[feld])} im Jahr${r[feld] === rv.r[feld].wert ? `, dem Schnitt ${f ? 'bei Verträgen mit Fonds' : 'ähnlicher Verträge'}` : ''}.`, a.art === 'ruerup' ? 'Nicht kündbar: Das Geld kommt nur als Rente zurück.' : '');
    }
    return {zahlen: rv.zahlen(a), text: T.filter(Boolean)};
  },
  rechnen(r, a) {
    const x = rvWerte(r, a), {st} = steuern(), F = x.foerder, bis = x.bis > 130 ? 0 : Math.floor(x.bis + 1e-6), wann = Math.ceil(x.zurueck - 1e-6);
    H.hinweis('rv', 'satz', F ? `Beginnt die Rente ${x.jahr}, zählen ${pz0(x.anteil)} davon.` : `Von der Rente zählt nur ein kleiner Teil: mit ${x.alt} sind es ${pz0(x.anteil)}.`);
    H.steuer('rv', x.art === 'privat' && r.nehmen === 'einmal' ? VT.einmal({wert: x.wert, ein: x.ein, jahre: x.t, alter: x.alt, fonds: x.fonds, satz: r.satz}, st)
      : VT.rente({brutto: x.brutto, anteil: x.anteil, satz: r.satz, ab: x.alt, ...(F && {jahr: x.jahr, foerder: F, rate: r.rate, jahre: x.t})}, st));
    if (x.art === 'sofort') {
      zeig('rv', 2, 'Nach Steuern bekommst du', eur0(x.netto), 'Im Monat, solange du lebst', reihe([['Vor Steuern', eur0(x.brutto)], ['Steuern', eur0(x.brutto - x.netto)]]) + hin(`Mit ${wann} hast du so viel zurück, wie du eingezahlt hast.`));
      zeig('rv', 3, 'Entnimmst du dir dasselbe selbst, reicht es ' + (bis ? 'bis' : 'für'), bis ? String(bis) : 'immer', `Bei ${prozent(r.zinsr)} Zinsen im Jahr`, hin(bis ? 'Danach zahlt nur noch die Versicherung. Bis dahin kannst du über den Rest frei verfügen oder ihn vererben.' : 'Dein Geld wird nicht weniger. Du kannst frei darüber verfügen oder es vererben.'));
      H.inflation('rv', null);
      return;
    }
    const L = H.liste('rv').filter(b => b.art === 'etf' && b.rfg).map(b => b.rfg);
    H.hinweis('rv', 'faktor', L.length > 2 ? `Bei ETF-Policen sind ${eurG(Math.min(...L))} bis ${eurG(Math.max(...L))} garantiert.` : 'Das ist der Rentenfaktor. Er steht im Vertrag.');
    H.hinweis('rv', 'kosten', `Die Effektivkosten stehen im Produktblatt. ${r.geld === 'misch' ? 'Für gemischte Verträge gibt es keinen eigenen Schnitt, bei Verträgen mit Fonds sind es 1,9 %.' : 'Im Schnitt sind es 1,9 %.'}`);
    zeig('rv', 1, `Mit ${r.ab} hast du etwa`, eurR(x.wert), `In heutigem Geld ${eurR(real(x.wert, x.t))}`, balken([['Selbst eingezahlt', x.ein, 's2'], ['Gewinn', x.ertrag, 's1']])
      + reihe([['Selbst eingezahlt', eur0(x.ein), 's2'], [x.ertrag < 0 ? 'Verlust' : 'Gewinn', eurR(Math.abs(x.ertrag)), x.ertrag < 0 ? '' : 's1']])
      + (F ? hin(F.zurueck >= 1 ? `Vom Finanzamt bekommst du ${eur0(F.zurueck)} im Jahr zurück. Der Vertrag kostet dich damit nur ${eur0(F.kostet)} im Monat.` : 'Ohne Steuern heute bekommst du vom Finanzamt nichts zurück.') : '')
      + hin(`Die Kosten nehmen dir ${eurR(x.kosten)}. Ohne sie wären es ${eurR(x.ohne)}.`));
    zeig('rv', 2, 'Nach Steuern bekommst du', eur0(x.netto), `Im Monat, solange du lebst. In heutigem Geld ${eur0(real(x.netto, x.t))}`, reihe([['Vor Steuern', eur0(x.brutto)], ['Steuern', eur0(x.brutto - x.netto)]])
      + hin(`Mit ${wann} hast du so viel zurück, wie mit ${r.ab} im Vertrag war.`) + hin(F ? 'Alles auf einmal auszahlen lassen geht nicht: Eine Rürup-Rente gibt es nur jeden Monat.' : `Oder alles auf einmal: ${eurR(x.aus.netto)} nach Steuern.`));
    const etf = r.wie === 'einmal' ? 'ETF-Depot' : 'ETF-Sparplan', mehr = rund(x.depot) >= rund(x.aus.netto);
    // Bei Rürup gibt es keine Auszahlung zum Vergleichen: Hier zählt, wie lange dasselbe Geld im Depot dieselbe Rente zahlt
    if (F) zeig('rv', 3, 'Dieselbe Rente aus einem ETF-Sparplan reicht ' + (bis ? 'bis' : 'für'), bis ? String(bis) : 'immer', `Mit ${eur0(F.kostet)} im Monat, so viel kostet dich Rürup nach dem Steuervorteil`, reihe([[`Im Sparplan mit ${r.ab}`, eurR(x.depot)], ['Daraus im Monat', eur0(x.netto)]])
      + hin(bis ? 'Danach zahlt nur noch die Rürup-Rente. Dafür kommst du an das Geld im Sparplan jederzeit heran und kannst es vererben.' : 'Das Geld geht nie aus. Du kommst jederzeit heran und kannst es vererben.'));
    else zeig('rv', 3, `Ein ${etf} bringt`, eurR(Math.abs(rund(x.depot) - rund(x.aus.netto))) + (mehr ? ' mehr' : ' weniger'), `Mit ${r.ab}, nach Kosten und Steuern`, vergleich([['Rentenversicherung', x.aus.netto, 's2'], [etf, x.depot, 's1']], eurR)
      + hin(bis ? `Nimmst du daraus dieselbe Rente, reicht das Geld bis ${bis}. Danach zahlt nur noch die Versicherung.` : 'Nimmst du daraus dieselbe Rente, geht das Geld nie aus.'));
    H.inflation('rv', {name: F ? 'Rürup-Rente' : 'Rentenversicherung', mit: F ? 'der Rürup-Rente' : 'der Rentenversicherung', wo: 'Im Vertrag', wann: `Mit ${r.ab}`, jahre: x.t, ein: t => x.p.einmal + x.p.rate * Math.round(t * 12), wert: t => x.pfad[Math.round(t * 12)],
      ...(!F && r.nehmen === 'einmal' ? {steuer: () => ({summe: x.aus.steuer})} : {hinweis: F ? 'Was du vom Finanzamt zurückbekommst, ist nicht dabei. Auf die Rente zahlst du später Steuern.' : 'Auf die Rente oder die Auszahlung zahlst du später noch Steuern.'})});
  },
  // Der Knopf „In den Rentenrechner übernehmen“
  dazu: (r, a) => ({art: rvArt(r) === 'ruerup' ? 'ruerup' : 'rv', betrag: Math.round(rvWerte(r, a).brutto)}),
  arten: Object.entries({etf: 'ETF-Policen', fonds: 'Mit Fonds', misch: 'Gemischt', klassisch: 'Klassisch', sofort: 'Sofortrente', ruerup: 'Rürup'}), artPasst, artName: a => RV_ART[a.art] + (a.art === 'ruerup' && a.anlage ? (a.anlage.includes('fonds') ? ' mit Fonds' : ', sicher verzinst') : ''),
  sortieren: [['kosten', 'Niedrigste Kosten'], ['rente', 'Höchste garantierte Rente'], ['note', 'Beste Testnote'], ['name', 'Anbieter (A–Z)']],
  ordnung(wie, r) {
    // Policen, die es für den Beitrag gibt, zuerst: genau nach Kosten, nicht nach „fast gleich teuer“. Sofortrenten stehen am Ende: bei ihnen ist die Rente der Preis
    const G = H.policen(), rang = a => { const i = G.findIndex(x => x.a === a); return i < 0 ? null : i; }, stufe = a => ({etf: 0, sofort: 2})[a.art] ?? 1, m = mass('rente', r);
    return wie === 'kosten' ? reihen((a, b) => nummer(rang(a), rang(b), 1e6), (a, b) => stufe(a) - stufe(b), (a, b) => nummer(b.rente100, a.rente100, 0), (a, b) => nummer(teil(a, 'Kosten'), teil(b, 'Kosten')), nachNote, nachName)
      : wie === 'rente' ? reihen((a, b) => (a.art === 'sofort' ? 1 : 0) - (b.art === 'sofort' ? 1 : 0), nachMass(m), nachName) : reihen(nachNote, nachName);
  },
  spalten(a) {
    if (a.art === 'etf') return [VS.hatKosten(a) ? [pz(H.eff(a)), 'Kosten im Jahr'] : null, a.rfg ? [eurG(a.rfg), 'sicher je 10.000 €'] : null, ab(a.min, 'im Monat')];
    if (a.art === 'sofort') return [a.rente100 ? [eurG(a.rente100), 'im Monat je 100.000 €'] : null, note(a), null];
    return [a.zins ? [pz0(zins(a)), `Zinsen ${a.zins.jahr}`] : garantie(a) ? [garantie(a), 'garantiert'] : null, note(a), a.zahlung === 'einmal' ? ab(a.minEinmal, 'einmalig') : ab(a.min, 'im Monat')];
  },
  zahlen(a) {
    if (a.art === 'etf') return [VS.hatKosten(a) ? [pz(H.eff(a)), 'Kosten im Jahr'] : null, a.rfg ? [eurG(a.rfg), 'sichere Rente je 10.000 €'] : null, ab(a.min, 'im Monat'), a.platz ? ['Platz ' + a.platz, `von ${a.von} bei Finanzfluss`] : null];
    return [a.rente100 ? [eurG(a.rente100), 'im Monat je 100.000 €'] : null, a.zins ? [pz0(zins(a)), `${zinsArt(a)} ${a.zins.jahr}`] : null, note(a), garantie(a) ? [garantie(a), 'der Beiträge garantiert'] : null, ab(a.min, 'im Monat'), ab(a.minEinmal, 'einmalig')];
  },
  fakten(a) {
    const r = S.rv.r, g = garantie(a), e = a.art === 'etf' && VS.hatKosten(a) ? H.eff(a) : null, k = teil(a, 'Kosten'), fonds = arten(a).includes('fonds') && a.art !== 'klassisch', hoch = a.art === 'sofort';
    return {
      art: a.art === 'ruerup' ? 'Rürup-Rente' : hoch ? 'Sofortrente' : 'Rentenversicherung' + ({etf: ' mit ETFs', fonds: ' mit Fonds', misch: ', gemischt', klassisch: ', klassisch'}[a.art]),
      zahl: e !== null ? {v: pz(e), t: 'Kosten im Jahr'} : a.rente100 ? {v: eurG(a.rente100), t: 'im Monat für 100.000 €'} : a.zins ? {v: pz0(zins(a)), t: `${zinsArt(a)} ${a.zins.jahr}`} : ok(a.test?.note) ? {v: gerundet(a.test.note), t: 'Testnote'} : {v: 'im Angebot', t: 'Kosten und Rente'},
      warum: hoch ? 'Was du insgesamt bekommst, hängt davon ab, wie alt du wirst. Der Rechner im Bereich Rentenversicherung zeigt, ab wann sich das lohnt.' : 'Was herauskommt, hängt von Beitrag, Laufzeit und Kosten ab. Das rechnet der Bereich Rentenversicherung für dich aus.',
      warn: [hoch ? 'Stirbst du früh, ist das Geld weg, wenn du keine Rentengarantiezeit vereinbarst.' : a.art === 'ruerup' ? 'Nicht kündbar: Das Geld kommt nur als Rente zurück.' : ''].filter(Boolean),
      fragen: {
        zusage: hoch ? ['Eine Rente bis ans Lebensende', a.rente100 ? `Garantiert sind ${eurG(a.rente100)} im Monat für 100.000 €, mit 66 Jahren und zehn Jahren Garantiezeit.` : 'Die Höhe steht im Angebot und bleibt ein Leben lang.']
          : g ? [`${g} der Beiträge`, `${Array.isArray(a.garantie) ? 'Du wählst, wie viel garantiert ist:' : 'Garantiert sind zum Rentenbeginn'} ${g} der Beiträge. Alles darüber hängt davon ab, wie das Geld angelegt ist.`]
            : a.rfg ? [`${eurG(a.rfg)} Rente je 10.000 €`, `Garantiert ist, wie viel Rente es im Monat je 10.000 € im Vertrag gibt. Wie viel im Vertrag ist, hängt von den Fonds ab.`]
              : fonds ? ['Wenig oder nichts', 'Wie viel am Ende im Vertrag ist, hängt von den Fonds ab.'] : ['Steht im Angebot', 'Garantiert ist eine Mindestrente. Die Zinsen darüber legt der Versicherer jedes Jahr neu fest.'],
        sicher: a.sonder ? ['Sondervermögen, aber Kursrisiko', 'Laut Finanzfluss sind die Fonds geschützt, falls der Versicherer pleitegeht. Vor Kursverlusten schützt das nicht.']
          : ['Anspruch gegen den Versicherer', `Das Geld gehört dem Versicherer, du hast einen Anspruch gegen ihn.${fonds ? ' Vor Kursverlusten schützt das nicht.' : ''}`],
        frei: a.art === 'ruerup' ? ['Nur als Rente', 'Eine Rürup-Rente ist nicht kündbar. An das Geld kommst du erst im Alter, jeden Monat ein Stück.'] : hoch ? ['Gar nicht mehr', 'Das Geld ist eingezahlt und kommt nur noch als Rente zurück.']
          : ['Früher raus kostet meist Geld', 'Kündigst du, bekommst du das Guthaben nach Abzug der Kosten. Gerade in den ersten Jahren ist das oft weniger als eingezahlt.' + (a.bis ? ` In der Rentenzeit kannst du bis ${a.bis} Geld entnehmen.` : '')],
        kosten: e !== null ? [`${pz(e)} im Jahr`, `Gerechnet mit ${eur0(r.rate)} im Monat über ${r.ab - r.alter} Jahre. Dazu kommen einmalig ${eur0(a.einmalig || 299)} für den Honorarberater.`]
          : k ? [`Note ${gerundet(k)} für die Kosten`, `So bewertet die Stiftung Warentest die Kosten (${a.test.heft}). Einen Betrag nennt der Anbieter nicht.`] : hoch ? ['In der Rente schon enthalten', 'Die genannte Rente ist das, was du nach allen Kosten bekommst.'] : ['Nicht veröffentlicht', 'Frag vor dem Abschluss nach den Effektivkosten. Sie sagen, wie viel Rendite im Jahr verloren geht.'],
        steuer: a.art === 'ruerup' ? ['Erst in der Rente', 'Die Beiträge kannst du absetzen. Die Rente zählt später zu deinem Einkommen.'] : ['Nur ein kleiner Teil der Rente', `Bei Rentenbeginn mit 67 zählen ${R.ertragsanteil(67)} % der Rente.${hoch ? '' : ' Lässt du dir alles auf einmal auszahlen, wird der Gewinn versteuert.'}`],
      },
      daten: [['Anlage', rv.artName(a)], ['Testnote', a.test ? testWort(a) : ''], ['Einzahlen', {monat: 'Jeden Monat', einmal: 'Einmalig', beides: 'Jeden Monat oder einmalig'}[a.zahlung]], ['Mindestens', und([a.min ? `${eur0(a.min)} im Monat` : '', a.minEinmal ? `${eur0(a.minEinmal)} einmalig` : ''].filter(Boolean))], ['Abschluss', wo(a)]],
    };
  },
  worte: 'rentenversicherung private rente leibrente zusatzrente lebenslang rentenfaktor sofortrente ruerup rurup ruruprente basisrente etf police nettopolice',
  wissen: [
    ['Klassisch, mit Fonds oder ETF-Police?', P('<b>Klassisch:</b> Der Versicherer legt das Geld sicher an. 2026 gibt es im Schnitt 2,62 % Zinsen, aber nur auf den Teil nach Kosten: von 100 € meist 80 bis 90 €.', '<b>Mit Fonds:</b> Das Geld schwankt mit der Börse. Garantiert ist wenig oder nichts.', '<b>ETF-Police:</b> Auch mit Fonds, aber mit günstigen ETFs und ohne Provision. Dafür zahlst du einmalig ein Honorar.') + quellen('rv', 'fonds', 'etf')],
    ['Was ist der Rentenfaktor?', P('Er sagt, wie viel Rente du im Monat je 10.000 € im Vertrag bekommst. Bei 100.000 € und einem Faktor von 30 sind das 300 €.', 'Entscheidend ist der garantierte Faktor, nicht der heutige. Beim Faktor 30 und Rente ab 67 musst du fast 95 werden, bis das Geld zurück ist.', 'Manche Verträge erlauben, den Faktor später zu senken. Eine solche Klausel der Allianz hat der Bundesgerichtshof im Dezember 2025 für unwirksam erklärt.') + quellen('faktor')],
    ['Was kostet das?', P('Policen mit Fonds kosten bei 30 Jahren Laufzeit im Schnitt 1,9 % im Jahr, jede vierte mehr als 2,35 %. Aus 100 € im Monat werden bei 6 % Rendite dann etwa 70.000 € statt 98.000 €.', 'Ein ETF-Sparplan kostet 0,2 bis 0,3 % im Jahr, eine ETF-Police ohne Provision etwa 0,3 % und das Honorar.', 'Frag immer nach den Effektivkosten. Darin steckt alles.') + quellen('kosten', 'gegen')],
    ['Was ist, wenn du früh stirbst?', P('<b>Vor der Rente:</b> Was deine Familie bekommt, muss im Vertrag stehen.', '<b>In der Rente:</b> Mit einer Rentengarantiezeit von zum Beispiel zehn Jahren zahlt der Versicherer bis dahin an deine Familie weiter. Dafür ist die Rente etwas kleiner. Ohne sie ist das Geld weg.') + quellen('sofort', 'etf')],
    ['Welche Steuern fallen an?', P(`<b>Jeden Monat Rente:</b> Versteuert wird nur ein kleiner Teil. Beginnt sie mit 67, sind es ${R.ertragsanteil(67)} %.`, '<b>Alles auf einmal:</b> Lief der Vertrag mindestens zwölf Jahre und bist du mindestens 62, zählt nur der halbe Gewinn. Sonst fällt Abgeltungsteuer an. Was aus Fonds kommt, ist vorher zu 15 % steuerfrei.', '<b>Rürup:</b> Die Beiträge kannst du absetzen. Dafür zählt später fast die ganze Rente: 84 %, wenn sie 2026 beginnt, ab 2058 alles.', 'Was dir bleibt, zeigt der Steuerrechner unter dem Rechner.') + quellen('steuer', 'ruerup')],
    ['Kannst du kündigen?', P('Ja, aber meist mit Verlust: Du bekommst nur, was nach den Kosten übrig ist. Kurz vor der Rente ist es meist besser, nichts mehr einzuzahlen und den Vertrag liegen zu lassen (beitragsfrei).', 'Eine Rürup-Rente lässt sich nicht kündigen.') + quellen('rv', 'ruerup')],
    ['Für wen ist die Rürup-Rente?', P('Vor allem für Selbstständige, die gut verdienen. 2026 kannst du bis zu 30.826 € im Jahr von der Steuer absetzen, Paare das Doppelte.', 'Der Haken: Kündigen geht nicht, das Geld kommt nur als Rente zurück, frühestens ab 62.') + quellen('ruerup', 'rueruptest', 'ruerupab')],
    ['Wann passt eine Sofortrente?', P('Du zahlst einmal ein und bekommst sofort jeden Monat Geld, solange du lebst. Für 100.000 € zahlten die Anbieter im Test mit 66 Jahren 313 bis 334 € im Monat.', 'Erst mit etwa 93 ist das Geld wieder da. Sie passt nur, wenn du gesund bist und unbedingt eine sichere Rente willst.') + quellen('sofort', 'test')],
  ],
};

/* ====================================================== Lebensversicherung mit Kapital */
const LV_ART = {klassisch: 'Klassisch', fonds: 'Mit Fonds'}, ZWECK = {sparen: 'Sparen', erben: 'Vererben'};
const lvEinmal = r => { const {frei, abgelt} = steuern(), f = r.geld === 'fonds', p = {einmal: r.einmal, jahre: r.jahre, tod: r.tod, abgelt, frei}; return VS.erben(f ? {...p, rendite: r.rendite, kosten: r.kosten} : {...p, rendite: r.etf, kosten: r.etf - r.rendk}); };
function lvMonat(r) {
  const {k, frei, abgelt} = steuern(), t = r.ab - r.alter, f = r.geld === 'fonds', fonds = f ? 1 : 0, s = VS.sparen({rate: r.rate, jahre: t, rendite: f ? r.rendite : r.rendk, k: f ? {eff: r.kosten} : {}});
  return {...s, t, fonds, aus: VS.auszahlung({wert: s.wert, ein: s.ein, jahre: t, alter: r.ab, fonds, satz: r.satz * (1 + k), abgelt, frei}), depot: R.vermoegen({heute: 0, rate: Math.max(0, r.rate - r.risiko), jahre: t, rendite: f ? r.rendite : r.etf, abgelt, frei})};
}
// Einmal anlegen ist hier zum Vererben, jeden Monat zum Sparen
const lvKann = (a, wie) => zahlt(a, wie) && (!a.zweck || a.zweck.includes(wie === 'einmal' ? 'erben' : 'sparen'));
const lv = {
  hash: 'lebensversicherung', name: 'Lebensversicherung', satz: 'Sparen und Schutz in einem, mit Zinsen oder Fonds', titel: 'Was kommt dabei heraus?',
  lead: {rechner: 'Am Ende gibt es Geld für dich, im Todesfall für deine Familie.', angebote: 'Nur noch wenige Versicherer bieten neue Verträge mit Kapital an.'},
  fragen: [
    {id: 'ziel', titel: 'Was willst du erreichen?', art: 'chips', wahl: [['familie', 'Familie absichern'], ['sparen', 'Geld ansparen'], ['erben', 'Geld weitergeben']]},
    {id: 'geld', titel: 'Wie soll dein Geld angelegt sein?', art: 'seg', wahl: [['klassisch', 'Sicher verzinst'], ['fonds', 'In Fonds']], wenn: q => q.ziel !== 'familie'},
    {...WO, wahl: WO.wahl.filter(w => w[0] !== 'online'), wenn: q => q.ziel !== 'familie'},
  ],
  hinweis: 'Keine Beratung. Was die Verträge kosten, nennen die Anbieter hier nicht. Frag nach den Effektivkosten und rechne damit unten nach.',
  statt: q => q.ziel === 'familie' ? `<div class="avfk"><p class="avfh">Dafür reicht eine Risikolebensversicherung</p><ul class="avfw"><li>Sie zahlt nur, wenn du stirbst, und kostet deshalb wenig.</li><li>Sparen kannst du getrennt davon, zum Beispiel mit einem ETF-Sparplan. Das ist meist günstiger als beides in einem Vertrag.</li></ul><div class="avfb"><a class="pill" href="#risikoleben-finder">Passende Risikoleben finden</a></div></div>` : '',
  suche(q, r) {
    const [feld, betrag] = q.ziel === 'sparen' ? ['min', r.rate] : ['minEinmal', r.einmal], B = [[a => `Mindestbetrag (ab ${eur0(a[feld])})`, a => !(a[feld] > betrag)]];
    if (WO_PASST[q.wo]) B.push(WO_PASST[q.wo]);
    B.push([{klassisch: 'sichere Verzinsung', fonds: 'Geld in Fonds'}[q.geld], a => arten(a).includes(q.geld)]);
    return {hart: a => (a.zweck || []).includes(q.ziel), B, ordnung: reihen((a, b) => q.ziel === 'erben' ? nummer(b.todBis, a.todBis, 0) : 0, (a, b) => nummer(a[feld], b[feld]), nachName),
      gruende: (a, zahl) => [a.text, a.todBis && zahl > 1 ? (new RegExp(`\\b${a.todBis}\\s?%`).test(a.text) ? 'Mehr zahlt im Todesfall hier kein passendes Angebot.' : `Im Todesfall gibt es bis zu ${pz0(a.todBis)} des Vertragswerts, mehr zahlt hier kein passendes Angebot.`) : a.tod ? `Im Todesfall: ${a.tod}.` : '', a.gesund ? a.gesund + '.' : '', ortSatz(a, q),
        q.ziel === 'sparen' ? 'Eine Risikolebensversicherung und getrennt sparen ist meist besser: Hier gehen viele Kosten vom Beitrag ab.' : 'Ob es sich lohnt, hängt von den Kosten ab. Ein eigenes Depot vererbst du ohne sie.']};
  },
  r: {
    geld: {typ: 'chips', name: 'Welche Lebensversicherung?', wert: 'klassisch', wahl: [['klassisch', 'Mit Kapital, klassisch'], ['fonds', 'Mit Kapital und Fonds'], ['ohne', 'Ohne Kapital']]},
    wie: {typ: 'chips', name: 'Wofür?', wert: 'monat', wahl: [['monat', 'Jeden Monat sparen'], ['einmal', 'Einmal anlegen und vererben']]},
    rate: {typ: 'regler', name: 'Im Monat', min: 15, max: 500, step: 5, wert: 100, text: eur0, marken: marken([15, 100, 250, 500], euroM)},
    einmal: {typ: 'geld', name: 'Einmalige Einzahlung', max: 5e6, wert: 50000, chips: [2e4, 5e4, 1e5, 2e5]},
    alter: {typ: 'regler', name: 'Dein Alter', min: 16, max: 65, step: 1, wert: 35, text: jahreAlt, marken: marken([16, 30, 50, 65])},
    ab: {typ: 'regler', name: 'Auszahlung mit', min: 60, max: 75, step: 1, wert: 67, text: jahreAlt, marken: marken([60, 67, 75])},
    jahre: {typ: 'regler', name: 'So lange läuft sie noch', min: 0, max: 40, step: 1, wert: 20, text: v => v + (v === 1 ? ' Jahr' : ' Jahre'), marken: marken([0, 10, 20, 40])},
    rendk: {typ: 'regler', name: 'Rendite nach Kosten im Jahr', min: 0, max: 5, step: .05, wert: 2.35, text: prozent, marken: [[0, '0 %'], [2.35, 'Beispiel 2026'], [5, '5 %']], unten: '2,35 % ist eine Musterrechnung für neue Verträge 2026. Garantiert ist weniger.'},
    rendite: RENDITE, kosten: KOSTEN,
    tod: {typ: 'regler', name: 'Im Todesfall gibt es vom Vertragswert', min: 100, max: 110, step: 1, wert: 102, text: prozent, marken: marken([100, 105, 110], v => v + ' %')},
    satz: {typ: 'regler', name: 'Dein Steuersatz bei der Auszahlung', min: 0, max: 45, step: 1, wert: 30, text: prozent, marken: marken([0, 30, 45], v => v + ' %')},
    risiko: {typ: 'regler', name: 'Davon für eine Risikolebensversicherung', min: 0, max: 50, step: 1, wert: 8, text: eur0, marken: marken([0, 25, 50], euroM), unten: `Beispiel: HUK24 verlangt 7,28 € im Monat für 200.000 €, mit 35 Jahren und 20 Jahren Laufzeit.`},
    etf: ETF,
    wer: {typ: 'chips', name: 'Wer bekommt das Geld?', wert: 'ehe', wahl: Object.entries(VT.WER)},
  },
  oben: ['geld', 'wie'], steuerfelder: ['wer'],
  schritte: [['Was kommt am Ende heraus?', ['rate', 'einmal', 'alter', 'ab', 'jahre', 'rendk', 'rendite', 'kosten', 'tod', 'satz'], `<p class="avmit"><button type="button" class="pill ghost" id="lv-dazu">In den Rentenrechner übernehmen</button></p>`], ['Oder Risikoleben und ETF-Sparplan getrennt?', ['risiko', 'etf']]],
  davor: `<section class="card avs" id="lv-ohne" hidden><h3 class="avh">Ohne Kapital: die Risikolebensversicherung</h3><p class="lead2">Sie zahlt nur, wenn du stirbst. Dafür kostet sie wenig. Was du brauchst und was es kostet, rechnet der eigene Bereich aus.</p><p class="avmit"><a class="pill" href="#risikoleben-rechner">Zum Rechner für Risikoleben</a></p></section>`,
  stufen: r => r.geld === 'ohne' ? [[false], [false]] : r.wie === 'einmal' ? [[true, 'Was bekommt deine Familie?'], [false]] : [[true, 'Was kommt am Ende heraus?'], [true]],
  sicht(r) {
    const e = r.wie === 'einmal', f = r.geld === 'fonds', o = r.geld === 'ohne', halb = r.ab - r.alter >= 12 && r.ab >= 62;
    return {wie: !o, rate: !e, einmal: e, alter: !e, ab: !e, jahre: e, rendk: !f, rendite: f, kosten: f, tod: e, satz: !e && halb, risiko: !e, etf: !f, wer: e && !o};
  },
  // Beim Vererben gibt es nur einen Schritt, der Regler für den ETF gehört dann dorthin
  umbau(r) { const E = document.getElementById('lv-etf-box'), ziel = document.querySelector(`#lv-s${r.wie === 'einmal' ? 1 : 2} .avin`); if (E && ziel && E.parentNode !== ziel) ziel.append(E); document.getElementById('lv-ohne').hidden = r.geld !== 'ohne'; document.getElementById('lv-dazu').parentNode.hidden = r.wie === 'einmal'; },
  grenzen: r => { const min = Math.max(60, r.alter + 1); return {ab: {min, marken: marken([min, ...[67, 75].filter(v => v > min + 2)])}}; },
  nach(name, r, a) { if (a && (!lv.passt(a, r) || (name === 'tod' && a.todBis))) r.ang = ''; },
  passt: (a, r) => arten(a).includes(r.geld) && lvKann(a, r.wie),
  nimm(a, r, q = {}) {
    r.wie = [{erben: 'einmal', sparen: 'monat'}[q.ziel], r.wie, 'monat', 'einmal'].find(w => w && lvKann(a, w)) || (a.zahlung === 'einmal' ? 'einmal' : 'monat');
    r.geld = [q.geld, r.geld, ...arten(a)].find(g => arten(a).includes(g));
    vorn(lv, r, 'rendk', 'kosten');
    r.tod = 100;
    lv.frisch(a, r);
  },
  frisch(a, r) { if (a.todBis) r.tod = Math.min(110, Math.max(100, a.todBis)); },
  inListe: a => [lv.artName(a), a.min || a.minEinmal ? 'ab' + NB + eur0(a.min || a.minEinmal) : ''],
  wahltext: 'Mit eigenen Annahmen rechnen',
  angaben(a, r) {
    const e = r.wie === 'einmal', min = e ? a.minEinmal : a.min, f = r.geld === 'fonds', T = [];
    if (min > (e ? r.einmal : r.rate)) T.push(`Diesen Vertrag gibt es erst ab ${eur0(min)}${e ? '' : ' im Monat'}.`);
    T.push(f ? `Was er kostet, nennt der Anbieter hier nicht. Gerechnet wird mit ${prozent(r.kosten)} im Jahr${r.kosten === lv.r.kosten.wert ? ', dem Schnitt bei Verträgen mit Fonds' : ''}.`
      : `Was er nach Kosten bringt, nennt der Anbieter hier nicht. Gerechnet wird mit ${prozent(r.rendk)} im Jahr${r.rendk === lv.r.rendk.wert ? ', einer Musterrechnung für 2026' : ''}.`);
    if (e && !a.todBis) T.push(`Wie viel es im Todesfall über den Vertragswert hinaus gibt, nennt er auch nicht. Gerechnet wird mit ${prozent(r.tod)}.`);
    return {zahlen: lv.zahlen(a), text: T};
  },
  rechnen(r) {
    if (r.geld === 'ohne') { H.steuer('lv', null); H.inflation('lv', null); return; }
    const fonds = r.geld === 'fonds';
    if (r.wie === 'einmal') {
      const v = lvEinmal(r), g = fonds ? v.grenze : r.etf - v.grenze, satz = !r.jahre || !r.einmal ? '' : fonds ? `Gleich viel wäre es erst, wenn die Versicherung höchstens ${gerundet(g)} % im Jahr kostet.` : `Gleich viel wäre es erst, wenn die Versicherung nach Kosten ${gerundet(g)} % im Jahr bringt.`;
      zeig('lv', 1, 'Deine Familie bekommt etwa', eurR(v.police), `Nach ${r.jahre} ${r.jahre === 1 ? 'Jahr' : 'Jahren'}, ohne Einkommensteuer. In heutigem Geld ${eurR(real(v.police, r.jahre))}`, vergleich([['Lebensversicherung', v.police, 's2'], ['ETF-Depot, nach Steuern', v.depot, 's1']], eurR)
        + hin(satz) + hin('Erbschaftsteuer fällt bei beiden gleich an. Ob es so weit kommt, zeigt der Steuerrechner darunter.'));
      H.steuer('lv', r.einmal ? VT.erbe({betrag: v.police, wer: r.wer, depot: v.steuer}) : null);
      const je = (fonds ? r.rendite - r.kosten : r.rendk) / 100;
      H.inflation('lv', {name: 'Lebensversicherung', mit: 'der Lebensversicherung', wo: 'Im Vertrag', wann: `Nach ${r.jahre} Jahren`, jahre: r.jahre, ein: () => r.einmal, wert: t => r.einmal * (1 + je) ** t, hinweis: 'Im Todesfall kommt je nach Vertrag noch etwas dazu.'});
      return;
    }
    const x = lvMonat(r), mehr = rund(x.depot) >= rund(x.aus.netto), rest = Math.max(0, r.rate - r.risiko);
    zeig('lv', 1, `Mit ${r.ab} bekommst du etwa`, eurR(x.aus.netto), `Auf einmal, nach Steuern. In heutigem Geld ${eurR(real(x.aus.netto, x.t))}`, balken([['Selbst eingezahlt', x.ein, 's2'], ['Gewinn', x.ertrag, 's1']])
      + reihe([['Selbst eingezahlt', eur0(x.ein), 's2'], [x.ertrag < 0 ? 'Verlust' : 'Gewinn', eurR(Math.abs(x.ertrag)), x.ertrag < 0 ? '' : 's1'], ['Steuern darauf', eurR(x.aus.steuer)]])
      + hin(x.aus.halb ? 'Nach zwölf Jahren und ab 62 zählt nur der halbe Gewinn.' : 'Vor 62 oder vor zwölf Jahren Laufzeit fällt Abgeltungsteuer auf den ganzen Gewinn an.'));
    H.steuer('lv', VT.einmal({wert: x.wert, ein: x.ein, jahre: x.t, alter: r.ab, fonds: x.fonds, satz: r.satz}, steuern().st));
    zeig('lv', 2, 'Getrennt bringt es', eurR(Math.abs(rund(x.depot) - rund(x.aus.netto))) + (mehr ? ' mehr' : ' weniger'), `Mit ${r.ab}, nach Kosten und Steuern`, vergleich([['Lebensversicherung', x.aus.netto, 's2'], ['ETF-Sparplan', x.depot, 's1']], eurR)
      + hin(`${eur0(Math.min(r.rate, r.risiko))} im Monat gehen in den Schutz für die Familie, ${eur0(rest)} in den Sparplan.`));
    H.inflation('lv', {name: 'Lebensversicherung', mit: 'der Lebensversicherung', wo: 'Im Vertrag', wann: `Mit ${r.ab}`, jahre: x.t, ein: t => r.rate * Math.round(t * 12), wert: t => x.pfad[Math.round(t * 12)], steuer: () => ({summe: x.aus.steuer})});
  },
  dazu: r => ({art: 'lv', betrag: rund(lvMonat(r).aus.netto)}),
  arten: Object.entries(LV_ART), artPasst, artName: a => (a.anlage ? 'Klassisch oder mit Fonds' : LV_ART[a.art]) + (a.zweck ? ', zum ' + und(a.zweck.map(z => ZWECK[z])) : ''),
  sortieren: [['min', 'Kleinster Betrag'], ['tod', 'Höchste Leistung im Todesfall'], ['name', 'Anbieter (A–Z)']],
  ordnung: wie => wie === 'min' ? reihen((a, b) => nummer(a.min ?? a.minEinmal, b.min ?? b.minEinmal), nachName) : reihen((a, b) => nummer(b.todBis, a.todBis, 0), nachName),
  spalten: a => [a.min ? ab(a.min, 'im Monat') : ab(a.minEinmal, 'einmalig'), a.todBis ? [(a.todBis > 102 ? 'bis ' : '') + pz0(a.todBis), 'im Todesfall'] : null, [a.zahlung === 'einmal' ? 'Einmalig' : a.zahlung === 'monat' ? 'Monatlich' : 'Beides', 'Einzahlung']],
  zahlen: a => [a.todBis ? [(a.todBis > 102 ? 'bis ' : '') + pz0(a.todBis), 'im Todesfall'] : null, ab(a.min, 'im Monat'), ab(a.minEinmal, 'einmalig'), a.maxAlter ? ['bis ' + a.maxAlter, 'Jahre beim Abschluss'] : null, [LV_ART[a.art], 'angelegt']],
  fakten(a) {
    const erben = (a.zweck || []).includes('erben'), f = arten(a).includes('fonds');
    return {
      art: 'Lebensversicherung ' + (f && a.anlage ? 'klassisch oder mit Fonds' : f ? 'mit Fonds' : 'klassisch'),
      zahl: a.todBis ? {v: (a.todBis > 102 ? 'bis ' : '') + pz0(a.todBis), t: 'vom Wert im Todesfall'} : a.min ? {v: 'ab ' + eur0(a.min), t: 'im Monat'} : a.minEinmal ? {v: 'ab ' + eur0(a.minEinmal), t: 'einmalig'} : {v: 'im Angebot', t: 'Kosten und Leistung'},
      warum: 'Was herauskommt, hängt von Laufzeit, Kosten und Anlage ab. Das rechnet der Bereich Lebensversicherung für dich aus.',
      warn: ['Verbraucherschützer raten meist, Schutz und Sparen zu trennen.'],
      fragen: {
        zusage: [erben ? 'Geld für deine Familie' : 'Geld am Ende oder im Todesfall', (a.tod ? `Im Todesfall: ${a.tod}. ` : '') + (f ? 'Wie viel im Vertrag ist, hängt auch von den Fonds ab.' : 'Garantiert ist ein Mindestbetrag, er steht im Angebot. Die Zinsen darüber sind nicht sicher.')],
        sicher: ['Anspruch gegen den Versicherer', `Das Geld gehört dem Versicherer, du hast einen Anspruch gegen ihn.${f ? ' Vor Kursverlusten schützt das nicht.' : ''}`],
        frei: ['Früher raus kostet meist Geld', 'Kündigst du, bekommst du das Guthaben nach Abzug der Kosten. Gerade in den ersten Jahren ist das oft weniger als eingezahlt.'],
        kosten: ['Nicht veröffentlicht', 'Frag vor dem Abschluss nach den Effektivkosten. Sie sagen, wie viel Rendite im Jahr verloren geht.'],
        steuer: ['Im Todesfall keine Einkommensteuer', 'Bekommst du das Geld selbst, wird der Gewinn versteuert. Nach zwölf Jahren und ab 62 zählt nur die Hälfte. Erbschaftsteuer kann anfallen.'],
      },
      daten: [['Gedacht zum', und((a.zweck || []).map(z => ZWECK[z]))], ['Einzahlen', {monat: 'Jeden Monat', einmal: 'Einmalig', beides: 'Jeden Monat oder einmalig'}[a.zahlung]], ['Mindestens', und([a.min ? `${eur0(a.min)} im Monat` : '', a.minEinmal ? `${eur0(a.minEinmal)} einmalig` : ''].filter(Boolean))], ['Gesundheit', a.gesund || ''], ['Abschluss', wo(a)]],
    };
  },
  worte: 'lebensversicherung kapitallebensversicherung kapital leben vererben erben generationenplan todesfallschutz fondsgebunden',
  wissen: [
    ['Mit oder ohne Kapital?', P('<b>Ohne Kapital</b> heißt Risikolebensversicherung: Geld gibt es nur, wenn du stirbst. Sie kostet wenig.', '<b>Mit Kapital</b> wird ein Teil deines Beitrags gespart. Am Ende bekommst du das Geld selbst, klassisch mit Zinsen oder aus Fonds.') + quellen('lv', 'klv')],
    ['Warum raten Verbraucherschützer ab?', P('Finanztip hält nur eine der vielen Arten für sinnvoll: die Risikolebensversicherung.', 'Beim Sparen mit Versicherung gehen bis zu 2,5 % aller Beiträge für den Abschluss weg, verteilt auf die ersten fünf Jahre. 2019 brachten die Beiträge im Schnitt nur 0,14 % im Jahr.') + quellen('klv', 'lv')],
    ['Du hast schon einen alten Vertrag?', P('Nicht voreilig kündigen. Verträge von vor 2005 haben oft 3,5 bis 4 % Garantiezins und sind bei der Auszahlung meist steuerfrei.', 'Wird es dir zu teuer, kannst du den Beitrag senken oder aussetzen. Prüfe vorher, ob ein Schutz bei Berufsunfähigkeit daran hängt.') + quellen('klv', 'steuer')],
    ['Lohnt sich das zum Vererben?', P('Im Todesfall kommt das Geld ohne Einkommensteuer an. Bei einem Depot zahlen die Erben beim Verkauf Steuern auf den Gewinn.', 'Dafür kostet die Versicherung jedes Jahr mehr. Der Rechner zeigt, ab welchen Kosten sich das nicht mehr lohnt.', 'Die Freibeträge gelten für beides: 500.000 € für Ehepartner, 400.000 € für jedes Kind, 200.000 € für Enkel, aber nur 20.000 € für Partner ohne Trauschein.') + quellen('erben', 'steuer')],
    ['Wie hoch sind die Zinsen?', P('Neue klassische Verträge bringen 2026 im Schnitt 2,54 % laufende Verzinsung. Nach Kosten bleiben in einer Musterrechnung 2,35 % im Jahr.', 'Garantiert sind höchstens 1 %.') + quellen('zins', 'rv')],
    ['Welche Steuern fallen an?', P('Lief der Vertrag mindestens zwölf Jahre und bist du mindestens 62, zählt nur der halbe Gewinn. Sonst fällt Abgeltungsteuer an. Bei Fonds bleiben vorher 15 % steuerfrei.', 'Stirbst du, zahlt deine Familie keine Einkommensteuer. Erbschaftsteuer kann anfallen.', 'Was übrig bleibt, zeigt der Steuerrechner unter dem Rechner.') + quellen('steuer', 'erben')],
  ],
};

/* ====================================================== Risikolebensversicherung */
const EXTRAS = [/Verlängerung/, /vorab/, /Kinder|Waisen/, /Bau/, /Pflege/, /schwerer Krankheit|Herzinfarkt/, /erhöhen|anpassen|Anlass/];
const extras = a => { const t = [...(a.stufen || []).map(s => s[1]), ...(a.punkte || [])].join(' '); return EXTRAS.filter(x => x.test(t)).length; };
const sterne = a => { const t = a.rating?.map(x => /^(\d) Sterne/.exec(x.note)).find(Boolean); return t ? +t[1] : 0; };
const jeHundert = a => { const L = (a.preise || []).map(p => p.euro / p.summe * 1e5); return L.length ? Math.min(...L) : null; };
const person = p => `${eur0(p.summe)} über ${p.jahre} Jahre, Alter ${p.alter}`;
const zumKredit = a => !!a.summe?.some(s => s !== 'gleich');
const rlvWerte = r => { const fam = r.wofuer !== 'kredit', kr = r.wofuer !== 'familie'; return {fam, kr, ...VS.risiko({alter: r.alter, brutto: fam ? r.brutto : 0, faktor: r.faktor, schulden: kr ? r.schulden : 0, vorhanden: r.vorhanden, kind: fam && r.kind === 'ja' ? r.kindalter : null, kredit: kr ? r.kredit : 0})}; };
// Das Preisbeispiel, das dem Bedarf v am nächsten kommt: vom gewählten Angebot, sonst von allen. Eigener Beitrag geht vor
const rlvNah = (r, a, v = rlvWerte(r)) => v.summe ? VS.beispiele(a?.preise ? [a] : H.liste('rlv'), {alter: r.alter, summe: v.summe, jahre: v.jahre})[0] : undefined;
const rlvBeitrag = (r, a) => r.beitrag || rlvNah(r, a)?.p.euro || 0;
const paar = r => /^(ehe|partner)$/.test(r.wer);
const rlv = {
  hash: 'risikoleben', name: 'Risikolebensversicherung', satz: 'Geld für deine Familie, wenn du stirbst', titel: 'Wie viel Schutz brauchst du?',
  lead: {rechner: 'So viel Geld braucht deine Familie, wenn du nicht mehr da bist.', angebote: 'Mit Preisbeispielen der Anbieter, jeweils für andere Personen.'},
  fragen: [
    {id: 'wen', titel: 'Wen oder was willst du absichern?', art: 'chips', wahl: [['familie', 'Meine Familie'], ['kredit', 'Einen Kredit'], ['partner', 'Partner ohne Trauschein']]},
    {id: 'rauch', titel: 'Rauchst du?', art: 'seg', privat: true, wahl: [['nein', 'Nein'], ['ja', 'Ja']]},
    WO,
    {id: 'prio', titel: 'Was ist dir wichtiger?', art: 'seg', wahl: [['preis', 'Niedriger Preis'], ['extras', 'Mehr Extras']]},
  ],
  hinweis: 'Keine Beratung. Dein Preis hängt von Alter, Gesundheit, Beruf und Hobbys ab. Hol dir immer zwei oder drei Angebote.',
  suche(q) {
    const B = [];
    if (WO_PASST[q.wo]) B.push(WO_PASST[q.wo]);
    if (q.wen === 'kredit') B.push(['Summe, die mit dem Kredit sinkt', zumKredit]);
    const preis = [(a, b) => (b.empf ? 1 : 0) - (a.empf ? 1 : 0), (a, b) => sterne(b) - sterne(a), (a, b) => nummer(jeHundert(a), jeHundert(b)), (a, b) => nummer(a.ab, b.ab), nachName];
    return {hart: () => true, B, ordnung: reihen(...(q.prio === 'extras' ? [(a, b) => extras(b) - extras(a)] : []), ...preis),
      gruende(a) {
        const p = [...(a.preise || [])].filter(x => !x.art).sort((x, y) => x.euro / x.summe - y.euro / y.summe)[0], mehr = (a.stufen || []).slice(1), W = [];
        if (q.prio === 'extras' && mehr.length) W.push(...mehr.slice(0, 2).map(([n, t]) => `${n}: ${t}.`)); else W.push(a.text);
        if (a.empf && W[0] !== a.text) W.push(`${a.empf[0].wer} empfiehlt den Tarif ${a.empf[0].was.replace(/^Empfehlung für /, '')} (${a.empf[0].wann}).`);
        if (sterne(a)) W.push(`Im LV-Rating von Morgen & Morgen hat sie ${sterne(a)} von 5 Sternen.`);
        if (q.prio === 'preis' && a.empf && q.wen !== 'kredit') { const b = H.liste('rlv').find(x => x !== a && x.empf); if (b) W.push(`Vergleiche auch ${b.anbieter}: Mal ist die eine günstiger, mal die andere.`); }
        if (q.prio === 'preis' && !a.empf && p) W.push(`Beispiel des Anbieters: ${eurG(p.euro)} im Monat für ${person(p)}.`);
        if (q.wen === 'kredit') W.push(zumKredit(a) ? 'Die Summe kann mit der Restschuld vom Kredit sinken.' : '');
        W.push(ortSatz(a, q));
        if (q.wen === 'partner') W.push('Schließt die Verträge über Kreuz ab: Jeder versichert das Leben des anderen. Dann fällt keine Erbschaftsteuer an.');
        if (q.rauch === 'ja') W.push('Mit Rauchen wird es deutlich teurer. Nach zwölf Monaten ohne kannst du den Tarif für Nichtraucher beantragen, manche Versicherer lassen sich darauf ein.');
        return W;
      }};
  },
  r: {
    wofuer: {typ: 'chips', name: 'Was willst du absichern?', wert: 'familie', wahl: [['familie', 'Meine Familie'], ['kredit', 'Einen Kredit'], ['beides', 'Beides']]},
    alter: {typ: 'regler', name: 'Dein Alter', min: 18, max: 70, step: 1, wert: 35, text: jahreAlt, marken: marken([18, 35, 50, 70])},
    brutto: {typ: 'geld', name: 'Bruttogehalt im Jahr', max: 1e7, wert: 45000, chips: [3e4, 45e3, 6e4, 9e4]},
    faktor: {typ: 'regler', name: 'Wie viele Jahresgehälter?', min: 3, max: 5, step: .5, wert: 4, text: v => nf(1, 0).format(v), marken: marken([3, 4, 5]), unten: 'Finanztip rät zum Drei- bis Fünffachen.'},
    kind: {typ: 'seg', name: 'Hast du Kinder?', wert: 'ja', wahl: [['ja', 'Ja'], ['nein', 'Nein']]},
    kindalter: {typ: 'regler', name: 'Alter des jüngsten Kindes', min: 0, max: 24, step: 1, wert: 3, text: v => v + (v === 1 ? ' Jahr' : ' Jahre'), marken: marken([0, 6, 12, 18, 24])},
    schulden: {typ: 'geld', name: 'So viel ist vom Kredit noch offen', max: 1e7, wert: 150000, chips: [1e5, 2e5, 3e5, 4e5]},
    kredit: {typ: 'regler', name: 'Abbezahlt in', min: 1, max: 35, step: 1, wert: 20, text: v => v + (v === 1 ? ' Jahr' : ' Jahren'), marken: marken([1, 10, 20, 35])},
    vorhanden: {typ: 'geld', name: 'Schon vorhanden (Erspartes, andere Verträge)', max: 1e7, wert: 0, chips: [0, 2e4, 5e4, 1e5]},
    monat: {typ: 'regler', name: 'Bedarf der Familie im Monat', min: 500, max: 4000, step: 50, wert: 1500, text: eur0, marken: marken([500, 1500, 2500, 4000], euroM)},
    beitrag: {typ: 'regler', name: 'Beitrag im Monat', min: 0, max: 150, step: .01, wert: 0, text: v => v ? eurG(v) : 'offen', marken: marken([0, 50, 100, 150], euroM), unten: true, frei: true},
    wer: {typ: 'chips', name: 'Wer bekommt das Geld?', wert: 'ehe', wahl: Object.entries(VT.WER)},
    kreuz: {typ: 'seg', name: 'Verträge über Kreuz?', wert: 'nein', wahl: [['nein', 'Nein'], ['ja', 'Ja']], unten: 'Dann versichert jeder das Leben des anderen.'},
  },
  oben: ['wofuer'], steuerfelder: ['wer', 'kreuz'],
  schritte: [['Wie viel und wie lange?', ['alter', 'brutto', 'faktor', 'kind', 'kindalter', 'schulden', 'kredit', 'vorhanden', 'monat']], ['Was kostet das?', ['beitrag'], '',
    `<div class="vsbsp"><p class="bshint" id="rlv-kosten"></p><ul class="rthebel" id="rlv-beispiele"></ul></div>`]],
  stufen: () => [[true], [true]],
  sicht(r) { const fam = r.wofuer !== 'kredit', kr = r.wofuer !== 'familie'; return {brutto: fam, faktor: fam, kind: fam, kindalter: fam && r.kind === 'ja', schulden: kr, kredit: kr, monat: fam, kreuz: paar(r)}; },
  wert: (name, r, a) => name === 'beitrag' ? rlvBeitrag(r, a) : r[name],  // solange niemand daran dreht, steht dort das nächste Beispiel
  nimm(a, r, q = {}) {
    if (q.wen === 'kredit') r.wofuer = 'kredit'; else if (q.wen && r.wofuer === 'kredit') r.wofuer = 'familie';
    if (q.wen === 'partner') r.wer = 'partner';
    r.beitrag = 0;
  },
  inListe(a) { const p = a.preise?.[0]; return p ? [`Beispiel im Monat, ${eur0(p.summe)} mit ${p.alter}`, eurG(p.euro)] : a.ab ? ['Kleinster Beitrag im Monat', 'ab' + NB + eurG(a.ab)] : ['Preis nur im Angebot', '']; },
  wahltext: 'Mit dem nächstliegenden Beispiel rechnen',
  angaben(a, r) {
    const p = a.preise && rlvNah(r, a)?.p;
    return {zahlen: rlv.zahlen(a), text: [p ? `Beispiel des Anbieters, das dir am nächsten kommt: ${eurG(p.euro)} im Monat für ${person(p)}.` : a.preise ? '' : `Ein Preisbeispiel nennt der Anbieter hier nicht.${r.beitrag ? '' : ' Gerechnet wird mit dem eines anderen, das dir am nächsten kommt.'}`,
      r.beitrag ? 'Gerechnet wird mit deinem Beitrag.' : 'Deinen Preis gibt es erst im Angebot. Trag ihn bei „Was kostet das?“ ein.'].filter(Boolean)};
  },
  rechnen(r, a) {
    const v = rlvWerte(r), rest = Math.max(0, v.summe - (v.kr ? r.schulden : 0)), jahre = rest / r.monat / 12, L = H.liste('rlv');
    zeig('rlv', 1, 'So viel Schutz passt', eur0(v.summe), v.summe && v.jahre ? `Für ${v.jahre} ${v.jahre === 1 ? 'Jahr' : 'Jahre'}, bis du ${v.bis} bist` : v.summe ? 'Wie lange, entscheidest du' : 'Was da ist, reicht schon',
      reihe([v.fam ? [`${nf(1, 0).format(r.faktor)} Jahresgehälter`, eur0(r.brutto * r.faktor)] : null, v.kr ? ['Offener Kredit', eur0(r.schulden)] : null, r.vorhanden ? ['Schon vorhanden', '−' + eur0(r.vorhanden)] : null])
      + (v.fam && v.summe ? hin(`Mit ${eur0(r.monat)} im Monat reicht das ${jahre < 10 ? nf(1, 0).format(jahre) : nf(0).format(jahre)} Jahre, ohne Zinsen gerechnet.`) : '')
      + hin(v.fam && r.kind === 'ja' ? 'Gerechnet, bis das jüngste Kind 25 ist' + (v.kr ? ' und der Kredit abbezahlt.' : '.') : v.kr ? 'Der Schutz läuft, bis der Kredit abbezahlt ist.' : 'Ohne Kinder und Kredit zum Beispiel so lange, bis ihr beide in Rente seid.'));
    const B = v.summe ? VS.beispiele(L, {alter: r.alter, summe: v.summe, jahre: v.jahre}).slice(0, 3) : [], F = v.summe && v.kr ? VS.beispiele(L, {alter: r.alter, summe: v.summe, jahre: v.jahre, art: 'fallend'}).slice(0, 1) : [];
    H.text('rlv-kosten', !v.summe ? '' : !B.length ? 'Preisbeispiele werden geladen …' : 'Veröffentlichte Beispiele, die dir am nächsten kommen. Dein Preis hängt von Gesundheit, Rauchen, Beruf und Hobbys ab.' + (v.kr ? ' Für den Kredit reicht eine fallende Summe: Sie sinkt mit dem, was noch offen ist.' : ''));
    document.getElementById('rlv-beispiele').innerHTML = [...B, ...F].map(({a, p}) => `<li><b>${esc(a.anbieter)}${p.tarif && p.tarif !== a.name ? ' ' + esc(p.art ? 'mit fallender Summe' : p.tarif) : ''}</b><strong>${eurG(p.euro)}</strong><p>im Monat für ${person(p)}</p></li>`).join('');
    const b = v.summe ? rlvBeitrag(r, a) : 0, nah = r.beitrag ? null : rlvNah(r, a, v);
    H.hinweis('rlv', 'beitrag', !v.summe ? '' : r.beitrag ? 'Von dir eingestellt.' : nah ? `Beispiel von ${nah.a.anbieter} für ${person(nah.p)}. Stell hier den Beitrag aus deinem Angebot ein.` : '');
    if (!b) zeig('rlv', 2, 'Zusammen kostet das', v.summe ? 'offen' : 'nichts', v.summe ? 'Noch ohne Beitrag' : 'Du brauchst nach deinen Angaben keinen Schutz', '');
    else zeig('rlv', 2, v.jahre ? 'Zusammen kostet das etwa' : 'Im Jahr kostet das etwa', v.jahre ? eurR(b * 12 * v.jahre) : eur0(b * 12), v.jahre ? `Über ${v.jahre} ${v.jahre === 1 ? 'Jahr' : 'Jahre'}, wenn der Beitrag gleich bleibt` : 'Wie lange, entscheidest du',
      reihe([['Im Monat', eurG(b)], ['Im Jahr', eur0(b * 12)], ['Schutz', eur0(v.summe)]]) + hin('Gespart wird dabei nichts: Lebst du am Ende noch, gibt es kein Geld zurück.'));
    H.steuer('rlv', v.summe ? VT.erbe({betrag: v.summe, wer: r.wer, kreuz: paar(r) ? r.kreuz === 'ja' : undefined}) : null);
  },
  arten: [], artName: () => 'Risikoleben',
  sortieren: [['empf', 'Empfohlene zuerst'], ['preis', 'Günstigstes Beispiel'], ['name', 'Anbieter (A–Z)']],
  ordnung: wie => wie === 'preis' ? reihen((a, b) => nummer(jeHundert(a), jeHundert(b)), (a, b) => nummer(a.ab, b.ab), nachName) : reihen((a, b) => (b.empf ? 1 : 0) - (a.empf ? 1 : 0), (a, b) => sterne(b) - sterne(a), (a, b) => (b.preise ? 1 : 0) - (a.preise ? 1 : 0), nachName),
  spalten(a) { const p = a.preise?.[0]; return [p ? [eurG(p.euro), 'im Monat'] : a.ab ? ['ab ' + eurG(a.ab), 'im Monat'] : null, p ? [eur0(p.summe), `mit ${p.alter}, für ${p.jahre} Jahre`] : null, sterne(a) ? [sterne(a) + ' Sterne', 'im LV-Rating'] : null]; },
  zahlen(a) { const p = a.preise?.[0]; return [p ? [eurG(p.euro), 'Beispiel im Monat'] : a.ab ? ['ab ' + eurG(a.ab), 'im Monat'] : null, p ? [eur0(p.summe), `mit ${p.alter}, für ${p.jahre} Jahre`] : null, sterne(a) ? [sterne(a) + ' Sterne', 'bei Morgen & Morgen'] : null, a.stufen ? [String(a.stufen.length), 'Stufen zur Wahl'] : null]; },
  fakten(a) {
    const p = a.preise?.[0];
    return {
      art: 'Risikolebensversicherung', zahl: p ? {v: eurG(p.euro), t: 'im Monat, Beispiel'} : a.ab ? {v: 'ab ' + eurG(a.ab), t: 'im Monat'} : {v: 'im Angebot', t: 'Preis'},
      warum: 'Hier wird nichts gespart: Geld gibt es nur im Todesfall. Deshalb gibt es keinen Ertrag zum Vergleichen.', warn: [],
      fragen: {
        zusage: ['Die vereinbarte Summe im Todesfall', 'Stirbst du in der Laufzeit, bekommt deine Familie das Geld. Sonst gibt es nichts zurück.'],
        sicher: ['Anspruch gegen den Versicherer', 'Deine Familie hat Anspruch auf die Summe, solange du die Beiträge zahlst und alle Fragen richtig beantwortet hast.'],
        frei: ['Es gibt kein Guthaben', 'Kündigst du, endet der Schutz. Geld gibt es dann nicht zurück.'],
        kosten: p ? [`${eurG(p.euro)} im Monat`, `Beispiel des Anbieters für ${person(p)}. Dein Preis hängt von Alter, Gesundheit und Beruf ab.`] : ['Hängt von dir ab', 'Alter, Gesundheit, Rauchen und Beruf bestimmen den Preis.' + (a.ab ? ` Los geht es ab ${eurG(a.ab)} im Monat.` : '')],
        steuer: ['Keine Einkommensteuer', 'Die Auszahlung ist frei von Einkommensteuer. Erbschaftsteuer kann anfallen.'],
      },
      daten: [['Stufen', (a.stufen || []).map(s => s[0]).join(', ')], ['Summe', und((a.summe || []).map(s => ({gleich: 'gleichbleibend', fallend: 'gleichmäßig fallend', kredit: 'mit der Restschuld fallend'}[s])))], ['Bewertung', (a.rating || []).map(x => `${x.note}, ${x.wer}`).join(', ')], ['Abschluss', wo(a)]],
    };
  },
  worte: 'risikolebensversicherung risikoleben lebensversicherung ohne kapital todesfall todesfallversicherung hinterbliebene familie absichern kreditabsicherung restschuldversicherung',
  wissen: [
    ['Wie hoch und wie lange?', P('Das Drei- bis Fünffache deines Bruttojahresgehalts, dazu offene Kredite.', 'Der Schutz sollte laufen, bis die Kinder auf eigenen Beinen stehen und der Kredit abbezahlt ist. Spätestens mit 75 endet er.') + quellen('rlv')],
    ['Gleichbleibend oder fallend?', P('Für die Familie bleibt die Summe am besten über die ganze Laufzeit gleich.', 'Für einen Kredit reicht eine Summe, die mit der Restschuld sinkt. Die Restschuldversicherung der Bank ist laut Finanztip verhältnismäßig teuer.') + quellen('rlv')],
    ['Fallen Steuern an?', P('Einkommensteuer nicht. Erbschaftsteuer nur auf das, was über dem Freibetrag liegt: 500.000 € für Ehepartner, 400.000 € für jedes Kind, 200.000 € für Enkel.', 'Partner ohne Trauschein haben nur 20.000 € frei und zahlen auf den Rest 30 %. Wie viel ankommt, zeigt der Steuerrechner unter dem Rechner.') + quellen('erben', 'rlv')],
    ['Paare: Verträge über Kreuz', P('Jeder schließt einen Vertrag auf das Leben des anderen ab. Stirbt einer, bekommt der andere Geld aus dem eigenen Vertrag und erbt es nicht. Erbschaftsteuer fällt dann nicht an.', 'Wichtig ist das vor allem ohne Trauschein. Nach einer Trennung lassen sich die Verträge ändern, wenn beide zustimmen.') + quellen('rlv')],
    ['Rauchen und Krankheiten', P('Rauchen macht den Beitrag deutlich teurer. Manche Versicherer zählen dich nach zwölf Monaten ohne Zigarette als Nichtraucher, andere erst nach zehn Jahren.', 'Beantworte alle Fragen ehrlich und melde dich, wenn du wieder rauchst. Sonst kann die Versicherung im Todesfall kürzen. Mit Vorerkrankungen hilft eine anonyme Anfrage über einen Makler.') + quellen('rlv')],
    ['Brauchst du die teureren Stufen?', P('Meist nicht. Finanztip hält den Basistarif eines günstigen Anbieters für völlig ausreichend.', 'Achte auf den Bruttobeitrag: So viel darf der Versicherer höchstens verlangen. Der Nettobeitrag, den du heute zahlst, kann steigen.') + quellen('rlv')],
    ['Warum sind die Preise so verschieden?', P('Jeder Versicherer schätzt das Risiko anders. Beispiel von Finanztip: Mit 40 Jahren, für 300.000 € über 20 Jahre, kostet derselbe Schutz zwischen 232 und 537 € im Jahr.', 'Vergleichen lohnt sich also.') + quellen('preise')],
    ['Zahlt sie immer?', P('Stirbst du in der Laufzeit, bekommt deine Familie die vereinbarte Summe. Suizid ist erst nach drei Jahren mitversichert.', 'Die Versicherung kann aber kürzen, wenn du etwas verschwiegen hast, zum Beispiel, dass du wieder rauchst.') + quellen('rlv')],
  ],
};

/* ====================================================== Berufsunfähigkeit */
const praxis = a => a.rating?.find(x => /Leistungspraxis/.test(x.was))?.note || '';
const praxisRang = a => ({'FFF+': 0, FFF: 1})[praxis(a)] ?? null;
const guteNote = a => a.test?.note ?? (a.test?.wort === 'sehr gut' ? 1.5 : null);
const buTeile = r => { const kinder = r.kinder === 'ja' ? 1 : 0, netto = R.nettoHeute(r.brutto, {heute: heute(), kinder}); return {netto, st: VS.staat({heute: heute(), alter: r.alter, brutto: r.brutto, beginn: r.beginn, kinder}), rente: r.rente || Math.min(4000, Math.max(500, Math.floor(VS.buBedarf({netto, brutto: r.brutto}) / 50) * 50))}; };
// Durchschnitt für Beruf, Alter und Rente, über 45 gibt es keinen (0). Der eigene Beitrag geht vor
const buBeitrag = (r, rente = buTeile(r).rente) => r.beitrag || Math.round(VS.buBeitrag(r.beruf, r.alter, rente) || 0);
const bu = {
  hash: 'berufsunfaehigkeit', name: 'Berufsunfähigkeit', satz: 'Eine Rente, wenn du nicht mehr arbeiten kannst', titel: 'Wie viel Rente brauchst du?',
  lead: {rechner: 'Was der Staat zahlt, was dir fehlt und was der Schutz etwa kostet.', angebote: 'Mit Testnoten und Bewertungen, wie zuverlässig der Versicherer zahlt.'},
  fragen: [
    {id: 'beruf', titel: 'Was machst du beruflich?', art: 'chips', wahl: [['buero', 'Büro'], ['koerper', 'Körperliche Arbeit'], ['pflege', 'Pflege, Klinik, Praxis'], ['jung', 'Schule oder Ausbildung']]},
    {id: 'krank', titel: 'Hast oder hattest du ernste Beschwerden?', art: 'seg', privat: true, wahl: [['nein', 'Nein'], ['ja', 'Ja']]},
    WO,
    {id: 'prio', titel: 'Was ist dir am wichtigsten?', art: 'chips', wahl: [['note', 'Gute Bedingungen'], ['zahlt', 'Zahlt zuverlässig']]},
  ],
  hinweis: 'Keine Beratung. Der Preis hängt von Beruf, Alter und Gesundheit ab. Finanztip rät, einen Makler vergleichen zu lassen.',
  suche(q) {
    const m = q.prio === 'note' ? guteNote : praxisRang, B = [[{note: 'die Testnote', zahlt: 'die Zahlungspraxis'}[q.prio], a => m(a) !== null, 'wert']];
    if (q.beruf === 'jung') B.push(['Ob es den Tarif schon für Schüler oder Azubis gibt, frag vorher nach.', a => a.jung === true, 'satz']);
    if (WO_PASST[q.wo]) B.push(WO_PASST[q.wo]);
    return {hart: a => a.id !== 'bu-aerzte' || q.beruf === 'pflege', B, ordnung: reihen((a, b) => nummer(m(a), m(b)), (a, b) => nummer(guteNote(a), guteNote(b)), (a, b) => nummer(praxisRang(a), praxisRang(b)), nachName),
      gruende(a) {
        const p = a.preise?.find(x => x.alter === 30) || a.preise?.[0], W = [a.text];
        if (a.test && q.prio === 'note') W.push(testWort(a) + '.');
        if (praxis(a)) W.push(`Franke und Bornberg gibt ihr ${praxis(a)} dafür, wie sie im Ernstfall zahlt.`); else if (a.test && q.prio !== 'note') W.push(testWort(a) + '.');
        if (q.beruf === 'jung') W.push(a.jung && a.ab ? `Für Schüler gibt es sie ab ${eurG(a.ab)} im Monat. Früh anfangen lohnt sich: Jung und gesund ist der Beitrag niedrig.` : 'Früh anfangen lohnt sich: Jung und gesund ist der Beitrag niedrig.');
        else if (p) W.push(`Beispiel: ${eurG(p.euro)} im Monat für ${eur0(p.rente)} Rente, ${p.beruf}, ${p.alter} Jahre alt.`);
        W.push(ortSatz(a, q));
        if (q.krank === 'ja') W.push('Stell zuerst eine anonyme Risikovoranfrage über einen Makler. Eine Ablehnung können sonst auch andere Versicherer sehen.');
        if (q.beruf === 'koerper') W.push('Körperliche Berufe zahlen viel mehr. Ist sie zu teuer, kann eine Grundfähigkeitsversicherung helfen, sie schützt aber weniger.');
        if (q.beruf === 'pflege') W.push('Für Klinik und Pflege gibt es eigene Tarife, zum Beispiel KlinikRente von Swiss Life. Vergleiche beide.');
        return W;
      }};
  },
  r: {
    beruf: {typ: 'wahl', name: 'Dein Beruf oder was ihm am nächsten kommt', wert: 'handel', wahl: VS.BERUFE.map(b => [b[0], b[1]])},
    brutto: {typ: 'geld', name: 'Bruttogehalt im Jahr', max: 1e7, wert: 45000, chips: [3e4, 45e3, 6e4, 9e4]},
    alter: {typ: 'regler', name: 'Dein Alter', min: 15, max: 60, step: 1, wert: 30, text: jahreAlt, marken: marken([15, 30, 45, 60])},
    kinder: {typ: 'seg', name: 'Hast du Kinder?', wert: 'nein', wahl: [['nein', 'Nein'], ['ja', 'Ja']]},
    beginn: {typ: 'regler', name: 'Angefangen zu arbeiten mit', min: 14, max: 40, step: 1, wert: 20, text: jahreAlt, marken: marken([14, 20, 30, 40])},
    rente: {typ: 'regler', name: 'So viel BU-Rente im Monat', min: 500, max: 4000, step: 50, wert: 0, text: eur0, marken: marken([500, 1500, 2500, 4000], euroM), unten: true, frei: true},
    beitrag: {typ: 'regler', name: 'Beitrag im Monat', min: 0, max: 1000, step: 1, wert: 0, text: v => v ? eur0(v) : 'offen', marken: marken([0, 250, 500, 1000], euroM), unten: true, frei: true},
    fall: {typ: 'regler', name: 'Berufsunfähig mit', min: 15, max: 66, step: 1, wert: 45, text: jahreAlt, marken: marken([15, 30, 45, 66])},
    mitstaat: {typ: 'seg', name: 'Bekommst du auch die volle Rente vom Staat?', wert: 'nein', wahl: [['nein', 'Nein'], ['ja', 'Ja']]},
  },
  oben: ['beruf'], steuerfelder: ['fall', 'mitstaat'],
  schritte: [['Was fehlt dir ohne Arbeit?', ['brutto', 'alter', 'kinder', 'beginn']], ['Was kostet der Schutz?', ['rente', 'beitrag']]],
  stufen: () => [[true], [true]],
  sicht: () => ({}),
  // Angefangen hat man spätestens heute, berufsunfähig wird man frühestens heute
  grenzen: r => { const max = Math.max(15, Math.min(40, r.alter)), min = r.alter; return {beginn: {max, marken: marken([14, ...[20, 30, 40].filter(v => v < max - 2), max])}, fall: {min, marken: marken([min, ...[30, 45].filter(v => v > min + 5), 66])}}; },
  wert: (name, r) => name === 'rente' ? buTeile(r).rente : name === 'beitrag' ? buBeitrag(r) : r[name],  // solange niemand daran dreht, rechnen die Regler selbst
  nimm(a, r) { r.beitrag = 0; },
  inListe: a => ok(a.test?.note) ? [`Testnote in ${a.test.heft}`, gerundet(a.test.note)] : praxis(a) ? ['Wie sie im Ernstfall zahlt', praxis(a)] : sterne(a) ? ['BU-Rating von Morgen & Morgen', sterne(a) + ' Sterne'] : a.test?.wort ? [`Im Test in ${a.test.heft}`, a.test.wort] : [wo(a), ''],
  wahltext: 'Mit dem Durchschnitt rechnen',
  angaben(a, r) {
    const p = [...(a.preise || [])].sort((x, y) => Math.abs(x.alter - r.alter) - Math.abs(y.alter - r.alter))[0];
    return {zahlen: bu.zahlen(a), text: [p ? `Beispiel des Anbieters: ${eurG(p.euro)} im Monat für ${eur0(p.rente)} Rente bis ${p.bis}, ${p.beruf}, ${p.alter} Jahre alt.` : a.ab ? `Der Anbieter nennt nur seinen kleinsten Preis${a.jung ? ' für Schüler' : ''}: ab ${eurG(a.ab)} im Monat.` : 'Einen Preis nennt der Anbieter hier nicht.',
      r.beitrag ? 'Gerechnet wird mit deinem Beitrag.' : buBeitrag(r) ? 'Gerechnet wird mit dem Durchschnitt für deinen Beruf. Den Beitrag aus deinem Angebot stellst du bei „Was kostet der Schutz?“ ein.' : 'Über 45 gibt es keinen Durchschnitt. Stell den Beitrag aus deinem Angebot bei „Was kostet der Schutz?“ ein.']};
  },
  rechnen(r) {
    const {netto, st, rente} = buTeile(r), b = buBeitrag(r, rente), eigen = !!r.beitrag, jahre = 67 - r.alter, fehlt = Math.round(netto) - Math.round(st.netto), name = VS.BERUFE.find(x => x[0] === r.beruf)[1];
    zeig('bu', 1, 'Im Monat fehlen dir', eur0(fehlt), st.warte ? 'Vom Staat gibt es noch nichts' : 'Selbst mit der vollen Rente vom Staat', vergleich([['Dein Netto heute', netto, 's1'], ...(st.warte ? [] : [['Volle Rente vom Staat', st.netto, 's2'], ['Halbe Rente vom Staat', st.netto / 2, 's3']])])
      + hin(st.warte ? 'Die Erwerbsminderungsrente gibt es meist erst nach fünf Beitragsjahren.' : 'Die volle Rente gibt es nur, wenn du in keinem Beruf mehr drei Stunden am Tag arbeiten kannst. Schaffst du drei bis sechs Stunden, ist es die halbe.'));
    H.hinweis('bu', 'rente', r.rente ? 'Empfohlen sind rund 80 % vom Netto.' : 'Vorgeschlagen sind rund 80 % von deinem Netto.');
    H.hinweis('bu', 'beitrag', eigen ? 'Von dir eingestellt.' : b ? 'Durchschnitt für deinen Beruf. Stell hier den Beitrag aus deinem Angebot ein.' : 'Stell hier den Beitrag aus deinem Angebot ein.');
    zeig('bu', 2, eigen ? 'Kostet dich' : b ? 'Kostet im Schnitt etwa' : 'Preis im Monat', b ? eur0(b) : 'offen', b ? `Im Monat, für ${eur0(rente)} Rente bis 67` : 'Über 45 gibt es keinen veröffentlichten Durchschnitt',
      reihe([['Rente im Jahr', eur0(rente * 12)], ['Rente bis 67, höchstens', eurR(rente * 12 * jahre)], b ? ['Beiträge bis 67', eurR(b * 12 * jahre)] : null])
      + hin(eigen ? 'Frag auch nach dem Bruttobeitrag: So viel darf der Versicherer höchstens verlangen.' : b ? `Durchschnitt für ${esc(name)}, gesund und ohne Rauchen, auf dein Alter umgerechnet. Einzelne Anbieter liegen deutlich darunter oder darüber.` : 'Lass dir von einem Makler Angebote rechnen. Je älter, desto teurer.'));
    H.steuer('bu', VT.bu({rente, jahre: 67 - r.fall, jahr: +heute().slice(0, 4) + r.fall - r.alter, ...(r.mitstaat === 'ja' && {staat: VS.staat({heute: heute(), alter: r.fall, beginn: r.beginn, brutto: r.brutto, kinder: r.kinder === 'ja' ? 1 : 0})})}, steuern().st));
  },
  arten: [], artName: () => 'Berufsunfähigkeit',
  sortieren: [['note', 'Beste Testnote'], ['zahlt', 'Zahlt zuverlässig'], ['name', 'Anbieter (A–Z)']],
  ordnung: wie => wie === 'note' ? reihen((a, b) => nummer(guteNote(a), guteNote(b)), (a, b) => nummer(praxisRang(a), praxisRang(b)), nachName) : reihen((a, b) => nummer(praxisRang(a), praxisRang(b)), (a, b) => nummer(guteNote(a), guteNote(b)), nachName),
  spalten: a => [note(a), praxis(a) ? [praxis(a), 'wie sie zahlt'] : sterne(a) ? [sterne(a) + ' Sterne', 'im BU-Rating'] : null, [wo(a), 'Abschluss']],
  zahlen: a => [note(a), praxis(a) ? [praxis(a), 'wie sie zahlt'] : null, sterne(a) ? [sterne(a) + ' Sterne', 'bei Morgen & Morgen'] : null, [wo(a), 'Abschluss']],
  fakten(a) {
    const p = a.preise?.find(x => x.alter === 30) || a.preise?.[0], was = p ? `${eur0(p.rente)} Rente bis ${p.bis}, ${p.beruf}, ${p.alter} Jahre alt` : '';
    return {
      art: 'Berufsunfähigkeit', zahl: ok(a.test?.note) ? {v: gerundet(a.test.note), t: 'Testnote'} : praxis(a) ? {v: praxis(a), t: 'wie sie im Ernstfall zahlt'} : p ? {v: eurG(p.euro), t: 'im Monat, Beispiel'} : sterne(a) ? {v: sterne(a) + ' Sterne', t: 'bei Morgen & Morgen'} : a.test?.wort ? {v: a.test.wort, t: 'im Test'} : {v: 'im Angebot', t: 'Preis'},
      warum: 'Hier wird nichts gespart: Geld gibt es nur, wenn du berufsunfähig wirst. Deshalb gibt es keinen Ertrag zum Vergleichen.', warn: [],
      fragen: {
        zusage: ['Rente, wenn du nicht mehr arbeiten kannst', 'Schaffst du deinen Beruf für mindestens sechs Monate höchstens noch zur Hälfte, gibt es die vereinbarte Rente. Sonst gibt es nichts zurück.'],
        sicher: ['Anspruch gegen den Versicherer', 'Du hast Anspruch auf die Rente, wenn du berufsunfähig wirst und alle Gesundheitsfragen richtig beantwortet hast.' + (praxis(a) ? ` Wie zuverlässig er zahlt, bewertet Franke und Bornberg mit ${praxis(a)}.` : '')],
        frei: ['Es gibt kein Guthaben', 'Kündigst du, endet der Schutz. Geld gibt es dann nicht zurück, und ein neuer Vertrag ist später meist teurer.'],
        kosten: p ? [`${eurG(p.euro)} im Monat`, `Beispiel für ${was}. Dein Preis hängt von Beruf, Alter und Gesundheit ab.`] : ['Hängt von Beruf und Gesundheit ab', 'Im Schnitt kosten 1.800 € Rente mit 30 Jahren je nach Beruf 58 bis 279 € im Monat.'],
        steuer: ['Nur ein kleiner Teil', 'Versteuert wird nur ein Anteil, der von der Laufzeit abhängt. Oft bleibt er unter dem Grundfreibetrag.'],
      },
      daten: [['Testnote', a.test ? testWort(a) : ''], ['Bewertung', (a.rating || []).map(x => `${x.note} (${x.wer}, ${x.was})`).join(', ')], ['Stufen', (a.stufen || []).map(s => s[0]).join(', ')], ['Abschluss', wo(a)]],
    };
  },
  worte: 'berufsunfahigkeit berufsunfaehigkeit berufsunfahigkeitsversicherung bu buversicherung erwerbsminderung erwerbsminderungsrente erwerbsunfahigkeit arbeitskraft krank grundfahigkeit',
  wissen: [
    ['Reicht das Geld vom Staat?', P('Meist nicht. Die volle Erwerbsminderungsrente liegt im Schnitt bei rund 1.060 € im Monat, und es gibt sie nur, wenn du weniger als drei Stunden am Tag arbeiten kannst, egal in welchem Beruf.', 'Über 40 % der Anträge werden erst einmal abgelehnt. Deinen eigenen Beruf schützt der Staat nur, wenn du vor dem 2. Januar 1961 geboren bist.') + quellen('em', 'bu')],
    ['Worauf im Vertrag achten?', P('Kein Verweis auf andere Berufe (abstrakte Verweisung).', 'Keine Wartezeit, bis gezahlt wird (Karenzzeit).', 'Schutz bis 67, und du kannst die Rente später ohne neue Gesundheitsprüfung erhöhen (Nachversicherung). Eine jährliche Anpassung gleicht die Inflation aus.', 'Vergleiche den Bruttobeitrag. So viel darf der Versicherer höchstens verlangen.') + quellen('bu', 'bukosten')],
    ['Du hattest schon Beschwerden?', P('Lehnt dich ein Versicherer ab, kann das in einer gemeinsamen Datei der Versicherer landen. Andere sehen es dann.', 'Deshalb zuerst über einen Makler anonym anfragen. Manchmal gibt es trotzdem Schutz, mit einem Zuschlag oder ohne die eine Krankheit.') + quellen('bu', 'bukosten')],
    ['Zahlt sie im Ernstfall?', P('Meistens. Knapp 80 % der Anträge auf eine BU-Rente werden bewilligt. Rund 39 % der Ablehnungen gibt es, weil sich die Versicherten nach dem Antrag nicht mehr melden. Bleib also dran und hol dir Hilfe, zum Beispiel bei einem Makler.', 'Der häufigste Grund ist die Psyche: Sie steckt hinter mehr als jedem dritten Fall.') + quellen('bu')],
    ['Zu teuer oder abgelehnt?', P('Die beste Alternative ist laut Finanztip eine Erwerbsunfähigkeitsversicherung. Sie zahlt erst, wenn du in gar keinem Beruf mehr als drei Stunden am Tag arbeiten kannst.', 'Für Handwerker kommt auch eine Grundfähigkeitsversicherung infrage: Sie zahlt, wenn du zum Beispiel nicht mehr gehen oder tragen kannst. Dazu gibt es Versicherungen für schwere Krankheiten und Unfälle.', 'Einen vollen Ersatz für die BU bietet keine davon.') + quellen('bualt')],
    ['Schule, Ausbildung, Studium', P('Schon Schüler können sie abschließen, etwa ab zehn Jahren. Die Rente ist dann meist erst auf 1.000 € begrenzt.', 'Im Studium geht es ab etwa 25 € im Monat los, in der Ausbildung sind es je nach Beruf 40 bis 120 €.', 'Wer jung anfängt, bekommt sie leichter und günstiger.') + quellen('schueler', 'azubi', 'stud')],
    ['Zahlst du Steuern auf die Rente?', P('Nur auf einen kleinen Teil, je nachdem, wie lange sie noch läuft. Beginnt sie mit 60 und endet mit 67, sind es 8 %.', 'Oft bleibt das unter dem Grundfreibetrag. Dann zahlst du nichts. Was dir bleibt, zeigt der Steuerrechner unter dem Rechner.', 'Beiträge zur Krankenkasse fallen auf die private Rente nur an, wenn du freiwillig gesetzlich versichert bist.') + quellen('busteuer', 'bukasse')],
  ],
};

/* ====================================================== Übersicht */
/* Reihenfolge der Verbraucherschützer: zuerst die eigene Arbeitskraft, dann wer von einem abhängt. Eine Rente bis ans Lebensende nur, wenn man genau die will.
   rat(q) → {k: der eine Bereich, der passt ('': keiner), kopf, warum: [Gründe, als HTML]} */
const uebersicht = {
  fragen: [
    {id: 'was', titel: 'Was willst du absichern?', art: 'chips', wahl: [['krank', 'Mein Einkommen'], ['familie', 'Meine Familie'], ['kredit', 'Einen Kredit'], ['rente', 'Eine Rente bis ans Lebensende'], ['beides', 'Sparen und Familie zugleich'], ['erben', 'Geld vererben'], ['unklar', 'Weiß ich nicht']]},
    {id: 'arbeit', titel: 'Lebst du von deiner Arbeit?', art: 'seg', wahl: [['ja', 'Ja'], ['bald', 'Bald'], ['nein', 'Nein']]},
    {id: 'haengt', titel: 'Hängt jemand von deinem Geld ab?', art: 'seg', wahl: [['ja', 'Ja'], ['nein', 'Nein']]},
    {id: 'bu', titel: 'Hast du schon eine Berufsunfähigkeitsversicherung?', art: 'seg', wahl: [['ja', 'Ja'], ['nein', 'Nein']]},
  ],
  rat({was, arbeit, haengt, bu: hat}) {
    const arbeitet = arbeit !== 'nein', fehltBu = arbeitet && hat === 'nein', fam = haengt === 'ja';
    const k = was === 'krank' ? arbeitet ? 'bu' : '' : was === 'rente' ? 'rv' : was === 'erben' ? 'lv' : was === 'unklar' ? fehltBu ? 'bu' : fam ? 'rlv' : '' : fam ? 'rlv' : fehltBu ? 'bu' : '';
    const getrennt = 'Sparen kannst du getrennt davon, zum Beispiel mit einem ETF-Sparplan. Das ist meist günstiger als beides in einem Vertrag.';
    if (!k) return {k, kopf: 'Davon brauchst du keine', warum: [was === 'krank' ? 'Wer nicht von seiner Arbeit lebt, muss sie auch nicht absichern.' : 'Hängt niemand von deinem Geld ab, muss auch niemand abgesichert werden.', was === 'beides' ? 'Zum Sparen reicht ein ETF-Sparplan oder ein Tagesgeldkonto.' : 'Ändert sich das, schau noch einmal vorbei.']};
    const warum = {
      bu: [hat === 'ja' ? 'Du hast schon eine. Prüf, ob die Rente noch reicht und ob sie bis 67 läuft.' : 'Kannst du nicht mehr arbeiten, fehlt dein Einkommen. Vom Staat gibt es im Schnitt nur rund 1.060 € im Monat.', arbeit === 'bald' && hat === 'nein' ? 'Früh anfangen lohnt sich: Jung und gesund ist der Beitrag niedrig.' : '',
        /familie|kredit|beides/.test(was) ? 'Hängt niemand von deinem Geld ab, ist sie wichtiger als eine Risikolebensversicherung.' : ''],
      rlv: ['Stirbst du, bekommt deine Familie Geld. Sonst gibt es nichts, deshalb kostet sie wenig.', was === 'kredit' ? 'Für einen Kredit reicht eine Summe, die mit der Restschuld sinkt.' : was === 'beides' ? getrennt : ''],
      rv: ['Nur sie zahlt, solange du lebst, egal wie alt du wirst.', 'Geht es dir nur ums Sparen, ist ein ETF-Sparplan meist günstiger.'],
      lv: ['Im Todesfall kommt das Geld ohne Einkommensteuer bei deiner Familie an.', 'Ein eigenes Depot kannst du auch vererben, oft mit weniger Kosten. Der Rechner zeigt den Unterschied.'],
    }[k];
    const auch = [fehltBu && k !== 'bu' ? `<a href="#berufsunfaehigkeit-finder">Berufsunfähigkeit</a>, weil du von deiner Arbeit lebst` : '', fam && k !== 'rlv' ? '<a href="#risikoleben-finder">Risikoleben</a>, weil jemand von dir abhängt' : ''].filter(Boolean);
    return {k, kopf: hat === 'ja' && k === 'bu' ? 'Die hast du schon' : 'Das passt zu dir', warum: [...warum, auch.length ? `${k === 'rlv' ? 'Genauso wichtig' : k === 'bu' ? 'Danach' : 'Vorher wichtiger'}: ${und(auch)}.` : ''].filter(Boolean)};
  },
};
const wissen = [
  ['Welche ist wirklich wichtig?', P('<b>Lebst du von deiner Arbeit:</b> die Berufsunfähigkeitsversicherung.', '<b>Hängt jemand von deinem Geld ab:</b> die Risikolebensversicherung.', 'Alles andere kommt danach.') + quellen('bu', 'rlv')],
  ['Welche brauchst du eher nicht?', P('Eine Kapitallebensversicherung mischt Sparen und Schutz. Das ist teuer, getrennt ist es meist besser.', 'Eine private Rentenversicherung passt nur, wenn dir eine Rente bis ans Lebensende wichtiger ist als der höchste Ertrag.') + quellen('lv', 'rv')],
  ['Du hast schon Verträge?', P('Kündige nicht vorschnell. Alte Lebensversicherungen haben oft hohe Garantiezinsen.', 'Prüfe lieber, ob die Summen noch reichen und ob der Schutz lange genug läuft.') + quellen('klv')],
  ['Woher kommen die Angebote?', P('Aus dem Vergleich von Finanzfluss, aus Tests der Stiftung Warentest, von Finanztip und von den Seiten der Versicherer. Die Quelle steht bei jedem Angebot.', 'Die Liste ist nicht vollständig. Die ETF-Policen holt die Seite von selbst neu, die anderen Angaben werden von Hand gepflegt.') + quellen('etf', 'rlv')],
];
return {TEILE: {rv, lv, rlv, bu}, uebersicht, wissen, wo, testWort, nachName};
};
