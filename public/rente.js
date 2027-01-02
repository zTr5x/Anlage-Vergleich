/* Anlage-Vergleich: Rente (#rente).
   Rentenrechner in vier Schritten: gesetzliche Rente, alle Renten zusammen, Ausgaben im Alter und die Lücke dazwischen. Darunter Wissen mit Quellen.
   Gerechnet wird in rente-rechnen.js (window.anlageRente). Eigene Daten lädt der Bereich nicht: Die Werte der Rentenversicherung stehen im Rechenwerk.
   Was man eingibt, bleibt im Browser (localStorage). */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const eur0 = v => ok(v) ? nf(0).format(Math.round(v) || 0).replace('-', '−') + NB + '€' : '–';
const pz0 = v => ok(v) ? nf(2, 0).format(v).replace('-', '−') + NB + '%' : '–';
// Beträge, die erst in vielen Jahren da sind: auf 10 € genau, ab 10.000 € auf 100 €
const rund = v => Math.abs(v) < 1e4 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;
const eurR = v => eur0(rund(v));
const und = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' und ' + L[L.length - 1];
const fest = s => s.replace(/(\d) (€|%)/g, '$1' + NB + '$2');  // kein Umbruch zwischen Zahl und Einheit
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const D = () => window.anlage || (window.anlage = {});
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const tagLang = iso => { const [j, m, t] = iso.split('-'); return `${+t}. ${MONATE[m - 1]} ${j}`; };
const heute = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
const jahre = n => n + (n === 1 ? ' Jahr' : ' Jahre');
// 50 Monate → „4 Jahre und 2 Monate“, bis zwei Jahre in Monaten
const dauer = m => m % 12 === 0 && m ? jahre(m / 12) : m < 24 ? m + (m === 1 ? ' Monat' : ' Monate') : `${jahre(Math.floor(m / 12))} und ${m % 12} ${m % 12 === 1 ? 'Monat' : 'Monate'}`;
const alterText = m => m % 12 ? `${Math.floor(m / 12)} Jahre, ${m % 12} ${m % 12 === 1 ? 'Monat' : 'Monate'}` : jahre(m / 12);
const abAlter = m => m % 12 ? `${Math.floor(m / 12)} Jahren und ${m % 12} ${m % 12 === 1 ? 'Monat' : 'Monaten'}` : String(m / 12);

const R = window.anlageRente, V = window.anlageVorsorge, G = R.REGEL;
const RSTAND = '2026-12-29';  // so aktuell sind die Werte im Rechenwerk und die Texte hier
const TAG = heute(), JAHR = +TAG.slice(0, 4), W = R.werte(TAG);
const ZINS = 2.5;             // auf Geld, das in der Rente noch angelegt ist

/* ---------- Quellen ---------- */
const Q = {
  tipRente: ['Finanztip: Gesetzliche Rente', 'https://www.finanztip.de/gesetzliche-rentenversicherung/'],
  tipRechnen: ['Finanztip: Rente berechnen', 'https://www.finanztip.de/gesetzliche-rentenversicherung/rente-berechnen/'],
  tip63: ['Finanztip: Rente mit 63', 'https://www.finanztip.de/gesetzliche-rentenversicherung/rente-mit-63/'],
  tipKind: ['Finanztip: Mütterrente', 'https://www.finanztip.de/gesetzliche-rentenversicherung/muetterrente/'],
  tipPunkte: ['Finanztip: Rentenpunkte kaufen', 'https://www.finanztip.de/gesetzliche-rentenversicherung/rentenpunkte-kaufen/'],
  tipLuecke: ['Finanztip: Rentenlücke', 'https://www.finanztip.de/gesetzliche-rentenversicherung/rentenluecke/'],
  tipSteuer: ['Finanztip: Rente versteuern', 'https://www.finanztip.de/rentenbesteuerung/rente-versteuern/'],
  tipPflege: ['Finanztip: Pflegeversicherung für Rentner', 'https://www.finanztip.de/pflegeversicherung-rentner/'],
  tipErwerb: ['Finanztip: Erwerbsminderungsrente', 'https://www.finanztip.de/berufsunfaehigkeitsversicherung/erwerbsminderungsrente/'],
  drv: ['Deutsche Rentenversicherung: Werte 2027', 'https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/260922-sv-rechengroessen-vo-2027'],
  wert: ['Bundesregierung: Rentenanpassung 2026', 'https://www.bundesregierung.de/breg-de/aktuelles/rentenanpassung-2026-2337000'],
  bericht: ['Bundesregierung: Rentenversicherungsbericht 2026', 'https://www.bundesregierung.de/breg-de/aktuelles/rentenversicherungsbericht-2026-2461526'],
  reform: ['cash-online: Entwurf zur Rentenreform', 'https://www.cash-online.de/a/rentenreform-warum-der-entwurf-keine-rente-mit-70-vorsieht-733160/'],
  steuer27: ['finanz.de: Rente versteuern 2027', 'https://www.finanz.de/news/rente-versteuern-2027-finanzamt-10928/'],
  beitrag: ['Bundesgesundheitsministerium: Zusatzbeitrag 2027', 'https://www.bundesgesundheitsministerium.de/presse/pressemitteilungen/zusatzbeitragssatz-gkv-2027-festgelegt'],
  pflege27: ['AOK: Pflegeversicherung 2027', 'https://www.aok.de/fk/jahreswechsel/pflegeversicherung/'],
  betrieb: ['Stiftung Warentest: Beiträge auf Betriebsrenten', 'https://www.test.de/Betriebsrente-Entlastung-bei-Krankenkassenbeitraegen-fuer-Betriebsrenten-5147958-0/'],
  vdek: ['Verband der Ersatzkassen: Eigenanteile im Pflegeheim', 'https://www.vdek.com/presse/pressemitteilungen/2026/stationaere-pflege-eigenanteile-juli-2026.html'],
  konsum: ['Statistisches Bundesamt: Konsumausgaben', 'https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Einkommen-Konsum-Lebensbedingungen/Konsumausgaben-Lebenshaltungskosten/Tabellen/privater-konsum-haushaltstyp-evs.html'],
  neben: ['Deutscher Mieterbund: Betriebskosten', 'https://www.mieterbund.de/betriebskostenspiegel/'],
  ruecklage: ['Schwäbisch Hall: Rücklage fürs Haus', 'https://www.schwaebisch-hall.de/ratgeber/pflichten-und-regelungen/instandhaltungsruecklage.html'],
  urlaub: ['Stiftung für Zukunftsfragen: Reisekosten (PDF)', 'https://www.stiftungfuerzukunftsfragen.de/wp-content/uploads/SFZ-PDF-6474.pdf'],
  estg: ['§ 32a Einkommensteuergesetz', 'https://www.gesetze-im-internet.de/estg/__32a.html'],
};
const link = (text, url) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const quellen = (...k) => `<p class="avq">Quelle${k.length > 1 ? 'n' : ''}: ${k.map(x => link(...Q[x])).join(' · ')}</p>`;

/* ---------- Was zur gesetzlichen Rente dazukommt ----------
   c: Farbe im Balken, feld: Beschriftung und Hinweis zum Betrag, basis: heutiger oder künftiger Betrag wählbar, dyn: Steigerung wählbar */
const BRIEF = 'Steht im jährlichen Brief deiner Versicherung.', MONAT = [100, 250, 500, 1000];
const ARTEN = {
  avd: {name: 'Altersvorsorgedepot', c: 's2', feld: ['Auszahlung im Monat, vor Steuern', ''], basis: true, max: 5000, chips: MONAT},
  rv: {name: 'Private Rente', c: 's4', feld: ['Rente im Monat, vor Steuern', BRIEF], basis: true, dyn: true, max: 5000, chips: MONAT},
  betrieb: {name: 'Betriebsrente', c: 's3', feld: ['Rente im Monat, vor Steuern', 'Steht in der Auskunft deines Arbeitgebers.'], basis: true, dyn: true, max: 5000, chips: MONAT},
  riester: {name: 'Riester-Rente', knopf: 'Riester', c: 's2', feld: ['Rente im Monat, vor Steuern', 'Steht im jährlichen Brief deines Anbieters.'], basis: true, dyn: true, max: 5000, chips: MONAT},
  ruerup: {name: 'Rürup-Rente', knopf: 'Rürup', c: 's2', feld: ['Rente im Monat, vor Steuern', BRIEF], basis: true, dyn: true, max: 5000, chips: MONAT},
  lv: {name: 'Lebensversicherung', c: 's4', feld: ['Auszahlung auf einmal, nach Steuern', BRIEF], basis: true, max: 5e5, chips: [25e3, 5e4, 1e5, 2e5]},
  depot: {name: 'Depot und Sparplan', knopf: 'Depot', c: 's4', feld: ['Heute schon da', ''], max: 1e6, chips: [5e3, 1e4, 25e3, 5e4]},
  miete: {name: 'Mieteinnahmen', knopf: 'Miete', c: 's5', feld: ['Miete im Monat, nach allen Kosten', 'In heutigem Geld. Sie steigt hier mit den Preisen.'], max: 5000, chips: [300, 600, 900, 1200]},
  sonst: {name: 'Sonstiges', c: 's5', feld: ['Betrag im Monat', 'In heutigem Geld, ohne Steuern gerechnet. Er steigt hier mit den Preisen.'], max: 5000, chips: MONAT},
};
const ZEILEN = 12;  // mehr weitere Renten gehen nicht

/* ---------- Ausgaben im Alter ----------
   mittel: Schnitt für Alleinlebende und Paare ohne Kinder in Deutschland (Statistisches Bundesamt, EVS 2023), auf 5 € gerundet. Reisen stecken dort in Freizeit und
   Gaststätten und stehen hier einzeln (eine je Jahr, Preis je Person: Stiftung für Zukunftsfragen). Ohne marke: eine Annahme, kein Schnitt */
const POSTEN = {
  miete: {name: 'Miete mit Nebenkosten', mittel: [815, 1280], max: 3000, marke: true},
  neben: {name: 'Nebenkosten und Strom', mittel: [350, 350], max: 1500, unten: 'Betriebskosten sind im Schnitt 2,67 € je m², dazu kommt Strom. Angenommen sind 100 m².'},
  rueck: {name: 'Rücklage fürs Haus', mittel: [200, 200], max: 1000, unten: 'Für Reparaturen gelten 2 € je m² als Faustregel, bei älteren Häusern bis zu 4 €.'},
  essen: {name: 'Essen und Trinken', mittel: [255, 495], max: 1500, marke: true},
  restaurant: {name: 'Essen gehen', mittel: [65, 155], max: 800, marke: true},
  reisen: {name: 'Urlaube im Jahr', mittel: [1, 1], max: 6, step: 1, text: String, marken: [0, 2, 4, 6]},
  reise: {name: 'Kosten je Urlaub', mittel: [1640, 3270], max: 8000, step: 10},
  hobby: {name: 'Hobby und Kultur', mittel: [60, 160], max: 1000, marke: true},
  gesund: {name: 'Gesundheit', mittel: [60, 155], max: 1500, marke: true, unten: 'Zuzahlungen, Brille, Zähne. Die Krankenkasse ist schon abgezogen.'},
  mobil: {name: 'Auto, Bus und Bahn', mittel: [195, 425], max: 1500, marke: true},
  kleidung: {name: 'Kleidung und Schuhe', mittel: [60, 115], max: 800, marke: true},
  moebel: {name: 'Möbel und Geräte', mittel: [75, 170], max: 800, marke: true},
  telefon: {name: 'Telefon und Internet', mittel: [110, 150], max: 400, marke: true},
  sonst: {name: 'Alles andere', mittel: [85, 145], max: 1500, marke: true},
};
const SCHNITT = [1918, 3523];  // alle Ausgaben zusammen, genau

/* ---------- Zustand ---------- */
const KEY = 'rentenRechner';
const S = {
  geb: JAHR - 35, start: 0, paar: false, kinder: 0, erzogen: true, steigt: 1.7,       // start: Monate, 0: zur Regelaltersgrenze
  art: 'schaetzen', brutto: 45000, beginn: 20, luecken: 3, info: null, lange: false,  // info und netto null: geschätzt aus den anderen Angaben
  partner: null, teile: [], kv: 'pflicht', pkv: null,
  modus: 'liste', wohnen: 'miete', posten: {}, netto: null, anteil: 80,               // posten: nur was vom Schnitt abweicht
  bis: 95, rendite: 6,
};
const FELDER = Object.keys(S);
const GRENZEN = {geb: [JAHR - 69, JAHR - 16], kinder: [0, 4], steigt: [0, 4], beginn: [14, 50], luecken: [0, 30], anteil: [50, 100], bis: [85, 100], rendite: [0, 10]};
const GELD = {brutto: 1e7, info: 1e5, partner: 1e5, pkv: 1e4, netto: 1e5};
const WAHLEN = {art: ['schaetzen', 'info'], kv: ['pflicht', 'freiwillig', 'privat'], modus: ['liste', 'faust'], wohnen: ['miete', 'eigen']};
const E = {};  // letztes Ergebnis: r (rechne), need (Ausgaben)
let gebaut = false, davor = '';  // davor: Angaben vor dem Zurücksetzen, für „Rückgängig“
const einstellungen = () => JSON.stringify(Object.fromEntries(FELDER.map(k => [k, S[k]])));
const speichern = () => { try { localStorage.setItem(KEY, einstellungen()); } catch {} };
const ANFANG = einstellungen();
window.anlageAnfang(S, FELDER, () => { gebaut = false; davor = ''; speichern(); if (window.anlageZiel?.v === 'rente') zeichnen(); });
const zwischen = (v, [lo, hi]) => ok(v) && v >= lo && v <= hi;
const neueZeile = (art, id) => ({id, art, quelle: art === 'avd' ? 'rechner' : '', betrag: null, basis: 'dann', dyn: 0, bis: 85, rate: null, rendite: 6});
function laden(x) {
  if (!x || typeof x !== 'object') return;
  for (const k in GRENZEN) if (zwischen(x[k], GRENZEN[k])) S[k] = x[k];
  for (const k in GELD) if (x[k] === null || zwischen(x[k], [0, GELD[k]])) S[k] = x[k];
  for (const k in WAHLEN) if (WAHLEN[k].includes(x[k])) S[k] = x[k];
  for (const k of ['paar', 'erzogen', 'lange']) if (typeof x[k] === 'boolean') S[k] = x[k];
  if (zwischen(x.start, [G.frueh * 12, G.spaet * 12])) S.start = x.start;
  for (const k in POSTEN) if (zwischen(x.posten?.[k], [0, POSTEN[k].max])) S.posten[k] = x.posten[k];
  for (const t of Array.isArray(x.teile) ? x.teile.slice(0, ZEILEN) : []) {
    if (!t || !Object.hasOwn(ARTEN, t.art)) continue;
    const z = neueZeile(t.art, S.teile.length + 1);
    for (const [k, hi] of [['betrag', 1e7], ['rate', 1e5]]) if (zwischen(t[k], [0, hi])) z[k] = t[k];
    for (const [k, g] of [['dyn', [0, 3]], ['bis', [85, 100]], ['rendite', [0, 10]]]) if (zwischen(t[k], g)) z[k] = t[k];
    if (t.basis === 'heute' && ARTEN[t.art].basis) z.basis = 'heute';
    if (t.art === 'avd' && t.quelle === 'selbst') z.quelle = 'selbst';
    if (t.vs === true) z.vs = true;
    S.teile.push(z);
  }
}
try { laden(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch {}
Object.assign(window.anlageGeld ||= {}, {
  rtbrutto: {max: 200000, chips: [30000, 45000, 60000, 80000]}, rtinfo: {max: 4000, chips: [1000, 1500, 2000, 2500]}, rtpartner: {max: 4000, chips: [500, 1000, 1500, 2000]},
  rtpkv: {max: 2000, chips: [300, 500, 700, 900]}, rtnetto: {max: 10000, chips: [2000, 2500, 3000, 4000]},
});

/* ---------- Rechnen mit den Angaben ---------- */
const infl = () => window.anlageInflation?.zustand().rate ?? 2;
const alter = () => JAHR - S.geb;
const fruehestens = () => 12 * Math.min(G.spaet - 1, Math.max(G.frueh, alter()));   // Rentenbeginn in Monaten, früher geht nicht mehr
const regulaer = () => Math.max(fruehestens(), R.regelalter(S.geb));
const beginn = () => Math.max(fruehestens(), S.start || regulaer());
const zeit = () => beginn() / 12 - alter();                                         // Jahre bis zur Rente
const abgelt = () => { const s = window.anlageSteuer?.zustand?.() || {kirche: true, satz: 9}, k = s.kirche ? s.satz / 100 : 0; return 100 * (1.055 + k) / (4 + k); };
const grund = () => ({heute: TAG, geb: S.geb, start: S.start, art: 'schaetzen', brutto: S.brutto || 0, beginn: S.beginn, luecken: S.luecken, kinder: S.kinder, erzogen: S.erzogen, steigt: S.steigt, infl: infl(), kv: S.kv, pkv: S.pkv || 0, bis: S.bis, zins: ZINS});
const info = () => S.info ?? Math.round(R.rechne({...grund(), start: 0}).gesetz.heute / 10) * 10;
// Bruttogehalt, das zu einer Rente nach 45 Jahren gehört: für Schätzungen, wenn nur die Rente bekannt ist
const bruttoZu = rente => rente / W.rentenwert / G.lang * W.durchschnitt;
const brutto = () => S.art === 'info' ? bruttoZu(info()) : S.brutto || 0;
const nettoGeschaetzt = () => Math.round((R.nettoHeute(brutto(), {heute: TAG, kinder: S.kinder}) + (S.paar && S.partner ? R.nettoHeute(bruttoZu(S.partner), {heute: TAG, kinder: S.kinder}) : 0)) / 10) * 10;
const netto = () => S.netto ?? nettoGeschaetzt();
const posten = k => S.posten[k] ?? POSTEN[k].mittel[+S.paar];
const depotWert = x => R.vermoegen({heute: x.betrag, rate: x.rate, jahre: zeit(), rendite: x.rendite, abgelt: abgelt()});
const ausRechner = () => D().avRente?.({alter: alter(), rente: beginn() / 12}) || null;
// Eine Zeile der Liste so, wie das Rechenwerk sie braucht. Das Altersvorsorgedepot zahlt frühestens ab 65
function teil(x) {
  if (x.art === 'depot') return {art: 'depot', betrag: depotWert(x), basis: 'dann'};
  if (x.art !== 'avd') return {art: x.art, betrag: x.betrag || 0, basis: ARTEN[x.art].basis ? x.basis : 'heute', dyn: x.dyn};
  if (x.quelle === 'selbst') return {art: 'avd', betrag: x.betrag || 0, basis: x.basis, von: 65, bis: x.bis < 100 ? x.bis : 0};
  const a = ausRechner();
  return a && {art: 'avd', betrag: a.monat, pflichtig: a.pflichtig, basis: 'dann', von: a.ab, bis: a.bis};
}
const angaben = mehr => ({...grund(), art: S.art, info: info(), lange: S.lange, paar: S.paar, partner: S.partner || 0, teile: S.teile.map(teil), ...mehr});
function bedarf() {
  if (S.modus === 'faust') return {summe: netto() * S.anteil / 100, gruppen: []};
  const p = posten, gruppen = [['Wohnen', S.wohnen === 'miete' ? p('miete') : p('neben') + p('rueck'), 's1'], ['Essen', p('essen') + p('restaurant'), 's2'], ['Urlaub und Freizeit', p('reisen') * p('reise') / 12 + p('hobby'), 's3'],
    ['Gesundheit', p('gesund'), 's4'], ['Auto, Bus und Bahn', p('mobil'), 's5'], ['Alles andere', p('kleidung') + p('moebel') + p('telefon') + p('sonst'), 'hb']];
  return {summe: gruppen.reduce((s, g) => s + g[1], 0), gruppen};
}
// Gleiche Arten bekommen eine Nummer: „Private Rente 1“, „Private Rente 2“
const namen = () => { const n = {}; return S.teile.map(x => { const A = ARTEN[x.art]; n[x.art] = (n[x.art] || 0) + 1; return S.teile.filter(y => y.art === x.art).length > 1 ? `${A.name} ${n[x.art]}` : A.name; }); };

/* ---------- Bausteine ---------- */
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const fmt = v => v ? nf(0).format(Math.round(v)) : '';
const regler = o => window.anlageRegler.html(o);
const stell = (id, v, neu) => window.anlageRegler.setzen(id, v, neu);
const marken = (L, f) => L.map(v => [v, f(v)]);
const wahl = (cls, name, vor, L, an) => `<div class="${cls}" role="radiogroup">${L.map(([v, t]) => `<input type="radio" name="${name}" id="${vor}${v}" value="${v}"${v === an ? ' checked' : ''}><label for="${vor}${v}">${esc(t)}</label>`).join('')}</div>`;
const schalter = (id, text, an) => `<div class="grp"><div class="trow"><label class="sw" for="${id}">${text}<input type="checkbox" role="switch" id="${id}"${an ? ' checked' : ''}><span class="tr" aria-hidden="true"></span></label></div></div>`;
const feld = (titel, inhalt) => `<fieldset class="ctl"><legend>${titel}</legend>${inhalt}</fieldset>`;
const klein = (t, id) => t || id ? `<p class="bshint"${id ? ` id="${id}"` : ''}>${t}</p>` : '';
const geldfeld = (id, name, v, unten = '') => `<div class="ctl"><label for="${id}">${name}</label><div class="unit"><input type="text" id="${id}" inputmode="numeric" autocomplete="off" value="${fmt(v)}"><span>€</span></div>${unten}</div>`;
const schritt = (n, id, titel, felder, unten = '', cls = '') => `
    <section class="card avs${cls}" id="rt-${id}" aria-labelledby="rth${n}">
      <h3 class="avh" id="rth${n}"><i aria-hidden="true">${n}</i>${titel}</h3>
      <div class="avgrid">
        <div class="avin">${felder}</div>
        <div class="averg" id="rterg${n}">
          <div class="avgross" aria-live="polite"><p class="avg1"></p><p class="avg2"></p></div>
          <div class="avteile"><p class="avg3"></p><div class="avr"></div></div>
        </div>
      </div>${unten}
    </section>`;
const reihe = L => { const Z = L.filter(Boolean), punkt = Z.some(z => z[2]); return `<dl>${Z.map(([k, v, c]) => `<dt>${punkt ? `<i${c ? ` style="--c:var(--${c})"` : ''}></i>` : ''}${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`; };
const balken = L => { const T = L.filter(([, v]) => v > .5); return T.length ? `<div class="segbar" role="img" aria-label="${esc(T.map(([n, v]) => `${n} ${eur0(v)}`).join(', '))}">${T.map(([, v, c]) => `<i style="--c:var(--${c});flex:${Math.round(v)} 0 0"></i>`).join('')}</div>` : ''; };
const vergleich = L => { const max = Math.max(...L.map(z => z[1]), 1); return `<div class="cmp">${L.map(([n, v, c]) => `<div class="cr"><span><b>${n}</b></span><i style="width:${Math.max(1, v / max * 100).toFixed(1)}%;--c:var(--${c})"></i><b>${eur0(v)}</b></div>`).join('')}</div>`; };
const hin = t => t ? `<p class="avhin">${t}</p>` : '';
function zeig(n, kopf, zahl, unter, rest) {
  const e = $('rterg' + n), z = e.querySelector('.avg2');
  e.querySelector('.avg1').textContent = kopf;
  z.textContent = zahl; z.style.setProperty('--n', zahl.length);
  e.querySelector('.avg3').textContent = unter;
  e.querySelector('.avr').innerHTML = rest;
}

/* ---------- Aufbau ---------- */
const TEILE = [['gesetzlich', 'Gesetzliche Rente'], ['gesamt', 'Ganze Rente'], ['ausgaben', 'Ausgaben'], ['luecke', 'Rentenlücke'], ['wissen', 'Gut zu wissen']];
const gebText = v => `${v} (${jahre(JAHR - v)})`;
const postenRegler = k => {
  const P = POSTEN[k];
  return `<div id="rtp-${k}-box">${regler({id: 'rtp-' + k, name: P.name, min: 0, max: P.max, step: P.step || 5, wert: posten(k), text: P.text || eur0, marken: P.marken ? marken(P.marken, String) : P.marke ? schnitt(k) : null, unten: klein(P.unten ? fest(P.unten) : '')})}</div>`;
};
const schnitt = k => { const v = POSTEN[k].mittel[+S.paar]; return [[v, 'Ø ' + eur0(v)]]; };
// Marken unter dem Rentenbeginn: der früheste und der späteste, dazwischen der reguläre, wenn dafür Platz ist
function beginnMarken() {
  const lo = fruehestens(), hi = G.spaet * 12, r = R.regelalter(S.geb), f = (r - lo) / (hi - lo);
  return [[lo, String(lo / 12)], ...f > .25 && f < .75 ? [[r, r % 12 ? 'regulär' : r / 12 + ' regulär']] : [], [hi, String(G.spaet)]];
}
function bauen() {
  const el = $('rt-inhalt');
  if (!el || gebaut) return;
  gebaut = true;
  $('rtstand').textContent = 'Stand: ' + tagLang(RSTAND);
  const du = regler({id: 'rtgeb', name: 'Geburtsjahr', min: GRENZEN.geb[0], max: GRENZEN.geb[1], step: 1, wert: S.geb, text: gebText, marken: marken([GRENZEN.geb[0], 1980, 1995, GRENZEN.geb[1]], String)})
    + regler({id: 'rtstart', name: 'Rentenbeginn', min: fruehestens(), max: G.spaet * 12, step: 1, wert: beginn(), text: alterText, marken: beginnMarken(), unten: klein('', 'rtnoch')})
    + feld('Für wen rechnest du?', wahl('seg', 'rtfamilie', 'rtf-', [['allein', 'Allein'], ['paar', 'Zu zweit']], S.paar ? 'paar' : 'allein'))
    + `<div>${feld('Kinder', wahl('seg', 'rtkinder', 'rtk-', ['0', '1', '2', '3', '4'].map(n => [n, n]), String(S.kinder)))}<div class="rterz" id="rterzbox">${schalter('rterz', 'Erziehungszeit zählt bei mir', S.erzogen)}</div></div>`
    + regler({id: 'rtinfl', name: 'Inflation im Jahr', min: 0, max: 8, step: .1, wert: infl(), text: pz0, marken: marken([0, 2, 5, 8], pz0)})
    + regler({id: 'rtsteigt', name: 'Renten steigen im Jahr', min: 0, max: 4, step: .1, wert: S.steigt, text: pz0, marken: marken([0, 1, 2, 3, 4], pz0)});
  const s1 = feld('Womit rechnen?', wahl('seg', 'rtart', 'rta-', [['schaetzen', 'Schätzen'], ['info', 'Renteninformation']], S.art))
    + `<div class="avin" id="rtschaetz">${geldfeld('rtbrutto', 'Bruttogehalt im Jahr', S.brutto, klein('Dein Schnitt über das ganze Berufsleben, in heutigen Gehältern.'))}`
    + `${regler({id: 'rtbeginn', name: 'Erster Beitrag mit', min: 14, max: 50, step: 1, wert: S.beginn, text: v => jahre(v) + 'n', marken: marken([14, 20, 30, 40, 50], String)})}`
    + `${regler({id: 'rtluecken', name: 'Ohne Beiträge', min: 0, max: 30, step: 1, wert: S.luecken, text: jahre, marken: marken([0, 10, 20, 30], String), unten: klein('Zum Beispiel Studium, Selbstständigkeit oder Jahre im Ausland.')})}</div>`
    + `<div class="avin" id="rtinfobox">${geldfeld('rtinfo', 'Künftige Regelaltersrente im Monat', info(), klein('Der dritte Betrag auf Seite 1 der Renteninformation. Sie kommt ab 27 jedes Jahr mit der Post.'))}<div id="rtlangbox">${schalter('rtlang', 'Ich komme auf 45 Beitragsjahre', S.lange)}</div></div>`;
  const s2 = `<div id="rtpartnerbox">${geldfeld('rtpartner', 'Gesetzliche Rente deines Partners', S.partner, klein('Im Monat, vor Abzügen und nach heutigen Werten, wie in der Renteninformation.'))}</div>`
    + feld('Was kommt noch dazu?', `<div class="rtdazu">${Object.entries(ARTEN).map(([k, A]) => `<button type="button" class="rtplus" data-art="${k}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9"/></svg>${A.knopf || A.name}</button>`).join('')}</div>`)
    + `<ul class="rtteile" id="rtteile">${S.teile.map(zeile).join('')}</ul>`
    + feld('Krankenversicherung in der Rente', wahl('chips', 'rtkv', 'rtv-', [['pflicht', 'Pflichtversichert'], ['freiwillig', 'Freiwillig'], ['privat', 'Privat']], S.kv) + klein('', 'rtkvhin'))
    + `<div id="rtpkvbox">${geldfeld('rtpkv', 'Dein Beitrag im Monat', S.pkv, klein('Mit Pflegeversicherung, in heutigem Geld, ohne den Zuschuss der Rentenversicherung.'))}</div>`;
  const s3 = feld('Wie willst du rechnen?', wahl('seg', 'rtmodus', 'rtm-', [['liste', 'Einzeln planen'], ['faust', 'Faustregel']], S.modus))
    + `<div class="avin" id="rtlistebox">${feld('Wie wohnst du?', wahl('seg', 'rtwohnen', 'rtw-', [['miete', 'Zur Miete'], ['eigen', 'Im eigenen Zuhause']], S.wohnen))}`
    + `<div class="rtpl">${['miete', 'neben', 'rueck'].map(postenRegler).join('')}</div><div class="rtpl">${['essen', 'restaurant', 'reisen', 'reise'].map(postenRegler).join('')}<p class="bshint rtphin" id="rtphin"></p>${['hobby', 'gesund', 'mobil', 'kleidung', 'moebel', 'telefon', 'sonst'].map(postenRegler).join('')}</div></div>`
    + `<div class="avin" id="rtfaustbox">${geldfeld('rtnetto', '<span id="rtnettol"></span>', netto(), klein('Geschätzt aus dem Gehalt oben. Trag dein echtes Netto ein, wenn du es kennst.'))}`
    + `${regler({id: 'rtanteil', name: 'So viel davon brauchst du', min: 50, max: 100, step: 1, wert: S.anteil, text: pz0, marken: [[50, pz0(50)], [80, pz0(80)], [100, pz0(100)]], unten: klein(fest('Mit 80 % hältst du laut Finanztip deinen Lebensstandard. Mit 65 % bleiben ein paar Hobbys, mit 50 % nur die festen Kosten.'))})}</div>`;
  const s4 = regler({id: 'rtbis', name: 'Das Geld soll reichen bis', min: 85, max: 100, step: 1, wert: S.bis, text: v => 'Alter ' + v, marken: marken([85, 90, 95, 100], String), unten: klein(fest('Von den Frauen des Jahrgangs 1993 werden 5 % älter als 100, von den Männern 5 % älter als 98.'))})
    + regler({id: 'rtrendite', name: 'Rendite beim Sparen im Jahr', min: 0, max: 10, step: .1, wert: S.rendite, text: pz0, marken: marken([0, 3, 6, 10], pz0), unten: klein(fest('Mit 6 % rechnet Finanztip bei einem Welt-ETF auf lange Sicht. Sicher ist das nicht.'))})
    + '<div id="rthebelbox"><p class="avzw">So schließt du die Lücke</p><ul class="rthebel" id="rthebel"></ul></div>';
  el.innerHTML = `
  <nav class="wrap avsprung" aria-label="Auf dieser Seite">${TEILE.map(([k, t]) => `<a href="#rente-${k}">${t}</a>`).join('')}</nav>
  <section class="wrap sec avsec" id="rt-rechner" aria-labelledby="rtrh">
    <h2 id="rtrh">Rentenrechner</h2>
    <p class="lead2">Alle Beträge sind in heutigem Geld, die Inflation ist schon abgezogen.</p>
    <form id="rtform" autocomplete="off" novalidate>
    <div class="card avwahl rtdu">
      <div class="rtkopf"><h3 class="rtzu">Angaben zu dir</h3><button type="button" class="pill ghost avreset" id="rtreset"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9a5.5 5.5 0 1 0 1.7-4"/><path d="M3.2 2.8v3.4h3.4"/></svg>Alles zurücksetzen</button></div>
      <p class="avstat" id="rtstat" role="status"></p>
      <div class="rtich">${du}</div>
    </div>
${schritt(1, 'gesetzlich', 'Gesetzliche Rente', s1)}
${schritt(2, 'gesamt', 'Deine ganze Rente', s2)}
${schritt(3, 'ausgaben', 'Was brauchst du im Alter?', s3, quellen('konsum', 'neben', 'ruecklage', 'urlaub', 'tipLuecke'), ' rtbreit')}
${schritt(4, 'luecke', 'Deine Rentenlücke', s4, '<div class="rtverlauf"><p class="avzw">So geht es weiter, in heutigem Geld im Monat</p><div class="chart" id="rtchart"></div><ul class="legend" id="rtlegende"></ul></div>')}
    </form>
    <p class="cnote">Das ist eine Modellrechnung, keine Zusage. Die Deutsche Rentenversicherung berät kostenlos.</p>
  </section>
  <section class="wrap sec avsec" id="rt-wissen" aria-labelledby="rtwh">
    <h2 id="rtwh">Gut zu wissen</h2>
    <div class="avfragen">${WISSEN.map(([t, h, q]) => `<details><summary>${t}</summary><div>${fest(h)}${quellen(...q)}</div></details>`).join('')}</div>
  </section>`;
  for (const x of S.teile) geldfelder(x);
  verdrahten();
}
/* Eine Zeile der Liste „Was kommt noch dazu?“ */
function geldfelder(x) {
  const A = ARTEN[x.art];
  window.anlageGeld[`rtt-${x.id}-betrag`] = {max: A.max, chips: A.chips};
  window.anlageGeld[`rtt-${x.id}-rate`] = {max: 3000, chips: [50, 100, 250, 500]};
}
function zeile(x) {
  const A = ARTEN[x.art], id = `rtt-${x.id}-`, [name, unten] = A.feld, avd = x.art === 'avd';
  const betrag = geldfeld(id + 'betrag', name, x.betrag, klein(unten));
  const basis = A.basis ? feld('Der Betrag ist', wahl('seg', id + 'basis', id + 'basis-', [['dann', 'Künftiger Betrag'], ['heute', 'Heutiges Geld']], x.basis)) : '';
  const mehr = x.art === 'depot' ? geldfeld(id + 'rate', 'Du sparst im Monat', x.rate) + regler({id: id + 'rendite', name: 'Rendite im Jahr', min: 0, max: 10, step: .1, wert: x.rendite, text: pz0, marken: marken([0, 3, 6, 10], pz0)})
    : avd ? regler({id: id + 'bis', name: 'Zahlt bis', min: 85, max: 100, step: 1, wert: x.bis, text: v => v < 100 ? 'Alter ' + v : 'lebenslang', marken: [...marken([85, 90, 95], String), [100, 'lebenslang']]})
      : A.dyn ? regler({id: id + 'dyn', name: 'Steigt in der Rente im Jahr', min: 0, max: 3, step: .1, wert: x.dyn, text: pz0, marken: marken([0, 1, 2, 3], pz0)}) : '';
  const felder = `<div class="rttf"${avd ? ` id="${id}selbst"` : ''}>${betrag}${basis}${mehr}</div>`;
  return `<li data-id="${x.id}"><div class="rttk"><b></b><button type="button" class="rtweg" data-weg="${x.id}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg></button></div>`
    + (avd ? feld('Woher kommt der Betrag?', wahl('seg', id + 'quelle', id + 'quelle-', [['rechner', 'Aus dem Rechner'], ['selbst', 'Selbst eintragen']], x.quelle)) : '') + felder + `<p class="bshint" id="${id}hin"></p></li>`;
}

/* ---------- Wissen ---------- */
const WISSEN = [
  ['Wann kann ich in Rente gehen?', `<p>Regulär mit 67, wenn du 1964 oder später geboren bist. Für ältere Jahrgänge liegt die Grenze etwas darunter.</p><p>Ab 63 geht es mit 35 Versicherungsjahren, aber mit 0,3 % Abzug je Monat, höchstens 14,4 %. Mit 45 Beitragsjahren gehst du zwei Jahre früher als regulär ohne Abzug.</p><p>Eine Reform ist geplant: Ab Jahrgang 1968 soll das Alter mit der Lebenserwartung steigen. Das ist bisher nur ein Entwurf (Stand ${tagLang(RSTAND)}). Hier zählt das Recht von heute.</p>`, ['tipRente', 'tip63', 'reform']],
  ['Was ist ein Rentenpunkt?', `<p>Wer in einem Jahr genau so viel verdient wie der Durchschnitt, bekommt einen Punkt. ${TAG.slice(0, 4)} sind das ${eur0(W.durchschnitt)} brutto, ein vorläufiger Wert. Wer die Hälfte verdient, bekommt einen halben Punkt. Mehr als ${nf(2).format(W.bbg / W.durchschnitt)} Punkte im Jahr gibt es nicht, weil nur Gehalt bis ${eur0(W.bbg)} zählt.</p><p>Jeder Punkt bringt zurzeit ${nf(2).format(W.rentenwert)} € Rente im Monat.</p>`, ['tipRechnen', 'drv', 'wert']],
  ['Was bringen Kinder?', `<p>Für jedes Kind gibt es drei Punkte, zurzeit rund ${eur0(3 * W.rentenwert)} Rente im Monat. Sie gehen an den Elternteil, der das Kind überwiegend erzogen hat. Du musst sie beantragen, mit dem Formular V0800.</p><p>Bei Kindern, die vor 1992 geboren sind, waren es bisher zweieinhalb Punkte. Ab 2027 zählen auch sie voll. Ausgezahlt wird das ab 2028, rückwirkend.</p>`, ['tipKind']],
  ['Welche Steuern zahle ich in der Rente?', '<p>Wer 2026 in Rente geht, versteuert 84 % seiner gesetzlichen Rente. Mit jedem Jahr kommt ein halber Prozentpunkt dazu, ab 2058 sind es 100 %. Steuern fallen erst an, wenn das Einkommen über dem Grundfreibetrag liegt: 2026 sind das 12.348 € im Jahr, zu zweit das Doppelte.</p><p>Altersvorsorgedepot, Riester und Betriebsrente zählen meist ganz. Bei einer privaten Rente zählt nur ein kleiner Teil, bei Beginn mit 67 sind es 17 %.</p>', ['tipSteuer', 'steuer27']],
  ['Was kostet die Krankenversicherung?', '<p>Pflichtversicherte zahlen im Schnitt 8,75 % ihrer gesetzlichen Rente an die Krankenkasse, die andere Hälfte trägt die Rentenversicherung. Dazu kommt die Pflegeversicherung: 3,6 % mit Kindern, ohne Kinder 4,2 % und ab 2027 4,5 %.</p><p>Auf Betriebsrenten zahlst du den ganzen Satz, an die Krankenkasse aber nur für den Teil über 197,75 € im Monat (ab 2027: 206,50 €). Private Renten, Mieten und Zinsen bleiben frei. Freiwillig Versicherte zahlen auf alles.</p>', ['beitrag', 'pflege27', 'betrieb', 'tipPflege']],
  ['Lohnt es sich, länger zu arbeiten?', '<p>Für jeden Monat nach der Regelaltersgrenze steigt deine Rente für immer um 0,5 %. Drei Jahre länger bringen also 18 %, und neue Punkte kommen noch dazu.</p><p>Du kannst auch beides haben, Rente und Gehalt: Eine Grenze fürs Dazuverdienen gibt es seit 2023 nicht mehr. Nach der Regelaltersgrenze sind bis zu 2.000 € Gehalt im Monat steuerfrei (Aktivrente).</p>', ['tip63', 'tipRente']],
  ['Kann ich Rentenpunkte kaufen?', `<p>Ja, ab 50, wenn du auf 35 Versicherungsjahre kommen kannst. Ein Punkt kostet ${TAG.slice(0, 4)} rund ${eur0(W.durchschnitt * .186)} und bringt zurzeit ${nf(2).format(W.rentenwert)} € Rente im Monat. Gedacht ist das für die Abzüge, wenn du früher gehst. Gehst du dann doch regulär, steigt einfach deine Rente.</p><p>Was du zahlst, kannst du von der Steuer absetzen.</p>`, ['tipPunkte']],
  ['Was, wenn ich nicht mehr arbeiten kann?', '<p>Die volle Erwerbsminderungsrente bekommst du nur, wenn du keine drei Stunden am Tag mehr arbeiten kannst, egal in welchem Beruf. Im Schnitt waren das 2023 1.059 € im Monat. Den eigenen Beruf schützt der Staat nur noch bei Menschen, die vor dem 2. Januar 1961 geboren sind.</p><p>Diese Lücke füllt eine private Berufsunfähigkeitsversicherung.</p>', ['tipErwerb']],
  ['Wie sicher ist die gesetzliche Rente?', '<p>Das Rentenniveau liegt bei 48 % und ist bis 2031 gesetzlich festgeschrieben. Es sagt, wie hoch die Rente nach 45 Jahren mit Durchschnittslohn ist, verglichen mit dem Durchschnittslohn. Danach soll es sinken, laut Bundesregierung auf 46,4 % im Jahr 2040.</p><p>Die Renten steigen trotzdem weiter, nur langsamer als die Löhne. Im Westen waren es seit 2000 im Schnitt knapp 1,7 % im Jahr, damit rechnet auch der Rechner oben.</p>', ['bericht', 'tipLuecke', 'tipPunkte']],
  ['Und wenn ich ins Pflegeheim muss?', '<p>Im ersten Jahr zahlst du für einen Platz im Schnitt 3.364 € im Monat selbst (Juli 2026). Das deckt kaum eine Rente. Diese Kosten stecken nicht im Rechner, plane dafür ein Polster ein.</p>', ['vdek']],
  ['So rechnen wir', `<p>Gesetzliche Rente: Punkte mal Rentenwert, mit Abschlag oder Zuschlag. Bis zur Rente steigt sie jedes Jahr um den Satz, den du oben einstellst. Die Inflation ziehen wir ab. So kommt heutiges Geld heraus.</p>`
    + `<p>Steuern: Tarif ${V.REGEL.steuerjahr}, ohne Soli und Kirchensteuer. Krankenversicherung: durchschnittlicher Zusatzbeitrag. Lebensversicherung, Depot und das Geld für die Lücke werden gleichmäßig verteilt, der Rest bringt in der Rente 2,5 % im Jahr. Beim Sparen mit ETFs sind 0,2 % Kosten und die Abgeltungsteuer abgezogen.</p>`
    + '<p>Nicht dabei sind Grundrente, Witwenrente, Pensionen von Beamten und Abschläge bei Schwerbehinderung.</p>', ['tipRechnen', 'tipLuecke', 'estg']],
];

/* ---------- Eingaben ---------- */
const REGLER = {rtgeb: 'geb', rtsteigt: 'steigt', rtbeginn: 'beginn', rtluecken: 'luecken', rtanteil: 'anteil', rtbis: 'bis', rtrendite: 'rendite'};
const BETRAG = {rtbrutto: 'brutto', rtinfo: 'info', rtpartner: 'partner', rtpkv: 'pkv', rtnetto: 'netto'};
const FOLGT = {info: 1, netto: 1};  // null heißt hier: geschätzt. Ein geleertes Feld zählt als 0
const zeileZu = id => { const m = /^rtt-(\d+)-(.+)$/.exec(id); return m && [S.teile.find(x => x.id === +m[1]), m[2]]; };
function verdrahten() {
  const form = $('rtform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    const t = e.target, id = t.id, z = zeileZu(id);
    if (REGLER[id]) S[REGLER[id]] = +t.value;
    else if (id === 'rtstart') S.start = +t.value === regulaer() ? 0 : +t.value;
    else if (id === 'rtinfl') { window.anlageInflation?.setzen({rate: +t.value}); return; }  // meldet sich über anlage-inflation
    else if (BETRAG[id]) { const k = BETRAG[id], v = geld(t); S[k] = v === null ? FOLGT[k] ? 0 : null : Math.min(v, GELD[k]); }
    else if (/^rtp-/.test(id)) S.posten[id.slice(4)] = +t.value;
    else if (z?.[0] && /^(betrag|rate)$/.test(z[1])) z[0][z[1]] = geld(t) === null ? null : Math.min(geld(t), 1e7);
    else if (z?.[0] && /^(dyn|bis|rendite)$/.test(z[1])) z[0][z[1]] = +t.value;
    else return;
    if (id === 'rtgeb' || id === 'rtstart') felder();
    rechnen();
  });
  form.addEventListener('focusout', e => {
    const t = e.target, z = zeileZu(t.id);
    if (BETRAG[t.id]) t.value = fmt(({rtinfo: info, rtnetto: netto})[t.id]?.() ?? S[BETRAG[t.id]]);
    else if (z?.[0] && /^(betrag|rate)$/.test(z[1])) t.value = fmt(z[0][z[1]]);
  });
  form.addEventListener('change', e => {
    const t = e.target, w = t.value, z = zeileZu(t.name);
    if (t.name === 'rtfamilie') S.paar = w === 'paar';
    else if (t.name === 'rtkinder') S.kinder = +w;
    else if (t.id === 'rterz') S.erzogen = t.checked;
    else if (t.id === 'rtlang') S.lange = t.checked;
    else if (/^rt(art|kv|modus|wohnen)$/.test(t.name)) S[t.name.slice(2)] = w;
    else if (z?.[0] && /^(basis|quelle)$/.test(z[1])) z[0][z[1]] = w;
    else return;
    felder(); rechnen();
  });
  form.addEventListener('click', e => {
    const b = e.target.closest('button[data-art],button[data-weg]');
    if (!b) return;
    if (b.dataset.art) dazu(b.dataset.art); else weg(+b.dataset.weg);
  });
  $('rtreset').addEventListener('click', zuruecksetzen);
  document.querySelector('#v-rente .avsprung').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Steht der Teil schon in der Adresse, gibt es keinen neuen Aufruf der Ansicht
    if (a.getAttribute('href') === location.hash) { e.preventDefault(); springe(a.hash.replace('#rente-', '')); }
  });
  if (breiten) breiten.observe($('rtchart'));
}
function dazu(art) {
  if (S.teile.length >= ZEILEN) return;
  const x = neueZeile(art, Math.max(0, ...S.teile.map(y => y.id)) + 1);
  S.teile.push(x);
  geldfelder(x);
  $('rtteile').insertAdjacentHTML('beforeend', zeile(x));
  felder(); rechnen();
  $('rtteile').lastElementChild.querySelector(art === 'avd' ? 'input:checked' : '.unit input').focus();
}
// Aus dem Rechner einer Versicherung: eine Zeile je Art, beim nächsten Mal wird sie erneuert. betrag: künftiges Geld
function ausVersicherung({art, betrag}) {
  let x = S.teile.find(y => y.vs && y.art === art);
  if (!x && S.teile.length < ZEILEN) S.teile.push(x = {...neueZeile(art, Math.max(0, ...S.teile.map(y => y.id)) + 1), vs: true});
  if (x) Object.assign(x, {betrag, basis: 'dann'});
  gebaut = false; davor = '';
  speichern();
  location.hash = 'rente-gesamt';
}
function weg(id) {
  const x = S.teile.find(y => y.id === id);
  S.teile = S.teile.filter(y => y !== x);
  document.querySelector(`#rtteile > li[data-id="${id}"]`)?.remove();
  felder(); rechnen();
  if (x) document.querySelector(`.rtplus[data-art="${x.art}"]`).focus({preventScroll: true});
}
// Felder passend zu den Angaben zeigen, beschriften und auf ihren Wert stellen
function felder() {
  const m = beginn(), n = Math.round(m - 12 * alter()), N = namen();
  const zeigen = (id, an) => { $(id).hidden = !an; };
  stell('rtstart', m, {min: fruehestens(), marken: beginnMarken()});
  stell('rtinfl', infl());
  $('rtnoch').textContent = n > 0 ? `Noch ${dauer(n)} bis zur Rente (${Math.floor(S.geb + m / 12)})` : 'Die Rente kann sofort beginnen.';
  zeigen('rterzbox', S.kinder && S.art === 'schaetzen');
  zeigen('rtschaetz', S.art === 'schaetzen'); zeigen('rtinfobox', S.art === 'info');
  zeigen('rtlangbox', m >= R.mit45(S.geb) && m < R.regelalter(S.geb));
  zeigen('rtpartnerbox', S.paar); zeigen('rtpkvbox', S.kv === 'privat'); zeigen('rtteile', S.teile.length);
  zeigen('rtlistebox', S.modus === 'liste'); zeigen('rtfaustbox', S.modus === 'faust');
  for (const k of ['miete', 'neben', 'rueck']) zeigen(`rtp-${k}-box`, (k === 'miete') === (S.wohnen === 'miete'));
  for (const k in POSTEN) stell('rtp-' + k, posten(k), POSTEN[k].marke ? {marken: schnitt(k)} : null);
  document.querySelector('label[for="rtp-reise"]').textContent = S.paar ? 'Je Urlaub, zu zweit' : 'Kosten je Urlaub';
  $('rtnettol').textContent = S.paar ? 'Euer Netto heute im Monat, zusammen' : 'Dein Netto heute im Monat';
  $('rtkvhin').textContent = {pflicht: fest('Das gilt für die meisten: Sie waren in der zweiten Hälfte ihres Berufslebens zu 90 % gesetzlich versichert.'),
    freiwillig: 'Dann zahlst du auch auf private Renten, Mieten und das Altersvorsorgedepot.', privat: 'Die Rentenversicherung zahlt auf Antrag einen Zuschuss. Er ist hier schon abgezogen.'}[S.kv];
  for (const b of document.querySelectorAll('.rtplus')) b.disabled = S.teile.length >= ZEILEN;
  S.teile.forEach((x, k) => {
    const li = document.querySelector(`#rtteile > li[data-id="${x.id}"]`);
    li.querySelector('.rttk b').textContent = N[k];
    li.querySelector('.rtweg').setAttribute('aria-label', N[k] + ' entfernen');
    if (x.art === 'avd') zeigen(`rtt-${x.id}-selbst`, x.quelle === 'selbst');
  });
}
// Geschätzte Beträge gehen mit den anderen Angaben mit, solange man sie nicht selbst ändert
function folgen() {
  for (const [id, k, f] of [['rtinfo', 'info', info], ['rtnetto', 'netto', netto]]) if (S[k] === null && document.activeElement !== $(id)) $(id).value = fmt(f());
}

/* ---------- Alles zurücksetzen ---------- */
// Baut den Bereich mit diesen Angaben neu auf. Der Knopf bleibt dabei an seiner Stelle im Bild und behält den Fokus
function aufbauen(json, rate) {
  const oben = () => $('rtreset').getBoundingClientRect().top, y = oben();
  Object.assign(S, JSON.parse(json));
  gebaut = false;
  window.anlageInflation?.setzen({rate});
  zeichnen();
  scrollBy({top: oben() - y, behavior: 'instant'});
  $('rtreset').focus({preventScroll: true});
}
function zuruecksetzen() {
  const alt = einstellungen(), rate = infl();
  aufbauen(ANFANG, 2);
  davor = alt;
  $('rtstat').innerHTML = 'Alles steht wieder auf Anfang. <button type="button" class="linkbtn">Rückgängig</button>';
  $('rtstat').querySelector('button').addEventListener('click', () => { davor = ''; aufbauen(alt, rate); });
}
// Wer danach weiterrechnet, braucht den Hinweis und das Rückgängig nicht mehr
for (const t of ['input', 'change']) $('rt-inhalt')?.addEventListener(t, () => { if (davor) { davor = ''; $('rtstat').textContent = ''; } });

/* ---------- Ergebnisse der vier Schritte ---------- */
const punkte = v => nf(1, 0).format(v) + (Math.abs(v - 1) < .05 ? ' Punkt' : ' Punkte');
function schritt1(r) {
  const g = r.gesetz, vor = r.grenze - r.start, je = (S.brutto || 0) / r.w.durchschnitt, schaetzen = S.art === 'schaetzen', prozent = 100 * (g.faktor - 1);
  const wann = vor > 0 ? g.faktor < 1 ? `Du gehst ${dauer(vor)} früher als regulär. Je Monat kostet das 0,3 %, für immer. Nötig sind 35 Versicherungsjahre.${g.lange ? ` Mit 45 Beitragsjahren ginge es ab ${abAlter(R.mit45(S.geb))} ohne Abzug.` : ''}`
    : `Mit 45 Beitragsjahren gehst du ${dauer(vor)} früher ohne Abzug.` : vor < 0 ? `Du gehst ${dauer(-vor)} später als regulär. Je Monat bringt das 0,5 % mehr, für immer.` : '';
  const kinder = schaetzen && S.kinder && S.erzogen ? g.kinder > .05 ? `Für die Erziehung kommen ${punkte(g.kinder)} dazu, das sind ${eur0(g.kinder * r.w.rentenwert)} im Monat.` : 'Für die Erziehung gibt es nichts extra: Dein Gehalt erreicht schon die Grenze.' : '';
  const diff = g.heute - g.real, tempo = r.bisRente > 0 && Math.abs(diff) >= 1 ? `Die Renten steigen hier ${diff > 0 ? 'langsamer' : 'schneller'} (${pz0(S.steigt)} im Jahr) als die Preise (${pz0(infl())}). Bis ${r.startjahr} ist deine Rente dadurch ${eur0(Math.abs(diff))} ${diff > 0 ? 'weniger' : 'mehr'} wert.` : '';
  zeig(1, 'Im Monat, vor Abzügen', eur0(g.real), `In heutigem Geld.${r.bisRente > 0 ? ` ${r.startjahr} stehen ${eur0(g.dann)} auf dem Konto.` : ''}`,
    reihe([['Rentenpunkte', nf(1).format(g.punkte)], ['Wert je Punkt', nf(2).format(r.w.rentenwert) + NB + '€'], Math.abs(prozent) > .01 && [prozent < 0 ? 'Abschlag' : 'Zuschlag', (prozent > 0 ? '+' : '') + pz0(prozent)], ['Rente nach heutigen Werten', eur0(g.heute)]])
    + (g.warte ? hin('Eine Rente gibt es erst ab fünf Beitragsjahren.') : hin(fest(wann)) + hin(kinder)
      + hin(schaetzen && S.brutto > r.w.bbg ? `Für dein Gehalt zählen höchstens ${eur0(r.w.bbg)} im Jahr (Beitragsbemessungsgrenze).` : schaetzen && je > 0 && r.bisRente > 0 ? `Jedes Jahr mit diesem Gehalt bringt ${nf(2).format(je)} Punkte, das sind ${eur0(je * r.w.rentenwert)} Rente im Monat.` : '') + hin(tempo)));
}
const GRUPPEN = [['s1', 'Gesetzliche Rente'], ['s2', 'Altersvorsorgedepot, Riester und Rürup'], ['s3', 'Betriebsrente'], ['s4', 'Private Rente, Lebensversicherung und Depot'], ['s5', 'Miete und Sonstiges']];
function schritt2(r) {
  const b = r.bei(r.ab), N = namen(), voll = !S.paar || S.partner > 0;
  const L = [['Gesetzliche Rente', b.gesetz, 's1'], ['Rente deines Partners', b.partner, 's1'], ...S.teile.map((x, k) => [N[k], b.teile[k], ARTEN[x.art].c])].filter(([, v], i) => !i || v > .5);
  const spaeter = r.wechsel.filter(w => w.dazu).map(w => `Ab ${w.ab} kommt das ${N[w.teil]} dazu: ${eur0(r.bei(w.ab).teile[w.teil])} im Monat, vor Abzügen.`);
  zeig(2, S.paar ? 'So viel bekommt ihr im Monat' : 'So viel bekommst du im Monat', eur0(b.netto), `Nach Abzügen, in heutigem Geld. Das sind ${eur0(12 * b.netto)} im Jahr.`,
    `<div class="avt">${balken(GRUPPEN.map(([c, n]) => [n, L.reduce((s, z) => s + (z[2] === c ? z[1] : 0), 0), c]))}${reihe([...L.map(([n, v, c]) => [n, eur0(v), c]), b.kv > .5 && ['Kranken- und Pflegeversicherung', eur0(-b.kv)], b.steuer > .5 && ['Steuern', eur0(-b.steuer)],
      r.bisRente > 0 && [`${r.startjahr} auf dem Konto`, eur0(b.netto * r.preise ** r.bisRente)]])}</div>`
    + hin(voll ? '' : 'Die Rente deines Partners fehlt noch.') + hin(S.kv === 'privat' && !S.pkv ? 'Dein Beitrag zur Krankenversicherung fehlt noch.' : '') + spaeter.map(hin).join(''));
  // Was jede weitere Rente in heutigem Geld ausmacht
  S.teile.forEach((x, k) => {
    const von = r.wechsel.find(w => w.teil === k && w.dazu)?.ab ?? r.ab, real = r.bei(von).teile[k], jetzt = `in heutigem Geld ${eur0(real)}`, e = $(`rtt-${x.id}-hin`);
    if (x.art === 'avd' && x.quelle === 'rechner') {
      const a = ausRechner();
      e.innerHTML = a ? `Du sparst dort ${eur0(a.eigen)} im Monat. Ab ${a.ab} gibt das ${eur0(a.monat)} im Monat${a.bis ? ` bis ${a.bis}` : ', lebenslang'}, vor Steuern. Das sind ${jetzt}. <a href="#altersvorsorge-rechner">Im Rechner ändern ›</a>` : 'Zum Ansparen ist es dafür zu spät. Hast du schon ein Depot, trag den Betrag selbst ein.';
    } else e.textContent = x.art === 'depot' && real > .5 ? `Zum Rentenbeginn sind das rund ${eurR(depotWert(x))} nach Kosten und Steuern. Verteilt bis ${S.bis} gibt das ${jetzt} im Monat.`
      : x.art === 'lv' && real > .5 ? `Verteilt bis ${S.bis} gibt das ${jetzt} im Monat.` : ARTEN[x.art].basis && x.basis === 'dann' && real > .5 && r.bisRente > 0 ? `Das sind ${jetzt} im Monat.` : '';
    e.hidden = !e.textContent;
  });
}
function schritt3(r) {
  const {summe, gruppen} = E.need, a = Math.floor(r.ab), wann = [[a, r.bisRente], ...[75, 85].filter(x => x > a).map(x => [x, x - r.alter])];
  zeig(3, S.paar ? 'So viel braucht ihr im Monat' : 'So viel brauchst du im Monat', eur0(summe), `In heutigem Geld. Das sind ${eur0(12 * summe)} im Jahr.`,
    `<div class="avt">${balken(gruppen)}${gruppen.length ? reihe(gruppen.map(([n, v, c]) => [n, eur0(v), c])) : ''}</div>`
    + `<p class="avzw">Dasselbe Leben mit ${pz0(infl())} Inflation</p>${reihe(wann.map(([x, t]) => ['Mit ' + x, eurR(summe * r.preise ** t)]))}`
    + `<p class="avzw">Zum Vergleich</p>${vergleich([[S.paar ? 'Ihr' : 'Du', summe, 'av'], [S.paar ? 'Paare ohne Kinder im Schnitt' : 'Alleinlebende im Schnitt', SCHNITT[+S.paar], 'hb']])}`);
  $('rtphin').textContent = fest(`Das sind ${eur0(posten('reisen') * posten('reise') / 12)} im Monat. Der Haupturlaub kostete 2025 im Schnitt 1.636 € je Person.`);
}
// Was sich im Lauf der Rente an der Lücke ändert, in ganzen Sätzen
function verlauf(r, l) {
  const N = namen(), P = R.phasen(r, E.need.summe, S.bis).slice(1), voll = Math.ceil(l.ab - 1e-6), S1 = P.map(p => {
    const kommt = p.dazu.length > 0, wer = und((kommt ? p.dazu : p.weg).map(k => 'das ' + N[k])), mehrere = (kommt ? p.dazu : p.weg).length > 1, davor = E.need.summe - r.bei(p.ab - 1e-3).netto;
    return `Ab ${p.ab} ${p.luecke > .5 ? `fehlen ${eur0(p.luecke)} im Monat` : davor > .5 ? 'reicht es' : `bleibt ${kommt ? 'mehr' : 'weniger'} übrig`}, weil ${wer} dann ${kommt ? mehrere ? 'dazukommen' : 'dazukommt' : mehrere ? 'enden' : 'endet'}.`;
  });
  // Am Anfang reicht es, aber die Preise holen auf: steht vor dem ersten Abschnitt, in dem sich etwas ändert
  if (l.monat <= .5 && l.ab) {
    const k = P.findIndex(p => p.ab >= l.ab - 1e-3);
    if (k < 0 || P[k].ab > voll) S1.splice(k < 0 ? P.length : k, 0, `Ab ${voll} reicht es nicht mehr, weil die Preise schneller steigen als ${S.paar ? 'eure' : 'deine'} Rente.`);
  }
  return S1.join(' ');
}
// Förderung gibt es je Person bis 150 € im Monat. Was davon schon in der Liste steht, geht ab; zu zweit kann der Partner einen eigenen Vertrag haben
function foerderung(o) {
  const L = S.teile.filter(x => x.art === 'avd'), partner = S.paar && L.length === 1, schon = L.length && !partner ? L[0].quelle === 'rechner' ? ausRechner()?.eigen || 0 : 1e6 : 0;
  if (L.length > 1) return null;
  const f = R.mitFoerderung(angaben(), E.need.summe, {...o, schon});
  return f && {...f, mehr: schon > 0, wo: partner ? ' deines Partners' : ''};
}
function schritt4(r) {
  const need = E.need.summe, b = r.bei(r.ab), o = {bis: S.bis, zins: ZINS, rendite: S.rendite, abgelt: abgelt(), zve: R.zve(brutto(), {heute: TAG, kinder: S.kinder})}, l = R.luecke(r, need, o), fehlt = l.monat > .5;
  zeig(4, fehlt ? S.paar ? 'Euch fehlen im Monat' : 'Dir fehlen im Monat' : 'Im Monat bleiben übrig', eur0(Math.abs(l.monat)), ['Im ersten Jahr der Rente, in heutigem Geld.', verlauf(r, l)].filter(Boolean).join(' '),
    `<div class="rtgegen">${vergleich([[S.paar ? 'Das braucht ihr' : 'Das brauchst du', need, 's2'], [S.paar ? 'Das bekommt ihr' : 'Das bekommst du', Math.max(0, b.netto), 's1']])}</div>`
    + (l.kapital > 0 ? `<p class="avzw">So viel Geld füllt die Lücke bis ${S.bis}</p>${reihe([[`Nötig mit ${Math.floor(r.ab)}`, eurR(l.kapital)], ['In heutigem Geld', eurR(l.heute)]])}` : ''));
  const H = [], etf = R.sparrate(l.kapital, r.bisRente, S.rendite, o.abgelt), f = l.kapital > 0 && foerderung(o);
  if (l.kapital > 0 && etf) {
    H.push(['etf', 'Nur mit ETFs sparen', `${eur0(etf)} im Monat`, `Ab heute bis zur Rente, bei ${pz0(S.rendite)} im Jahr, nach Kosten und Steuern. <a href="#fonds">Fonds ansehen ›</a>`]);
    if (f) H.push(['avd', `Mit ${f.mehr ? 'mehr ' : ''}Förderung vom Staat`, `${eur0(f.eigen + f.etf)} im Monat`, `${eur0(f.eigen)} ${f.mehr ? 'mehr ' : ''}ins Altersvorsorgedepot${f.wo}${f.etf >= .5 ? ` und ${eur0(f.etf)} in ETFs` : ''}. Dazu kommen ${eur0(f.staat)} vom Staat. <a href="#altersvorsorge">Altersvorsorgedepot ansehen ›</a>`]);
    else if (r.ab < 65 && !S.teile.some(x => x.art === 'avd')) H.push(['avd', 'Mit Förderung vom Staat', 'erst ab 65', 'Vorher zahlt das Altersvorsorgedepot nicht aus. Die Jahre bis 65 füllst du anders.']);
  }
  if (fehlt && r.start <= 12 * (G.spaet - 1)) {
    const d = l.monat - R.luecke(R.rechne(angaben({start: r.start + 12})), need, o).monat;
    if (d >= 1) H.push(['spaeter', 'Ein Jahr später in Rente', `${eur0(d)} weniger`, 'Um so viel kleiner wird die Lücke im Monat.']);
  }
  $('rthebelbox').hidden = !H.length;
  $('rthebel').innerHTML = H.map(([h, n, w, t]) => `<li data-h="${h}"><b>${n}</b><strong>${w}</strong><p>${t}</p></li>`).join('');
  grafik(r, need);
}
// Verlauf vom Rentenbeginn an: was man braucht und was nach Abzügen kommt, je Vierteljahr
function grafik(r, need) {
  const box = $('rtchart'), linie = D().chartLinie, w = box.clientWidth;
  if (!w) return;
  if (!linie) { addEventListener('load', () => rechnen(), {once: true}); return; }
  const n = Math.round((S.bis - r.ab) * 4), X = Array.from({length: n + 1}, (_, i) => i < n ? r.ab + i / 4 : S.bis), hat = X.map(a => [a, r.bei(Math.min(a, S.bis - 1e-6)).netto]);  // Auszahlpläne enden genau mit S.bis
  const brauchst = S.paar ? 'Das braucht ihr' : 'Das brauchst du', bekommst = S.paar ? 'Das bekommt ihr' : 'Das bekommst du', a0 = Math.floor(r.ab);
  linie(box, [{name: brauchst, cls: 's2', pts: X.map(a => [a, need])}, {name: bekommst, cls: 's1', pts: hat}], {fmt: eur0, y: [0, need], band: [0, 1], h: w < 560 ? 200 : 240, tl: x => 'Mit ' + Math.floor(x + 1e-6),
    xt: k => [[r.ab, 'Mit ' + a0], ...[70, 75, 80, 85, 90, 95].filter(x => x % (k > 3 ? 5 : 10) === 0 && x - r.ab > 3 && S.bis - x > 2).map(x => [x, String(x)]), [S.bis, String(S.bis)]],
    label: `Verlauf von ${a0} bis ${S.bis} in heutigem Geld. ${brauchst}: ${eur0(need)} im Monat. ${bekommst}: ${eur0(hat[0][1])} am Anfang, ${eur0(hat[n][1])} am Ende.`});
  box._w = w;
  $('rtlegende').innerHTML = `<li><i class="key s2"></i>${brauchst}</li><li><i class="key s1"></i>${bekommst}, nach Abzügen</li>${box.querySelector('.bd') ? '<li><i class="infv"></i>Das fehlt</li>' : ''}`;
}
// Ändert sich die Breite (Fenster, Seitenleiste), wird die Grafik passend neu gezeichnet
const breiten = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { const c = $('rtchart'); if (c?._w && c.clientWidth && Math.abs(c.clientWidth - c._w) > 1) requestAnimationFrame(() => { if (E.r) grafik(E.r, E.need.summe); }); }) : null;

function rechnen() {
  const r = E.r = R.rechne(angaben());
  E.need = bedarf();
  folgen();
  schritt1(r); schritt2(r); schritt3(r); schritt4(r);
  speichern();
}
const zeichnen = () => { bauen(); felder(); rechnen(); };

/* ---------- Startseite und Suche ---------- */
window.anlageKachel?.('rt', '48', '%', 'Rentenniveau', '');  // bis 2031 gesetzlich festgeschrieben (§ 255e SGB VI), braucht keine Daten
const ZIELE = [
  ['rente', 'Rentenrechner', 'Alle Renten zusammen, nach Abzügen', 'rentenrechner rente renten rentner altersrente ruhestand rentenbeginn rechner pension'],
  ['rente-gesetzlich', 'Gesetzliche Rente', 'Aus Gehalt und Beitragsjahren', 'gesetzliche rente rentenversicherung rentenpunkte entgeltpunkte renteninformation rentenbescheid beitragsjahre rentenniveau'],
  ['rente-luecke', 'Rentenlücke', 'Was im Alter fehlt und wie du es füllst', 'rentenlucke rentenluecke rente lucke luecke'],
  ['rente-ausgaben', 'Ausgaben im Alter', 'Wohnen, Essen, Urlaub, Gesundheit', 'ausgaben im alter ausgabenrechner rente ruhestand lebenshaltungskosten haushaltsbuch budget bedarf'],
];
const ZEICHEN = '<span class="logo mono akico lg-opt" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 9.5 12 4.5l8.500 5zM6 12.500v5M12 12.500v5M18 12.500v5M3.500 20h17"/></svg></span>';
function suche(tok) {
  if (!tok.length || (tok.length === 1 && tok[0].length < 3)) return [];
  return ZIELE.filter(z => { const s = ' ' + z[3]; return tok.every(w => s.includes(' ' + w)); })
    .map(([h, n, t]) => ({html: `${ZEICHEN}<span class="ot"><b>${n}</b><small>${t}</small></span>`, go: () => { if (location.hash === '#' + h) zeigen(h.slice(6)); else location.hash = h; }}));
}
Object.assign(D(), {rtSuche: suche, rtDazu: ausVersicherung});

/* ---------- Ansicht ---------- */
const springe = (teil, sofort) => window.anlageRolle($('rt-' + teil), {sofort});
function zeigen(teil, sofort) {
  zeichnen();
  if (teil && TEILE.some(t => t[0] === teil)) requestAnimationFrame(() => springe(teil, sofort));
}
let vorher = '';
addEventListener('ansicht', e => { const z = e.detail || {}; if (z.v === 'rente') zeigen(z.teil, vorher !== 'rente'); vorher = z.v; });
const mitgehen = () => { if (gebaut && window.anlageZiel?.v === 'rente') { stell('rtinfl', infl()); rechnen(); } };
document.addEventListener('anlage-steuer', mitgehen);
document.addEventListener('anlage-inflation', mitgehen);
if (window.anlageZiel?.v === 'rente') { vorher = 'rente'; zeigen(window.anlageZiel.teil, true); }
})();
