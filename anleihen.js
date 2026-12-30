/* Anlage-Vergleich: Anleihen (#anleihen).
   Sechs Gruppen: Bund, Staaten (mit Flagge), Bundesländer, EU und Förderbanken, Banken (mit Pfandbriefen) und Unternehmen,
   einzeln oder mit „Alle“ zusammen, alle in Euro. Alle Filter stehen oben in der Karte, die Liste kommt gleich danach. Daten aus maerkte/anleihen (Bund und Unternehmen), maerkte/staaten, maerkte/laender, maerkte/foerder und
   maerkte/banken, alle aus dem Anleihen-Finder von comdirect.de: Kurs in Prozent des Nennwerts,
   Rendite bis zur Fälligkeit, Kupon, Zinstermine, Stückzinsen und Stammdaten. Ratings der Emittenten stehen hier nur mit
   Quelle; für alle Anleihen zeigt die Seite den Risikoaufschlag zu Bundeswertpapieren mit gleicher Restlaufzeit. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const minus = s => String(s).replace('-', '−');
const pz = (v, d = 2) => ok(v) ? minus(nf(d).format(v)) + NB + '%' : '–';
const kp = v => ok(v) ? nf(3, 0).format(v) + NB + '%' : '–';
const kurs = v => ok(v) ? nf(2).format(v) + NB + '%' : '–';
const pkt = v => ok(v) ? (v < -0.005 ? '−' : '+') + nf(2).format(Math.abs(v)) + NB + '%-Pkt.' : '–';
const eur0 = v => ok(v) ? minus(nf(0).format(Math.round(v))) + NB + '€' : '–';
const eur2 = v => ok(v) ? minus(nf(2).format(v)) + NB + '€' : '–';
const geldText = v => ok(v) ? (Math.abs(v - Math.round(v)) < 0.005 ? eur0(v) : eur2(v)) : '–';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const D = () => window.anlage || (window.anlage = {});
const ST = () => window.anlageSteuer;
const IN = () => window.anlageInflation;
const bewegt = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.bewegung !== 'aus';
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MK = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const SKEY = 'anleihenRechner';
const TOP = 15, STUFE = 200;  // erst 15 Zeilen, dann je Klick 200 mehr: über 2.000 auf einmal lassen ein langsames Handy hängen
const TAG = 864e5, JAHR = 365.25 * TAG;
const YMAX = 8;  // höhere Renditen (sehr riskante Anleihen) stehen nicht in der Zinskurve
const CHEV = '<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 15.5C6 15 8 13 9.5 10S13.5 5 17 4.5"/><circle cx="9.5" cy="10" r="1.6"/><circle cx="15" cy="5.2" r="1.6"/><path d="M3 17.5h14"/></svg>';

const GRUPPEN = [['bund', 'Bund', 'Bundeswertpapiere'], ['staat', 'Staaten', 'Staatsanleihen'], ['land', 'Bundesländer', 'Anleihen der Bundesländer'],
  ['foerder', 'EU & Förderbanken', 'Anleihen von EU und Förderbanken'], ['bank', 'Banken', 'Anleihen von Banken'], ['firma', 'Unternehmen', 'Unternehmensanleihen']];
const WAHL = [['', 'Alle', 'Alle Anleihen'], ...GRUPPEN];  // was oben beim Herausgeber zur Wahl steht
const GNAME = {bund: 'Bundeswertpapier', staat: 'Staatsanleihe', land: 'Anleihe eines Bundeslands', foerder: 'Anleihe einer Förderbank', bank: 'Anleihe einer Bank', firma: 'Unternehmensanleihe'};
// je Gruppe das Dokument und das Feld darin; Bund und Unternehmen stehen in maerkte/anleihen
const EXTRA = {staat: ['staaten', 'staaten'], land: ['laender', 'laender'], foerder: ['foerder', 'foerder'], bank: ['banken', 'banken']};
// die drei Arten der öffentlichen Herausgeber: deutsche Förderbanken, EU mit EIB und Rettungsfonds, die übrigen
const EUROPA = new Set(['eu', 'eib', 'efsf', 'esm']);
const WELT = new Set(['weltbank', 'ida', 'ceb', 'adb', 'afdb', 'nib', 'aiib', 'ebrd']);
const DEUTSCH = new Set(['kfw', 'rentenbank', 'nrwbank', 'lbank', 'lfa', 'bayernlabo']);
const fbArt = a => EUROPA.has(a.ek) ? 'eu' : DEUTSCH.has(a.ek) || (a.land === 'DE' && !WELT.has(a.ek)) ? 'de' : 'int';
// ältere Daten führen Förderbanken und Banken noch bei den Unternehmen
const FRUEHER = {kfw: 'foerder', rentenbank: 'foerder', bayernlb: 'bank', nordlb: 'bank'};
const PFAND = {h: 'Hypothekenpfandbrief', o: 'Öffentlicher Pfandbrief', ja: 'Pfandbrief'};
// Bundesland für den Filter; Städte haben zusammen einen Knopf
const blVon = a => a.ek.startsWith('land') ? a.ek : 'staedte';
const artName = a => a.gruppe === 'bund' ? ART_NAME[a.art] + (a.gruen ? ', grün' : '') : a.pfand ? PFAND[a.pfand]
  : a.ek === 'landgemeinsam' ? 'Gemeinsame Anleihe mehrerer Bundesländer' : a.ek === 'nrwstaedteanleihe' ? 'Gemeinsame Anleihe mehrerer Städte'
  : a.gruppe === 'land' && blVon(a) === 'staedte' ? 'Anleihe einer Stadt'
  : a.ek === 'eu' ? 'Anleihe der Europäischen Union' : a.ek === 'efsf' || a.ek === 'esm' ? 'Anleihe eines Rettungsfonds' : a.gruppe === 'foerder' && fbArt(a) === 'int' ? 'Anleihe einer Entwicklungsbank' : GNAME[a.gruppe];
const LZ = [['', 'Alle', 'Alle'], ['1', 'bis 1 Jahr', '≤ 1 J.'], ['3', '1 bis 3 Jahre', '1–3 J.'], ['5', '3 bis 5 Jahre', '3–5 J.'], ['10', '5 bis 10 Jahre', '5–10 J.'], ['99', 'über 10 Jahre', '> 10 J.']];
const LZB = {'': [0, Infinity], 1: [0, 1], 3: [1, 3], 5: [3, 5], 10: [5, 10], 99: [10, Infinity]};
const ARTEN = [['', 'Alle'], ['anl', 'Bundesanleihen'], ['obl', 'Bundesobligationen'], ['schatz', 'Schatzanweisungen'], ['bubill', 'Bubills'], ['gruen', 'Grüne']];
const ART_NAME = {anl: 'Bundesanleihe', obl: 'Bundesobligation', schatz: 'Bundesschatzanweisung', bubill: 'Unverzinsliche Schatzanweisung (Bubill)'};
const RTF = [['mit', 'Mit Rating'], ['aa', 'AA'], ['a', 'A'], ['bbb', 'BBB'], ['ohne', 'Ohne Rating'], ['', 'Alle']];
const RAF = [['', 'Alle'], ['mit', 'Mit Rating'], ['aa', 'AAA und AA'], ['a', 'A'], ['bbb', 'BBB'], ['ohne', 'Ohne Rating']];  // dasselbe über alle Herausgeber
const FBF = [['', 'Alle'], ['de', 'Deutsche Förderbanken'], ['eu', 'EU, EIB und Rettungsfonds'], ['int', 'Weltbank und andere']];
const PFF = [['', 'Alle'], ['pfand', 'Pfandbriefe'], ['ohne', 'Ohne Pfandbriefe']];
// Reihenfolge der Liste; das dritte Feld steht am Ergebnis oben („Höchste Rendite von 120 Anleihen“)
const SORT = [['rendite', 'Höchste Rendite zuerst', 'Höchste Rendite'], ['faellig', 'Früheste Fälligkeit zuerst', 'Früheste Rückzahlung'], ['kupon', 'Höchster Kupon zuerst', 'Höchster Kupon'],
  ['kurs', 'Niedrigster Kurs zuerst', 'Niedrigster Kurs'], ['aufschlag', 'Geringster Risikoaufschlag zuerst', 'Geringster Risikoaufschlag']];
const INTERVALL = {Jahr: 12, '6 Monate': 6, Halbjahr: 6, Quartal: 3, '3 Monate': 3, Monat: 1};
const ZINS_TEXT = {12: 'jährlich', 6: 'halbjährlich', 3: 'vierteljährlich', 1: 'monatlich'};

/* ---------- Ratings der Emittenten ----------
   Bonitätsnoten gelten für den Emittenten (bei der Deutschen Bahn für den Konzern), nicht für jede einzelne Anleihe.
   Nur mit Quelle; „stand“ ist die letzte Bestätigung laut Quelle, wo sie genannt ist. */
const Q = (t, u) => ({t, u});
const N = (ag, note, aus, stand) => ({ag, note, aus: aus || null, stand: stand || null});
const RATING = {
  bund: {name: 'Bundesrepublik Deutschland', noten: [N('S&P', 'AAA', 'stabil'), N('Moody’s', 'Aaa', 'stabil'), N('Fitch', 'AAA', 'stabil', '13.11.2026')],
    haftung: 'Schuldner ist der Bund selbst.',
    quellen: [Q('Deutsche Finanzagentur: Ratings des Bundes', 'https://www.deutsche-finanzagentur.de/finanzierung-des-bundes/der-bund-als-emittent/ratings'),
      Q('Fitch-Bericht vom 13.11.2026 (PDF)', 'https://www.deutsche-finanzagentur.de/fileadmin/user_upload/Finanzagentur/pdf/ratingberichte/20261113_Fitch_Ratings.pdf')]},
  kfw: {name: 'KfW', noten: [N('Moody’s', 'Aaa', null, '20.05.2026'), N('S&P', 'AAA', 'stabil', 'März 2026')],
    haftung: 'Für die Anleihen der KfW haftet der Bund (§ 1a KfW-Gesetz).',
    quellen: [Q('Moody’s bestätigt das Rating der KfW, 20.05.2026 (PDF)', 'https://www.kfw-ipex-bank.de/PDF/%C3%9Cber-die-KfW-IPEX-Bank/Organisation/Rating/Rating_Action-Moodys-Ratings-affirms-KfW-20May2026-PR.pdf'),
      Q('S&P-Bericht vom März 2026 mit dem Rating der KfW (PDF)', 'https://www.kfw-ipex-bank.de/PDF/%C3%9Cber-die-KfW-IPEX-Bank/Organisation/Rating/RatingsDirect_KfWIPEX-BankGmbH_3528583_Mar-10-2026.pdf'),
      Q('KfW: Haftung des Bundes', 'https://www.kfw.de/About-KfW/Newsroom/Latest-News/News-Details_191361.html')]},
  rentenbank: {name: 'Landwirtschaftliche Rentenbank', noten: [N('Scope', 'AAA', 'stabil', 'Jan. 2025')],
    haftung: 'Für die Anleihen der Rentenbank haftet der Bund (§ 1a Gesetz über die Landwirtschaftliche Rentenbank).',
    quellen: [Q('Scope Ratings: Landwirtschaftliche Rentenbank', 'https://scoperatings.com/ratings-and-research/issuer/568259/rating-news'),
      Q('Gesetz über die Landwirtschaftliche Rentenbank', 'https://www.gesetze-im-internet.de/lwrentbkg/')]},
  db: {name: 'Deutsche Bahn AG', noten: [N('S&P', 'AA+', 'stabil', '02.04.2026'), N('Moody’s', 'Aa1', 'stabil', '16.07.2026')],
    quellen: [Q('Deutsche Bahn: Credit Ratings', 'https://ir.deutschebahn.com/en/bonds-and-rating/credit-ratings/overview-of-credit-ratings')]},
  dhl: {name: 'DHL Group', noten: [N('Moody’s', 'A2', 'stabil', '18.11.2026'), N('Fitch', 'A-', 'stabil', '07.10.2026')],
    quellen: [Q('DHL Group: Creditor Relations', 'https://group.dhl.com/en/investors/creditor-relations.html')]},
  telekom: {name: 'Deutsche Telekom AG', noten: [N('S&P', 'A-', 'stabil', '11.05.2026'), N('Moody’s', 'A3', 'stabil'), N('Fitch', 'A-', 'stabil', '22.06.2026')],
    quellen: [Q('Deutsche Telekom: Debt Capital', 'https://www.telekom.com/en/investor-relations/debt-capital/debt-capital-strategy')]},
  vwfs: {name: 'Volkswagen Financial Services AG', noten: [N('S&P', 'BBB+', null, 'Okt. 2025'), N('Moody’s', 'Baa1', 'stabil', 'Nov. 2025'), N('Fitch', 'A-', 'negativ', 'Apr. 2026')],
    quellen: [Q('Volkswagen Financial Services: Rating', 'https://www.vwfs.com/en/investor-relations/rating.html')]},
  rwe: {name: 'RWE AG', noten: [N('Moody’s', 'Baa2', 'stabil'), N('Fitch', 'BBB+', 'stabil')],
    quellen: [Q('RWE: Credit Ratings', 'https://www.rwe.com/en/investor-relations/debt-and-credit-ratings/credit-ratings/')]},
  conti: {name: 'Continental AG', noten: [N('Moody’s', 'Baa2', 'stabil', '27.04.2026'), N('Fitch', 'BBB', 'stabil', '17.07.2026')],
    quellen: [Q('Continental: Credit Rating', 'https://www.continental.com/en/investors/debt-and-rating/continentals-credit-rating')]},
  fresenius: {name: 'Fresenius SE & Co. KGaA', noten: [N('S&P', 'BBB', 'positiv', '08.04.2026'), N('Moody’s', 'Baa3', 'positiv', 'Nov. 2026'), N('Fitch', 'BBB-', 'positiv', '10.08.2026')],
    quellen: [Q('Fresenius: Rating', 'https://www.fresenius.com/rating')]},
};
const AGENTUREN = ['S&P', 'Moody’s', 'Fitch', 'Scope'];
const SKALA = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'CCC+', 'CCC', 'CCC-', 'CC', 'C', 'D'];
const MOODYS = {Aaa: 'AAA', Aa1: 'AA+', Aa2: 'AA', Aa3: 'AA-', A1: 'A+', A2: 'A', A3: 'A-', Baa1: 'BBB+', Baa2: 'BBB', Baa3: 'BBB-', Ba1: 'BB+', Ba2: 'BB', Ba3: 'BB-',
  B1: 'B+', B2: 'B', B3: 'B-', Caa1: 'CCC+', Caa2: 'CCC', Caa3: 'CCC-', Ca: 'CC', C: 'C'};
const stufe = n => SKALA.indexOf(MOODYS[n] || n);
const klasseVon = st => st <= 0 ? 'aaa' : st <= 3 ? 'aa' : st <= 6 ? 'a' : st <= 9 ? 'bbb' : 'hy';
// je Emittent die schwächste der hinterlegten Noten (vorsichtig gerechnet)
const RT = {};
for (const [k, r] of Object.entries(RATING)) {
  const st = Math.max(...r.noten.map(n => stufe(n.note)));
  RT[k] = {...r, key: k, st, kl: klasseVon(st), kurz: SKALA[st]};
}
const ratingVon = a => RT[a.gruppe === 'bund' ? 'bund' : a.ek] || null;
const LEITER = [
  ['aaa', 'AAA', 'Aaa', 'Höchste Bonität', 'Ein Zahlungsausfall gilt als äußerst unwahrscheinlich.'],
  ['aa', 'AA', 'Aa', 'Sehr gute Bonität', 'Nur wenig schwächer als die Bestnote.'],
  ['a', 'A', 'A', 'Gute Bonität', 'Etwas anfälliger, wenn sich die Wirtschaft verschlechtert.'],
  ['bbb', 'BBB', 'Baa', 'Befriedigende Bonität', 'Die unterste Stufe von „Investment Grade“. In schlechten Zeiten deutlich anfälliger.'],
  ['bb', 'BB', 'Ba', 'Spekulativ', 'Ab hier spricht man von „High Yield“: höhere Zinsen, weil die Rückzahlung unsicherer ist.'],
  ['b', 'B', 'B', 'Hoch spekulativ', 'Ob das Geld zurückkommt, hängt stark davon ab, dass es dem Emittenten gut geht.'],
  ['ccc', 'CCC bis C', 'Caa bis C', 'Sehr hohes Risiko', 'Ein Zahlungsausfall ist eine echte Möglichkeit oder steht bevor.'],
  ['d', 'D', '–', 'Zahlungsausfall', 'Zinsen oder Rückzahlung sind schon ausgefallen.'],
];
// Risikoaufschlag zur Bundesanleihe mit gleicher Restlaufzeit, in Prozentpunkten
const RISIKO = [[0.4, 'sehr gering'], [1, 'gering'], [2, 'mittel'], [3.5, 'hoch'], [Infinity, 'sehr hoch']];
const risiko = v => { if (!ok(v)) return null; const i = RISIKO.findIndex(([g]) => v < g); return {i, t: RISIKO[i][1]}; };
const meter = r => r ? `<span class="anmeter" data-i="${r.i}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>` : '';

/* ---------- Kurzzeichen statt Logos ---------- */
const KZ = {bund: 'Bund', kfw: 'KfW', rentenbank: 'LR', db: 'DB', eon: 'E.ON', dhl: 'DHL', telekom: 'DT', rwe: 'RWE', fresenius: 'FRE', fmc: 'FMC', vwfs: 'VW FS',
  vwl: 'VW L', conti: 'Conti', porsche: 'PSE', fraport: 'FRA', basf: 'BASF', lufthansa: 'LH', heidelberg: 'HM', symrise: 'SY', metro: 'Metro', bayer: 'Bayer',
  knorr: 'KB', hella: 'Hella', lanxess: 'LXS', hoermann: 'HÖ', katjes: 'Katjes', bayernlb: 'BLB', karlsberg: 'KBG', deag: 'DEAG', kion: 'KION', covestro: 'COV',
  nordlb: 'NLB', mtu: 'MTU', homann: 'HH', landgemeinsam: 'Länder', nrwbank: 'NRW', lbank: 'L-B', lfa: 'LfA', bayernlabo: 'Labo', eib: 'EIB', efsf: 'EFSF', esm: 'ESM', weltbank: 'WB', ida: 'IDA',
  ceb: 'CEB', adb: 'ADB', afdb: 'AfDB', nib: 'NIB', aiib: 'AIIB', ebrd: 'EBRD', lbbw: 'LBBW', deutschebank: 'DBK', commerzbank: 'CBK', helaba: 'HLB', dzhyp: 'DZ', dzbank: 'DZ', muenchenerhyp: 'MHB',
  pbb: 'pbb', bankaustria: 'BA', hvb: 'HVB', aareal: 'ARL', dkb: 'DKB', hcob: 'HCOB', berlinhyp: 'BHyp', dthypo: 'DHyp', ikb: 'IKB', goldman: 'GS', rci: 'RCI', cff: 'CFF', bmw: 'BMW', mercedes: 'MB',
  nestle: 'N', siemens: 'SIE', enbw: 'EnBW', toyota: 'TOY', oebb: 'ÖBB', edf: 'EDF', ge: 'GE', abinbev: 'ABI', schalke: 'S04', werder: 'SVW', vig: 'WST', tennet: 'TTT', psa: 'PSA'};
const kuerzel = a => KZ[a.ek] || (a.gruppe === 'land' && /^land[a-z]{2}$/.test(a.ek) ? a.ek.slice(4).toUpperCase() : '') || String(a.e).split(/[\s-]+/).filter(Boolean).slice(0, 3).map(w => w[0]).join('').toUpperCase();
const farbe = k => { let h = 7; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

/* ---------- Staaten: Name, amtlicher Name, Suchwörter und Flagge ----------
   Die Flaggen sind eigene, vereinfachte Zeichnungen, alle im Format 3:2. */
const LAND = {
  DE: ['Deutschland', 'Bundesrepublik Deutschland', ''], FR: ['Frankreich', 'Französische Republik', 'oat'], IT: ['Italien', 'Italienische Republik', 'btp'],
  ES: ['Spanien', 'Königreich Spanien', 'bonos'], NL: ['Niederlande', 'Königreich der Niederlande', 'dsl holland'], BE: ['Belgien', 'Königreich Belgien', 'olo'],
  AT: ['Österreich', 'Republik Österreich', ''], FI: ['Finnland', 'Republik Finnland', ''], IE: ['Irland', 'Irland', ''], PT: ['Portugal', 'Portugiesische Republik', ''],
  LU: ['Luxemburg', 'Großherzogtum Luxemburg', ''], GR: ['Griechenland', 'Hellenische Republik', 'ggb'], SK: ['Slowakei', 'Slowakische Republik', ''],
  LV: ['Lettland', 'Republik Lettland', ''], EE: ['Estland', 'Republik Estland', ''], CY: ['Zypern', 'Republik Zypern', ''], MT: ['Malta', 'Republik Malta', ''],
  LT: ['Litauen', 'Republik Litauen', ''], HR: ['Kroatien', 'Republik Kroatien', ''], SI: ['Slowenien', 'Republik Slowenien', ''], BG: ['Bulgarien', 'Republik Bulgarien', ''],
  RO: ['Rumänien', 'Rumänien', ''], PL: ['Polen', 'Republik Polen', ''], HU: ['Ungarn', 'Ungarn', ''], CZ: ['Tschechien', 'Tschechische Republik', ''],
  IL: ['Israel', 'Staat Israel', ''], CL: ['Chile', 'Republik Chile', ''], AR: ['Argentinien', 'Argentinische Republik', ''], UY: ['Uruguay', 'Republik Östlich des Uruguay', ''],
  MX: ['Mexiko', 'Vereinigte Mexikanische Staaten', ''],
  // ohne Flagge: kommen nur als Sitz von Unternehmen und Banken vor
  US: ['USA', 'Vereinigte Staaten von Amerika', ''], GB: ['Großbritannien', 'Vereinigtes Königreich', ''], CA: ['Kanada', 'Kanada', ''], SE: ['Schweden', 'Königreich Schweden', ''],
  DK: ['Dänemark', 'Königreich Dänemark', ''], NO: ['Norwegen', 'Königreich Norwegen', ''], IS: ['Island', 'Island', ''], CH: ['Schweiz', 'Schweizerische Eidgenossenschaft', ''],
  LI: ['Liechtenstein', 'Fürstentum Liechtenstein', ''], JP: ['Japan', 'Japan', ''], AU: ['Australien', 'Australien', ''],
};
// senkrechte und waagerechte Dreifarbige: die Flächen liegen übereinander, damit keine hellen Fugen entstehen
const senk = (a, b, c) => `<path fill="${a}" d="M0 0h30v20H0z"/><path fill="${b}" d="M10 0h20v20H10z"/><path fill="${c}" d="M20 0h10v20H20z"/>`;
const waag = (a, b, c) => `<path fill="${a}" d="M0 0h30v20H0z"/><path fill="${b}" d="M0 6.667h30V20H0z"/><path fill="${c}" d="M0 13.333h30V20H0z"/>`;
const stern = (x, y, r) => 'M' + Array.from({length: 10}, (_, i) => { const w = Math.PI * (i / 5 - 0.5), q = i % 2 ? r * 0.382 : r; return (x + q * Math.cos(w)).toFixed(2) + ' ' + (y + q * Math.sin(w)).toFixed(2); }).join('L') + 'z';
const FLAGGE = {
  EU: `<path fill="#039" d="M0 0h30v20H0z"/><path fill="#fc0" d="${Array.from({length: 12}, (_, i) => stern(15 + 6.6 * Math.sin(i * Math.PI / 6), 10 - 6.6 * Math.cos(i * Math.PI / 6), 1.35)).join('')}"/>`,
  DE: waag('#000', '#dd0000', '#ffce00'),
  FR: senk('#002395', '#fff', '#ed2939'),
  IT: senk('#009246', '#fff', '#ce2b37'),
  ES: '<path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/>',
  NL: waag('#ae1c28', '#fff', '#21468b'),
  BE: senk('#000', '#fdda24', '#ef3340'),
  AT: waag('#c8102e', '#fff', '#c8102e'),
  FI: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#002f6c" d="M8 0h5.5v20H8zM0 7.25h30v5.5H0z"/>',
  IE: senk('#169b62', '#fff', '#ff883e'),
  PT: '<path fill="#da291c" d="M0 0h30v20H0z"/><path fill="#046a38" d="M0 0h12v20H0z"/><circle cx="12" cy="10" r="4" fill="none" stroke="#ffe000" stroke-width="1.4"/>'
    + '<path fill="#fff" stroke="#da291c" stroke-width=".7" d="M10.4 8h3.2v2.6c0 1.1-.8 1.8-1.6 2.1-.8-.3-1.6-1-1.6-2.1z"/>',
  LU: waag('#ea141d', '#fff', '#51adda'),
  GR: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#0d5eaf" d="M0 0h30v2.222H0zM0 4.444h30v2.222H0zM0 8.889h30v2.222H0zM0 13.333h30v2.222H0zM0 17.778h30V20H0zM0 0h11.111v11.111H0z"/>'
    + '<path fill="#fff" d="M0 4.444h11.111v2.222H0zM4.444 0h2.222v11.111H4.444z"/>',
  SK: waag('#fff', '#0b4ea2', '#ee1c25') + '<path fill="#ee1c25" stroke="#fff" stroke-width=".8" d="M6 4h8v6.8c0 3.1-2.3 4.8-4 5.7-1.7-.9-4-2.6-4-5.7z"/>'
    + '<path fill="#fff" d="M9.6 6h.8v8.2h-.8zM8.6 7.4h2.8v.8H8.6zM8 9.4h4v.8H8z"/>'
    + '<path fill="#0b4ea2" d="M6.9 13.2c.8-1.2 1.9-1.3 3.1-.5 1.2-.8 2.3-.7 3.1.5-.7 1.3-1.9 2.2-3.1 2.8-1.2-.6-2.4-1.5-3.1-2.8z"/>',
  LV: '<path fill="#9e3039" d="M0 0h30v20H0z"/><path fill="#fff" d="M0 8h30v4H0z"/>',
  EE: waag('#0072ce', '#000', '#fff'),
  CY: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d57800" stroke="#d57800" stroke-width=".6" stroke-linejoin="round" d="M8.2 9.6L9.5 8.2 11.5 7.6 13.5 7.9 15.5 7.4 17.5 7 19.5 6.2 21.5 5.2 23.3 4.3 22.6 5.4 20.8 6.6 19.8 7.6 19.6 8.6 18.6 9.6 16.8 10.2 15.2 11.2 13.4 11.4 11.6 11.2 10.2 10.8 8.8 10.4z"/>'
    + '<path fill="none" stroke="#4e5b31" stroke-width=".9" stroke-linecap="round" d="M10.8 13.2c1.2 1.6 2.6 2.4 4.2 2.6M19.2 13.2c-1.2 1.6-2.6 2.4-4.2 2.6"/>',
  MT: '<path fill="#cf142b" d="M0 0h30v20H0z"/><path fill="#fff" d="M0 0h15v20H0z"/><path fill="#a7a7a7" stroke="#cf142b" stroke-width=".35" d="M3.4 1.8h1.6v1.8h1.8v1.6H5V7H3.4V5.2H1.6V3.6h1.8z"/>',
  LT: waag('#fdb913', '#006a44', '#c1272d'),
  BG: waag('#fff', '#00966e', '#d62612'),
  RO: senk('#002b7f', '#fcd116', '#ce1126'),
  PL: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#dc143c" d="M0 10h30v10H0z"/>',
  HU: waag('#ce2939', '#fff', '#477050'),
  CZ: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d7141a" d="M0 10h30v10H0z"/><path fill="#11457e" d="M0 0l15 10L0 20z"/>',
  HR: waag('#ff0000', '#fff', '#171796') + '<path fill="#fff" stroke="#ff0000" stroke-width=".5" d="M11.5 5h7v6.2c0 2.2-1.6 3.5-3.5 4.2-1.9-.7-3.5-2-3.5-4.2z"/>'
    + '<path fill="#ff0000" d="M11.5 5h1.75v1.9H11.5zM15 5h1.75v1.9H15zM13.25 6.9H15v1.9h-1.75zM16.75 6.9h1.75v1.9h-1.75zM11.5 8.8h1.75v1.9H11.5zM15 8.8h1.75v1.9H15zM13.25 10.7H15v1.9h-1.75zM16.75 10.7h1.6c-.1.8-.4 1.4-.8 1.9h-.8zM15 12.6h1.75v1.6c-.5.4-1.1.7-1.75 1z"/>',
  SI: waag('#fff', '#005da4', '#ed1c24') + '<path fill="#005da4" stroke="#ed1c24" stroke-width=".6" d="M5.5 4h6v4.8c0 2-1.5 3.1-3 3.7-1.5-.6-3-1.7-3-3.7z"/><path fill="#fff" d="M6.2 9.8L7.4 8l.5.6.9-1.7.9 1.7.5-.6 1 1.8c-.5 1-1.6 1.6-2.7 2.1-1.1-.5-2-1.1-2.3-2.1z"/>',
  IL: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#0038b8" d="M0 2.2h30v2.6H0zM0 15.2h30v2.6H0z"/><path fill="none" stroke="#0038b8" stroke-width=".8" stroke-linejoin="round" d="M15 6.6l2.95 5.1h-5.9zM15 13.4l2.95-5.1h-5.9z"/>',
  CL: `<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d52b1e" d="M0 10h30v10H0z"/><path fill="#0039a6" d="M0 0h10v10H0z"/><path fill="#fff" d="${stern(5, 5, 2.6)}"/>`,
  AR: waag('#74acdf', '#fff', '#74acdf') + '<circle cx="15" cy="10" r="2.1" fill="#f6b40e" stroke="#85340a" stroke-width=".3"/>',
  UY: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#0038a8" d="M11 2.222h19v2.222H11zM11 6.667h19v2.222H11zM0 11.111h30v2.222H0zM0 15.556h30v2.222H0z"/><circle cx="5.5" cy="5.5" r="2.7" fill="#fcd116" stroke="#7b3f00" stroke-width=".35"/>',
  MX: senk('#006847', '#fff', '#ce1126') + '<path fill="none" stroke="#6b4a1e" stroke-width="1.1" stroke-linecap="round" d="M12.9 9.2c.6-1.6 3.2-1.9 4.2-.2M13 11.4c1.2 1.5 3 1.5 4.2 0"/>',
};
// Weitere Länder, die nur in den Fonds-Positionen vorkommen. Eine eigene Liste, weil FLAGGE auch die Suchwörter für unsere Staatsanleihen bestimmt.
const BRITISCH = '<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="M0 0l30 20M30 0L0 20"/><path fill="#c8102e" d="M0 0l15 10h-2.4L0 1.6zM0 20l15-10v1.6L2.4 20zM30 0L15 10V8.4L27.6 0zM30 20L15 10h2.4L30 18.4z"/>'
  + '<path fill="#fff" d="M11.667 0h6.666v20h-6.666zM0 6.667h30v6.666H0z"/><path fill="#c8102e" d="M13 0h4v20h-4zM0 8h30v4H0z"/>';
const FLAGGE_FERN = {
  US: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#b22234" d="M0 0h30v1.538H0zM0 3.077h30v1.538H0zM0 6.154h30v1.538H0zM0 9.231h30v1.538H0zM0 12.308h30v1.538H0zM0 15.385h30v1.538H0zM0 18.462h30V20H0z"/><path fill="#3c3b6e" d="M0 0h12v10.769H0z"/>'
    + `<path fill="#fff" d="${Array.from({length: 9}, (_, i) => Array.from({length: i % 2 ? 5 : 6}, (_, j) => `M${j * 2 + (i % 2 ? 1.65 : 0.65)} ${(1.077 * (i + 1) - 0.35).toFixed(2)}h.7v.7h-.7z`).join('')).join('')}"/>`,
  GB: BRITISCH,
  JP: '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>',
  CN: `<path fill="#ee1c25" d="M0 0h30v20H0z"/><path fill="#ff0" d="${stern(5, 5, 3)}${stern(10, 2, 1)}${stern(12, 4, 1)}${stern(12, 7, 1)}${stern(10, 9, 1)}"/>`,
  NO: '<path fill="#ba0c2f" d="M0 0h30v20H0z"/><path fill="#fff" d="M8.2 0h5.4v20H8.2zM0 7.5h30v5H0z"/><path fill="#00205b" d="M9.55 0h2.7v20h-2.7zM0 8.75h30v2.5H0z"/>',
  SE: '<path fill="#006aa7" d="M0 0h30v20H0z"/><path fill="#fecc02" d="M9.4 0h3.7v20H9.4zM0 8h30v4H0z"/>',
  DK: '<path fill="#c8102e" d="M0 0h30v20H0z"/><path fill="#fff" d="M9.7 0H13v20H9.7zM0 8.6h30v2.8H0z"/>',
  CH: '<path fill="#da291c" d="M0 0h30v20H0z"/><path fill="#fff" d="M13.2 4.2h3.6v4h4v3.6h-4v4h-3.6v-4h-4V8.2h4z"/>',
  CA: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d80621" d="M0 0h7.5v20H0zM22.5 0H30v20h-7.5zM15 2.6l-1.1 2.1-1.4-.7.7 3.6L11.5 6l-.4.9-1.9-.4.7 2.1-.9.5 3.4 2.8-.4 1.4 2.7-.4-.1 3.7h.8l-.1-3.7 2.7.4-.4-1.4L21 9.1l-.9-.5.7-2.1-1.9.4-.4-.9-1.7 1.6.7-3.6-1.4.7z"/>',
  AU: `<path fill="#012169" d="M0 0h30v20H0z"/><g transform="scale(.5)">${BRITISCH}</g><path fill="#fff" d="${stern(7.5, 15, 2.4)}${stern(22.5, 16.4, 1.4)}${stern(18.8, 8.8, 1.4)}${stern(22.5, 3.8, 1.4)}${stern(25.9, 7.4, 1.4)}${stern(24, 10.9, 0.8)}"/>`,
  NZ: `<path fill="#012169" d="M0 0h30v20H0z"/><g transform="scale(.5)">${BRITISCH}</g><path fill="#c8102e" stroke="#fff" stroke-width=".5" d="${stern(22.5, 4, 1.4)}${stern(19.3, 8.2, 1.4)}${stern(25.7, 7.6, 1.3)}${stern(22.5, 15.4, 1.7)}"/>`,
  ZA: '<path fill="#e03c31" d="M0 0h30v10H0z"/><path fill="#001489" d="M0 10h30v10H0z"/><path fill="none" stroke="#fff" stroke-width="6.667" d="M-1-.667L15 10-1 20.667M15 10h16"/><path fill="none" stroke="#007749" stroke-width="4" d="M-1-.667L15 10-1 20.667M15 10h16"/>'
    + '<path fill="#ffb81c" d="M0 3.2L10.2 10 0 16.8z"/><path fill="#000" d="M0 4.9L7.6 10 0 15.1z"/>',
  TR: `<path fill="#e30a17" d="M0 0h30v20H0z"/><circle cx="10.5" cy="10" r="5" fill="#fff"/><circle cx="11.75" cy="10" r="4" fill="#e30a17"/><path fill="#fff" d="${stern(16.8, 10, 2.5)}"/>`,
  BR: '<path fill="#009739" d="M0 0h30v20H0z"/><path fill="#fedd00" d="M15 1.7L27.4 10 15 18.3 2.6 10z"/><circle cx="15" cy="10" r="4.4" fill="#012169"/><path fill="none" stroke="#fff" stroke-width=".8" d="M10.8 9c3-.6 6 .2 8.1 2.5"/>',
  UA: '<path fill="#0057b7" d="M0 0h30v20H0z"/><path fill="#ffd700" d="M0 10h30v10H0z"/>',
  ID: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#ce1126" d="M0 0h30v10H0z"/>',
  PE: senk('#d91023', '#fff', '#d91023'),
  CO: '<path fill="#fcd116" d="M0 0h30v20H0z"/><path fill="#003893" d="M0 10h30v10H0z"/><path fill="#ce1126" d="M0 15h30v5H0z"/>',
  CI: senk('#f77f00', '#fff', '#009e60'),
};
const flagge = (code, cls = 'fl') => { const f = FLAGGE[code] || FLAGGE_FERN[code]; return f ? `<svg class="${cls}" viewBox="0 0 30 20" aria-hidden="true" focusable="false">${f}</svg>` : ''; };
// So heißen Staaten in den Fonds-Positionen: „Germany (Federal Republic Of) 0.5%“, „France(Govt Of)“, „US Treasury Note 1.25%“, „Republic Of Turkey“
const STAAT = {germany: 'DE', france: 'FR', italy: 'IT', spain: 'ES', netherlands: 'NL', belgium: 'BE', austria: 'AT', finland: 'FI', ireland: 'IE', portugal: 'PT', luxembourg: 'LU', greece: 'GR', slovak: 'SK', slovakia: 'SK', latvia: 'LV', estonia: 'EE', cyprus: 'CY',
  malta: 'MT', lithuania: 'LT', croatia: 'HR', slovenia: 'SI', bulgaria: 'BG', romania: 'RO', poland: 'PL', hungary: 'HU', czech: 'CZ', israel: 'IL', chile: 'CL', argentina: 'AR', uruguay: 'UY', mexico: 'MX', 'united kingdom': 'GB', japan: 'JP', china: 'CN',
  norway: 'NO', sweden: 'SE', denmark: 'DK', switzerland: 'CH', canada: 'CA', australia: 'AU', 'new zealand': 'NZ', 'south africa': 'ZA', turkey: 'TR', brazil: 'BR', ukraine: 'UA', indonesia: 'ID', peru: 'PE', colombia: 'CO', 'ivory coast': 'CI'};
const STAAT_GANZ = {'european union': 'EU', 'united kingdom of great britain and northern ireland': 'GB', 'republica oriental del uruguay': 'UY', 'secretaria do tesouro nacional': 'BR'};
function staatVon(name) {
  const s = String(name ?? '').toLowerCase().replace(/\s*\d+([.,]\d+)?\s?%.*$/, '').trim();
  if (/^(us|united states) treasury\b/.test(s)) return 'US';
  if (Object.hasOwn(STAAT_GANZ, s)) return STAAT_GANZ[s];
  const n = (/^([a-z ]+?) ?\([^)]*\b(republic|rep|kingdom|government|govt|commonwealth|states?|duchy)\b[^)]*\)$/.exec(s) || /^republic of ([a-z ]+)$/.exec(s))?.[1];
  return n && Object.hasOwn(STAAT, n) ? STAAT[n] : '';
}
// Flagge zu einer Fonds-Position, oder '' wenn der Name kein bekannter Staat ist
const staatZeichen = (name, cls) => { const c = staatVon(name); return c ? `<span class="logo flagge ${esc(cls)}" data-land="${c}" aria-hidden="true">${flagge(c)}</span>` : ''; };
const flaggeVon = a => (a.gruppe === 'bund' ? 'DE' : a.gruppe === 'staat' ? a.land : a.ek === 'eu' ? 'EU' : null);
const logo = (a, cls) => {
  const f = flaggeVon(a);
  if (FLAGGE[f]) return `<span class="logo flagge ${cls}" aria-hidden="true">${flagge(f)}</span>`;
  return (a.gruppe !== 'land' && D().firma?.({name: a.e}, cls)) || `<span class="logo mono ${cls}" style="--h:${farbe(a.ek)}" aria-hidden="true">${esc(kuerzel(a))}</span>`;
};

/* ---------- Zustand ---------- */
// gr '' heißt alle Herausgeber; zeig: so viele Zeilen der Liste R sind zu sehen; vorn: gezielt geöffnete Anleihe, sie steht dann ganz oben
const S = {doc: null, gr: '', lz: '', art: '', rt: 'mit', ra: '', fb: '', pf: '', bl: '', em: '', land: '', sort: 'rendite', betrag: 10000, offen: new Set(), zeig: TOP, vorn: '', R: [],
  gebaut: false, fehler: '', da: false, fertig: new Set(), ziel: null, held: null};
window.anlageAnfang(S, ['gr', 'lz', 'art', 'rt', 'ra', 'fb', 'pf', 'bl', 'em', 'land', 'sort', 'betrag', 'offen', 'zeig', 'vorn'], wieder => {
  if (!wieder && istDa()) ausAdresse(window.anlageZiel);
  speichern(); S.gebaut = false;  // baut sich beim nächsten Zeigen neu auf
  if (istDa()) zeigen();
});
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    // ohne „v“ stammt der Eintrag aus der Zeit, als die Seite mit „Bund“ und „1 bis 3 Jahre“ anfing: das hat niemand gewählt
    if (x.v >= 2) {
      if (WAHL.some(g => g[0] === x.gr)) S.gr = x.gr;
      if (LZ.some(l => l[0] === x.lz)) S.lz = x.lz;
    }
    if (ARTEN.some(z => z[0] === x.art)) S.art = x.art;
    if (RTF.some(z => z[0] === x.rt)) S.rt = x.rt;
    if (RAF.some(z => z[0] === x.ra)) S.ra = x.ra;
    if (FBF.some(z => z[0] === x.fb)) S.fb = x.fb;
    if (PFF.some(z => z[0] === x.pf)) S.pf = x.pf;
    if (typeof x.bl === 'string' && /^[a-z0-9]{0,20}$/.test(x.bl)) S.bl = x.bl;
    if (typeof x.em === 'string' && /^[a-z0-9]{0,20}$/.test(x.em)) S.em = x.em;
    if (x.land === '' || (typeof x.land === 'string' && x.land !== 'DE' && Object.hasOwn(LAND, x.land))) S.land = x.land;
    if (SORT.some(z => z[0] === x.sort)) S.sort = x.sort;
    if (ok(x.betrag) && x.betrag > 0 && x.betrag <= 1e9) S.betrag = x.betrag;
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({v: 2, gr: S.gr, lz: S.lz, art: S.art, rt: S.rt, ra: S.ra, fb: S.fb, pf: S.pf, bl: S.bl, em: S.em, land: S.land, sort: S.sort, betrag: S.betrag})); } catch {} };
(window.anlageGeld ||= {}).anbetrag = {max: 1e6, chips: [1e3, 5e3, 1e4, 25e3, 5e4]};
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));

/* ---------- Texte ---------- */
const utc = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN; };
const datum = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
const datumT = t => { const d = new Date(t); return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`; };
const monat = iso => { const m = /^(\d{4})-(\d\d)/.exec(String(iso || '')); return m ? `${MK[+m[2] - 1]} ${m[1]}` : ''; };
const jahrVon = iso => String(iso || '').slice(0, 4);
function rest(j) {
  if (!ok(j)) return '–';
  if (j < 1) { const m = Math.max(1, Math.round(j * 12)); return m === 12 ? '1' + NB + 'Jahr' : m + NB + (m === 1 ? 'Monat' : 'Monate'); }
  const s = nf(1, 0).format(j);
  return s + NB + (s === '1' ? 'Jahr' : 'Jahre');
}
function menge(v) {
  if (!ok(v)) return null;
  if (v >= 1e9) return nf(1, 0).format(v / 1e9) + NB + 'Mrd.' + NB + '€';
  if (v >= 1e6) return nf(1, 0).format(v / 1e6) + NB + 'Mio.' + NB + '€';
  return eur0(v);
}
function titel(a) {
  const aj = jahrVon(a.ausgabe), fj = jahrVon(a.faellig), zeit = aj && aj !== fj ? `${aj}/${fj}` : fj;
  if (a.gruppe === 'bund') {
    const g = a.gruen ? 'Grüne ' : '';
    if (a.art === 'bubill') return `Bubill ${MONATE[+a.faellig.slice(5, 7) - 1]} ${fj}`;
    if (a.art === 'schatz') return `${g}Bundesschatzanweisung ${zeit}`;
    if (a.art === 'obl') return `${g}Bundesobligation ${a.serie && !a.gruen ? 'Serie ' + a.serie : zeit}`;
    return `${g}Bundesanleihe ${zeit}`;
  }
  return `${a.e} ${kp(a.kupon)} bis ${fj}`;
}
// amtliche Namen, wo der kurze Name anders lautet
const VOLL = {rentenbank: 'Landwirtschaftliche Rentenbank', lbank: 'Landeskreditbank Baden-Württemberg – Förderbank (L-Bank)', bayernlabo: 'Bayerische Landesbodenkreditanstalt (BayernLabo)',
  efsf: 'Europäische Finanzstabilisierungsfazilität (EFSF)', esm: 'Europäischer Stabilitätsmechanismus (ESM)', weltbank: 'Internationale Bank für Wiederaufbau und Entwicklung (Weltbank)',
  ida: 'Internationale Entwicklungsorganisation (IDA, Weltbankgruppe)', ebrd: 'Europäische Bank für Wiederaufbau und Entwicklung (EBRD)', landgemeinsam: 'Mehrere Bundesländer gemeinsam',
  landhh: 'Freie und Hansestadt Hamburg', landhb: 'Freie Hansestadt Bremen', landby: 'Freistaat Bayern', landsn: 'Freistaat Sachsen', landth: 'Freistaat Thüringen'};
const emittent = a => a.gruppe === 'bund' ? 'Bundesrepublik Deutschland' : a.gruppe === 'staat' ? LAND[a.land][1] : VOLL[a.ek] || (a.gruppe === 'land' && a.ek.startsWith('land') ? 'Land ' + a.e : a.e);

/* ---------- Bundkurve und Risikoaufschlag ---------- */
let KURVE = [];
// Konventionelle Bundeswertpapiere mit frischem Kurs; nah beieinander liegende Laufzeiten werden gemittelt
function kurveBauen(L) {
  const P = L.filter(a => a.gruppe === 'bund' && !a.gruen && !a.alt && a.jahre > 0.04).map(a => [a.jahre, a.rendite]).sort((x, y) => x[0] - y[0]);
  const K = [];
  let b = null;
  for (const [x, y] of P) {
    const w = x < 2 ? 0.25 : x < 10 ? 0.5 : 1;
    if (b && x - b.x0 < w) { b.sx += x; b.sy += y; b.n++; continue; }
    if (b) K.push([b.sx / b.n, b.sy / b.n]);
    b = {x0: x, sx: x, sy: y, n: 1};
  }
  if (b) K.push([b.sx / b.n, b.sy / b.n]);
  return K;
}
function bundBei(j) {
  const K = KURVE;
  if (!K.length || !ok(j)) return null;
  if (j <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (j <= K[i][0]) { const [x0, y0] = K[i - 1], [x1, y1] = K[i]; return y0 + (y1 - y0) * (j - x0) / (x1 - x0); }
  return K[K.length - 1][1];
}

/* ---------- Rechnen ---------- */
function plusMonate(t, m) {
  const d = new Date(t), tag = d.getUTCDate();
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, 1));
  const letzter = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(tag, letzter));
  return x.getTime();
}
// Zahlungen je 100 € Nennwert nach dem Zeitpunkt ab: Zinsen im Abstand der Zinszahlung, rückwärts von der Fälligkeit
function plan(a, ab) {
  const f = utc(a.faellig), m = INTERVALL[a.zins] || 12, c = a.kupon > 0 ? a.kupon * m / 12 : 0;
  const T = [];
  if (c > 0) for (let k = 0; k < 400; k++) { const t = plusMonate(f, -m * k); if (t <= ab) break; T.unshift({t, cf: c}); }
  if (!T.length || T[T.length - 1].t !== f) T.push({t: f, cf: 0});
  T[T.length - 1].cf += 100;
  return {T, m, c};
}
// Kurs ohne Stückzinsen je 100 € Nennwert zum Zeitpunkt t bei der Rendite y (jährliche Verzinsung, Tage / 365,25)
function sauber(P, t, y) {
  let voll = 0;
  for (const z of P.T) if (z.t > t) voll += z.cf / Math.pow(1 + y, (z.t - t) / JAHR);
  if (!(P.c > 0)) return voll;
  const n = P.T.find(z => z.t > t);
  if (!n) return voll;
  const v = plusMonate(n.t, -P.m);
  return voll - P.c * Math.max(0, Math.min(1, (t - v) / (n.t - v)));
}
function renditeAus(a, P, t) {
  let lo = -0.5, hi = 2;
  for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (sauber(P, t, mid) > a.kurs) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const stueck = a => (ok(a.stk) && a.stk > 0 ? a.stk : a.gruppe === 'bund' ? 0.01 : 1000);
const mindest = a => Math.max(ok(a.min) ? a.min : 0, stueck(a));
const minKosten = a => mindest(a) * (a.kurs + (ok(a.stz) ? a.stz : 0)) / 100;
// Für den Betrag so viel Nennwert, wie in ganzen Stückelungen hineinpasst
function rechne(a, A) {
  const P = plan(a, Date.now());
  const preis = a.kurs / 100, stz = ok(a.stz) && a.stz > 0 ? a.stz / 100 : 0, stk = stueck(a);
  let N = Math.floor((A > 0 ? A : 0) / (preis + stz) / stk + 1e-9) * stk;
  const r = {a, A, P, weg: false};
  if (N < mindest(a)) { r.weg = true; N = mindest(a); }
  N = Math.round(N * 100) / 100;
  r.N = N;
  r.kosten = N * preis;
  r.stzB = N * stz;
  r.gesamt = r.kosten + r.stzB;
  r.n = P.c > 0 ? P.T.length : 0;
  r.zinsen = N / 100 * P.c * r.n;
  r.diff = N - r.kosten;
  r.ertrag = r.zinsen + r.diff - r.stzB;
  return r;
}
// Für den Inflationsrechner: von dem, was du zahlst, gleichmäßig bis zu dem, was mit Zinsen und Rückzahlung zurückkommt
function inflOpt(r) {
  const T = Math.max(r.a.jahre, 1 / 365), f = 1 + r.ertrag / r.gesamt, jahre = steuerOpt(r).jahre;
  return {name: 'Anleihe', mit: 'der Anleihe', wo: 'Im Depot', jahre: T, ein: () => r.gesamt, wert: t => r.gesamt * f ** (t / T), steuer: () => ({jahre}),
    hinweis: r.P.c > 0 && r.n > 1 ? 'Zinsen, die vor dem Ende kommen, sind hier nicht neu angelegt.' : ''};
}
// Erträge je Kalenderjahr: gezahlte Stückzinsen im Kaufjahr (negativ), Zinsen im Jahr der Zahlung, Kursgewinn oder -verlust bei der Rückzahlung
function steuerOpt(r) {
  const m = new Map(), add = (t, v) => { const j = new Date(t).getUTCFullYear(); m.set(j, (m.get(j) || 0) + v); };
  add(Date.now(), -r.stzB);
  if (r.P.c > 0) for (const z of r.P.T) add(z.t, r.N / 100 * r.P.c);
  add(utc(r.a.faellig), r.diff);
  const jahre = [...m].sort((x, y) => x[0] - y[0]).map(([, v]) => Math.round(v * 100) / 100);
  return {ertrag: Math.round(r.ertrag * 100) / 100, was: 'Ertrag', wann: 'bis ' + datum(r.a.faellig), jahre,
    hinweis: 'Gerechnet Jahr für Jahr: Zinsen zählen in dem Jahr, in dem sie gezahlt werden, ein Kursgewinn im Jahr der Rückzahlung, und der Freibetrag gilt in jedem Jahr einmal. Beim Kauf gezahlte Stückzinsen verrechnet die Bank als negative Erträge mit den nächsten Zinsen. Ein Kursverlust bei der Rückzahlung mindert die Steuer nur zusammen mit anderen Kapitalerträgen; das ist hier nicht eingerechnet, Ordergebühren auch nicht.'};
}

/* ---------- Filter ---------- */
const MIT_EM = new Set(['foerder', 'bank', 'firma']);  // Gruppen mit einer Auswahl nach Emittent
const mitEm = () => !S.gr || MIT_EM.has(S.gr);
const ratingPasst = (a, k) => !k || (k === 'mit' ? !!a.rt : k === 'ohne' ? !a.rt : k === 'aa' ? ['aaa', 'aa'].includes(a.rt?.kl) : a.rt?.kl === k);
function passt(a, ohne) {
  if (S.gr && a.gruppe !== S.gr) return false;
  if (ohne !== 'lz') { const [lo, hi] = LZB[S.lz] || LZB['']; if (!(a.jahre > lo && a.jahre <= hi)) return false; }
  if (ohne !== 'x') {
    if (S.gr === 'bund' && S.art && (S.art === 'gruen' ? !a.gruen : a.art !== S.art)) return false;
    if (S.gr === 'land' && S.bl && blVon(a) !== S.bl) return false;
    if (S.gr === 'foerder' && S.fb && fbArt(a) !== S.fb) return false;
    if (S.gr === 'bank' && S.pf && (S.pf === 'pfand') !== !!a.pfand) return false;
    if (S.gr === 'staat' && S.land && a.land !== S.land) return false;
    if ((!S.gr && !ratingPasst(a, S.ra)) || (S.gr === 'firma' && !ratingPasst(a, S.rt))) return false;
  }
  if (ohne !== 'em' && S.em && mitEm() && a.ek !== S.em) return false;
  return true;
}
// der Bund ist der Maßstab, sein Aufschlag ist null
const aufVon = a => (a.gruppe === 'bund' ? 0 : a.auf ?? 99);
const SORTF = {
  rendite: (x, y) => y.rendite - x.rendite || x.jahre - y.jahre,
  faellig: (x, y) => x.jahre - y.jahre || y.rendite - x.rendite,
  kupon: (x, y) => (y.kupon ?? -1) - (x.kupon ?? -1) || y.rendite - x.rendite,
  kurs: (x, y) => x.kurs - y.kurs || y.rendite - x.rendite,
  aufschlag: (x, y) => aufVon(x) - aufVon(y) || y.rendite - x.rendite,
};

/* ---------- Aufbau ---------- */
function bauen() {
  const el = $('an-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  el.innerHTML = `
  <section class="wrap" aria-label="Anleihen-Rechner">
    <div class="card">
      <form class="controls anform" id="anform" autocomplete="off" novalidate>
        <fieldset class="ctl angrctl"><legend>Herausgeber</legend>
          <div class="seg angr">${WAHL.map(([v, t]) => `<input type="radio" name="angr" id="angr-${v || 'alle'}" value="${v}"${v === S.gr ? ' checked' : ''}><label for="angr-${v || 'alle'}">${esc(t)}</label>`).join('')}</div>
        </fieldset>
        <div class="ctl"><label for="anbetrag">Betrag</label><div class="unit"><input type="text" id="anbetrag" inputmode="numeric" autocomplete="off" value="${fmt(S.betrag)}"><span>€</span></div></div>
        <fieldset class="ctl anlzctl"><legend>Restlaufzeit bis zur Rückzahlung</legend>
          <div class="seg anlz">${LZ.map(([v, t, k]) => `<input type="radio" name="anlz" id="anlz-${v || 'alle'}" value="${v}"${v === S.lz ? ' checked' : ''}><label for="anlz-${v || 'alle'}"><span class="lzl">${esc(t)}</span><span class="lzk" aria-hidden="true">${esc(k)}</span></label>`).join('')}</div>
        </fieldset>
        <fieldset class="ctl fart anbreit"><legend id="anfxl">Art</legend><div class="chips" id="anfx"></div><p class="hint" id="anfxn" hidden>Nur für einige Emittenten ist ein Rating hinterlegt. Bei den übrigen zeigt der Aufschlag zum Bund das Risiko.</p></fieldset>
        <div class="fgrid anbreit">
          <div class="ctl" id="anemw"><label for="anem">Emittent</label><select id="anem"></select></div>
          <div class="ctl"><label for="ansort">Sortieren nach</label><select id="ansort"></select></div>
        </div>
        <p class="anzurp anbreit"><button type="button" class="linkbtn" id="anzur" hidden></button></p>
      </form>
      <div class="result" id="anres" aria-live="polite">
        <div class="rlogo" id="anlogo"></div>
        <div class="kick"><span class="badge" id="anbadge" hidden></span></div>
        <h2 id="anname" tabindex="-1">Anleihen werden geladen …</h2>
        <p class="num" id="annum">–</p>
        <p class="sub" id="ansub"></p>
        <div class="stats" id="anstats"></div>
      </div>
      <div class="stx" id="stx-an" hidden></div>
      <div class="inf" id="inf-an" hidden></div>
      <div class="info" id="aninfo"></div>
    </div>
  </section>
  <section class="wrap sec bssec" aria-labelledby="anlh">
    <div class="lhead"><h2 id="anlh" tabindex="-1">Alle Anleihen</h2><button type="button" class="linkbtn" id="anhoch">Filter ändern</button></div>
    <p class="fcount" id="ancount" aria-live="polite"></p>
    <ol class="bsl anl" id="anl"><li class="leer">Anleihen werden geladen …</li></ol>
    <div class="mehr"><button type="button" class="pill ghost" id="analle" hidden>Alle anzeigen</button></div>
    <p class="cnote" id="annote"></p>
  </section>
  <section class="wrap sec" aria-labelledby="ankh">
    <h2 id="ankh">Zinskurve</h2>
    <p class="lead2">Wie viel Rendite es für welche Restlaufzeit gibt. Je höher ein Punkt über der Linie der Bundeswertpapiere liegt, desto mehr Risiko sieht der Markt.</p>
    <div class="card ankcard">
      <ul class="anleg" id="anleg"></ul>
      <div class="chart ankurve" id="ankurve"></div>
      <p class="cnote" id="anknote"></p>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="anrh">
    <h2 id="anrh">Was das Rating bedeutet</h2>
    <p class="lead2">Ratingagenturen schätzen, wie sicher ein Emittent seine Schulden zurückzahlt. Je schwächer die Note, desto höher das Risiko und meist auch die Rendite.</p>
    <div class="card anrcard">
      <ol class="anskala" id="anskala"></ol>
      <p class="cnote">Die Noten von S&amp;P und Fitch, darunter die von Moody’s. Plus und Minus (bei Moody’s 1 bis 3) stufen innerhalb einer Note ab.</p>
    </div>
    <h3 class="anh3">Ratings in diesem Vergleich</h3>
    <ul class="anrl" id="anrl"></ul>
    <p class="cnote">Bonitätsnoten der Emittenten mit Quelle und Stand; sie gelten für den Emittenten, nicht für jede einzelne Anleihe. Für die übrigen Emittenten ist hier kein Rating hinterlegt, das heißt nicht, dass sie keines haben. Für alle Anleihen zeigt die Liste den Risikoaufschlag: wie viel mehr Rendite der Markt im Vergleich zu Bundeswertpapieren mit gleicher Restlaufzeit verlangt.</p>
  </section>
  <section class="wrap sec" aria-labelledby="anwh">
    <h2 id="anwh">Gut zu wissen</h2>
    <ul class="bsweg anwis">
      <li><b>Kurs in Prozent</b><p>Anleihen werden in Prozent des Nennwerts gehandelt. Bei einem Kurs von 97 % zahlst du für 1.000 € Nennwert 970 €. Am Ende zahlt der Emittent 100 % zurück.</p></li>
      <li><b>Kupon und Rendite</b><p>Der Kupon ist der feste Zins auf den Nennwert. Die Rendite rechnet den Kaufkurs mit ein: Sie zeigt, was du im Jahr bekommst, wenn du bis zum Ende hältst.</p></li>
      <li><b>Stückzinsen</b><p>Beim Kauf zahlst du dem Verkäufer die Zinsen seit dem letzten Zinstermin. Du bekommst sie mit der nächsten Zinszahlung zurück.</p></li>
      <li><b>Zinsen am Markt</b><p>Steigen die Marktzinsen, fällt der Kurs, umso stärker, je länger die Restlaufzeit. Wer bis zum Ende hält, bekommt trotzdem 100 % zurück.</p></li>
      <li><b>Kein Einlagenschutz</b><p>Anleihen sind keine Bankeinlagen. Zahlt der Emittent nicht, kann Geld verloren gehen. Das gilt auch für Anleihen von Banken. Bei Bund, KfW und Rentenbank steht der Bund dafür ein, bei Staatsanleihen anderer Länder der jeweilige Staat.</p></li>
      <li><b>Pfandbriefe</b><p>Banken sichern sie mit eigenen Krediten ab, die sie getrennt führen: mit Krediten auf Immobilien oder an Staat und Gemeinden. Darum bringen sie meist weniger Rendite als ungesicherte Anleihen derselben Bank.</p></li>
      <li><b>Auch Staaten haben ein Risiko</b><p>Griechenland hat 2012 umgeschuldet: Anleger bekamen weniger zurück als den Nennwert. Wie viel Risiko der Markt bei einem Staat sieht, zeigt der Aufschlag zum Bund.</p></li>
      <li><b>Gebühren</b><p>Beim Kauf über die Börse kostet jede Order Gebühren. Bei kleinen Beträgen und kurzen Laufzeiten fressen sie einen großen Teil der Rendite.</p></li>
    </ul>
  </section>`;
  const form = $('anform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    if (e.target.id !== 'anbetrag') return;
    const v = geld(e.target);
    if (!(v > 0 && v <= 1e9)) return;
    S.betrag = v; S.zeig = TOP; speichern(); planen();
  });
  form.addEventListener('change', e => {
    if (e.target.name === 'angr') { S.gr = e.target.value; S.em = ''; vorne(); speichern(); filterUi(); alles(); }
    else if (e.target.name === 'anlz') { S.lz = e.target.value; vorne(); speichern(); liste(); }
  });
  form.addEventListener('focusout', e => { if (e.target.id === 'anbetrag') e.target.value = fmt(S.betrag); });
  $('anfx').addEventListener('change', e => {
    const v = e.target.value;
    const f = Object.keys(CHIP).find(k => CHIP[k] === e.target.name);
    if (!f) return;
    S[f] = v;
    // ein Emittent, den der neue Filter ausblendet, wird abgewählt statt einer leeren Liste
    if (S.em && !S.doc?.L.some(a => passt(a, 'lz'))) S.em = '';
    // die Zinskurve hebt die Auswahl hervor
    vorne(); speichern(); emUi(); liste(); kurve();
  });
  $('anem').addEventListener('change', e => {
    S.em = e.target.value; vorne();
    // umgekehrt: Filter, die alle Anleihen dieses Emittenten ausblenden, werden gelöst
    if (S.em && S.doc && !S.doc.L.some(a => passt(a))) {
      if (!S.doc.L.some(a => passt(a, 'lz'))) S[CHIP_GR[S.gr]] = '';
      if (!S.doc.L.some(a => passt(a))) { S.lz = ''; const l = $('anlz-alle'); if (l) l.checked = true; }
    }
    speichern(); filterUi(); liste(); kurve();
  });
  $('ansort').addEventListener('change', e => { S.sort = e.target.value; vorne(); speichern(); liste(); });
  $('analle').addEventListener('click', mehrZeigen);
  $('anzur').addEventListener('click', () => rollen($('anlh')));
  $('anhoch').addEventListener('click', () => rollen(form.closest('.card'), form.querySelector('input[name=angr]:checked')));
  $('anl').addEventListener('click', e => {
    const b = e.target.closest('button.bsk');
    if (!b) return;
    const isin = b.dataset.isin, auf = !S.offen.has(isin);
    if (auf) S.offen.add(isin); else S.offen.delete(isin);
    const li = b.closest('li');
    li.classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    const d = li.querySelector('.bsd');
    if (!d) return;
    if (auf) { const a = S.doc?.L.find(x => x.isin === isin); d.innerHTML = a ? details(a) : ''; }
    d.hidden = !auf;
    if (auf) pfad(isin);
  });
  $('aninfo').addEventListener('click', e => { const b = e.target.closest('[data-zeige]'); if (b) zeige({isin: b.dataset.zeige}); });
  $('anrl').addEventListener('click', e => { const b = e.target.closest('[data-em]'); if (b) zeige({em: b.dataset.em}); });
  $('anskala').addEventListener('click', e => { const b = e.target.closest('[data-em]'); if (b) zeige({em: b.dataset.em}); });
}
// nach einer neuen Auswahl beginnt die Liste wieder von vorn
const vorne = () => { S.zeig = TOP; S.vorn = ''; };
function rollen(el, fokus = el) {
  el?.scrollIntoView({block: 'start', behavior: bewegt() ? 'smooth' : 'auto'});
  fokus?.focus({preventScroll: true});
}
let planT = 0;
const planen = () => { clearTimeout(planT); planT = setTimeout(liste, 120); };

// Gruppen ohne Anleihen sperren; fehlt die gewählte, gilt die erste mit Anleihen. Die Dokumente der Gruppen in EXTRA
// kommen einzeln: Solange eines noch lädt, bleibt seine Gruppe wählbar.
const laedt = g => (g ? !!EXTRA[g] && !S.fertig.has(g) : GRUPPEN.some(([x]) => laedt(x)));
const kommtNoch = () => laedt(S.gr) && !(S.gr && S.doc?.L.some(a => a.gruppe === S.gr));
function gruppenUi() {
  if (!S.doc) return;
  const da = g => !g || S.doc.L.some(a => a.gruppe === g);
  if (!da(S.gr) && !laedt(S.gr)) S.gr = (GRUPPEN.find(([g]) => da(g)) || GRUPPEN[0])[0];
  for (const [g] of WAHL) {
    const r = $('angr-' + (g || 'alle'));
    if (!r) continue;
    r.disabled = !da(g) && !laedt(g);
    r.checked = g === S.gr;
  }
}
// je Filter (Feld in S) der Name seiner Auswahl
const CHIP = {art: 'anart', land: 'anland', bl: 'anbl', fb: 'anfb', pf: 'anpf', rt: 'anrt', ra: 'anra'};
const CHIP_GR = {'': 'ra', bund: 'art', staat: 'land', land: 'bl', foerder: 'fb', bank: 'pf', firma: 'rt'};
const EMG = {bund: 'Bund', staat: 'Staaten', land: 'Bundesländer und Städte', foerder: 'EU und Förderbanken', bank: 'Banken', firma: 'Unternehmen'};
// die Emittenten der Gruppe; bei „Alle“ nach Gruppen geordnet
function emUi() {
  const emw = $('anemw'), sel = $('anem');
  if (!emw || !sel) return;
  emw.hidden = !mitEm();
  if (emw.hidden || !S.doc) return;
  const G = new Map(), m = new Map();  // Gruppe → Emittenten, und alle zusammen
  for (const a of S.doc.L) if (!S.gr || a.gruppe === S.gr) { if (!G.has(a.gruppe)) G.set(a.gruppe, new Map()); const n = a.gruppe === 'bund' ? emittent(a) : a.e; G.get(a.gruppe).set(a.ek, n); m.set(a.ek, n); }
  if (S.em && !m.has(S.em) && !laedt(S.gr)) S.em = '';
  const opt = M => [...M].sort((x, y) => x[1].localeCompare(y[1], 'de')).map(([k, e]) => `<option value="${esc(k)}">${esc(e)}</option>`).join('');
  sel.innerHTML = '<option value="">Alle Emittenten</option>' + (S.gr ? opt(m) : GRUPPEN.filter(([g]) => G.has(g)).map(([g]) => `<optgroup label="${esc(EMG[g])}">${opt(G.get(g))}</optgroup>`).join(''));
  sel.value = m.has(S.em) ? S.em : '';
  S.emName = m.get(S.em) || '';
}
// Filter, die zum gewählten Herausgeber passen
function filterUi() {
  if (!S.gebaut) return;
  gruppenUi();
  const fx = $('anfx'), leg = $('anfxl');
  const chips = (name, L, wert, vor = () => '') => (S.chipText = Object.fromEntries(L), L).map(([v, t]) => `<input type="radio" name="${name}" id="${name}-${v || 'alle'}" value="${v}"${v === wert ? ' checked' : ''}><label for="${name}-${v || 'alle'}">${vor(v)}${esc(t)} <span class="cnt"></span></label>`).join('');
  if (S.gr === 'bund') { leg.textContent = 'Art'; fx.innerHTML = chips('anart', ARTEN, S.art); }
  else if (S.gr === 'staat' || S.gr === 'land') {
    // nur Staaten oder Bundesländer, von denen es gerade Anleihen gibt, die mit den meisten zuerst
    const staat = S.gr === 'staat', f = staat ? 'land' : 'bl', n = new Map();
    for (const a of S.doc?.L || []) if (a.gruppe === S.gr) { const k = staat ? a.land : blVon(a), x = n.get(k) || [k === 'staedte' ? 'Städte' : a.e, 0]; x[1]++; n.set(k, x); }
    if (S[f] && !n.has(S[f]) && !laedt(S.gr)) S[f] = '';
    const L = [...n].sort((x, y) => (x[0] === 'staedte') - (y[0] === 'staedte') || y[1][1] - x[1][1] || x[1][0].localeCompare(y[1][0], 'de')).map(([k, x]) => [k, x[0]]);
    leg.textContent = staat ? 'Land' : 'Bundesland'; fx.innerHTML = chips(CHIP[f], [['', 'Alle'], ...L], S[f], v => (v && staat ? flagge(v, 'flc') : ''));
  }
  else if (S.gr === 'foerder') { leg.textContent = 'Art'; fx.innerHTML = chips('anfb', FBF, S.fb); }
  else if (S.gr === 'bank') { leg.textContent = 'Art'; fx.innerHTML = chips('anpf', PFF, S.pf); }
  else { const f = CHIP_GR[S.gr]; leg.textContent = 'Rating des Emittenten'; fx.innerHTML = chips(CHIP[f], f === 'ra' ? RAF : RTF, S[f]); }
  $('anfxn').hidden = !!S.gr && S.gr !== 'firma';
  emUi();
  const so = SORT.filter(s => S.gr !== 'bund' || s[0] !== 'aufschlag');
  $('ansort').innerHTML = so.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('');
  $('ansort').value = so.some(s => s[0] === S.sort) ? S.sort : 'rendite';
}
function zaehler() {
  const f = CHIP_GR[S.gr], alt = S[f];
  for (const inp of document.querySelectorAll(`#anfx input[name=${CHIP[f]}]`)) {
    S[f] = inp.value;
    const n = S.doc ? S.doc.L.filter(a => passt(a, 'em')).length : 0;  // ohne den gewählten Emittenten
    const c = inp.nextElementSibling?.querySelector('.cnt');
    if (c) c.textContent = nf(0).format(n);
    inp.disabled = !n && !inp.checked;
  }
  S[f] = alt;
}

/* ---------- Ergebnis oben ---------- */
function zaehle(n, v, f) {
  if (!n) return;
  const alt = Number(n.dataset.v);
  n.dataset.v = v;
  cancelAnimationFrame(n._r);
  if (!bewegt() || !isFinite(alt) || alt === v) { n.textContent = f(v); return; }
  const t0 = performance.now();
  const schritt = t => { const k = Math.min(1, (t - t0) / 520), e = 1 - Math.pow(1 - k, 3); n.textContent = f(alt + (v - alt) * e); if (k < 1) n._r = requestAnimationFrame(schritt); };
  n._r = requestAnimationFrame(schritt);
}
function held(a, n, ab, was) {
  const st = ST();
  S.held = a ? a.isin : null;
  kurveMarke();
  if (!a) {
    $('anname').textContent = !(S.betrag > 0) ? 'Bitte gib einen Betrag ein.' : !S.doc ? (S.fehler || 'Anleihen werden geladen …') : kommtNoch() ? 'Anleihen werden geladen …'
      : ab ? `Diese Anleihen gibt es erst ab rund ${eur0(ab)}.` : 'Keine Anleihe passt zu deiner Auswahl.';
    $('anbadge').hidden = true; $('anlogo').innerHTML = ''; $('annum').textContent = '–'; $('ansub').textContent = ''; $('anstats').innerHTML = ''; $('aninfo').innerHTML = '';
    st?.zeige('stx-an', null);
    IN()?.zeige('inf-an', null);
    return;
  }
  const r = rechne(a, S.betrag), rt = a.rt;
  $('anlogo').innerHTML = logo(a, 'lg-hero');
  // bei Unternehmen ohne das Jahr im Namen, das Datum steht dahinter
  const kurz = a.gruppe !== 'bund' && a.kupon !== null;
  $('anname').innerHTML = `${esc(kurz ? `${a.e} ${kp(a.kupon)}` : a.name)} <span>${esc((kurz ? 'bis ' : 'fällig am ') + datum(a.faellig))}</span>`;
  const b = $('anbadge');
  b.textContent = n > 1 ? `${was} von ${nf(0).format(n)} Anleihen` : 'Einzige passende Anleihe';
  b.hidden = false;
  const num = $('annum');
  if (!num.querySelector('.anv')) num.innerHTML = '<span class="sr">Rendite im Jahr: </span><span class="anv"></span><small>%</small>';
  zaehle(num.querySelector('.anv'), a.rendite, v => minus(nf(2).format(v)));
  $('ansub').textContent = `Rendite im Jahr bis zur Rückzahlung, beim Kurs von ${kurs(a.kurs)}` + (a.kupon !== null ? ` und ${kp(a.kupon)} Kupon.` : ', ohne Kupon.');
  const opt = steuerOpt(r), an = !!st?.offen('stx-an'), netto = an ? st.rechne(opt).netto : r.ertrag;
  const stats = [[netto, `Ertrag ${an ? 'nach' : 'vor'} Steuern bis ${monat(a.faellig)}`], [r.gesamt, `Du zahlst für ${geldText(r.N)} Nennwert`]];
  const box = $('anstats');
  if (box.children.length !== 3) box.innerHTML = '<div class="stat"><b></b><span></span></div>'.repeat(3);
  stats.forEach(([v, l], i) => { const s = box.children[i]; zaehle(s.querySelector('b'), Math.round(v * 100) / 100, eur2); s.querySelector('span').textContent = l; });
  const last = box.children[2];
  last.querySelector('b').textContent = rt ? rt.kurz : ok(a.auf) ? pkt(a.auf) : '–';
  last.querySelector('span').textContent = rt ? (a.gruppe === 'bund' ? 'Rating des Bundes' : 'Rating ' + (RATING[a.ek]?.name || a.e)) : 'Aufschlag zum Bund';
  st?.zeige('stx-an', opt);
  IN()?.zeige('inf-an', inflOpt(r));
  const zinsen = r.P.c > 0 ? `Zinsen ${ZINS_TEXT[r.P.m] || ''}, nächste am ${datumT(r.P.T[0].t)}` : 'ohne laufende Zinsen';
  const fakten = [artName(a), zinsen, 'Restlaufzeit ' + rest(a.jahre), a.datum ? 'Kurs vom ' + datum(a.datum) : ''].filter(Boolean);
  const warn = [];
  if (r.weg) warn.push(`Mindestanlage ${geldText(mindest(a))} Nennwert: Das kostet gerade ${eur2(r.gesamt)}.`);
  const ri = risiko(a.auf);
  if (a.gruppe !== 'bund' && ri && ri.i >= 3) warn.push(`Hoher Risikoaufschlag von ${pkt(a.auf)}: Der Markt sieht ein deutlich höheres Ausfallrisiko als bei sicheren Emittenten.`);
  $('aninfo').innerHTML = `<p>${esc(fakten.join(' · '))}</p>${warn.map(w => `<p class="warn">${esc(w)}</p>`).join('')}<div class="links">`
    + `${vglKnopf(a)}<button type="button" class="linkbtn" data-zeige="${esc(a.isin)}">Alle Details zur Anleihe ›</button>`
    + `<a href="https://www.comdirect.de/inf/anleihen/${esc(a.isin)}" target="_blank" rel="noopener">Kurs und Chart bei comdirect ›</a></div>`;
}
// mit Zins und Jahr der Rückzahlung; beim Bund steht beides schon im Namen
function vglKnopf(a) {
  const name = a.gruppe !== 'bund' && a.kupon !== null ? `${a.e} ${kp(a.kupon)} ${a.faellig.slice(0, 4)}` : a.name;
  return window.anlageVergleich?.knopf({key: 'an:' + a.isin, name}) || '';
}

/* ---------- Liste ---------- */
function fk(cls, b, s) { return `<span class="fk ${cls}"><b>${b}</b><span>${s}</span></span>`; }
const did = isin => 'and-' + isin;
// 30 Tage kein Umsatz an der Börse: der Kurs ist nur gestellt (Bundeswertpapiere bekommt man immer)
const ohneUmsatz = a => a.gruppe !== 'bund' && a.v30 === 0;
// kurz vor der Rückzahlung verzerrt schon ein paar Cent beim Kurs die auf ein Jahr hochgerechnete Rendite
const kurzVorEnde = a => a.gruppe !== 'bund' && a.jahre < 0.25;
const sehrRiskant = a => a.gruppe !== 'bund' && risiko(a.auf)?.i === RISIKO.length - 1;
const AUFSCHLAG = new Set(['staat', 'land', 'foerder', 'bank']);
const BAIL = ['https://www.bafin.de/SharedDocs/Veroeffentlichungen/DE/Merkblatt/BA/mb_haftungskaskade_bankenabwicklung.html', 'BaFin: Wer bei der Abwicklung einer Bank haftet'];
const PFGES = ['https://www.gesetze-im-internet.de/pfandbg/__30.html', 'Pfandbriefgesetz § 30'];
const quelle = ([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
function zeile(a) {
  // Ratings sind nur für den Bund und einige Unternehmen hinterlegt: In den übrigen Gruppen und bei „Alle“ steht der Aufschlag in der Spalte
  const auf = S.offen.has(a.isin), rt = a.rt, mitAuf = AUFSCHLAG.has(a.gruppe) || (!S.gr && a.gruppe !== 'bund');
  const sub = [a.kupon !== null ? kp(a.kupon) + ' Kupon' : 'ohne Kupon', 'fällig ' + datum(a.faellig), a.gruppe === 'firma' && !mitAuf && ok(a.auf) ? 'Aufschlag ' + pkt(a.auf) : '', mitAuf && rt ? 'Rating ' + rt.kurz : '',
    a.gruen ? 'grün' : '', a.pfand ? PFAND[a.pfand] : '', a.nachrang ? 'nachrangig' : '', a.alt && a.datum ? 'Kurs vom ' + datum(a.datum) : ohneUmsatz(a) ? '30 Tage ohne Umsatz' : ''].filter(Boolean).join(' · ');
  return `<li class="bsr${auf ? ' auf' : ''}" id="anr-${esc(a.isin)}"><button type="button" class="bsk" data-isin="${esc(a.isin)}" aria-expanded="${auf}" aria-controls="${did(a.isin)}">${logo(a, 'lg-row')}`
    + `<span class="bsm"><b>${esc(a.name)}</b><small>${esc(sub)}</small></span><span class="bsz">`
    + fk('k1', esc(pz(a.rendite)), 'Rendite im Jahr') + fk('k2', esc(kurs(a.kurs)), 'Kurs') + fk('k3', esc(rest(a.jahre)), 'Restlaufzeit')
    + (mitAuf ? fk('k4', esc(pkt(a.auf)), 'Aufschlag zum Bund') : fk('k4', esc(rt ? rt.kurz : '–'), 'Rating'))
    + `</span>${CHEV}</button><div class="bsd" id="${did(a.isin)}"${auf ? '' : ' hidden'}>${auf ? details(a) : ''}</div></li>`;
}
// jede Zeile teilt sich den Platz selbst auf: So passt „Bundesschatzanweisung“ neben „Art“
const dl = rows => rows.filter(z => z && z[1] != null && z[1] !== '').map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
function details(a) {
  const r = rechne(a, S.betrag), P = r.P, rt = a.rt;
  const fuer = [['Nennwert', geldText(r.N)], [`Kaufpreis (Kurs ${kurs(a.kurs)})`, eur2(r.kosten)], r.stzB > 0 ? ['Stückzinsen', eur2(r.stzB)] : null,
    ['Du zahlst', eur2(r.gesamt)], P.c > 0 ? [`Zinsen (${r.n} ${r.n === 1 ? 'Zahlung' : 'Zahlungen'})`, eur2(r.zinsen)] : null,
    ['Rückzahlung am ' + datum(a.faellig), eur2(r.N)], [r.diff >= 0 ? 'Kursgewinn' : 'Kursverlust', eur2(r.diff)], ['Ertrag vor Steuern', eur2(r.ertrag)]];
  const anl = [['Emittent', emittent(a)], MIT_EM.has(a.gruppe) && LAND[a.land] ? ['Sitz des Emittenten', LAND[a.land][0]] : null, ['Art', artName(a)],
    ['ISIN', a.isin], ['WKN', a.wkn], ['Kupon', a.kupon !== null ? kp(a.kupon) + ' im Jahr' : 'keiner, Ertrag über den Kurs'],
    P.c > 0 ? ['Zinszahlung', `${ZINS_TEXT[P.m] || ''}, nächste am ${datumT(P.T[0].t)}`] : null, ['Fälligkeit', datum(a.faellig)],
    ['Ausgegeben', a.ausgabe ? datum(a.ausgabe) : null], ['Volumen', menge(a.volumen)], ['Kleinste Stückelung', geldText(stueck(a))],
    ['Gehandelt in 30 Tagen', ohneUmsatz(a) ? 'nichts' : ok(a.v30) && a.v30 > 0 ? menge(a.v30) : null], ['Kurs vom', a.datum ? datum(a.datum) : null]];
  let risk = '';
  if (rt) risk += `<dl>${dl(rt.noten.map(x => [x.ag, x.note + (x.aus ? ', Ausblick ' + x.aus : '') + (x.stand ? ` (${x.stand})` : '')]))}</dl>`;
  else risk += `<p class="anrp">${a.gruppe === 'staat' ? 'Für andere Staaten sind hier keine Ratings hinterlegt.' : 'Für diesen Emittenten ist hier kein Rating hinterlegt.'}</p>`;
  if (rt?.haftung) risk += `<p class="anrp">${esc(rt.haftung)}</p>`;
  if (a.gruppe === 'staat') risk += `<p class="anrp">${esc(`Schuldner ist der Staat selbst: ${LAND[a.land][1]}.`)}</p>`;
  if (a.gruppe === 'land') risk += `<p class="anrp">${esc(a.ek === 'landgemeinsam' ? 'Mehrere Bundesländer geben diese Anleihe gemeinsam aus.' : a.ek === 'nrwstaedteanleihe' ? 'Mehrere Städte in Nordrhein-Westfalen geben diese Anleihe gemeinsam aus.'
    : `Schuldner ist ${blVon(a) === 'staedte' ? 'die Stadt' : 'das Bundesland'} selbst.`)}</p>`;
  if (a.gruppe === 'bank') risk += a.pfand
    ? `<p class="anrp">Pfandbriefe sind vom Bail-in ausgenommen.${a.land === 'DE' ? ' Geht die Bank pleite, fallen die Kredite hinter dem Pfandbrief nicht in die Insolvenzmasse.' : ''}</p>`
    : '<p class="anrp">Keine Einlage: Gerät eine Bank in Schieflage, kann die Aufsicht ihre ungesicherten Anleihen herabsetzen oder in Eigenkapital umwandeln (Bail-in).</p>';
  const ri = risiko(a.auf);
  if (a.gruppe !== 'bund' && ri) risk += `<p class="anrp anauf">${meter(ri)}<span>Risikoaufschlag <b>${esc(pkt(a.auf))}</b> (${esc(ri.t)}) gegenüber Bundeswertpapieren mit gleicher Restlaufzeit.</span></p>`;
  if (ok(a.mdur) && a.mdur > 0.05) risk += `<p class="anrp">Steigen die Marktzinsen um einen Prozentpunkt, fällt der Kurs um etwa ${esc(nf(1).format(a.mdur))}${NB}%.</p>`;
  const qu = [...(rt ? rt.quellen.map(q => [q.u, q.t]) : []), ...(a.gruppe === 'bank' ? [BAIL, ...(a.pfand && a.land === 'DE' ? [PFGES] : [])] : [])];
  if (qu.length) risk += `<p class="anrq">${qu.map(quelle).join('')}</p>`;
  const pfadBox = `<div class="bsb anpb"><h4>Kurs bis zur Rückzahlung</h4><div class="chart anpfad" id="anp-${esc(a.isin)}"></div>`
    + `<p class="cnote">Gerechnet, wenn die Rendite bis zum Ende bei rund ${esc(pz(a.rendite))} bleibt. Am ${esc(datum(a.faellig))} zahlt der Emittent 100 % zurück. Bis dahin kann der Kurs schwanken, je nachdem, wie sich die Zinsen am Markt entwickeln.</p></div>`;
  const hin = [];
  if (a.alt && a.datum) hin.push(`Der letzte Kurs ist vom ${datum(a.datum)}: Die Anleihe wird selten gehandelt, Kurs und Rendite können veraltet sein.`);
  else if (ohneUmsatz(a)) hin.push('In den letzten 30 Tagen gab es an der Börse keinen Umsatz: Kurs und Rendite sind nur ein Anhaltspunkt, beim Kauf kann der Preis abweichen.');
  if (kurzVorEnde(a)) hin.push('Weniger als drei Monate bis zur Rückzahlung: Die Rendite ist auf ein Jahr hochgerechnet, schon ein paar Cent beim Kurs verändern sie stark.');
  if (r.weg) hin.push(`Mindestanlage ${geldText(mindest(a))} Nennwert: Das kostet gerade ${eur2(r.gesamt)}, mehr als dein Betrag.`);
  if (a.nachrang) hin.push('Nachrangig: Bei einer Pleite wird diese Anleihe erst nach den übrigen Gläubigern bedient.');
  if (a.pfand) hin.push({h: 'Hypothekenpfandbrief: abgesichert durch Immobilienkredite der Bank, die dafür getrennt geführt werden.',
    o: 'Öffentlicher Pfandbrief: abgesichert durch Kredite der Bank an Staat, Länder und Gemeinden, die dafür getrennt geführt werden.',
    ja: 'Pfandbrief: abgesichert durch Kredite der Bank, die dafür getrennt geführt werden, meist auf Immobilien oder an den Staat.'}[a.pfand]);
  if (a.gruen) hin.push('Grünes Bundeswertpapier: Der Bund setzt das Geld für klimafreundliche Ausgaben ein. Zu jedem gibt es ein herkömmliches mit gleichem Kupon und gleicher Fälligkeit.');
  if (a.gruppe !== 'bund' && ri && ri.i >= 3) hin.push('Hoher Risikoaufschlag: Der Markt sieht ein deutlich höheres Ausfallrisiko als bei sicheren Emittenten. Hohe Rendite heißt hier hohes Risiko.');
  return `<div class="bsg"><div class="bsb anfuer"><h4>Für ${esc(eur0(S.betrag))}</h4><dl>${dl(fuer)}</dl></div><div class="bsb"><h4>Anleihe</h4><dl>${dl(anl)}</dl></div>`
    + `<div class="bsb anrisk"><h4>Risiko</h4>${risk}</div>${pfadBox}</div>`
    + (hin.length ? `<ul class="bsn">${hin.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : '')
    + `<p class="fglinks">${vglKnopf(a)}<a href="https://www.comdirect.de/inf/anleihen/${esc(a.isin)}" target="_blank" rel="noopener">Kurs und Chart bei comdirect ›</a></p>`;
}
// Kursverlauf bis zur Fälligkeit bei gleichbleibender Rendite
function pfad(isin) {
  requestAnimationFrame(() => {
    const box = document.getElementById('anp-' + isin), a = S.doc?.L.find(x => x.isin === isin);
    if (!box || !a || !box.clientWidth || !D().chartLinie) return;
    const jetzt = Date.now(), P = plan(a, jetzt), y = renditeAus(a, P, jetzt), f = utc(a.faellig);
    const schritt = f - jetzt > 10 * JAHR ? 91 * TAG : f - jetzt > 2 * JAHR ? 30.44 * TAG : 7 * TAG;
    const pts = [];
    for (let t = jetzt; t < f - TAG; t += schritt) pts.push([t, sauber(P, t, y)]);
    pts.push([f, 100]);
    D().chartLinie(box, [{name: 'Kurs', cls: 's1', pts}], {fmt: v => kurs(v), tick: v => nf(1, 0).format(v) + NB + '%', ref: 100, h: 190, tl: t => datumT(t),
      label: `Kursverlauf von ${kurs(a.kurs)} heute bis 100 % am ${datum(a.faellig)}, gerechnet mit gleichbleibender Rendite`});
  });
}
// was gerade gewählt ist, für die Zeile über der Liste: Die Filter stehen weiter oben
function auswahl(so) {
  const f = CHIP_GR[S.gr], t = S[f] ? S.chipText?.[S[f]] : '';
  return [S.lz ? LZ.find(l => l[0] === S.lz)[1] : '', t && ['aa', 'a', 'bbb'].includes(S[f]) ? 'Rating ' + t : t, S.em && mitEm() ? S.emName : '', so[1][0].toLowerCase() + so[1].slice(1)].filter(Boolean);
}
function mehrKnopf() {
  const n = S.R.length, b = $('analle');
  b.hidden = n <= S.zeig;
  b.textContent = n - S.zeig > STUFE ? `Weitere ${STUFE} Anleihen anzeigen` : `Alle ${nf(0).format(n)} Anleihen anzeigen`;
}
// nur die neuen Zeilen anhängen, statt alles noch einmal zu zeichnen
function mehrZeigen() {
  const neu = S.R.slice(S.zeig, S.zeig + STUFE);
  S.zeig += STUFE;
  $('anl').insertAdjacentHTML('beforeend', neu.map(zeile).join(''));
  for (const a of neu) if (S.offen.has(a.isin)) pfad(a.isin);
  mehrKnopf();
  // verschwindet der Knopf, geht es mit der ersten neuen Zeile weiter
  if ($('analle').hidden && neu.length) document.getElementById('anr-' + neu[0].isin)?.querySelector('button')?.focus({preventScroll: true});
}
function liste() {
  bauen();
  const ul = $('anl'), zur = $('anzur');
  if (!ul) return;
  stand();
  $('anlh').textContent = WAHL.find(g => g[0] === S.gr)[2];
  if (!S.doc) {
    ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Anleihen werden geladen …')}</li>`;
    held(null); $('ancount').textContent = ''; $('annote').textContent = ''; $('analle').hidden = true; zur.hidden = true;
    return;
  }
  zaehler();
  const so = SORT.find(s => s[0] === (S.gr === 'bund' && S.sort === 'aufschlag' ? 'rendite' : S.sort));
  const L = S.doc.L.filter(a => passt(a)).sort(SORTF[so[0]]);
  const gut = L.filter(a => minKosten(a) <= S.betrag), weg = L.length - gut.length;
  // Oben steht die erste der Reihenfolge, die gehandelt wird, noch drei Monate läuft und nicht als sehr riskant gilt; gibt es so eine nicht, die erste von allen
  const handel = gut.filter(a => !a.alt && !ohneUmsatz(a) && !kurzVorEnde(a)), ruhig = handel.filter(a => !sehrRiskant(a)), wahl = ruhig.length ? ruhig : handel.length ? handel : gut;
  held(wahl[0] || null, wahl.length, !gut.length && L.length ? Math.min(...L.map(minKosten)) : 0, so[2]);
  const vorn = S.vorn ? gut.findIndex(a => a.isin === S.vorn) : -1;
  S.R = vorn >= TOP ? [gut[vorn], ...gut.slice(0, vorn), ...gut.slice(vorn + 1)] : gut;
  const zeig = S.R.slice(0, S.zeig);
  ul.classList.toggle('anst', !S.gr || AUFSCHLAG.has(S.gr));
  ul.innerHTML = zeig.length ? zeig.map(zeile).join('') : `<li class="leer">${kommtNoch() ? 'Anleihen werden geladen …' : S.betrag > 0 && L.length ? 'Für deinen Betrag passt keine dieser Anleihen: Die Mindestanlage ist höher.' : 'Keine Anleihe passt zu dieser Auswahl.'}</li>`;
  for (const a of zeig) if (S.offen.has(a.isin)) pfad(a.isin);
  mehrKnopf();
  $('ancount').textContent = gut.length ? [`${nf(0).format(gut.length)} ${gut.length === 1 ? 'Anleihe' : 'Anleihen'}`, ...auswahl(so), 'Rendite bis zur Rückzahlung, vor Steuern und Gebühren'].join(' · ') : '';
  zur.hidden = !gut.length;
  zur.textContent = gut.length > 1 ? `Zu den ${nf(0).format(gut.length)} Anleihen ›` : 'Zur Liste ›';
  const t = [];
  if (weg) t.push(`${nf(0).format(weg)} ${weg === 1 ? 'weitere Anleihe gibt' : 'weitere Anleihen gibt'} es erst ab einem höheren Betrag als ${eur0(S.betrag)}.`);
  const alt = gut.filter(a => a.alt).length;
  if (alt) t.push(`Bei ${nf(0).format(alt)} ${alt === 1 ? 'Anleihe ist der letzte Kurs' : 'Anleihen ist der letzte Kurs'} älter als eine Woche.`);
  const still = gut.filter(a => !a.alt && ohneUmsatz(a)).length;
  if (still) t.push(`${nf(0).format(still)} ${still === 1 ? 'Anleihe hatte' : 'Anleihen hatten'} in den letzten 30 Tagen keinen Umsatz an der Börse: Dort ist der Kurs nur ein Anhaltspunkt.`);
  const bald = gut.some(kurzVorEnde);
  if (bald) t.push('Bei weniger als drei Monaten bis zur Rückzahlung ist die Rendite auf ein Jahr hochgerechnet, schon ein paar Cent beim Kurs verändern sie stark.');
  const heiss = gut.filter(sehrRiskant).length;
  if (heiss) t.push(`${nf(0).format(heiss)} ${heiss === 1 ? 'Anleihe hat' : 'Anleihen haben'} einen sehr hohen Risikoaufschlag: Der Markt sieht dort ein deutlich höheres Ausfallrisiko.`);
  if (wahl === ruhig && gut.length > ruhig.length) t.push('Das Ergebnis oben lässt solche Anleihen aus.');
  t.push('Nicht dabei: ' + ({'': 'kaum gehandelte Anleihen von Banken und Unternehmen, ', bank: 'kaum gehandelte Anleihen, ', firma: 'kaum gehandelte Anleihen, '}[S.gr] || '') + 'variabel verzinste Anleihen, Zins- und Kapital-Strips, inflationsindexierte Staatsanleihen und Anleihen, deren Kurs auf einen Zahlungsausfall hindeutet.');
  $('annote').textContent = t.join(' ');
}
function stand() {
  const el = $('anstand0');
  if (!el) return;
  if (!S.doc) { el.textContent = S.fehler || 'Kurse werden geladen …'; return; }
  const n = new Map();
  for (const a of S.doc.L) n.set(a.gruppe, (n.get(a.gruppe) || 0) + 1);
  const d = S.doc.L.map(a => a.datum).filter(Boolean).sort().pop();
  const von = [['bund', 'vom Bund'], ['staat', 'von Staaten'], ['land', 'von Bundesländern und Städten'], ['foerder', 'von EU und Förderbanken'], ['bank', 'von Banken'], ['firma', 'von Unternehmen']];
  el.textContent = `${nf(0).format(S.doc.L.length)} Anleihen: ${von.filter(([g]) => n.has(g)).map(([g, t]) => nf(0).format(n.get(g)) + '\u00a0' + t).join(', ')}${d ? '\u00a0· Kurse\u00a0vom\u00a0' + datum(d) : ''}\u00a0· Quelle: comdirect`;
}

/* ---------- Zinskurve ---------- */
// Reihenfarben des Farbthemas; farbig sind immer nur der Bund und die gewählte Gruppe, Banken und Unternehmen also nie zugleich.
// Bei „Alle“ sind es vier Reihen, drei Farben und Grau: mehr lassen sich bei so vielen Punkten nicht auseinanderhalten.
const KAT = [['bund', 's1', 'Bundeswertpapiere'], ['staat', 's4', 'Staatsanleihen'], ['land', 's5', 'Bundesländer'], ['foerder', 's2', 'EU und Förderbanken'], ['oeff', 's2', 'Staaten, Länder und Förderbanken'],
  ['bank', 's3', 'Banken'], ['rating', 's3', 'Unternehmen mit hinterlegtem Rating'], ['ohne', 'grau', 'Unternehmen ohne hinterlegtes Rating'], ['firma', 'grau', 'Unternehmen']];
const KCLS = Object.fromEntries(KAT.map(k => [k[0], k[1]])), KNAME = Object.fromEntries(KAT.map(k => [k[0], k[2]]));
const katVon = a => a.gruppe !== 'firma' ? a.gruppe : a.rt ? 'rating' : 'ohne';
const katAlle = a => (['staat', 'land', 'foerder'].includes(a.gruppe) ? 'oeff' : a.gruppe);
const katRt = k => k === 'bund' ? 's1' : DEUTSCH.has(k) ? 's2' : 's3';
let KP = null;
function yTicks(lo, hi) {
  const span = hi - lo;
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find(s => span / s <= 5) || 10;
  const T = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) T.push(Math.round(v * 100) / 100);
  return T;
}
function kurve() {
  const box = $('ankurve'), leg = $('anleg'), note = $('anknote');
  if (!box || !box.clientWidth) return;
  if (!S.doc) { box.innerHTML = `<p class="leer">${esc(S.fehler || 'Wird geladen …')}</p>`; leg.innerHTML = ''; note.textContent = ''; KP = null; return; }
  const alle = S.doc.L.filter(a => !a.alt && a.jahre > 0.08);
  const L0 = alle.filter(a => a.rendite <= YMAX && a.rendite > -3);
  // die Achse endet bei 30 Jahren: längere Anleihen (bis 2120) stehen in der Notiz, statt am Rand zu kleben
  const L = L0.filter(a => a.jahre <= 30);
  if (L.length < 3) { box.innerHTML = '<p class="leer">Für die Zinskurve gibt es gerade zu wenige Kurse.</p>'; KP = null; return; }
  const ueber = alle.length - L0.length, lang = L0.length - L.length;
  const W = Math.max(300, Math.round(box.clientWidth)), H = W < 560 ? 270 : 350;
  const M = {t: 14, r: W < 560 ? 46 : 56, b: 30, l: 6};
  const jmax = Math.max(...L.map(a => a.jahre));
  const xmax = jmax > 20 ? 30 : jmax > 10 ? 20 : jmax > 5 ? 10 : 5;
  let y0 = Math.min(...L.map(a => a.rendite)), y1 = Math.max(...L.map(a => a.rendite));
  const pad = Math.max(0.1, (y1 - y0) * 0.08); y0 -= pad; y1 += pad;
  const pw = W - M.l - M.r, ph = H - M.t - M.b;
  // Restlaufzeit mit Wurzel gestaucht, damit die vielen kurzen Laufzeiten lesbar bleiben
  const X = j => M.l + Math.sqrt(Math.max(0, Math.min(j, xmax)) / xmax) * pw;
  const Y = v => M.t + (1 - (v - y0) / (y1 - y0)) * ph;
  const f1 = v => v.toFixed(1);
  let g = '';
  for (const v of yTicks(y0, y1)) g += `<line class="gl" x1="${M.l}" x2="${W - M.r + 6}" y1="${f1(Y(v))}" y2="${f1(Y(v))}"/><text class="ax" x="${W - M.r + 10}" y="${f1(Y(v) + 4)}">${esc(minus(nf(2, 0).format(v)))} %</text>`;
  // Laufzeiten an der Achse: nur so viele, dass die Beschriftungen nicht zusammenstoßen; die längste bleibt immer
  const XT = [];
  for (const j of [0.5, 1, 2, 3, 5, 10, 20, 30].filter(j => j <= xmax)) {
    if (XT.length && X(j) - X(XT[XT.length - 1]) < 32) { if (j !== xmax) continue; XT.pop(); }
    XT.push(j);
  }
  XT.forEach((j, i) => { g += `<line class="gl anxg" x1="${f1(X(j))}" x2="${f1(X(j))}" y1="${M.t}" y2="${M.t + ph}"/><text class="ax" x="${f1(X(j))}" y="${H - 8}" text-anchor="${i === XT.length - 1 ? 'end' : 'middle'}">${j === 0.5 ? '½' : j} J.</text>`; });
  const K = KURVE.filter(([x]) => x <= xmax);
  const linie = K.length > 1 ? `<path class="ln s1" d="${K.map(([x, y], i) => (i ? 'L' : 'M') + f1(X(x)) + ',' + f1(Y(y))).join('')}"/>` : '';
  // farbig: die Anleihen der Auswahl (Herausgeber und Filter, jede Restlaufzeit) und immer der Bund; die übrigen grau dahinter
  const alleP = L.map(a => ({a, k: S.gr ? katVon(a) : katAlle(a), x: X(a.jahre), y: Y(a.rendite), hell: a.gruppe === 'bund' || passt(a, 'lz')}));
  const P = alleP.filter(p => p.hell), grau = alleP.length - P.length;
  const reihe = ['firma', 'ohne', 'rating', 'bank', 'foerder', 'land', 'staat', 'oeff', 'bund'];
  // sind bei „Alle“ nur Unternehmen übrig, etwa mit Rating A, heben sie sich farbig von den grauen Punkten dahinter ab
  const grauOk = P.some(p => p.k === 'bank'), kc = k => (k === 'firma' && !grauOk ? 's3' : KCLS[k]);
  const dots = alleP.filter(p => !p.hell).map(p => `<circle class="dot dim" r="3.5" cx="${f1(p.x)}" cy="${f1(p.y)}"/>`).join('')
    + reihe.map(k => P.filter(p => p.k === k).map(p => `<circle class="dot ${kc(k)}" r="4" cx="${f1(p.x)}" cy="${f1(p.y)}"/>`).join('')).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}${linie}${dots}<circle class="anring" r="8.5" visibility="hidden"/><circle class="anhov" r="7" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  box.tabIndex = 0;
  box.setAttribute('role', 'img');
  const b2 = bundBei(2), b10 = bundBei(10), b30 = bundBei(30);
  box.setAttribute('aria-label', `Zinskurve: Bundeswertpapiere rentieren${ok(b2) ? ' ' + pz(b2) + ' bei zwei Jahren' : ''}${ok(b10) ? ', ' + pz(b10) + ' bei zehn Jahren' : ''}${ok(b30) && jmax > 25 ? ' und ' + pz(b30) + ' bei 30 Jahren' : ''}. Die übrigen Anleihen liegen meist darüber. Mit den Pfeiltasten durch die Anleihen gehen, mit der Eingabetaste eine öffnen.`);
  KP = {P, W, H};
  const cnt = k => P.filter(p => p.k === k).length;
  // ist ein Land, ein Bundesland oder ein Emittent gewählt, steht sein Name in der Legende
  const eins = S.gr === 'staat' ? S.land : S.gr === 'land' ? S.bl : mitEm() ? S.em : '';
  const kname = k => (k !== 'bund' && eins && (eins === 'staedte' ? 'Städte' : P.find(p => p.k === k)?.a.e)) || KNAME[k];
  leg.innerHTML = KAT.filter(([k]) => cnt(k)).map(([k]) => `<li class="${kc(k)}${k === 'bund' ? ' anlinie' : ''}"><i aria-hidden="true"></i>${esc(kname(k))} <span>${nf(0).format(cnt(k))}</span></li>`).join('')
    + (grau ? `<li class="anandere"><i aria-hidden="true"></i>Übrige Anleihen <span>${nf(0).format(grau)}</span></li>` : '');
  note.textContent = 'Waagerecht die Restlaufzeit in Jahren (gestaucht, damit die kurzen Laufzeiten lesbar bleiben), senkrecht die Rendite im Jahr. Fahre über einen Punkt oder tippe ihn an; ein Klick öffnet die Anleihe in der Liste.'
    + (ueber || lang ? ' Nicht im Bild: ' + [ueber ? `${ueber} ${ueber === 1 ? 'Anleihe' : 'Anleihen'} mit mehr als ${YMAX} % Rendite, also sehr hohem Risiko` : '',
      lang ? `${lang} ${lang === 1 ? 'Anleihe' : 'Anleihen'} mit mehr als 30 Jahren Restlaufzeit` : ''].filter(Boolean).join(', und ') + '.' : '');
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), hov = svg.querySelector('.anhov');
  const sortiert = [...P].sort((p, q) => p.a.jahre - q.a.jahre || p.a.rendite - q.a.rendite);
  let cur = -1, gezeigt = null, vorher = null, art = 'mouse';
  function an(p) {
    gezeigt = p;
    hov.setAttribute('cx', f1(p.x)); hov.setAttribute('cy', f1(p.y)); hov.setAttribute('visibility', 'visible');
    hov.setAttribute('class', 'anhov ' + kc(p.k));
    const a = p.a;
    tip.innerHTML = `<span class="tl">${esc(a.gruppe === 'staat' ? LAND[a.land][0] : KNAME[katVon(a)])}</span><span class="antt">${esc(a.name)}</span><span class="trw"><b>${esc(pz(a.rendite))}</b><span class="tl">Rendite</span></span>`
      + `<span class="tl">${esc(`Kurs ${kurs(a.kurs)} · ${rest(a.jahre)}${a.rt ? ' · ' + a.rt.kurz : ''}`)}</span>`;
    tip.hidden = false;
    const bw = box.clientWidth, sx = bw / W, tw = tip.offsetWidth, th = tip.offsetHeight;
    const px = p.x * sx, py = p.y * sx;
    tip.style.left = Math.max(0, Math.min(bw - tw, px > bw / 2 ? px - tw - 14 : px + 14)) + 'px';
    tip.style.top = Math.max(0, Math.min(box.clientHeight - th, py - th / 2)) + 'px';
  }
  function aus() { gezeigt = null; tip.hidden = true; hov.setAttribute('visibility', 'hidden'); }
  const naechst = e => {
    const r = svg.getBoundingClientRect(), s = W / r.width, mx = (e.clientX - r.left) * s, my = (e.clientY - r.top) * s;
    let best = null, bd = (art === 'mouse' ? 22 : 30) * s;
    for (const p of P) { const d = Math.hypot(p.x - mx, p.y - my); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  svg.addEventListener('pointerdown', e => { art = e.pointerType || 'mouse'; vorher = gezeigt; const p = naechst(e); if (p) an(p); else aus(); });
  svg.addEventListener('pointermove', e => { if (e.pointerType && e.pointerType !== 'mouse') return; art = 'mouse'; const p = naechst(e); if (p) an(p); else aus(); });
  svg.addEventListener('pointerleave', e => { if (!e.pointerType || e.pointerType === 'mouse') aus(); });
  svg.addEventListener('click', e => {
    const p = naechst(e);
    if (!p) return;
    // auf dem Handy erst zeigen, beim zweiten Tippen öffnen
    if (art !== 'mouse' && vorher !== p) return;
    zeige({isin: p.a.isin});
  });
  // nur beim Ansteuern mit der Tastatur: ein Fingertipp oder Klick zeigt den Punkt darunter
  box.addEventListener('focus', () => { if (!box.matches(':focus-visible')) return; cur = Math.max(0, sortiert.findIndex(p => p.a.isin === S.held)); an(sortiert[cur]); });
  box.addEventListener('blur', aus);
  box.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'Enter' && gezeigt) { e.preventDefault(); zeige({isin: gezeigt.a.isin}); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(k)) return;
    e.preventDefault();
    const n = sortiert.length;
    cur = k === 'Home' ? 0 : k === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, cur + (k === 'ArrowLeft' || k === 'ArrowDown' ? -1 : 1)));
    an(sortiert[cur]);
  });
  kurveMarke();
}
function kurveMarke() {
  const ring = $('ankurve')?.querySelector('.anring');
  if (!ring || !KP) return;
  const p = KP.P.find(q => q.a.isin === S.held);
  if (!p) { ring.setAttribute('visibility', 'hidden'); return; }
  ring.setAttribute('cx', p.x.toFixed(1)); ring.setAttribute('cy', p.y.toFixed(1)); ring.setAttribute('visibility', 'visible');
}
let rzT = 0;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (istDa() && S.gebaut) kurve(); }, 160); }, {passive: true});

/* ---------- Rating-Skala und Ratings im Vergleich ---------- */
function skala() {
  const ol = $('anskala'), ul = $('anrl');
  if (!ol || !ul) return;
  const zahl = k => S.doc ? S.doc.L.filter(a => (a.gruppe === 'bund' ? 'bund' : a.ek) === k).length : 0;
  const chip = k => { const n = zahl(k), r = RT[k]; return n ? `<button type="button" class="anemc" data-em="${esc(k)}">${esc(k === 'bund' ? 'Bund' : RATING[k].name.replace(/ (AG|SE & Co\. KGaA)$/, ''))}</button>` : `<span class="anemc">${esc(r.name)}</span>`; };
  ol.innerHTML = LEITER.map(([kl, sp, mo, t, s], i) => {
    const em = Object.values(RT).filter(r => r.kl === kl).map(r => chip(r.key)).join('');
    return `<li class="ansk${i < 4 ? ' ig' : ' hy'}" data-kl="${kl}"><span class="anskn"><b>${esc(sp)}</b><small>${esc(mo)}</small></span>`
      + `<span class="ansks"><strong>${esc(t)}</strong> ${esc(s)}</span>${em ? `<span class="anske">${em}</span>` : ''}`
      + (i === 0 ? '<span class="anskg">Investment Grade</span>' : i === 4 ? '<span class="anskg">Spekulativ</span>' : '') + '</li>';
  }).join('');
  ul.innerHTML = Object.values(RT).map(r => {
    const n = zahl(r.key);
    const noten = AGENTUREN.map(ag => { const x = r.noten.find(z => z.ag === ag); return x ? `<span class="annote"><small>${esc(ag)}</small><b>${esc(x.note)}</b></span>` : ''; }).join('');
    const stand = r.noten.filter(x => x.stand || x.aus).map(x => `${x.ag}${x.aus ? ' ' + x.aus : ''}${x.stand ? ', ' + x.stand : ''}`).join(' · ');
    return `<li class="anri ${katRt(r.key)}"><div class="anrik"><b>${esc(r.name)}</b>${n ? `<button type="button" class="linkbtn" data-em="${esc(r.key)}">${nf(0).format(n)} ${n === 1 ? 'Anleihe' : 'Anleihen'} ›</button>` : ''}</div>`
      + `<div class="annoten">${noten}</div><p class="cnote">${esc(stand ? 'Ausblick und Stand: ' + stand : '')}</p>`
      + `<p class="anrq">${r.quellen.map(q => `<a href="${esc(q.u)}" target="_blank" rel="noopener">${esc(q.t)}</a>`).join('')}</p></li>`;
  }).join('');
}

/* ---------- Startseite ---------- */
function kachel() {
  const y = S.doc ? bundBei(10) : null;
  window.anlageKachel('an', ok(y) && minus(nf(2).format(y)), '%', 'Bund, 10 Jahre');
}

/* ---------- Für Startseite und Suche ---------- */
const istDa = () => window.anlageZiel?.v === 'anleihen';
const ekVon = a => (a.gruppe === 'bund' ? 'bund' : a.ek);
const finde = p => S.doc?.L.find(x => (p.isin ? x.isin === p.isin : ekVon(x) === p.em));
function zeige(p) {
  bauen();
  S.mehr?.();
  // eine Anleihe oder ein Emittent, der noch nicht da ist: warten, solange noch Gruppen laden
  if (!S.doc || ((p?.isin || p?.em) && !finde(p) && GRUPPEN.some(([g]) => laedt(g)))) { S.ziel = p || null; if (!istDa()) location.hash = 'anleihen'; return; }
  let isin = null;
  const F = ['art', 'ra', 'fb', 'pf', 'bl', 'em', 'land'];
  // „Alle“ bleibt stehen, sonst gilt die Gruppe der Anleihe
  if (p?.isin) {
    const a = finde(p);
    if (a) {
      isin = a.isin;
      vorne();
      S.vorn = isin;
      if (S.gr) S.gr = a.gruppe;
      if (!passt(a)) {
        const [lo, hi] = LZB[S.lz] || LZB[''];
        if (!(a.jahre > lo && a.jahre <= hi)) S.lz = '';
        for (const f of F) S[f] = '';
        if (S.gr === 'firma') S.rt = '';
      }
      if (minKosten(a) > S.betrag) S.betrag = Math.ceil(minKosten(a) / 100) * 100;
      S.offen.add(isin);
    }
  } else if (p?.em) {
    const a = finde(p);
    if (a) {
      if (S.gr) S.gr = a.gruppe;
      S.lz = ''; vorne();
      for (const f of F) S[f] = '';
      if (S.gr === 'firma') S.rt = '';
      if (mitEm()) S.em = a.ek; else if (S.gr === 'staat') S.land = a.land; else if (S.gr === 'land') S.bl = blVon(a);
    }
  } else if (WAHL.some(g => g[0] === p?.gr)) {
    S.gr = p.gr; S.em = ''; vorne();
    if (p.pf) S.pf = p.pf;
    if (!p.gr) { S.lz = ''; S.ra = ''; }
  }
  speichern();
  if (S.gebaut) {
    const r = $('angr-' + (S.gr || 'alle')); if (r) r.checked = true;
    const l = $('anlz-' + (S.lz || 'alle')); if (l) l.checked = true;
    $('anbetrag').value = fmt(S.betrag);
  }
  filterUi();
  alles();
  const hin = () => requestAnimationFrame(() => {
    const el = isin ? document.getElementById('anr-' + isin) : p?.em || p?.gr != null ? $('anlh') : null;
    if (!el) return;
    window.anlageRolle(el);
    (el.querySelector('button') || el).focus?.({preventScroll: true});
  });
  if (istDa()) hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = 'anleihen'; }
}
const amAnfang = (s, w) => s.startsWith(w) || s.includes(' ' + w);
// Für die Seite „Vergleich“: einzelne Anleihen statt Gruppen und Herausgebern, zuerst die, deren Restlaufzeit der gewählten Dauer
// am nächsten kommt. Gesucht wird in Art, Herausgeber, Land, Name, ISIN, WKN und Jahr der Rückzahlung („telekom 2030“).
const EINZELN = {bund: 'bundesanleihen bundeswertpapiere staatsanleihen deutschland', staat: 'staatsanleihen', land: 'landesanleihen laenderanleihen landeranleihen bundesland',
  foerder: 'foerderbanken forderbanken', bank: 'bankanleihen', firma: 'unternehmensanleihen firmenanleihen'};
const suchTexte = new WeakMap();
function suchText(a) {
  let s = suchTexte.get(a);
  if (s === undefined) suchTexte.set(a, s = `${EINZELN[a.gruppe]} ${a.pfand ? 'pfandbriefe ' : ''}` + norm([a.e, RATING[a.ek]?.name, emittent(a), a.gruppe === 'staat' ? LAND[a.land].join(' ') : '', a.name, a.isin, a.wkn, jahrVon(a.faellig)].filter(Boolean).join(' ')));
  return s;
}
function sucheEinzeln(tok, v) {
  const T = [];
  for (const a of S.doc.L) {
    const s = suchText(a);
    if (!tok.every(w => s.includes(w))) continue;
    T.push([(tok.length === 1 && (norm(a.isin) === tok[0] || norm(a.wkn || '') === tok[0]) ? 1e4 : 0) + (tok.some(w => amAnfang(norm(a.e), w)) ? 500 : 0)
      + (a.gruppe === 'bund' ? 200 : 0) - (ohneUmsatz(a) ? 50 : 0) - Math.abs(a.jahre - v.J) * 10, a]);
  }
  return T.sort((x, y) => y[0] - x[0]).slice(0, 5).map(([, a]) => {
    const name = a.gruppe !== 'bund' && a.kupon !== null ? `${a.e} ${kp(a.kupon)}` : a.name;
    return {html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Anleihe: </span><b>${esc(name)}</b><small>${esc(`${artName(a)} · fällig ${datum(a.faellig)}`)}</small></span><span class="ow">${esc(pz(a.rendite))}<small>Rendite im Jahr</small></span>`,
      p: {key: 'an:' + a.isin, name}, go: () => zeige({isin: a.isin})};
  });
}
function suche(tok, _, v) {
  S.mehr?.();
  if (!S.doc || !tok.length) return [];
  if (v) return sucheEinzeln(tok, v);
  const T = [];
  const spanne = L => { const r = L.map(a => a.rendite); return r.length ? `Rendite ${pz(Math.min(...r))} bis ${pz(Math.max(...r))}` : ''; };
  const GW = {bund: 'bund bundesanleihe bundesanleihen bundesobligation bobl bundesschatzanweisung schatz bubill bundeswertpapiere staatsanleihe deutschland anleihe anleihen rente renten zinskurve',
    staat: 'staatsanleihe staatsanleihen euro staaten euroraum eurozone ausland anleihe anleihen ' + Object.entries(LAND).filter(([k]) => k !== 'DE' && FLAGGE[k]).map(([, l]) => l[0] + ' ' + l[2]).join(' '),
    land: 'landesanleihe landesanleihen laenderanleihe laenderanleihen landesschatzanweisung bundesland laender freistaat stadt anleihe anleihen',
    foerder: 'foerderbank foerderbanken eu europa europaeische union eib rettungsfonds efsf esm weltbank supranational kfw rentenbank anleihe anleihen',
    bank: 'bankanleihe bankanleihen pfandbrief pfandbriefe hypothekenpfandbrief covered bond landesbank anleihe anleihen',
    firma: 'unternehmensanleihe unternehmensanleihen firmenanleihe firmenanleihen industrieanleihe corporate bonds anleihe anleihen rating'};
  // „ä“ und „ae“ führen beide zum Ziel
  const beide = t => norm(t) + ' ' + norm(t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')) + ' ' + norm(t.replace(/([aou])e/g, '$1'));
  for (const [gr, , t] of GRUPPEN) {
    const s = beide(t + ' ' + GW[gr]);
    if (!tok.every(w => s.includes(w))) continue;
    const L = S.doc.L.filter(a => a.gruppe === gr);
    if (!L.length) continue;
    T.push([300 - GRUPPEN.findIndex(g => g[0] === gr), {html: `<span class="logo mono lg-opt anico" aria-hidden="true">${ICON}</span><span class="ot"><span class="sr">Anleihen: </span><b>${esc(t)}</b><small>${esc(`${nf(0).format(L.length)} Anleihen · ${spanne(L)}`)}</small></span>`,
      go: () => zeige({gr, pf: gr === 'bank' && tok.some(w => w.startsWith('pfandbr')) ? 'pfand' : ''})}]);
  }
  // Emittenten nur, wenn nach ihrem Namen gesucht wird („telekom anleihe“), nicht bei „anleihe“ allein
  const tk = tok.filter(w => !/^(anleihe|anleihen|bond|bonds|unternehmensanleihe|unternehmensanleihen|staatsanleihe|staatsanleihen|bankanleihe|bankanleihen|landesanleihe|landesanleihen|pfandbrief|pfandbriefe)$/.test(w));
  const em = new Map();
  for (const a of S.doc.L) if (a.gruppe !== 'bund') { const x = em.get(a.ek) || []; x.push(a); em.set(a.ek, x); }
  for (const [k, L] of em) {
    const a = L[0], s = norm(`${a.e} ${RATING[k]?.name || ''} ${emittent(a)} ${a.gruppe === 'staat' ? LAND[a.land][2] : ''}`);
    if (!tk.length || !tk.every(w => s.includes(w))) continue;
    const rt = a.rt;
    T.push([(amAnfang(norm(a.e), tk[0]) ? 520 : 380) + L.length / 100, {html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Anleihen: </span><b>${esc(a.e)}</b><small>${esc(`${L.length} ${L.length === 1 ? 'Anleihe' : 'Anleihen'} · ${spanne(L)}`)}</small></span>`
      + `<span class="ow">${esc(rt ? rt.kurz : pz(Math.max(...L.map(x => x.rendite))))}<small>${rt ? 'Rating' : 'höchste Rendite'}</small></span>`, go: () => zeige({em: k})}]);
  }
  if (tok.length === 1 && tok[0].length >= 6) {
    for (const a of S.doc.L) {
      if (norm(a.isin) !== tok[0] && norm(a.wkn || '') !== tok[0]) continue;
      T.push([900, {html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Anleihe: </span><b>${esc(a.name)}</b><small>${esc(`${a.isin} · fällig ${datum(a.faellig)}`)}</small></span><span class="ow">${esc(pz(a.rendite))}<small>Rendite</small></span>`,
        go: () => zeige({isin: a.isin})}]);
    }
  }
  if (!T.length) return [];
  T.sort((a, b) => b[0] - a[0]);
  const items = T.slice(0, 4).map(x => x[1]);
  if (T.length > 4) items.push({mehr: true, html: 'Alle Anleihen ›', go: () => zeige({gr: ''})});
  return items;
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// Wer schuldet das Geld? [kurz, Satz]; Haftung Dritter nur mit Quelle (rt.haftung)
function schuldner(a) {
  if (a.gruppe === 'bund') return ['Schuldner ist der Bund', 'Schuldner ist der Bund selbst.'];
  if (a.gruppe === 'staat') return ['Schuldner ist der Staat', `Schuldner ist der Staat selbst: ${LAND[a.land][1]}.`];
  if (a.ek === 'landgemeinsam') return ['Mehrere Bundesländer gemeinsam', 'Mehrere Bundesländer geben diese Anleihe gemeinsam aus.'];
  if (a.ek === 'nrwstaedteanleihe') return ['Mehrere Städte gemeinsam', 'Mehrere Städte in Nordrhein-Westfalen geben diese Anleihe gemeinsam aus.'];
  if (a.gruppe === 'land') return blVon(a) === 'staedte' ? ['Schuldner ist die Stadt', 'Schuldner ist die Stadt selbst.'] : ['Schuldner ist das Bundesland', 'Schuldner ist das Bundesland selbst.'];
  if (a.rt?.haftung) return ['Der Bund haftet', a.rt.haftung];
  const e = emittent(a);
  if (a.pfand) return ['Pfandbrief, durch Kredite gesichert', `Schuldner: ${e}. Pfandbriefe sind durch Kredite der Bank abgesichert, die dafür getrennt geführt werden, und vom Bail-in ausgenommen.`];
  if (a.gruppe === 'bank') return ['Keine Einlage, hängt an der Bank', `Schuldner: ${e}. Gerät die Bank in Schieflage, kann die Aufsicht ihre ungesicherten Anleihen herabsetzen oder in Eigenkapital umwandeln (Bail-in).`];
  return [a.gruppe === 'firma' ? 'Hängt am Unternehmen' : 'Hängt am Herausgeber', `Schuldner: ${e}. Zahlt ${a.gruppe === 'firma' ? 'das Unternehmen' : 'der Herausgeber'} nicht, kann Geld verloren gehen.`];
}
// undefined: lädt noch, null: gibt es nicht mehr
function vglFakten(isin, {A}) {
  S.mehr?.();
  const a = finde({isin});
  if (!a) return !S.da || (S.doc && GRUPPEN.some(([g]) => laedt(g))) ? undefined : null;
  const V = window.anlageVergleich, r = rechne(a, A), P = r.P, ri = a.gruppe === 'bund' ? null : risiko(a.auf), [wer, werText] = schuldner(a);
  const name = a.gruppe !== 'bund' && a.kupon !== null ? `${a.e} ${kp(a.kupon)} ${jahrVon(a.faellig)}` : a.name, ende = datum(a.faellig);
  const noten = a.rt ? `Rating: ${a.rt.noten.map(n => `${n.note} (${n.ag})`).join(', ')}.` : '';
  return {
    name: V.kuerze(name, 120), kurz: V.kuerze(name, 60), art: V.kuerze(`${artName(a)} · bis ${monat(a.faellig)}`, 70), logo: cls => logo(a, cls),
    zeig: () => zeige({isin}),
    zahl: {v: pz(a.rendite), t: 'Rendite im Jahr bis zum Ende'},
    ertrag: r.weg ? null : {summe: r.ertrag, jahre: a.jahre, art: 'fest', wie: `${pz(a.rendite)} Rendite im Jahr, wenn du sie bis ${monat(a.faellig)} behältst`
      + (r.gesamt < A * .97 ? `. Angelegt sind nur ${eur0(r.gesamt)}, denn es gibt sie nur in Schritten von ${geldText(stueck(a))} Nennwert` : ''), steuer: {jahre: steuerOpt(r).jahre}},
    warum: `Die Anleihe gibt es erst ab ${eur0(Math.ceil(r.gesamt))}: Die kleinste Menge sind ${geldText(mindest(a))} Nennwert.`,
    warn: [
      ri && ri.i >= 3 ? 'Hoher Risikoaufschlag: Der Markt sieht ein deutlich höheres Ausfallrisiko als bei sicheren Emittenten. Hohe Rendite heißt hier hohes Risiko.' : '',
      a.nachrang ? 'Nachrangig: Bei einer Pleite wird diese Anleihe erst nach den übrigen Gläubigern bedient.' : '',
      a.alt && a.datum ? `Der letzte Kurs ist vom ${datum(a.datum)}: Die Anleihe wird selten gehandelt, die Rendite kann veraltet sein.`
        : ohneUmsatz(a) ? 'In den letzten 30 Tagen gab es an der Börse keinen Umsatz: Beim Kauf kann der Preis abweichen, ein Verkauf kann schwierig sein.' : '',
    ].filter(Boolean),
    fragen: {
      zusage: [P.c > 0 ? 'Zinsen und Rückzahlung' : 'Rückzahlung zu 100' + NB + '%', `${P.c > 0 ? `${kp(a.kupon)} Zins im Jahr auf den Nennwert, gezahlt ${ZINS_TEXT[P.m] || 'einmal im Jahr'}. ` : 'Laufende Zinsen gibt es nicht, der Ertrag kommt aus dem Kurs. '}`
        + `Am ${ende} bekommst du 100${NB}% des Nennwerts zurück. Das gilt, wenn du bis dahin wartest und der Herausgeber zahlt.`],
      sicher: [wer, [werText, noten, ri ? `Risikoaufschlag zum Bund: ${pkt(a.auf)} (${ri.t}).` : '', 'Eine Einlagensicherung wie beim Tagesgeld gibt es nicht.'].filter(Boolean).join(' ')],
      frei: [`Am ${ende}, vorher zum Tageskurs`, `Am ${ende} kommt das Geld zurück. Vorher kannst du an der Börse verkaufen, zum Kurs des Tages.`
        + (ok(a.mdur) && a.mdur > 0.05 ? ` Steigen die Marktzinsen um einen Prozentpunkt, fällt der Kurs um etwa ${nf(1).format(a.mdur)}${NB}%.` : '')],
      kosten: ['Ordergebühr, je nach Bank Depotkosten', `Für ${geldText(r.N)} Nennwert zahlst du gerade ${eur2(r.gesamt)} (Kurs ${kurs(a.kurs)}${r.stzB > 0 ? `, davon ${eur2(r.stzB)} Stückzinsen` : ''}). Ordergebühren und Depotkosten hängen von deiner Bank ab und sind nicht eingerechnet.`],
      steuer: ['Abgeltungsteuer', `Zinsen und Kursgewinne sind Kapitalerträge.${r.stzB > 0 ? ' Beim Kauf gezahlte Stückzinsen verrechnet die Bank mit den nächsten Zinsen.' : ''}`
        + (r.diff < -0.005 ? ' Der Kurs liegt über 100 %: Den Kursverlust bei der Rückzahlung kannst du mit anderen Kapitalerträgen verrechnen.' : '')],
    },
    daten: [['ISIN', a.isin], ['Herausgeber', emittent(a)], ['Zins (Kupon)', a.kupon !== null ? kp(a.kupon) + ' im Jahr' : 'keiner'], ['Fällig', `${ende}, noch ${rest(a.jahre)}`],
      ['Kurs', kurs(a.kurs) + (a.datum ? ` vom ${datum(a.datum)}` : '')], ['Kleinste Stückelung', geldText(stueck(a))], ['Volumen', menge(a.volumen)]].filter(z => z[1]).map(([k, v]) => [k, V.kuerze(v, 200)]),
  };
}
// Bundeswertpapier mit festem Zins, dessen Restlaufzeit j Jahren am nächsten kommt (Beispiel auf der Seite „Vergleich“)
const bundNah = j => (S.doc?.L || []).filter(a => a.gruppe === 'bund' && a.kupon > 0 && !a.gruen).sort((x, y) => Math.abs(x.jahre - j) - Math.abs(y.jahre - j))[0] || null;
Object.assign(D(), {anSuche: suche, anZeige: zeige, anVgl: vglFakten, anBundNah: bundNah, staatZeichen, anBund: j => (S.doc ? bundBei(j) : null)});

/* ---------- Datenbank ---------- */
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
const tagOk = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
// docs: die Dokumente der Sammlung maerkte nach ihrer id; ohne anleihen geht nichts, die übrigen dürfen fehlen
function aufbereiten(docs) {
  const doc = docs.anleihen;
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.bund) || !Array.isArray(doc.firmen)) return null;
  const teile = [['bund', doc.bund], ...Object.entries(EXTRA).map(([g, [id, feld]]) => [g, Array.isArray(docs[id]?.[feld]) ? docs[id][feld] : []]), ['firma', doc.firmen]];
  const jetzt = Date.now();
  const t = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
  const zahl = (v, lo, hi) => (ok(v) && v >= lo && v <= hi ? v : null);
  const land = v => (typeof v === 'string' && Object.hasOwn(LAND, v) ? v : null);
  const L = [], seen = new Set();
  for (const [teil, arr] of teile) for (const x of arr.slice(0, 2000)) {
    if (!x || typeof x !== 'object' || typeof x.isin !== 'string' || !ISIN_RE.test(x.isin) || seen.has(x.isin)) continue;
    const kurs = zahl(x.kurs, 1, 500), rendite = zahl(x.rendite, -10, 60);
    if (kurs === null || rendite === null || !tagOk(x.faellig)) continue;
    const jahre = (utc(x.faellig) - jetzt) / JAHR;
    if (!(jahre > 0)) continue;
    const a = {isin: x.isin, wkn: typeof x.wkn === 'string' && /^[A-Z0-9]{6}$/.test(x.wkn) ? x.wkn : null, kurs, rendite, faellig: x.faellig, jahre,
      kupon: zahl(x.kupon, 0, 25), datum: tagOk(x.datum) ? x.datum : null, zins: t(x.zins, 20), stz: zahl(x.stz, 0, 30), mdur: zahl(x.mdur, 0, 60),
      min: zahl(x.min, 0, 1e7), stk: zahl(x.stk, 0, 1e7), v30: zahl(x.v30, 0, 1e13), ausgabe: tagOk(x.ausgabe) ? x.ausgabe : null,
      volumen: zahl(x.volumen, 0, 1e13), alt: x.alt === true};
    if (teil === 'bund') {
      Object.assign(a, {gruppe: 'bund', ek: 'bund', e: 'Bund', art: ART_NAME[x.art] ? x.art : 'anl', gruen: x.gruen === true,
        serie: Number.isInteger(x.serie) && x.serie > 0 && x.serie < 10000 ? x.serie : null});
    } else if (teil === 'staat') {
      const l = land(x.land);
      if (!l || l === 'DE') continue;
      Object.assign(a, {gruppe: 'staat', ek: 'staat' + l.toLowerCase(), e: LAND[l][0], land: l});
    } else {
      const ek = typeof x.ek === 'string' && /^[a-z0-9]{1,20}$/.test(x.ek) ? x.ek : null, e = t(x.e, 40);
      if (!ek || !e) continue;
      Object.assign(a, {gruppe: teil === 'firma' ? FRUEHER[ek] || teil : teil, ek, e, land: land(x.land), pfand: x.pfand === true ? 'ja' : x.pfand === 'h' || x.pfand === 'o' ? x.pfand : '', nachrang: x.nachrang === true});
    }
    seen.add(a.isin);
    a.name = titel(a);
    a.rt = ratingVon(a);
    L.push(a);
  }
  if (!L.length) return null;
  return {stand: typeof doc.stand === 'string' ? doc.stand : null, L};
}
function alles() {
  if (!S.gebaut) return;
  liste();
  kurve();
  skala();
}
function zeigen() {
  bauen();
  filterUi();
  alles();
}
async function verbinde() {
  const C = window.claude;
  const fehler = t => { S.fehler = t; if (S.gebaut) alles(); };
  if (!C?.use) { fehler('Die Anleihen können hier nicht geladen werden.'); return; }
  const timer = setTimeout(() => { if (!S.da && !S.doc) fehler('Die Anleihen antworten gerade nicht. Bitte später noch einmal öffnen.'); }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); fehler('Die Anleihen können hier gerade nicht geladen werden.'); return; }
  const roh = {};
  const neu = () => {
    const x = roh.anleihen ? aufbereiten(roh) : null;
    if (x) {
      KURVE = kurveBauen(x.L);
      for (const a of x.L) { const b = a.gruppe === 'bund' ? null : bundBei(a.jahre); a.auf = ok(b) ? a.rendite - b : null; }
      S.doc = x; S.fehler = '';
    } else if (S.da) { S.doc = null; S.fehler = 'Gerade sind keine Anleihen gespeichert.'; }
    if (S.gebaut) { filterUi(); alles(); }
    kachel();
    // zeige() wartet selbst weiter, wenn die gesuchte Anleihe noch laden könnte
    if (S.ziel && S.doc) { const z = S.ziel; S.ziel = null; zeige(z); }
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'an'}));
  };
  // die Dokumente kommen kurz nacheinander: einmal zeichnen statt fünfmal
  let nT = 0;
  const bald = () => { clearTimeout(nT); nT = setTimeout(neu, 40); };
  db.doc('maerkte/anleihen').onSnapshot(s => {
    roh.anleihen = s?.exists ? s.data() : null;
    if (!s?.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    if (S.doc) bald(); else neu();
  }, () => { clearTimeout(timer); fehler('Die Anleihen konnten nicht geladen werden.'); });
  // die übrigen Gruppen sind groß: erst laden, wenn der Bereich offen ist oder gesucht wird, sonst kurz nach dem Start
  S.mehr = () => {
    S.mehr = null;
    for (const [g, [id]] of Object.entries(EXTRA)) db.doc('maerkte/' + id).onSnapshot(s => {
      roh[id] = s?.exists ? s.data() : null;
      if (!s?.metadata?.fromCache) S.fertig.add(g);
      if (roh.anleihen) bald();
    }, () => { S.fertig.add(g); roh[id] = null; if (roh.anleihen) bald(); });
  };
  if (istDa()) S.mehr(); else setTimeout(() => S.mehr?.(), 1500);
}
document.addEventListener('anlage-steuer', e => { if (istDa() && S.doc && (e.detail?.kasten ?? 'stx-an') === 'stx-an') liste(); });
// #staatsanleihen, #pfandbriefe: Die Auswahl steht in der Adresse
function ausAdresse(z) {
  if (z.gr && GRUPPEN.some(g => g[0] === z.gr)) { S.gr = z.gr; S.em = ''; }
  if (z.pf) S.pf = z.pf;
}
// #zinskurve springt zur Zinskurve
const zurKurve = () => requestAnimationFrame(() => window.anlageRolle($('ankh')));
addEventListener('ansicht', e => {
  if (e.detail?.v !== 'anleihen') return;
  S.mehr?.();
  if (e.detail.isin) { zeige({isin: e.detail.isin}); return; }
  if (e.detail.gr && GRUPPEN.some(g => g[0] === e.detail.gr) && e.detail.gr !== S.gr) { S.gr = e.detail.gr; S.em = ''; vorne(); const r = $('angr-' + S.gr); if (r) r.checked = true; }
  if (e.detail.pf) S.pf = e.detail.pf;
  speichern();
  zeigen();
  if (e.detail.teil === 'kurve') zurKurve();
});
if (istDa()) {
  const z = window.anlageZiel;
  ausAdresse(z);
  if (z.isin) S.ziel = {isin: z.isin};
  zeigen();
  if (z.teil === 'kurve') setTimeout(zurKurve, 300);
}
verbinde();
})();
