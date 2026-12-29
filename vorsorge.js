/* Anlage-Vergleich: Altersvorsorgedepot (#altersvorsorge).
   Erklärung, Rechner in drei Schritten (Förderung, Vermögen, Rente), Garantie und Versicherung im Vergleich, Angebote, erlaubte
   Fonds, ein Vorschlag nach ein paar Fragen und Wissen mit Quellen.
   Gerechnet wird in vorsorge-rechnen.js (window.anlageVorsorge). Die Angebote stehen in vorsorge/liste (update_vorsorge.py), die
   Fonds liefert fonds.js: Das Feld avd sagt, ob ein Fonds in ein Altersvorsorgedepot darf. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const eur0 = v => ok(v) ? nf(0).format(Math.round(v) || 0).replace('-', '−') + NB + '€' : '–';
const eurG = v => ok(v) ? (Number.isInteger(v) ? eur0(v) : nf(2).format(v) + NB + '€') : '–';
const pz = v => ok(v) ? nf(2).format(v) + NB + '%' : '–';
const pz0 = v => ok(v) ? nf(2, 0).format(v).replace('-', '−') + NB + '%' : '–';
// Beträge, die erst in vielen Jahren da sind: auf 10 € genau, ab 10.000 € auf 100 €
const rund = v => Math.abs(v) < 1e4 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;
const eurR = v => eur0(rund(v));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
const und = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' und ' + L[L.length - 1];
const fest = s => s.replace(/(\d) (€|%)/g, '$1' + NB + '$2');  // kein Umbruch zwischen Zahl und Einheit
const D = () => window.anlage || (window.anlage = {});
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const tagKurz = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? `${+m[3]}.${+m[2]}.${m[1]}` : ''; };
const tagLang = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? `${+m[3]}. ${MONATE[+m[2] - 1]} ${m[1]}` : ''; };
const heute = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };

const V = window.anlageVorsorge, G = V.REGEL;

/* ---------- Annahmen ---------- */
const ETF = 0.15;   // Kosten eines günstigen Welt-ETFs im Jahr, wenn ein Angebot nur das Depot bepreist
// So viel ist ein Betrag, den es in t Jahren gibt, heute wert: mit der Inflation aus dem Inflationsrechner
const kaufkraft = (v, t) => window.anlageInflation?.real(v, t) ?? v / 1.02 ** t;
// Die vier Arten im Rechner. ohne, mit: übliche Kosten im Jahr ohne und mit Versicherung. Mit Versicherung ist es das Mittel der Lebens-
// versicherer nach Franke und Bornberg (22.12.2026), ohne Versicherung der günstige Welt-ETF und das Mittel der Standarddepots in der eigenen
// Liste. Garantie ohne Versicherung gibt es kaum: Dafür zählt die eigene Liste, sobald sie da ist (null: hat niemand)
const ARTEN = {
  frei: {name: 'Fonds selbst wählen', ohne: ETF, mit: 0.88, was: 'Du suchst die Fonds aus. Nichts ist garantiert.'},
  standard: {name: 'Standarddepot', ohne: 0.2, mit: 0.53, was: 'Zwei fertige Fonds. Vor der Rente wird von selbst in Sicheres umgeschichtet.'},
  g80: {name: '80' + NB + '% Garantie', ohne: null, mit: 0.97, was: '80' + NB + '% von Einzahlungen und Zulagen sind zum Rentenbeginn sicher. Weniger Geld in Aktien.'},
  g100: {name: '100' + NB + '% Garantie', ohne: 1.5, mit: 0.99, was: 'Zum Rentenbeginn ist alles sicher, was du und der Staat eingezahlt habt. Am wenigsten in Aktien.'},
};
const hatArt = a => typeof a === 'string' && Object.hasOwn(ARTEN, a);
// Wie die Märkte bis zur Rente laufen: Wort auf dem Knopf, Rendite im Jahr (null: die eigene aus Schritt 2) und was das heißt
const SZENARIEN = new Map([
  ['eigen', ['Dein Wert', null, r => `Das ist die Rendite, die du in Schritt 2 eingestellt hast: <b>${pz0(r)} im Jahr</b>.`]],
  ['3', ['Schwach', 3, () => `<b>3${NB}% im Jahr:</b> Es läuft schwach, die Fonds bringen nur wenig.`]],
  ['0', ['Stillstand', 0, () => `<b>0${NB}% im Jahr:</b> Die Fonds bringen über die ganze Zeit nichts. Am Ende stehen die Kurse so hoch wie heute.`]],
  ['m3', ['Verlust', -3, () => `<b>−3${NB}% im Jahr:</b> Die Fonds verlieren im Schnitt jedes Jahr 3${NB}%. Am Ende stehen die Kurse tiefer als heute.`]],
]);

/* ---------- Quellen ---------- */
const Q = {
  tip: ['Finanztip: Altersvorsorgedepot', 'https://www.finanztip.de/altersvorsorgedepot/'],
  tipVgl: ['Finanztip: Vergleich', 'https://www.finanztip.de/altersvorsorgedepot-vergleich/'],
  tipRechner: ['Finanztip: Rechner', 'https://www.finanztip.de/altersvorsorge/altersvorsorgedepot-rechner/'],
  tipRiester: ['Finanztip: Riester oder neues Depot', 'https://www.finanztip.de/altersvorsorge/altersvorsorgedepot-riester/'],
  tipKind: ['Finanztip: Kinderzulage', 'https://www.finanztip.de/daily/av-depot-300-eur-je-kind/'],
  tipKasse: ['Finanztip: Wann die Krankenkasse mitkassiert', 'https://www.finanztip.de/daily/av-depot-wann-deine-krankenkasse-mitkassiert/'],
  tipVers: ['Finanztip: AV-Depot bei einer Versicherung', 'https://www.finanztip.de/daily/av-depot-bei-einer-versicherung-was-du-dazu-wissen-solltest'],
  tipTR: ['Finanztip: Trade Republic', 'https://www.finanztip.de/daily/web/drei-varianten-fuers-av-depot-das-bietet-trade-republic/'],
  tipReform: ['Finanztip: Steuerreform 2027', 'https://www.finanztip.de/daily/steuerreform-so-gut-wie-durch-das-erwartet-dich-2027-bei-deinen-abgaben/'],
  biallo: ['biallo: Altersvorsorgedepot', 'https://www.biallo.de/altersvorsorge/ratgeber/altersvorsorgedepot/'],
  test: ['Stiftung Warentest: Preiskampf der Anbieter', 'https://www.test.de/Altersvorsorgedepot-Preiskampf-der-Anbieter-ING-Trade-Republic-Smartbroker-6335719-0/'],
  fub: ['cash-online: Kosten der Lebensversicherer', 'https://www.cash-online.de/a/altersvorsorgedepot-versicherer-bleiben-beim-standarddepot-klar-unter-dem-kostendeckel-734276/'],
  liste: ['cash-online: Liste der zugelassenen Verträge', 'https://www.cash-online.de/a/marktstart-des-altersvorsorgedepots-bislang-153-produkte-im-rennen-732638/'],
  allianz: ['etf-foerderrente.de: Kosten der Allianz', 'https://www.etf-foerderrente.de/news/allianz-kosten-altersvorsorgedepot/'],
  bauspar: ['Verband der Bausparkassen: Eigenheimrente (PDF)', 'https://www.bausparkassen.de/wp-content/uploads/2026/09/Broschuere_Eigenheimrente_web.pdf'],
  frueh: ['Verbraucherzentrale: Frühstart-Rente', 'https://www.verbraucherzentrale.de/wissen/geld-versicherungen/altersvorsorge/fruehstartrente-was-muessen-eltern-jetzt-wissen-125744'],
  estg: ['§ 32a Einkommensteuergesetz', 'https://www.gesetze-im-internet.de/estg/__32a.html'],
  bt: ['Gesetzentwurf (Bundestag, PDF)', 'https://dserver.bundestag.de/btd/21/040/2104088.pdf'],
  fluss: ['Finanzfluss: Vergleich der Angebote', 'https://www.finanzfluss.de/vergleich/altersvorsorgedepot/'],
};
const link = (text, url) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const quellen = (...k) => `<p class="avq">Quelle${k.length > 1 ? 'n' : ''}: ${k.map(x => link(...Q[x])).join(' · ')}</p>`;

/* ---------- Zustand ---------- */
const SKEY = 'vorsorgeRechner';
const GRENZEN = {eigen: [10, 570], alter: [16, 64], rente: [65, 70], zve: [0, 1e7], rendite: [0, 10], kosten: [0, 3], bis: [G.planBis, 100], qr: [0, 6], faktor: [15, 40], einmal: [0, G.einmal], satz: [0, 45]};
const VIELE = 1e6;  // Angebote ohne Grenze zeigen (eine Zahl, die sich merken lässt)
const LEER = {art: '', vers: '', anb: '', ort: false, rente: false, haus: false, riester: false};  // Filter der Angebote
const S = {
  eigen: 150, alter: 35, rente: 67, kinder: [], kg25: false, paar: false, partner: 'ohne', peigen: {selbst: 150, mittelbar: 10}, zve: 45000,
  art: 'frei', vers: false, rendite: 6, kosten: ETF, anlegen: false, angebot: '',
  form: 'plan', bis: 85, qr: 3, faktor: 25, einmal: 0, satz: 20,
  sz: 'eigen', A: new Map(), stand: '', da: false, fehler: '', gebaut: false, offen: new Set(), n: 12,
  f: {...LEER, sort: 'kosten'},
  fa: 'welt', fkvg: '', q: {g: '', w: '', o: '', haus: '', z: '', eigenheim: false, riester: false, ohne: false},
};
// Alles, was man im Bereich einstellen kann. So steht es am Anfang, dahin geht „Alles zurücksetzen“
const RECHNER = [...Object.keys(GRENZEN), 'kg25', 'paar', 'anlegen', 'kinder', 'partner', 'peigen', 'art', 'vers', 'form', 'angebot'];
const einstellungen = L => JSON.stringify(Object.fromEntries(L.map(k => [k, S[k]])));
const ALLES = [...RECHNER, 'sz', 'f', 'fa', 'fkvg', 'q'], ANFANG = einstellungen(ALLES);
// Das Rädchen in der Seitenleiste setzt auch die geöffneten Zeilen zurück
window.anlageAnfang(S, [...ALLES, 'offen', 'n'], () => {
  Object.assign(S, {kalt: null, davor: '', gebaut: false});  // baut sich beim nächsten Zeigen neu auf
  speichern(); E.x = null;
  if (window.anlageZiel?.v === 'vorsorge') zeichnen();
});
const zwischen = (v, [lo, hi]) => ok(v) && v >= lo && v <= hi;
const maxAlter = () => S.kg25 ? 24 : 17;
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    for (const k in GRENZEN) if (zwischen(x[k], GRENZEN[k])) S[k] = x[k];
    for (const k of ['kg25', 'paar', 'anlegen']) if (typeof x[k] === 'boolean') S[k] = x[k];
    if (Array.isArray(x.kinder)) S.kinder = x.kinder.filter(a => Number.isInteger(a) && a >= 0 && a <= maxAlter()).slice(0, 4);
    if (['ohne', 'selbst', 'mittelbar'].includes(x.partner)) S.partner = x.partner;
    for (const k of ['selbst', 'mittelbar']) if (zwischen(x.peigen?.[k], GRENZEN.eigen)) S.peigen[k] = x.peigen[k];
    if (x.art === 'vers') { S.art = 'frei'; S.vers = true; }  // war bis 28.12.2026 eine eigene Art
    else if (hatArt(x.art)) { S.art = x.art; S.vers = typeof x.vers === 'boolean' ? x.vers : x.art[0] === 'g'; }
    if (['plan', 'leib'].includes(x.form)) S.form = x.form;
    if (typeof x.angebot === 'string') S.angebot = x.angebot.slice(0, 60);
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, einstellungen(RECHNER)); } catch {} };
(window.anlageGeld ||= {}).avzve = {max: 200000, chips: [20000, 45000, 70000, 100000]};

/* ---------- Rechnen mit den Angaben ---------- */
const partner = () => S.paar && S.partner !== 'ohne' ? {art: S.partner, eigen: S.peigen[S.partner]} : null;
const gewaehlt = () => S.A.get(S.angebot);
const angaben = () => ({alter: S.alter, rente: S.rente, eigen: S.eigen, kinder: S.kinder, kgBis: S.kg25 ? 25 : 18, paar: S.paar, partner: partner(), zve: S.zve || 0, anlegen: S.anlegen, rendite: S.rendite});
const spar = (art, kosten, mehr) => V.sparen({...angaben(), art, kosten, ...mehr});

/* ---------- Angebote: Art, Kosten, Texte ---------- */
const ART_NAME = {standard: 'Standarddepot', frei: 'Fonds selbst wählen', gemanagt: 'Verwaltet', garantie: 'Mit Garantie'};
const artVon = a => a.art === 'garantie' ? 'g' + a.garantie : a.art === 'standard' ? 'standard' : 'frei';
const kost = a => ok(a.kosten) ? a.kosten + (a.plus ? ETF : 0) : null;  // damit wird gerechnet: auf Dauer, ohne befristete Erstattung
const vorsatz = a => a.ab ? 'ab ' : a.bis || ok(a.von) ? 'bis ' : '';
const spanne = a => ok(a.von) ? `${nf(2).format(a.von)} bis ${pz(a.kosten)}` : vorsatz(a) + pz(a.kosten);
const NAME_KURZ = {'Württembergische': 'Württem.', 'Volkswohl Bund': 'Volkswohl', 'BarmeniaGothaer': 'Barmenia', 'Alte Leipziger': 'AL', 'Signal Iduna': 'Signal', 'Finanzen invest': 'finanzen', 'Hannoversche': 'Hannov.', 'Sunrise': 'Sunrise'};
function logo(a, cls) {
  if (a.logo) return `<span class="logo ${cls}"><img src="logos/${esc(a.logo)}.webp" alt="" loading="lazy" decoding="async"></span>`;
  const t = NAME_KURZ[a.anbieter] || (a.anbieter.length > 10 ? a.anbieter.split(' ')[0] : a.anbieter);
  return `<span class="logo mono kvg ${cls}${t.length > 7 ? ' lang' : ''}" style="--h:${hue(a.anbieter)}" aria-hidden="true">${esc(t)}</span>`;
}
const ID = /^[a-z0-9][a-z0-9-]{0,40}$/, ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
function gueltig(x) {
  if (!x || typeof x !== 'object' || !ID.test(x.id || '') || !Object.hasOwn(ART_NAME, x.art) || typeof x.anbieter !== 'string' || !x.anbieter || typeof x.name !== 'string' || !x.name) return null;
  if (x.art === 'garantie' && x.garantie !== 80 && x.garantie !== 100) return null;
  const a = {id: x.id, art: x.art, anbieter: x.anbieter, name: x.name, garantie: x.art === 'garantie' ? x.garantie : 0};
  for (const k of ['kosten', 'von', 'fix', 'jetzt', 'ter', 'wechsel', 'min', 'etf', 'order', 'orderPz', 'sparPz']) if (ok(x[k]) && x[k] >= 0) a[k] = x[k];
  for (const k of ['vers', 'plus', 'ab', 'bis', 'rente', 'eigenheim', 'riester', 'filiale']) if (typeof x[k] === 'boolean') a[k] = x[k];
  for (const k of ['partner', 'erst', 'text', 'depotbank', 'stand', 'start']) if (typeof x[k] === 'string') a[k] = x[k];
  if (typeof x.logo === 'string' && /^[a-z0-9-]+$/.test(x.logo)) a.logo = x.logo;
  if (typeof x.url === 'string' && /^https:\/\//.test(x.url)) a.url = x.url;
  if (typeof x.quelle?.name === 'string' && /^https:\/\//.test(x.quelle.url || '')) a.quelle = {name: x.quelle.name, url: x.quelle.url};
  for (const k of ['aktien', 'anleihen']) if (typeof x[k]?.name === 'string') a[k] = {name: x[k].name, isin: ISIN.test(x[k].isin || '') ? x[k].isin : ''};
  return a;
}
// Was die Kosten bis zum Rentenbeginn ausmachen: Vermögen ohne Kosten minus Vermögen mit den Kosten des Angebots
let ohneKosten = {};
const frisst = (art, kosten, fix) => rund((ohneKosten[art] ??= spar(art, 0).wert) - spar(art, kosten, {fix: fix || 0}).wert);
const mittelwert = L => { const s = [...L].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const liste = (art, vers) => [...S.A.values()].filter(a => artVon(a) === art && a.vers === vers);
const standards = vers => liste('standard', vers).map(kost).filter(ok);
// Übliche Kosten einer Art im Jahr, und ob es sie ohne Versicherung überhaupt gibt
function ueblich(art, vers) {
  const L = art[0] === 'g' && !vers ? liste(art, false).map(kost).filter(ok) : [];
  return L.length ? Math.round(mittelwert(L) * 100) / 100 : vers ? ARTEN[art].mit : ARTEN[art].ohne ?? ARTEN[art].mit;
}
const gibtsOhne = art => ARTEN[art].ohne !== null || liste(art, false).length > 0;
const mitVers = () => S.vers || !gibtsOhne(S.art);
// Ein Angebot übernehmen: Art, Versicherung und Kosten. Hat der Anbieter seine Kosten noch nicht genannt, gelten die üblichen
function nimm(id) {
  const a = S.A.get(id);
  S.angebot = a ? a.id : '';
  if (!a) return;
  S.art = artVon(a); S.vers = a.vers === true;
  S.kosten = Math.min(GRENZEN.kosten[1], Math.round((kost(a) ?? ueblich(S.art, S.vers)) * 100) / 100);
}

/* ---------- Aufbau ---------- */
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
const regler = o => window.anlageRegler.html(o);
const marken = (L, f) => L.map(v => [v, f(v)]);
const wahl = (cls, name, vor, L, an) => `<div class="${cls}" role="radiogroup">${L.map(([v, t]) => `<input type="radio" name="${name}" id="${vor}${v || 'alle'}" value="${v}"${v === an ? ' checked' : ''}><label for="${vor}${v || 'alle'}">${esc(t)}</label>`).join('')}</div>`;
const schalter = (id, text, an) => `<div class="grp"><div class="trow"><label class="sw" for="${id}">${text}<input type="checkbox" role="switch" id="${id}"${an ? ' checked' : ''}><span class="tr" aria-hidden="true"></span></label></div></div>`;
const feld = (titel, inhalt, cls = '') => `<fieldset class="ctl ${cls}"><legend>${titel}</legend>${inhalt}</fieldset>`;
const TEILE = [['finder', 'Dein Angebot'], ['rechner', 'Rechner'], ['varianten', 'Garantie und Versicherung'], ['angebote', 'Angebote'], ['fonds', 'Fonds'], ['wissen', 'Gut zu wissen']];
const FONDSARTEN = [['welt', 'Welt-ETFs'], ['aktiv', 'Aktive Aktienfonds'], ['misch', 'Mischfonds'], ['sicher', 'Sicherer Teil'], ['std', 'In den Standarddepots']];
const HAEUSER = {vb: ['Volksbank oder Raiffeisenbank', a => ['Union Investment', 'R+V'].includes(a.anbieter)], spk: ['Sparkasse', a => a.anbieter === 'Deka'],
  db: ['Deutsche Bank oder Postbank', a => /Deutsche[rn]? Bank/.test(a.name + ' ' + (a.text || ''))], coba: ['Commerzbank', a => a.anbieter === 'Commerzbank'], vers: ['Versicherung', a => a.vers && a.filiale === true]};

const schritt = (n, titel, felder, weg = '') => `
    <section class="card avs" id="avs${n}" aria-labelledby="avh${n}">
      <h3 class="avh" id="avh${n}"><i aria-hidden="true">${n}</i>${titel}</h3>
      <div class="avgrid">
        <div class="avin">${felder}</div>
        <div class="averg" id="averg${n}">
          <div class="avgross" aria-live="polite"><p class="avg1"></p><p class="avg2"></p></div>
          <div class="avteile"><p class="avg3"></p><div class="avr"></div></div>
        </div>
      </div>${weg}
    </section>`;

function bauen() {
  const el = $('av-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  const neu = heute() < '2027-01-01', p = partner();
  const s1 = regler({id: 'aveigen', name: 'Du zahlst im Monat', min: 10, max: 570, step: 5, wert: S.eigen, text: eur0, marken: marken([10, 150, 300, 570], eur0)})
    + regler({id: 'avalter', name: 'Dein Alter', min: 16, max: 64, step: 1, wert: S.alter, text: v => v + ' Jahre', marken: marken([16, 30, 45, 64], String)})
    + feld('Kinder', wahl('seg', 'avkinder', 'avk-', ['0', '1', '2', '3', '4'].map(n => [n, n]), String(S.kinder.length))
      + `<div class="avkalter" id="avkalter" hidden>${[0, 1, 2, 3].map(i => `<div class="avka"><label for="avka-${i}">${i + 1}. Kind</label><select id="avka-${i}"></select></div>`).join('')}</div>`
      + `<div id="avkgbox" hidden>${schalter('avkg25', 'Kindergeld bis 25 (Ausbildung, Studium)', S.kg25)}</div>`)
    + feld('Familie', wahl('seg', 'avfamilie', 'avf-', [['allein', 'Allein'], ['paar', 'Verheiratet']], S.paar ? 'paar' : 'allein'))
    + `<div class="avpart" id="avpartner" hidden>${feld('Spart dein Ehepartner auch?', wahl('chips', 'avpartner', 'avp-', [['ohne', 'Nein'], ['selbst', 'Ja, mit eigenem Anspruch'], ['mittelbar', 'Ja, ohne eigenen Anspruch']], S.partner) + '<p class="bshint" id="avphin"></p>')}
      <div id="avpzahlt" hidden>${regler({id: 'avpeigen', name: 'Dein Ehepartner zahlt im Monat', min: 10, max: 570, step: 5, wert: p?.eigen ?? 10, text: eur0, marken: marken([10, 150, 300, 570], eur0)})}</div></div>`
    + `<div class="ctl"><label for="avzve" id="avzvel">Zu versteuerndes Einkommen im Jahr</label><div class="unit"><input type="text" id="avzve" inputmode="numeric" autocomplete="off" value="${fmt(S.zve)}"><span>€</span></div><p class="bshint">Steht im Steuerbescheid und ist niedriger als dein Bruttogehalt.</p></div>`;
  const s2 = feld('Art', wahl('chips', 'avart', 'ava-', Object.entries(ARTEN).map(([k, a]) => [k, a.name]), S.art) + '<p class="bshint" id="avahin"></p>')
    + feld('Versicherung', wahl('seg', 'avvers', 'avver-', [['ohne', 'Ohne'], ['mit', 'Mit']], S.vers ? 'mit' : 'ohne') + '<p class="bshint" id="avverhin"></p>')
    + regler({id: 'avkosten', name: 'Kosten im Jahr', min: 0, max: 3, step: 0.01, wert: S.kosten, text: pz, marken: marken([0, 1, 2, 3], pz0), unten: '<p class="bshint" id="avkhin"></p><p class="avgew" id="avgew" hidden></p>'})
    + regler({id: 'avrendite', name: 'Rendite im Jahr, vor Kosten', min: 0, max: 10, step: 0.1, wert: S.rendite, text: pz0, marken: marken([0, 3, 6, 10], pz0), unten: fest('<p class="bshint">Mit 6 % rechnet Finanztip bei einem Welt-ETF auf lange Sicht. Sicher ist das nicht.</p>')})
    + feld('Rente ab', wahl('seg', 'avrente', 'avr-', ['65', '66', '67', '68', '69', '70'].map(n => [n, n]), String(S.rente)))
    + schalter('avanlegen', 'Steuererstattung mit anlegen', S.anlegen);
  const s3 = feld('Auszahlung', wahl('seg', 'avform', 'avo-', [['plan', 'Nach Plan'], ['leib', 'Lebenslang']], S.form) + '<p class="bshint" id="avfhin"></p>')
    + `<div class="avin" id="avplan">${regler({id: 'avbis', name: 'Auszahlen, bis du so alt bist', min: G.planBis, max: 100, step: 1, wert: S.bis, text: String, marken: marken([85, 90, 95, 100], String)})}`
    + `${regler({id: 'avqr', name: 'Rendite in der Rente', min: 0, max: 6, step: 0.1, wert: S.qr, text: pz0, marken: marken([0, 2, 4, 6], pz0)})}</div>`
    + `<div id="avleib">${regler({id: 'avfaktor', name: 'Rente je 10.000' + NB + '€', min: 15, max: 40, step: 0.5, wert: S.faktor, text: v => eurG(v), marken: marken([15, 25, 35, 40], eur0), unten: fest('<p class="bshint">Das ist der Rentenfaktor. Heute sind es im Schnitt etwa 25 € im Monat je 10.000 €. Für die neuen Verträge hat noch kein Anbieter Werte genannt.</p>')})}</div>`
    + regler({id: 'aveinmal', name: 'Auf einmal zum Start', min: 0, max: G.einmal, step: 5, wert: S.einmal, text: pz0, marken: marken([0, 10, 20, 30], pz0)})
    + regler({id: 'avsatz', name: 'Dein Steuersatz in der Rente', min: 0, max: 45, step: 1, wert: S.satz, text: pz0, marken: marken([0, 15, 30, 45], pz0), unten: '<p class="bshint">In der Rente ist er meist niedriger als im Beruf.</p>'});
  el.innerHTML = fest(`
  <nav class="wrap avsprung" aria-label="Auf dieser Seite">${TEILE.map(([k, t]) => `<a href="#altersvorsorge-${k}">${t}</a>`).join('')}</nav>
  <section class="wrap sec avsec" id="av-was" aria-labelledby="avwh">
    <h2 id="avwh">Was ist das?</h2>
    <p class="lead2">Ein Depot für deine Rente, bei dem der Staat mitzahlt. Du sparst in Fonds, bekommst jedes Jahr Zulagen und zahlst erst in der Rente Steuern. Dafür ist das Geld bis 65 gebunden. ${neu ? 'Ab Januar 2027 löst es die Riester-Rente ab.' : 'Seit Januar 2027 ist es der Nachfolger der Riester-Rente.'}</p>
    <ol class="bsweg avweg">
      <li><b>Einzahlen</b><p>Ab 10 € im Monat. Gefördert werden bis zu 1.800 € im Jahr, das sind 150 € im Monat.</p></li>
      <li><b>Zulagen</b><p>50 Cent je Euro bis 360 € im Jahr, danach 25 Cent. Zusammen bis zu 540 €, dazu bis zu 300 € je Kind. Oft gibt es noch Steuern zurück.</p></li>
      <li><b>Anlegen</b><p>Dein Geld und die Zulagen stecken in Fonds. Solange du sparst, zahlst du darauf keine Steuern.</p></li>
      <li><b>Auszahlen</b><p>Ab 65 jeden Monat, nach Plan bis mindestens 85 oder lebenslang. Bis zu 30 % gibt es auf einmal. Erst jetzt zahlst du Steuern.</p></li>
    </ol>
    ${quellen('tip', 'biallo')}
  </section>
  <section class="wrap sec avsec" id="av-finder" aria-labelledby="avdh">
    <h2 id="avdh">Dein Angebot</h2>
    <p class="lead2">Vier Fragen, dann steht hier das günstigste Angebot, das dazu passt.</p>
    <div class="card avs avfinder">
      <div class="avgrid">
        <form class="avin" id="avfinder" autocomplete="off" novalidate>
          ${feld('Soll dein Geld garantiert sein?', wahl('seg', 'avqg', 'avqg-', [['0', 'Nein'], ['80', '80 %'], ['100', '100 %']], S.q.g))}
          <div id="avqwbox">${feld('Wer wählt die Fonds?', wahl('chips', 'avqw', 'avqw-', [['standard', 'Fertige Mischung'], ['frei', 'Ich selbst'], ['gemanagt', 'Ein Verwalter']], S.q.w))}</div>
          ${feld('Wo willst du abschließen?', wahl('seg', 'avqo', 'avqo-', [['online', 'Online'], ['ort', 'Vor Ort']], S.q.o))}
          <div class="ctl" id="avqhbox" hidden><label for="avqh">Bei wem?</label><select id="avqh"><option value="">Egal</option>${Object.entries(HAEUSER).map(([k, h]) => `<option value="${k}"${k === S.q.haus ? ' selected' : ''}>${h[0]}</option>`).join('')}</select></div>
          ${feld('Wie soll die Rente kommen?', wahl('seg', 'avqz', 'avqz-', [['plan', 'Nach Plan'], ['leib', 'Lebenslang'], ['egal', 'Egal']], S.q.z))}
          <fieldset class="ctl"><legend>Wichtig ist mir auch</legend><div class="checks">${[['ohne', 'Keine Versicherung dahinter'], ['eigenheim', 'Geld fürs eigene Zuhause nutzen'], ['riester', 'Riester-Guthaben mitnehmen']].map(([k, t]) => `<label><input type="checkbox" id="avq${k}"${S.q[k] ? ' checked' : ''}>${t}</label>`).join('')}</div></fieldset>
        </form>
        <div class="avferg" id="avferg" aria-live="polite"></div>
      </div>
    </div>
  </section>
  <section class="wrap sec avsec" id="av-rechner" aria-labelledby="avrh">
    <h2 id="avrh">Was bringt es dir?</h2>
    <form id="avform" autocomplete="off" novalidate>
    <div class="card avwahl">
      <div class="avwo">
        <div class="ctl"><label for="avangq" id="avangl">Mit welchem Angebot rechnen?</label>
          <div class="combo" id="avangbox"><span class="cbl" id="avangLogo"></span><input type="text" id="avangq" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="avanglist" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><input type="hidden" id="avang" value="${esc(S.angebot)}"><ul class="lb" id="avanglist" role="listbox" aria-labelledby="avangl" hidden></ul></div></div>
        <button type="button" class="pill ghost avreset" id="avreset"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9a5.5 5.5 0 1 0 1.7-4"/><path d="M3.2 2.8v3.4h3.4"/></svg>Alles zurücksetzen</button>
      </div>
      <p class="avstat" id="avstat" role="status"></p>
      <div class="avangf" id="avangf" hidden></div>
    </div>
${schritt(1, 'Was legt der Staat drauf?', s1, '<details class="fiwie" id="avweg1"><summary>So entsteht der Steuervorteil</summary><div id="avweg1t"></div></details>')}
${schritt(2, 'Was wird daraus?', s2)}
${schritt(3, 'Was bekommst du im Monat?', s3, '<p class="avrlink">Dazu kommt deine gesetzliche Rente. <a href="#rente-gesamt">Alles zusammen ausrechnen ›</a></p>')}
    </form>
    <div class="inf" id="inf-av" hidden></div>
    <p class="cnote">Alle Ergebnisse sind Modellrechnungen, keine Zusagen. Sie rechnen mit den Regeln und dem Steuertarif von heute.</p>
  </section>
  <section class="wrap sec avsec" id="av-varianten" aria-labelledby="avvh">
    <h2 id="avvh">Mit Garantie? Mit Versicherung?</h2>
    <p class="lead2">Vier Arten, jede ohne und mit Versicherung. Gerechnet mit deinen Angaben und den üblichen Kosten.</p>
    ${feld('Wie laufen die Märkte bis zur Rente?', `<div class="seg" role="radiogroup">${[...SZENARIEN].map(([k, [wort, r]]) => `<input type="radio" name="avsz" id="avsz-${k}" value="${k}"${k === S.sz ? ' checked' : ''}><label for="avsz-${k}">${wort} <small>${r === null ? '' : pz0(r)}</small></label>`).join('')}</div>`, 'avszw')}
    <p class="avszt" id="avszt" aria-live="polite"></p>
    <ol class="avv" id="avv"></ol>
    <p class="avvsatz" id="avvsatz" aria-live="polite"></p>
    <ul class="bsweg krwis avinfo">
      <li><b>Versicherung</b><p>Die Fonds gehören dann dem Versicherer, du hast einen Anspruch gegen ihn. Beim Sparen hat das laut Finanztip keinen Vorteil, kostet aber mehr. Zu erkennen an Wörtern wie „fondsgebundene Rentenversicherung“.</p></li>
      <li><b>Lebenslange Rente</b><p>Nur ein Versicherer zahlt garantiert bis zum Lebensende. Dafür brauchst du beim Sparen noch keine Versicherung: Das kannst du entscheiden, wenn die Rente beginnt.</p></li>
      <li><b>Garantie</b><p>Sie gilt nur zum Rentenbeginn und gleicht keine Inflation aus. Damit sie hält, steckt weniger in Aktien. Nach einem Einbruch holt der Vertrag oft nicht mehr alles auf.</p></li>
      <li><b>Kosten in der Rente</b><p>Auch dann wird abgezogen: Bei der Allianz sind es 1,75 % jeder Rente, bei der Variante mit Versicherung von Trade Republic 1 %.</p></li>
    </ul>
    <p class="cnote">Übliche Kosten: mit Versicherung und mit Garantie das Mittel von 13 Lebensversicherern (Franke und Bornberg, 22. Dezember 2026, vorläufig), sonst die Angebote unten.</p>
    ${quellen('fub', 'tipVers', 'tip', 'allianz', 'tipTR')}
  </section>
  <section class="wrap sec avsec" id="av-angebote" aria-labelledby="avah">
    <h2 id="avah">Alle Angebote</h2>
    <p class="lead2">Mit den Kosten auf Dauer. Rabatte, die wieder enden, zählen nicht mit.</p>
    <div class="box avmittel" id="avmittel" hidden></div>
    <form class="filter" id="avfilter" autocomplete="off" novalidate>
      ${feld('Art', wahl('chips', 'avz', 'avz-', [['', 'Alle'], ...Object.entries(ART_NAME)], S.f.art))}
      <div class="fgrid">
        ${feld('Versicherung', wahl('seg', 'avx', 'avx-', [['egal', 'Egal'], ['ohne', 'Ohne'], ['mit', 'Mit']], S.f.vers || 'egal'))}
        <div class="ctl"><label for="avanb">Anbieter</label><select id="avanb"><option value="">Alle Anbieter</option></select></div>
        <div class="ctl"><label for="avsort">Sortieren nach</label><select id="avsort"><option value="kosten">Niedrigste Kosten</option><option value="name">Anbieter (A–Z)</option></select></div>
      </div>
      <div class="checks">${[['ort', 'Beratung vor Ort'], ['rente', 'Zahlt auf Wunsch lebenslang'], ['haus', 'Geld fürs eigene Zuhause möglich'], ['riester', 'Nimmt Riester-Guthaben']].map(([k, t]) => `<label><input type="checkbox" id="avc-${k}">${t}</label>`).join('')}</div>
    </form>
    <p class="fcount" id="avcount" aria-live="polite"></p>
    <ol class="bsl avl" id="avl"><li class="leer">Angebote werden geladen …</li></ol>
    <button type="button" class="pill ghost avmehr" id="avmehr" hidden></button>
    <p class="cnote">„Mit Welt-ETF“: Das Angebot nennt nur den Preis fürs Depot, dazu zählen 0,15 % für einen günstigen ETF. Kosten bis zur Rente: so viel weniger hast du mit deinen Angaben als ganz ohne Kosten. Ob eine Versicherung dahintersteckt, richtet sich danach, wer den Vertrag laut amtlicher Liste herausgibt.</p>
    ${quellen('fluss', 'liste', 'tipVgl', 'test')}
  </section>
  <section class="wrap sec avsec" id="av-fonds" aria-labelledby="avfh">
    <h2 id="avfh">Welche Fonds dürfen hinein?</h2>
    <p class="lead2">Fonds und ETFs mit Risikoklasse 1 bis 5. Einzelne Aktien, Zertifikate und Krypto nicht. Welche Fonds es gibt, legt jeder Anbieter fest.</p>
    <form class="filter" id="avffilter" autocomplete="off" novalidate>
      ${feld('Fonds', wahl('chips', 'avfa', 'avfa-', FONDSARTEN, S.fa))}
      <div class="ctl avfkvgw"><label for="avfkvg">Fondsgesellschaft</label><select id="avfkvg"><option value="">Alle</option></select></div>
    </form>
    <p class="fcount" id="avfcount" aria-live="polite"></p>
    <ol class="fip avfl" id="avfl"><li class="leer">Fonds werden geladen …</li></ol>
    <button type="button" class="pill ghost avmehr" id="avfalle">Alle erlaubten Fonds zeigen</button>
  </section>
  <section class="wrap sec avsec" id="av-wissen" aria-labelledby="avkh">
    <h2 id="avkh">Gut zu wissen</h2>
    <div class="avfragen">${wissen()}</div>
  </section>`);
  S.wahl = window.anlageAuswahl('avang', angebotsliste, {chip: (x, cls) => x.a ? logo(x.a, cls) : '', leer: 'Kein Angebot gefunden'});
  verdrahten();
  filterFelder(); felder(); fondsFelder(); fonds(); fragen();
}
// Die Angebote für das Auswahlfeld oben, nach Anbieter
const angebotsliste = () => [{v: '', t: 'Kein bestimmtes Angebot', immer: true, sub: S.A.size ? 'Mit üblichen Kosten rechnen, Art und Versicherung wählst du unten' : S.fehler || 'Angebote werden geladen …'},
  ...[...S.A.values()].sort(nachName).map(a => {
    const k = kost(a), v = a.vers === true ? 'mit Versicherung' : a.vers === false ? 'ohne Versicherung' : '';
    return {v: a.id, a, t: a.anbieter + ' – ' + a.name, sub: [artText(a), v].filter(Boolean).join(' · '), such: artText(a) + ' ' + v, r: k === null ? 'offen' : vorsatz(a) + pz(k)};
  })];

const WISSEN = [
  ['Wer bekommt die Förderung?', '<p>Alle, die in die gesetzliche Rente einzahlen: Angestellte, Azubis, Minijobber mit Rentenbeitrag, Eltern in der Erziehungszeit, Pflegende. Dazu Beamte, Selbstständige und Landwirte.</p><p>Nicht dabei ist, wer schon die volle Altersrente bekommt. Ehepartner ohne eigenen Anspruch können über dich mitmachen: mit eigenem Vertrag und mindestens 120 € im Jahr.</p>', ['tip', 'biallo']],
  ['Was gibt es für Kinder?', '<p>Für jeden Euro von dir gibt es einen Euro dazu, höchstens 300 € je Kind und Jahr, solange es Kindergeld gibt: bis 18, in Ausbildung oder Studium bis 25. Die Zulage bekommt nur ein Elternteil.</p><p>Eigenes Geld vom Staat für Kinder gibt es mit der Frühstart-Rente: 10 € im Monat von 6 bis 18, zuerst für den Jahrgang 2020.</p>', ['tipKind', 'frueh']],
  ['Ich habe schon einen Riester-Vertrag', '<p>Er läuft weiter, kündigen lohnt sich nicht. Du kannst das Guthaben ins neue Depot übertragen, aber nicht jeder Anbieter nimmt es an, und zurück geht es nicht.</p><p>Behalten lohnt sich oft bei hohem Garantiezins, gutem Rentenfaktor oder wenn das Guthaben noch unter deinen Einzahlungen liegt. Beide Systeme zugleich werden nicht gefördert.</p>', ['tipRiester']],
  ['Geld fürs eigene Zuhause', '<p>Für ein selbst bewohntes Haus oder eine Wohnung darfst du Geld entnehmen, ohne die Förderung zu verlieren, wenn dein Anbieter das erlaubt. Versteuert wird es später, in fünf gleichen Jahresraten, meist ab 68.</p>', ['bauspar', 'tip']],
  ['Komme ich früher an das Geld?', '<p>Kündigen geht, ist aber teuer: Zulagen und Steuervorteile gehen zurück, Gewinne werden versteuert. Besser ist eine Pause: Du zahlst einfach nichts mehr ein.</p><p>Vor Pfändung und vor dem Jobcenter ist das geförderte Geld geschützt.</p>', ['tip', 'biallo']],
  ['Welche Steuern zahle ich in der Rente?', '<p>Auf den geförderten Teil den normalen Steuersatz, auf alles, auch auf die Einzahlungen. Dafür war beim Sparen alles steuerfrei.</p><p>Bei Geld über 1.800 € im Jahr zählt nur der Gewinn, und davon die Hälfte, wenn du mindestens 62 bist und der Vertrag 12 Jahre läuft. Bei lebenslanger Rente ist es ein kleiner Anteil, ab 67 sind es 17 %.</p>', ['tip', 'biallo']],
  ['Kostet das Krankenkassenbeiträge?', '<p>Wer in der Rente pflichtversichert ist, zahlt darauf keine Beiträge. Das sind die meisten. Freiwillig gesetzlich Versicherte zahlen Beiträge.</p>', ['tipKasse']],
  ['Was passiert im Todesfall?', '<p>Dein Ehepartner kann alles in den eigenen Vertrag übernehmen, mit Förderung. Andere Erben bekommen das Guthaben ohne Zulagen und Steuervorteile.</p><p>Bei einer lebenslangen Rente ist das Geld nach dem Tod weg, außer es ist eine Garantiezeit von 10 oder 20 Jahren vereinbart.</p>', ['tip', 'biallo']],
  ['Kann ich den Anbieter wechseln?', '<p>Ja. In den ersten fünf Jahren darf der alte Anbieter höchstens 150 € verlangen, danach nichts. Der neue darf auch bis zu 150 € nehmen. Deshalb nicht auf Startprämien schauen, sondern auf die Kosten danach.</p>', ['tip', 'test']],
  ['Muss ich mich beeilen?', '<p>Nein. Die volle Förderung für ein Jahr gibt es auch, wenn du erst im Dezember einzahlst.</p>', ['tip']],
  ['So rechnen wir', `<p>Förderung: 50 % Grundzulage bis 360 € im Jahr, 25 % bis 1.800 €. Der Steuervorteil ist nur der Teil, der über die Zulagen hinausgeht, gerechnet mit dem Steuertarif ${G.steuerjahr}, ohne Soli und Kirchensteuer. Für 2027 ist eine Reform geplant, aber noch nicht beschlossen.</p>`
    + `<p>Sparen: Du zahlst jeden Monat, Zulagen und Erstattung kommen Mitte des Folgejahres. Standarddepot: in den letzten fünf Jahren die Hälfte, in den letzten zwei 70 % sicher angelegt, mit ${pz0(G.sicher)} Zins. Garantie: Es liegt so viel sicher, dass der garantierte Betrag bis zur Rente erreicht wird, nur der Rest steckt in Fonds. So genau macht es kein Anbieter, es zeigt die Größenordnung.</p>`
    + `<p>Rente: Beim Plan ist jeder Monat gleich hoch. Kaufkraft: mit der Inflation, die du im Inflationsrechner einstellst, am Anfang 2 % im Jahr. Normales Depot: gleiche Einzahlungen, gleiche Rendite, ${pz0(G.depotKosten)} Kosten, Abgeltungsteuer auf ${100 - G.teilfrei} % des Gewinns mit deinem Freibetrag.</p>`, ['tipRechner', 'estg', 'bt', 'tipReform']],
];
const wissen = () => WISSEN.map(([t, h, q]) => `<details><summary>${t}</summary><div>${h}${quellen(...q)}</div></details>`).join('');

/* ---------- Eingaben ---------- */
const ZAHLEN = {aveigen: 'eigen', avalter: 'alter', avrendite: 'rendite', avkosten: 'kosten', avbis: 'bis', avqr: 'qr', avfaktor: 'faktor', aveinmal: 'einmal', avsatz: 'satz'};
function verdrahten() {
  const form = $('avform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    const t = e.target, k = ZAHLEN[t.id];
    if (k) { S[k] = +t.value; if (k === 'kosten' && S.angebot) { S.angebot = ''; wahlZeigen(); } }
    else if (t.id === 'avpeigen') S.peigen[S.partner === 'selbst' ? 'selbst' : 'mittelbar'] = +t.value;
    else if (t.id === 'avzve') { const v = geld(t); S.zve = v === null ? null : Math.min(v, 1e7); }
    else return;
    rechnen();
  });
  form.addEventListener('focusout', e => { if (e.target.id === 'avzve') e.target.value = fmt(S.zve); });
  form.addEventListener('change', e => {
    const t = e.target, w = t.value;
    if (t.name === 'avkinder') { const n = +w; S.kinder = Array.from({length: n}, (_, i) => S.kinder[i] ?? S.kalt?.[i] ?? 5); }
    else if (/^avka-/.test(t.id)) S.kinder[+t.id.slice(5)] = +w;
    else if (t.id === 'avkg25') { S.kg25 = t.checked; S.kinder = S.kinder.map(a => Math.min(a, maxAlter())); }
    else if (t.name === 'avfamilie') S.paar = w === 'paar';
    else if (t.name === 'avpartner') S.partner = w;
    else if (t.id === 'avang') nimm(w);
    else if (t.name === 'avart') { S.art = w; S.kosten = ueblich(w, mitVers()); S.angebot = ''; }
    else if (t.name === 'avvers') { S.vers = w === 'mit'; S.kosten = ueblich(S.art, S.vers); S.angebot = ''; }
    else if (t.name === 'avrente') S.rente = +w;
    else if (t.name === 'avform') S.form = w;
    else if (t.id === 'avanlegen') S.anlegen = t.checked;
    else return;
    if (S.kinder.length) S.kalt = [...S.kinder, ...(S.kalt || []).slice(S.kinder.length)];
    felder(); rechnen();
  });
  for (const id of ['avgew', 'avangf']) $(id).addEventListener('click', e => { if (e.target.closest('button[data-weg]')) { S.angebot = ''; felder(); rechnen(); $('avangq').focus({preventScroll: true}); } });
  $('avangf').addEventListener('click', e => { const b = e.target.closest('button[data-zeige]'); if (b) zeigeAngebot(b.dataset.zeige); });
  $('avreset').addEventListener('click', zuruecksetzen);
  $('av-varianten').addEventListener('change', e => { if (e.target.name === 'avsz') { S.sz = e.target.value; varianten(); } });
  const fi = $('avfilter');
  fi.addEventListener('submit', e => e.preventDefault());
  fi.addEventListener('change', e => {
    const t = e.target, f = S.f;
    if (t.name === 'avz') f.art = t.value;
    else if (t.name === 'avx') f.vers = t.value === 'egal' ? '' : t.value;
    else if (t.id === 'avanb') f.anb = t.value;
    else if (t.id === 'avsort') f.sort = t.value;
    else if (/^avc-/.test(t.id)) f[t.id.slice(4)] = t.checked;
    S.n = 12;
    angebote();
  });
  $('avmehr').addEventListener('click', () => { S.n = VIELE; angebote(); });
  $('avl').addEventListener('click', klickListe);
  for (const id of ['avl', 'avferg']) $(id).addEventListener('click', e => { const b = e.target.closest('button[data-rechne]'); if (b) damitRechnen(b.dataset.rechne); });
  $('avferg').addEventListener('click', e => { const b = e.target.closest('button[data-zeige]'); if (b) zeigeAngebot(b.dataset.zeige); });
  const ff = $('avffilter');
  ff.addEventListener('submit', e => e.preventDefault());
  ff.addEventListener('change', e => { if (e.target.name === 'avfa') S.fa = e.target.value; else if (e.target.id === 'avfkvg') S.fkvg = e.target.value; fonds(); });
  $('avfalle').addEventListener('click', () => D().fondsAvd?.());
  const fr = $('avfinder');
  fr.addEventListener('submit', e => e.preventDefault());
  fr.addEventListener('change', e => {
    const t = e.target, q = S.q, m = /^avq([gwoz])$/.exec(t.name);
    if (m) q[m[1]] = t.value;
    else if (t.id === 'avqh') q.haus = t.value;
    else if (/^avq(eigenheim|riester|ohne)$/.test(t.id)) q[t.id.slice(3)] = t.checked;
    fragen();
  });
  document.querySelector('#v-vorsorge .avsprung').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Steht der Teil schon in der Adresse, gibt es keinen neuen Aufruf der Ansicht
    if (a.getAttribute('href') === location.hash) { e.preventDefault(); springe(a.hash.replace('#altersvorsorge-', '')); }
  });
}
/* ---------- Alles zurücksetzen ---------- */
// Baut den Bereich mit den Einstellungen aus json neu auf. Der Knopf bleibt dabei an seiner Stelle im Bild und behält den Fokus
const zeichnen = () => { bauen(); rechnen(); mittel(); angebote(); };
function aufbauen(json) {
  const oben = () => $('avreset').getBoundingClientRect().top, y = oben();
  Object.assign(S, JSON.parse(json), {kalt: null, offen: new Set(), n: 12, gebaut: false});
  zeichnen();
  scrollBy({top: oben() - y, behavior: 'instant'});
  $('avreset').focus({preventScroll: true});
}
function zuruecksetzen() {
  const davor = einstellungen(ALLES);
  aufbauen(ANFANG);
  S.davor = davor;
  $('avstat').innerHTML = 'Alles steht wieder auf Anfang. <button type="button" class="linkbtn">Rückgängig</button>';
  $('avstat').querySelector('button').addEventListener('click', () => { S.davor = ''; aufbauen(davor); });
}
// Wer danach weiterrechnet, braucht den Hinweis und das Rückgängig nicht mehr
for (const t of ['input', 'change']) $('av-inhalt')?.addEventListener(t, () => { if (S.davor) { S.davor = ''; $('avstat').textContent = ''; } });
const alterText = a => a ? a + (a === 1 ? ' Jahr' : ' Jahre') : 'unter 1 Jahr';
// Felder passend zu den Angaben zeigen und beschriften
function felder() {
  const n = S.kinder.length, bis = maxAlter(), P = S.partner, mit = mitVers();
  $('avkalter').hidden = $('avkgbox').hidden = !n;
  for (let i = 0; i < 4; i++) {
    const s = $('avka-' + i);
    s.parentElement.hidden = i >= n;
    if (s.options.length !== bis + 1) s.innerHTML = Array.from({length: bis + 1}, (_, a) => `<option value="${a}">${alterText(a)}</option>`).join('');
    s.value = String(Math.min(S.kinder[i] ?? 5, bis));
  }
  $('avpartner').hidden = !S.paar;
  $('avpzahlt').hidden = P === 'ohne';
  if (P !== 'ohne') window.anlageRegler.setzen('avpeigen', S.peigen[P]);
  $('avphin').textContent = P === 'selbst' ? 'Wer angestellt, selbstständig oder verbeamtet ist, bekommt die volle eigene Zulage.'
    : P === 'mittelbar' ? fest('Zum Beispiel, wenn jemand zu Hause bleibt. Die Zulage ist halb so hoch wie deine geförderten Einzahlungen, höchstens 175 € im Jahr. Nötig sind ein eigener Vertrag und 10 € im Monat.')
      : 'Auch ohne eigenes Einkommen kann dein Ehepartner mitmachen.';
  $('avzvel').textContent = S.paar ? 'Zu versteuerndes Einkommen im Jahr, zusammen' : 'Zu versteuerndes Einkommen im Jahr';
  $('ava-' + S.art).checked = $('avver-' + (mit ? 'mit' : 'ohne')).checked = true;
  $('avahin').textContent = gewaehlt()?.art === 'gemanagt' ? 'Der Anbieter verwaltet die Fonds für dich. Gerechnet wird wie bei selbst gewählten.' : ARTEN[S.art].was;
  $('avver-ohne').disabled = !gibtsOhne(S.art);
  $('avverhin').textContent = !gibtsOhne(S.art) ? ARTEN[S.art].name + ' gibt es zurzeit nur mit Versicherung.' : mit ? 'Die Versicherung hält die Fonds und zahlt auf Wunsch lebenslang. Das kostet extra.' : 'Die Fonds liegen in deinem eigenen Depot.';
  window.anlageRegler.setzen('avkosten', S.kosten);
  $('avplan').hidden = S.form !== 'plan'; $('avleib').hidden = S.form !== 'leib';
  $('avfhin').textContent = S.form === 'plan' ? 'Jeden Monat gleich viel, bis das Geld aufgebraucht ist. Stirbst du früher, erben andere den Rest.' : 'Eine Versicherung zahlt, solange du lebst. Dafür ist das Geld danach weg.';
  wahlZeigen();
}
// Das gewählte Angebot ganz oben: Name im Auswahlfeld, darunter die wichtigsten Angaben
function wahlZeigen() {
  const a = gewaehlt(), el = $('avangf');
  S.wahl.set(a ? a.id : '');
  el.hidden = !a;
  if (!a) { el.textContent = ''; return; }
  const k = kost(a);
  el.innerHTML = `<div class="avangz">${fk(k === null ? 'offen' : vorsatz(a) + pz(k), a.plus ? 'Kosten mit Welt-ETF' : 'Kosten im Jahr')}${fk(ja(a.vers) || 'offen', 'Versicherung')}${fk(a.garantie ? a.garantie + NB + '%' : 'Nein', 'Garantie')}${fk(a.start ? tagKurz(a.start) : 'offen', 'Start')}</div>`
    + (k === null ? `<p class="bshint">Die Kosten sind noch nicht veröffentlicht. Gerechnet wird mit den üblichen ${pz(S.kosten)}.</p>` : '')
    + `<p class="fglinks"><button type="button" class="linkbtn" data-zeige="${a.id}">Alle Einzelheiten</button>${a.url ? link('Zum Anbieter ›', a.url) : ''}<button type="button" class="linkbtn" data-weg>Auswahl entfernen</button></p>`;
}
// Was an Kosten üblich ist, passend zu Art und Versicherung
function kostenHinweis() {
  const L = standards(false), a = S.art, mit = mitVers(), gesetz = a === 'standard' ? `Laut Gesetz höchstens 1${NB}%. ` : '';
  if (mit) return fest(`${gesetz}Bei Lebensversicherern im Mittel ${pz(ARTEN[a].mit)}${{frei: ', zwischen 0,67 und 1,01 %', standard: ', zwischen 0,20 und 0,61 %'}[a] || ''}.`);
  if (a === 'standard') return gesetz + (L.length ? `Im Mittel kosten sie ohne Versicherung ${pz(mittelwert(L))}.` : '');
  if (a !== 'frei') {
    const G = liste(a, false), wer = [...new Set(G.map(x => x.anbieter))];
    return wer.length === 1 && kost(G[0]) !== null ? `Ohne Versicherung bietet das zurzeit nur ${wer[0]} an, für ${pz(ueblich(a, false))} im Jahr.` : `Ohne Versicherung im Mittel ${pz(ueblich(a, false))}.`;
  }
  const T = [...(D().fonds?.values() || [])].filter(f => f.avd === true && f.typ !== 'ETF' && f.klasse === 'aktien' && ok(f.ter)).map(f => f.ter);
  return `Ein günstiger Welt-ETF kostet rund ${pz(ETF)}.` + (T.length ? ` Aktive Aktienfonds auf dieser Seite kosten im Mittel ${pz(mittelwert(T))}.` : '');
}

/* ---------- Ergebnisse der drei Schritte ---------- */
const reihe = L => { const Z = L.filter(Boolean), punkt = Z.some(z => z[2]); return `<dl>${Z.map(([k, v, c]) => `<dt>${punkt ? `<i${c ? ` style="--c:var(--${c})"` : ''}></i>` : ''}${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`; };
const balken = L => { const T = L.filter(([, v]) => v > 0); return `<div class="segbar" role="img" aria-label="${esc(T.map(([n, v]) => `${n} ${eur0(v)}`).join(', '))}">${T.map(([, v, c]) => `<i style="--c:var(--${c});flex:${Math.round(v)} 0 0"></i>`).join('')}</div>`; };
const hin = t => t ? `<p class="avhin">${t}</p>` : '';
function zeig(n, kopf, zahl, unter, rest) {
  const e = $('averg' + n), z = e.querySelector('.avg2');
  e.querySelector('.avg1').textContent = kopf;
  z.textContent = zahl; z.style.setProperty('--n', zahl.length);
  e.querySelector('.avg3').textContent = unter;
  e.querySelector('.avr').innerHTML = rest;
}
const E = {};  // letzte Ergebnisse der Schritte
function schritt1() {
  const P = partner(), n = S.kinder.length, e = 12 * S.eigen, ep = P ? 12 * P.eigen : 0, ein = e + ep;
  const f = E.f = V.foerderung({eigen: e, kinder: n, zve: S.zve || 0, paar: S.paar, partner: P && {art: P.art, eigen: ep}});
  const kinder = f.ich.kinder + f.partner.kinder, z = [
    [P ? 'Ihr zahlt ein' : 'Du zahlst ein', ein, 's1'], ['Grundzulage', f.ich.grund, 's2'],
    P && [P.art === 'mittelbar' ? 'Ehegattenförderung' : 'Grundzulage Partner', f.partner.grund, 's2'],
    n && [`Kinderzulage für ${n} ${n === 1 ? 'Kind' : 'Kinder'}`, kinder, 's2'], ['Steuervorteil extra', f.steuer, 's3']].filter(Boolean);
  const mehr = Math.max(0, e - G.max);
  zeig(1, 'Vom Staat im Jahr', eur0(f.summe), `Das sind ${eur0(f.summe / ein * 100)} auf 100${NB}€ von ${P ? 'euch' : 'dir'}.`,
    `<div class="avt">${balken([[z[0][0], ein, 's1'], ['Zulagen', f.zulagen, 's2'], ['Steuervorteil', f.steuer, 's3']])}${reihe([...z.map(([k, v, c]) => [k, eur0(v), c]), S.alter < G.bonusBis && ['Einmal: Bonus unter 25', eur0(G.bonus), 's2']])}</div>`
    + hin(e < G.max && fest(`Mit <b>150 € im Monat</b> bekommst du die volle Grundzulage von 540 €.`))
    + hin(mehr && `Gefördert werden höchstens ${eur0(G.max)} im Jahr. Weitere ${eur0(mehr)} sparst du ohne Zulage.`)
    + hin(S.paar && !P && fest('Auch dein Ehepartner kann mitmachen: Ohne eigenen Anspruch reichen <b>10 € im Monat</b> für bis zu 175 € Zulage.'))
    + hin('Die Zulagen gehen in den Vertrag, der Steuervorteil kommt mit dem Steuerbescheid.'));
  const spar = V.steuer(S.zve || 0, S.paar || !!P) - V.steuer(Math.max(0, (S.zve || 0) - f.abzug), S.paar || !!P);
  $('avweg1t').innerHTML = `<p>${P ? 'Eure' : 'Deine'} geförderten Einzahlungen und die Zulagen zählen als Sonderausgaben. Das Finanzamt prüft von selbst, ob das mehr bringt als die Zulagen (Günstigerprüfung).</p>`
    + reihe([['Absetzbar', `${eur0(f.abzug - f.zulagen)} + ${eur0(f.zulagen)} = ${eur0(f.abzug)}`], ['Weniger Steuern', eur0(spar)], ['Davon schon als Zulage', eur0(Math.min(spar, f.zulagen))], ['Steuervorteil extra', eur0(f.steuer)]])
    + `<p>${f.steuer ? '' : 'Bei diesem Einkommen bringen die Zulagen mehr als der Abzug. '}Steuertarif ${G.steuerjahr}, ohne Soli und Kirchensteuer.</p>`;
}
function schritt2() {
  const a = gewaehlt(), fix = a?.fix || 0, x = E.x = spar(S.art, S.kosten, {fix}), ohne = spar(S.art, 0).wert, frei = spar('frei', ETF), wer = partner() ? 'habt ihr' : 'hast du';
  const wert = rund(x.wert), st = S.anlegen ? rund(x.steuer) : 0, ertrag = wert - x.eigen - x.zulagen - st, mehr = rund(frei.wert) - wert;
  zeig(2, `Mit ${S.rente} ${wer} ungefähr`, eur0(wert), `Nach ${x.jahre} ${x.jahre === 1 ? 'Jahr' : 'Jahren'}. In heutiger Kaufkraft sind das ${eurR(kaufkraft(x.wert, x.jahre))}.`,
    `<div class="avt">${balken([['Selbst eingezahlt', x.eigen, 's1'], ['Zulagen', x.zulagen, 's2'], ['Steuervorteil', st, 's3'], ['Ertrag', ertrag, 's4']])}${reihe([
      ['Selbst eingezahlt', eur0(x.eigen), 's1'], ['Zulagen', eur0(x.zulagen), 's2'], st > 0 && ['Steuervorteil, angelegt', eur0(st), 's3'], ['Ertrag nach Kosten', eur0(ertrag), 's4'],
      x.garantiert > 0 && ['Garantiert', eurR(x.garantiert)], ['Kosten bis zur Rente', eurR(ohne - x.wert)]])}</div>`
    + hin(mehr && (S.art !== 'frei' || S.kosten !== ETF || fix) && `Mit selbst gewähltem Welt-ETF für ${pz(ETF)} wären es ${eur0(rund(frei.wert))}, also <b>${eur0(Math.abs(mehr))} ${mehr > 0 ? 'mehr' : 'weniger'}</b>.`)
    + hin(!S.anlegen && x.steuer > 0 && `Dazu kommen bis dahin zusammen ${eurR(x.steuer)} Steuervorteil auf dein Konto.`));
  $('avkhin').textContent = kostenHinweis();
  $('avgew').hidden = !a;
  $('avgew').innerHTML = a ? `Gerechnet mit <b>${esc(a.anbieter)}, ${esc(a.name)}</b>${kost(a) === null ? ' und üblichen Kosten, seine eigenen sind noch nicht bekannt' : fix ? ` und ${eurG(fix)} fester Gebühr im Jahr` : ''}. <button type="button" class="linkbtn" data-weg>Entfernen</button>` : '';
}
function schritt3() {
  const st = window.anlageSteuer?.zustand?.() || {kirche: true, satz: 9, frei: 1000}, k = st.kirche ? st.satz / 100 : 0;
  const o = {rente: S.rente, form: S.form, bis: S.bis, rendite: S.qr, faktor: S.faktor, einmal: S.einmal, satz: S.satz, jahre: E.x.jahre}, z = V.rente(E.x, o), leib = S.form === 'leib';
  const d = V.depotRente(V.depot(angaben()), {...o, abgelt: 100 * (1.055 + k) / (4 + k), frei: st.frei * (S.paar && st.frei <= 1000 ? 2 : 1)}), max = Math.max(z.monatNetto, d.monatNetto, 1), alt = S.rente + z.zurueck;
  const B = (n, v, c) => `<div class="cr"><span><b>${n}</b></span><i style="width:${Math.max(1, v / max * 100).toFixed(1)}%;--c:var(--${c})"></i><b>${eur0(v)}</b></div>`;
  zeig(3, 'Im Monat nach Steuern', eur0(z.monatNetto), `${eur0(z.monat)} vor Steuern. In heutiger Kaufkraft sind es ${eur0(kaufkraft(z.monatNetto, E.x.jahre))}.`,
    `<div class="avt">${reihe([['Läuft bis', leib ? 'lebenslang' : `${S.bis}, also ${z.jahre} Jahre`], z.einmal > 0 && ['Auf einmal zum Start', `${eurR(z.einmal)}, nach Steuern ${eurR(z.einmalNetto)}`],
      leib && ['Dein Geld ist zurück nach', `${Math.floor(z.zurueck)} Jahren, mit ${Math.floor(alt)}`]])}</div>`
    + `<p class="avzw">Zum Vergleich, nach Steuern</p><div class="cmp">${B('Mit Förderung', z.monatNetto, 's2')}${B('Depot ohne Förderung', d.monatNetto, 'hb')}</div>`
    + hin('Ohne Förderung kommst du dafür jederzeit an dein Geld.'));
}
function varianten() {
  const r = SZENARIEN.get(S.sz)[1] ?? S.rendite, W = {};
  const X = Object.entries(ARTEN).map(([k, a]) => [k, a, [false, true].map(v => v || gibtsOhne(k) ? (W[k + +v] = {k: ueblich(k, v), ...spar(k, ueblich(k, v), {rendite: r})}) : null)]);
  const max = Math.max(...Object.values(W).map(x => x.wert), 1);
  const B = (x, v) => `<div class="cr${x ? '' : ' nix'}" data-vers="${v ? 'mit' : 'ohne'}"><span><b>${v ? 'Mit' : 'Ohne'} Versicherung</b>${x ? `<small>${pz(x.k)} im Jahr</small>` : ''}</span>${x ? `<i style="width:${Math.max(1, x.wert / max * 100).toFixed(1)}%;--c:var(--${v ? 'av' : 's2'})"></i><b>${eurR(x.wert)}</b>` : '<b>gibt es noch nicht</b>'}</div>`;
  $('avv').innerHTML = X.map(([k, a, [o, m]]) => `<li data-art="${k}"${k === S.art ? ' class="an"' : ''}><div class="avvn"><b>${a.name}</b><small>${a.was}</small>${m.garantiert ? `<small class="avvg">Garantiert: ${eurR(m.garantiert)}</small>` : ''}</div><div class="cmp fgcmp">${B(o, 0)}${B(m, 1)}</div></li>`).join('');
  const voll = W.g1000 && W.g1000.wert > W.g1001.wert ? W.g1000 : W.g1001, v = rund(W.frei0.wert) - rund(W.frei1.wert), d = rund(W.frei0.wert) - rund(voll.wert);
  $('avvsatz').innerHTML = `Bei selbst gewählten Fonds kostet dich die Versicherung bis zur Rente <b>${eur0(v)}</b>` + (d > 0
    ? `, die volle Garantie mindestens <b>${eur0(d)}</b>. Sicher sind dafür ${eurR(voll.garantiert)}.`
    : `. Die volle Garantie lohnt sich, wenn die Märkte so schlecht laufen: Du hast ${d ? `<b>${eur0(-d)} mehr</b>` : 'gleich viel'}.`);
  const in10 = 100 * (1 + r / 100) ** 10;
  $('avszt').innerHTML = `${SZENARIEN.get(S.sz)[2](r)} Aus 100${NB}€ ${Math.round(in10) === 100 ? `bleiben in 10 Jahren 100${NB}€` : `werden so in 10 Jahren ${r < 0 ? 'nur noch ' : ''}${eur0(in10)}`}, Kosten noch nicht abgezogen.`;
  $('avsz-eigen').nextElementSibling.querySelector('small').textContent = pz0(S.rendite);
}
// Inflationsrechner: Auf dem Sparbuch liegt nur, was aus der eigenen Tasche kommt, jeden Monat gleich viel
function inflation() {
  const x = E.x, P = partner(), p = {...angaben(), art: S.art, kosten: S.kosten, fix: gewaehlt()?.fix || 0}, rate = x.eigen / (12 * x.jahre);
  let pfad;
  window.anlageInflation?.zeige('inf-av', rate > 0 ? {name: 'Vorsorgedepot', mit: 'dem Altersvorsorgedepot', wo: 'Im Depot', wann: `Mit ${S.rente}`, ihr: !!P, jahre: x.jahre, ende: true, rund: 100,
    ein: t => rate * Math.round(t * 12), wert: t => (pfad ||= V.verlauf(p))[Math.round(t * 12)],
    hinweis: `Aufs Sparbuch geht hier nur ${P ? 'euer' : 'dein'} eigenes Geld, ohne Zulagen und Steuervorteil. Auf die Rente ${P ? 'zahlt ihr' : 'zahlst du'} später noch Steuern.`} : null);
}
let planT = 0;
function rechnen() {
  if (!S.gebaut) return;
  ohneKosten = {};
  schritt1(); schritt2(); schritt3(); varianten(); inflation();
  speichern();
  clearTimeout(planT);
  planT = setTimeout(() => { mittel(); angebote(); vorschlagKosten(); }, 120);
}

/* ---------- Angebote ---------- */
function mittel() {
  const el = $('avmittel'), o = mittelwert(standards(false)), m = mittelwert(standards(true));
  el.hidden = o === null || m === null;
  if (el.hidden) return;
  const eo = frisst('standard', o), em = frisst('standard', m), max = Math.max(eo, em, 1);
  const B = (n, v, k, c) => `<div class="cr"><span><b>${n}</b><small>${pz(k)} im Jahr</small></span><i style="width:${Math.max(1, v / max * 100).toFixed(1)}%;--c:${c}"></i><b>${eur0(v)}</b></div>`;
  el.innerHTML = `<h3>Was eine Versicherung kostet</h3><div class="cmp fgcmp">${B('Ohne Versicherung', eo, o, 'var(--s2)')}${B('Mit Versicherung', em, m, 'var(--av)')}</div>`
    + `<p>${em > eo ? `Bei deinen Angaben nimmt dir ein Standarddepot mit Versicherung bis zur Rente im Mittel <b>${eur0(em - eo)} mehr</b> weg.` : 'Bei deinen Angaben macht die Versicherung keinen Unterschied.'} Von ${pz0(S.rendite)} Rendite im Jahr bleiben ${pz(S.rendite - m).replace('-', '−')} statt ${pz(S.rendite - o).replace('-', '−')}. <small>Kosten bis zur Rente, gerechnet mit den Standarddepots, deren Kosten bekannt sind: ${standards(false).length} ohne und ${standards(true).length} mit Versicherung.</small></p>`;
}
const passtFilter = a => { const f = S.f; return (!f.art || a.art === f.art) && (!f.vers || a.vers === (f.vers === 'mit')) && (!f.anb || a.anbieter === f.anb) && (!f.ort || a.filiale === true) && (!f.rente || a.rente === true) && (!f.haus || a.eigenheim === true) && (!f.riester || a.riester === true); };
const nachKosten = (a, b) => (kost(a) ?? 99) - (kost(b) ?? 99) || (a.fix || 0) - (b.fix || 0) || a.anbieter.localeCompare(b.anbieter, 'de');
const nachName = (a, b) => a.anbieter.localeCompare(b.anbieter, 'de') || nachKosten(a, b);
const fk = (wert, text) => `<span class="fk"><b>${wert}</b><span>${text}</span></span>`;
const artText = a => a.garantie ? a.garantie + NB + '% Garantie' : ART_NAME[a.art];
const verlust = a => kost(a) === null ? null : frisst(artVon(a), kost(a), a.fix);
function angebote() {
  const ul = $('avl'), zeiger = ul?.contains(document.activeElement) && document.activeElement.closest('li').id;
  if (!ul) return;
  stand();
  if (!S.A.size) { ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Angebote werden geladen …')}</li>`; $('avcount').textContent = ''; $('avmehr').hidden = true; return; }
  const L = [...S.A.values()].filter(passtFilter).sort(S.f.sort === 'name' ? nachName : nachKosten), Z = L.slice(0, S.n);
  ul.innerHTML = Z.length ? Z.map(zeile).join('') : '<li class="leer">Kein Angebot passt zu dieser Auswahl. <button type="button" class="linkbtn" data-reset>Filter zurücksetzen</button></li>';
  $('avcount').textContent = L.length === S.A.size ? `${S.A.size} Angebote` : `${L.length} von ${S.A.size} Angeboten`;
  $('avmehr').hidden = L.length <= Z.length;
  $('avmehr').textContent = `Alle ${L.length} zeigen`;
  if (zeiger) $(zeiger)?.querySelector('button').focus({preventScroll: true});  // wer mit der Tastatur unterwegs ist, bleibt an seiner Zeile
}
function zeile(a) {
  const k = kost(a), auf = S.offen.has(a.id), v = verlust(a);
  const sub = [a.name, a.art === 'standard' && /standard/i.test(a.name) ? '' : artText(a), ok(a.jetzt) && k !== null && a.jetzt < a.kosten ? `zurzeit ${pz0(a.jetzt)}` : ''].filter(Boolean).join(' · ');
  return `<li class="bsr${auf ? ' auf' : ''}" id="avr-${a.id}"><button type="button" class="bsk" data-id="${a.id}" aria-expanded="${auf}" aria-controls="avd-${a.id}">${logo(a, 'lg-row')}<span class="bsm"><b>${esc(a.anbieter)}</b><small>${esc(sub)}</small></span>`
    + `<span class="bsz">${fk(k === null ? 'offen' : vorsatz(a) + pz(k), a.plus ? 'Kosten mit Welt-ETF' : 'Kosten im Jahr')}${fk(v === null ? 'offen' : eur0(v), 'Kosten bis zur Rente')}${fk(a.vers === true ? 'Ja' : a.vers === false ? 'Nein' : 'offen', 'Versicherung')}</span>`
    + '<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
    + `<div class="bsd" id="avd-${a.id}"${auf ? '' : ' hidden'}>${auf ? details(a) : ''}</div></li>`;
}
function klickListe(e) {
  if (e.target.closest('[data-reset]')) { S.f = {...LEER, sort: S.f.sort}; filterFelder(); S.n = 12; angebote(); return; }
  const b = e.target.closest('button.bsk'), a = b && S.A.get(b.dataset.id);
  if (!a) return;
  const auf = !S.offen.has(a.id), li = b.closest('li'), d = li.querySelector('.bsd');
  if (auf) S.offen.add(a.id); else S.offen.delete(a.id);
  li.classList.toggle('auf', auf);
  b.setAttribute('aria-expanded', String(auf));
  if (auf) d.innerHTML = details(a);
  d.hidden = !auf;
}
const ja = v => v === true ? 'Ja' : v === false ? 'Nein' : null;
const block = (titel, L) => { const Z = L.filter(z => z && z[1] != null && z[1] !== ''); return Z.length ? `<div class="bsb"><h4>${titel}</h4><dl>${Z.map(([k, v, h]) => `<dt>${esc(k)}</dt><dd>${h ? v : esc(v)}</dd>`).join('')}</dl></div>` : ''; };
const kostenText = a => ok(a.kosten) ? spanne(a) + ' im Jahr' + (a.plus ? `, dazu die Fonds (gerechnet mit ${pz(ETF)})` : '')
  : 'noch nicht veröffentlicht' + (a.art === 'standard' ? `, laut Gesetz höchstens 1${NB}%` : '');
const versText = a => a.vers === true ? 'Ja' + (a.partner ? ', ' + a.partner : '') : a.vers === false ? 'Nein, echtes Depot' : null;
const erstText = a => ok(a.jetzt) ? pz0(a.jetzt) + (a.erst ? ', ' + a.erst : '') : a.erst;
const wechselText = a => ok(a.wechsel) ? (a.wechsel ? `${eurG(a.wechsel)} in den ersten 5 Jahren` : 'kostenlos') : null;
function fondsName(x) {
  if (!x) return null;
  const f = x.isin && D().fonds?.get(x.isin);
  return f ? `<a href="#fonds-${x.isin.toLowerCase()}">${esc(f.kurz || x.name)}</a>` : esc(x.name);
}
function details(a) {
  const k = kost(a), v = verlust(a), o = mittelwert(standards(false));
  const mehr = a.vers && a.art === 'standard' && v !== null && o !== null ? v - frisst('standard', o) : 0;
  const L = [];
  if (window.anlageVergleich) L.push(window.anlageVergleich.knopf({key: 'av:' + a.id, name: a.anbieter + ' ' + a.name}));
  L.push(`<button type="button" class="linkbtn" data-rechne="${a.id}">${k === null ? 'Mit üblichen Kosten rechnen' : 'Damit rechnen'}</button>`);
  if (a.url) L.push(link('Zum Anbieter ›', a.url));
  const hin = [a.text, ok(a.ter) ? `Die Fonds allein kosten ${pz(a.ter)} im Jahr.` : '', k === null ? 'Ohne bekannte Kosten lässt sich nicht sagen, was bis zur Rente übrig bleibt.' : ''].filter(Boolean);
  return `<div class="bsg">${block('Kosten', [['Kosten auf Dauer', kostenText(a)], a.fix && ['Feste Gebühr', eurG(a.fix) + ' im Jahr'], ['Zurzeit', erstText(a)], v !== null && ['Kosten bis zur Rente', eur0(v)],
    mehr > 0 && ['Mehr als im Mittel ohne Versicherung', eur0(mehr)], ok(a.order) && ['Einzelner Kauf', a.order ? eurG(a.order) : 'kostenlos'], ok(a.orderPz) && ['Einzelner Kauf', pz(a.orderPz)], ok(a.sparPz) && ['Sparplan', pz(a.sparPz) + ' je Rate'], ['Wechsel zu anderen', wechselText(a)]])}`
    + `${block('Vertrag', [['Versicherung', versText(a)], a.garantie && ['Garantie', a.garantie + NB + '% von Einzahlungen und Zulagen, zum Rentenbeginn'], ['Lebenslange Rente', ja(a.rente)], ['Geld fürs eigene Zuhause', ja(a.eigenheim)], ['Nimmt Riester-Guthaben', ja(a.riester)],
      a.filiale && ['Beratung vor Ort', 'Ja'], ok(a.min) && ['Sparen ab', eur0(a.min) + ' im Monat'], a.start && ['Start', tagLang(a.start)], ['Depotbank', a.depotbank]])}`
    + `${block('Fonds', [['Aktien', fondsName(a.aktien), true], ['Anleihen', fondsName(a.anleihen), true], a.etf && ['Zur Auswahl', nf(0).format(a.etf) + ' ETFs']])}</div>`
    + (hin.length ? `<ul class="bsn">${hin.map(h => `<li>${esc(fest(h))}</li>`).join('')}</ul>` : '')
    + `<p class="fglinks">${L.join('')}</p><p class="avq">Stand ${esc(tagLang(a.stand || S.stand))} · Quelle: ${a.quelle ? link(a.quelle.name, a.quelle.url) : link('finanzfluss.de', Q.fluss[1])}</p>`;
}
function filterFelder() {
  const f = S.f, sel = $('avanb'), L = [...new Set([...S.A.values()].map(a => a.anbieter))].sort((a, b) => a.localeCompare(b, 'de'));
  if (f.anb && !L.includes(f.anb)) f.anb = '';
  sel.innerHTML = '<option value="">Alle Anbieter</option>' + L.map(n => `<option${n === f.anb ? ' selected' : ''}>${esc(n)}</option>`).join('');
  $('avsort').value = f.sort;
  $('avz-' + (f.art || 'alle')).checked = $('avx-' + (f.vers || 'egal')).checked = true;
  for (const k of ['ort', 'rente', 'haus', 'riester']) $('avc-' + k).checked = f[k];
}
function stand() {
  const el = $('avstand');
  if (!el) return;
  if (!S.A.size) { el.textContent = S.fehler || 'Angebote werden geladen …'; return; }
  el.textContent = [`${S.A.size} Angebote von${NB}${new Set([...S.A.values()].map(a => a.anbieter)).size}${NB}Anbietern`, S.stand ? ('Stand ' + tagLang(S.stand)).replace(/ /g, NB) : ''].filter(Boolean).join(NB + '· ');
}
// Ein Angebot im Rechner: Art und Kosten übernehmen und zu „Was bringt es dir?“ gehen
function damitRechnen(id) {
  if (!S.A.has(id)) return;
  nimm(id); felder(); rechnen();
  springe('rechner');
}
function zeigeAngebot(id) {
  bauen();
  const a = S.A.get(id);
  if (a) {
    if (!passtFilter(a)) { S.f = {...LEER, sort: S.f.sort}; filterFelder(); }
    S.offen.add(id); S.n = VIELE;
    angebote();
  }
  const los = () => requestAnimationFrame(() => {
    const li = $('avr-' + id);
    if (!li) return;
    window.anlageRolle(li, {sofort: true});
    li.querySelector('button').focus({preventScroll: true});
  });
  if (window.anlageZiel?.v === 'vorsorge') los();
  else { addEventListener('ansicht', los, {once: true}); location.hash = 'altersvorsorge'; }
}

/* ---------- Fonds ---------- */
const WELT = /^(MSCI World|MSCI ACWI|MSCI ACWI IMI|FTSE All-World|FTSE Developed( Net Tax NR USD)?)$/;
// ISIN → Anbieter, in deren Standarddepot der Fonds steckt
function imStandard() {
  const m = new Map();
  for (const a of S.A.values()) if (a.art === 'standard') for (const x of [a.aktien, a.anleihen]) if (x?.isin) m.set(x.isin, [...(m.get(x.isin) || []), a.anbieter]);
  return m;
}
const erlaubt = () => [...(D().fonds?.values() || [])].filter(f => f.avd === true);
function fondsFelder() {
  const sel = $('avfkvg'), L = [...new Set(erlaubt().map(f => f.kvg).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  if (!sel || !L.length) return;
  if (S.fkvg && !L.includes(S.fkvg)) S.fkvg = '';
  sel.innerHTML = '<option value="">Alle</option>' + L.map(n => `<option${n === S.fkvg ? ' selected' : ''}>${esc(n)}</option>`).join('');
}
function fonds() {
  const ul = $('avfl');
  if (!ul) return;
  const A = erlaubt(), std = imStandard();
  if (!A.length) return;
  const F = {welt: f => f.typ === 'ETF' && f.klasse === 'aktien' && WELT.test(f.index || ''), aktiv: f => f.typ !== 'ETF' && f.klasse === 'aktien', misch: f => f.klasse === 'misch',
    sicher: f => ['anleihen', 'geldmarkt'].includes(f.klasse) && ok(f.sri) && f.sri <= 2, std: f => std.has(f.isin)}[S.fa];
  const L = A.filter(f => F(f) && (!S.fkvg || f.kvg === S.fkvg) && ok(f.ter)).sort((a, b) => a.ter - b.ter || (b.vol || 0) - (a.vol || 0)), Z = L.slice(0, 8);
  ul.innerHTML = Z.map(f => {
    const p = f.pa?.y5, wo = std.get(f.isin), n = wo && [...new Set(wo)];
    const info = [f.typ === 'ETF' ? 'ETF' : f.kvg, ok(f.sri) ? `Risikoklasse ${f.sri}` : '', S.fa === 'std' && n ? 'im Standarddepot von ' + (n.length > 3 ? n.slice(0, 2).join(', ') + ` und ${n.length - 2} weiteren` : und(n)) : ok(p) ? `${p > 0 ? '+' : ''}${pz(p)} im Jahr (5 Jahre)` : ''].filter(Boolean).join(' · ');
    return `<li><a href="#fonds-${f.isin.toLowerCase()}">${D().fondsLogo?.(f, 'lg-opt') || ''}<span class="pn"><b>${esc(f.kurz2 || f.kurz || f.name)}</b><small>${esc(info)}</small></span><span class="pw">${pz(f.ter)}<small>Kosten im Jahr</small></span></a></li>`;
  }).join('') || `<li class="leer">${S.fkvg ? `Von ${esc(S.fkvg)} ist hier kein passender Fonds dabei.` : 'Hier ist gerade kein passender Fonds dabei.'}</li>`;
  $('avfcount').textContent = L.length > 8 ? `Die 8 günstigsten von ${nf(0).format(L.length)}` : L.length ? `${L.length} ${L.length === 1 ? 'Fonds' : 'Fonds, die günstigsten zuerst'}` : '';
  $('avfalle').textContent = `Alle ${nf(0).format(A.length)} erlaubten Fonds zeigen`;
}

/* ---------- Dein Angebot: genau ein Vorschlag ---------- */
// Bedingungen aus den Antworten, die unwichtigste zuerst. Passt kein Angebot zu allen, fallen möglichst wenige und möglichst unwichtige weg
function bedingungen(q) {
  const B = [['', a => !!a.start]];
  if (q.riester) B.push(['Riester-Guthaben mitnehmen', a => a.riester === true]);
  if (q.ohne) B.push(['keine Versicherung', a => a.vers === false]);
  if (q.eigenheim) B.push(['Geld fürs eigene Zuhause', a => a.eigenheim === true]);
  if (q.z === 'leib') B.push(['lebenslange Rente', a => a.rente === true]);
  if (q.o === 'ort' && q.haus) B.push([HAEUSER[q.haus][0], HAEUSER[q.haus][1]]);
  B.push(q.o === 'ort' ? ['Beratung vor Ort', a => a.filiale === true || (!!q.haus && HAEUSER[q.haus][1](a))] : ['online abschließen', a => a.filiale !== true]);
  if (q.g === '0') B.push([{standard: 'fertige Mischung', frei: 'Fonds selbst wählen', gemanagt: 'verwalten lassen'}[q.w], a => a.art === q.w]);
  return B;
}
function vorschlag(q) {
  const A = [...S.A.values()].filter(a => kost(a) !== null && (q.g === '0' ? a.art !== 'garantie' : a.garantie === +q.g)), B = bedingungen(q);
  for (let weg = 0; weg < 1 << B.length; weg++) {
    const L = A.filter(a => B.every(([, f], i) => weg >> i & 1 || f(a))).sort(nachKosten);
    if (L.length) return {a: L[0], zahl: L.length, weg: B.filter((b, i) => weg >> i & 1 && b[0] && !b[1](L[0])).map(b => b[0])};
  }
  return null;
}
const fertig = q => q.g && (q.g !== '0' || q.w) && q.o && q.z;
function fragen() {
  const q = S.q, el = $('avferg');
  if (!el) return;
  el.ariaLive = 'polite';
  $('avqwbox').hidden = !!q.g && q.g !== '0';
  $('avqhbox').hidden = q.o !== 'ort';
  if (!S.A.size) { el.innerHTML = `<p class="avfleer">${esc(S.fehler || 'Angebote werden geladen …')}</p>`; return; }
  if (!fertig(q)) { el.innerHTML = '<p class="avfleer">Beantworte die Fragen, dann steht hier dein Angebot.</p>'; return; }
  const v = vorschlag(q);
  if (!v) { el.innerHTML = '<p class="avfleer">Dafür nennt noch kein Anbieter seine Kosten. Schau in ein paar Wochen wieder vorbei.</p>'; return; }
  const a = v.a, k = kost(a), w = [
    v.zahl > 1 && !v.weg.length ? 'Weniger kostet kein passendes Angebot.' : '',
    ok(a.jetzt) && a.jetzt < a.kosten ? `Zurzeit ${erstText(a)}.` : '',
    a.garantie ? `Zum Rentenbeginn sind ${a.garantie}${NB}% von Einzahlungen und Zulagen sicher.` : a.art === 'standard' ? 'Zwei fertige Fonds, vor der Rente wird von selbst umgeschichtet.' : a.art === 'frei' ? (a.etf ? `Du wählst aus ${nf(0).format(a.etf)} ETFs.` : 'Du wählst die Fonds selbst.') : 'Um die Fonds kümmert sich der Anbieter.',
    a.vers === true ? `Dahinter steckt eine Versicherung${a.partner ? `: ${a.partner}` : ''}.` : a.vers === false ? 'Keine Versicherung, die Fonds liegen in deinem Depot.' : '',
    a.start ? `Start am ${tagLang(a.start)}, ${a.filiale || (q.o === 'ort' && q.haus && HAEUSER[q.haus][1](a)) ? 'mit Beratung vor Ort' : 'Abschluss online'}.` : 'Der Starttermin steht noch nicht fest.',
    q.z === 'leib' && a.rente ? 'Zahlt auf Wunsch lebenslang.' : '', a.fix ? `Dazu kommen ${eurG(a.fix)} fest im Jahr.` : ''].filter(Boolean);
  el.innerHTML = `<div class="avfk" data-angebot="${a.id}"><p class="avfh">${v.weg.length ? 'Am nächsten kommt' : 'Das passt zu dir'}</p><div class="avfz">${logo(a, 'lg-row')}<div><b>${esc(a.anbieter)}</b><span>${esc(a.name)}</span></div></div>`
    + (v.weg.length ? `<p class="avfn">Genau dafür gibt es noch kein Angebot mit bekannten Kosten. Dieses passt nicht bei: ${esc(und(v.weg))}.</p>` : '')
    + `<div class="avangz">${fk(vorsatz(a) + pz(k), a.plus ? 'Kosten mit Welt-ETF' : 'Kosten im Jahr')}${fk(eur0(verlust(a)), 'Kosten bis zur Rente')}</div>`
    + `<ul class="avfw">${w.map(t => `<li>${esc(fest(t))}</li>`).join('')}</ul><div class="avfb"><button type="button" class="pill" data-rechne="${a.id}">Damit rechnen</button><button type="button" class="linkbtn" data-zeige="${a.id}">Alle Einzelheiten</button>${a.url ? link('Zum Anbieter ›', a.url) : ''}</div>`
    + '<p class="cnote">Ausgewählt nach Kosten und deinen Antworten, keine Anlageberatung.</p></div>';
}
// Der Rechner steht darunter: Von dort ändert sich nur diese Zahl, sonst würde er beim Ziehen springen
function vorschlagKosten() {
  const el = $('avferg'), k = el.querySelector('[data-angebot]'), a = k && S.A.get(k.dataset.angebot);
  if (!a) return;
  el.ariaLive = 'off';
  k.querySelector('.fk:last-child b').textContent = eur0(verlust(a));
}

/* ---------- Startseite, Suche, Vergleich über alle Anlagearten ---------- */
window.anlageKachel?.('av', nf(0).format(V.grundzulage(G.max)), '€', 'Zulage im Jahr', 'bis');  // steht im Gesetz, braucht keine Daten

const WORTE = 'altersvorsorge altersvorsorgedepot avdepot av depot rente riester vorsorge zulage grundzulage kinderzulage foerderung forderung standarddepot eigenheimrente';
const ALLGEMEIN = /^(altersvorsorge|avdepot|av$|vorsorge|riester|rente$|zulage|grundzulage|kinderzulage|standarddepot|foerderung|forderung|eigenheimrente)/;
// Zu den Angeboten, auf Wunsch nur die eines Anbieters
function zuAngeboten(anb) {
  bauen();
  S.f = {...LEER, anb: anb || '', sort: S.f.sort}; S.n = 12;
  filterFelder(); angebote();
  if (location.hash === '#altersvorsorge-angebote') springe('angebote'); else location.hash = 'altersvorsorge-angebote';
}
function suche(tok) {
  if (!tok.length || (tok.length === 1 && tok[0] === 'uni')) return [];  // „uni“ meint die Fonds von Union Investment
  const T = [...S.A.values()].filter(a => { const s = norm(`${a.anbieter} ${a.name} ${artText(a)} ${a.vers ? 'versicherung' : ''}`) + ' ' + WORTE; return tok.every(w => s.includes(w)); });
  if (!T.length) return [];
  const allg = ALLGEMEIN.test(tok[0]), vorn = a => allg || norm(a.anbieter).startsWith(tok[0]) ? 0 : 1, items = [];
  T.sort((a, b) => vorn(a) - vorn(b) || nachKosten(a, b));
  if (allg) items.push({mehr: true, html: 'Altersvorsorgedepot: Erklärung und Rechner ›', go: () => { location.hash = 'altersvorsorge'; }});
  for (const a of T.slice(0, 4)) {
    const k = kost(a);
    items.push({html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Altersvorsorgedepot: </span><b>${esc(a.anbieter)}</b><small>${esc(a.name)}</small></span><span class="ow">${esc(k === null ? 'offen' : vorsatz(a) + pz(k))}<small>Kosten im Jahr</small></span>`,
      p: {key: 'av:' + a.id, name: a.anbieter + ' ' + a.name}, go: () => zeigeAngebot(a.id)});
  }
  if (T.length > 4) {
    const einer = T.every(a => a.anbieter === T[0].anbieter) ? T[0].anbieter : '';
    items.push({mehr: true, html: einer ? `Alle ${T.length} Angebote von ${esc(einer)} ›` : `Alle ${S.A.size} Angebote ›`, go: () => zuAngeboten(einer)});
  }
  return items;
}
// undefined: lädt noch, null: gibt es hier nicht (mehr)
function vglFakten(id) {
  const a = S.A.get(id), N = window.anlageVergleich;
  if (!a) return S.da ? null : undefined;
  const k = kost(a), g = a.garantie, v = verlust(a), name = a.anbieter + ' ' + a.name, fonds = [a.aktien?.name, a.anleihen?.name].filter(Boolean).join(', ');
  const kosten = k === null ? ['Noch nicht veröffentlicht', a.art === 'standard' ? 'Bei Standarddepots erlaubt das Gesetz höchstens 1 % im Jahr.' : 'Der Anbieter hat seine Kosten noch nicht genannt.']
    : [vorsatz(a) + pz(k) + ' im Jahr', [`Auf Dauer ${kostenText(a)}.`, ok(a.jetzt) && a.jetzt < a.kosten ? `Zurzeit ${erstText(a)}.` : '', a.fix ? `Dazu kommen ${eurG(a.fix)} fest im Jahr.` : '',
      `Mit den Angaben in deinem Rechner sind das bis zur Rente ${eur0(v)}.`, ok(a.wechsel) ? `Wechsel zu einem anderen Anbieter: ${wechselText(a)}.` : ''].filter(Boolean).join(' ')];
  const F = {
    zusage: g ? [`${g} % zum Rentenbeginn`, `Zum Rentenbeginn sind ${g} % von Einzahlungen und Zulagen sicher. Zwischendurch kann weniger da sein. Dafür steckt weniger Geld in Aktien.`]
      : ['Nur die Zulagen vom Staat', `Für ${eur0(G.max)} im Jahr gibt es ${eur0(V.grundzulage(G.max))} Zulage, dazu bis zu ${eur0(G.kind)} je Kind. Das steht im Gesetz. Was die Fonds bringen, ist nicht zugesagt.`],
    sicher: a.vers === true ? ['Anspruch gegen den Versicherer', `Die Fonds gehören dem Versicherer${a.partner ? ` (${a.partner})` : ''}, du hast einen Anspruch gegen ihn. ${g ? 'Vor Kursverlusten schützt nur die Garantie zum Rentenbeginn.' : 'Vor Kursverlusten schützt das nicht.'}`]
      : a.vers === false ? ['Sondervermögen, aber Kursrisiko', 'Die Fonds bleiben deine, auch wenn der Anbieter pleitegeht (Sondervermögen). ' + (g ? 'Vor Kursverlusten schützt nur die Garantie zum Rentenbeginn.' : 'Vor Kursverlusten schützt das nicht.')]
        : ['Kommt auf den Vertrag an', 'Hier ist noch nicht geprüft, ob eine Versicherung dahintersteckt. Davon hängt ab, wem die Fonds im Vertrag gehören. Frag vor dem Abschluss danach.'],
    frei: ['Ab 65, früher nur mit Abzügen', 'Ab 65 wird ausgezahlt: jeden Monat nach Plan bis mindestens 85 oder lebenslang, bis zu 30 % auf einmal. Kündigst du früher, gehen Zulagen und Steuervorteile zurück.' + (a.eigenheim ? ' Für ein eigenes Zuhause darfst du das Geld vorher nutzen.' : '')],
    kosten,
    steuer: ['Erst in der Rente', 'Solange du sparst, zahlst du keine Steuern, und die Einzahlungen kannst du absetzen. In der Rente gilt für den geförderten Teil dein persönlicher Steuersatz.'],
  };
  return {
    name, kurz: N.kuerze(name, 60), art: 'Altersvorsorgedepot' + (g ? ` mit ${g}${NB}% Garantie` : a.art === 'gemanagt' ? ', verwaltet' : a.art === 'standard' ? ', Standarddepot' : ''), logo: cls => logo(a, cls), zeig: () => zeigeAngebot(a.id),
    zahl: {v: k === null ? 'noch offen' : vorsatz(a) + pz(k), t: a.plus ? 'Kosten im Jahr mit einem Welt-ETF' : 'Kosten im Jahr'},
    ertrag: null, warum: 'Hier sparst du jeden Monat, und der Staat zahlt mit. Was dabei herauskommt, hängt von deinem Alter, deinem Einkommen und deinen Kindern ab. Das rechnet der Bereich Altersvorsorge für dich aus.',
    warn: a.vers === true && !g ? ['Dahinter steckt eine Versicherung. Beim Sparen hat das laut Finanztip keinen Vorteil, kostet aber mehr.'] : [],
    fragen: Object.fromEntries(Object.entries(F).map(([q, [x, y]]) => [q, [fest(x), fest(y)]])),
    daten: [['Versicherung', versText(a)], ['Garantie', g ? `${g} % zum Rentenbeginn` : 'Keine'], ['Lebenslange Rente', ja(a.rente)], ['Geld fürs eigene Zuhause', ja(a.eigenheim)], ['Nimmt Riester-Guthaben', ja(a.riester)], ['Beratung vor Ort', a.filiale ? 'Ja' : ''],
      ['Fonds', fonds || (a.etf ? `${nf(0).format(a.etf)} ETFs zur Auswahl` : '')], ['Start', tagLang(a.start)], ['Stand', tagLang(a.stand || S.stand)]].filter(z => z[1]).map(([n, t]) => [n, N.kuerze(fest(t), 200)]),
  };
}
/* Für den Rentenrechner: was die Angaben aus diesem Rechner mit einem anderen Alter im Monat ergeben, in Euro von dann und vor Steuern.
   pflichtig: Anteil, der versteuert wird. null: Zum Ansparen ist es zu spät */
function rente({alter, rente: beginn}) {
  const ab = Math.min(GRENZEN.rente[1], Math.max(GRENZEN.rente[0], Math.floor(beginn)));
  if (alter >= ab) return null;
  const x = spar(S.art, S.kosten, {alter, rente: ab, fix: gewaehlt()?.fix || 0}), z = V.rente(x, {rente: ab, form: S.form, bis: S.bis, rendite: S.qr, faktor: S.faktor, einmal: S.einmal, satz: 100, jahre: x.jahre});
  return {monat: z.monat, pflichtig: z.monat > 0 ? 1 - z.monatNetto / z.monat : 1, ab, bis: S.form === 'plan' ? S.bis : 0, eigen: S.eigen};
}
Object.assign(D(), {avSuche: suche, avVgl: vglFakten, avZeige: zeigeAngebot, avRente: rente});

/* ---------- Ansicht ---------- */
function springe(teil, sofort) {
  window.anlageRolle($('av-' + teil), {sofort});
}
function zeigen(teil, sofort) {
  bauen();
  if (!E.x) rechnen();
  if (teil && TEILE.some(t => t[0] === teil)) requestAnimationFrame(() => springe(teil, sofort));
}
let vorher = '';
addEventListener('ansicht', e => { const z = e.detail || {}; if (z.v === 'vorsorge') zeigen(z.teil, vorher !== 'vorsorge'); vorher = z.v; });
document.addEventListener('anlage-steuer', () => { if (E.x) schritt3(); });
document.addEventListener('anlage-inflation', () => { if (E.x) { schritt2(); schritt3(); } });
document.addEventListener('anlage-daten', e => { if (e.detail === 'fonds' && S.gebaut) { fondsFelder(); fonds(); $('avkhin').textContent = kostenHinweis(); } });

/* ---------- Datenbank ---------- */
async function verbinde() {
  const C = window.claude, weg = t => { S.fehler = t; angebote(); fragen(); stand(); };
  if (!C?.use) { weg('Die Angebote können hier nicht geladen werden.'); return; }
  const timer = setTimeout(() => { if (!S.da && !S.A.size) weg('Die Angebote antworten gerade nicht. Bitte später noch einmal öffnen.'); }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); weg('Die Angebote können hier gerade nicht geladen werden.'); return; }
  db.collection('vorsorge').onSnapshot(snap => {
    const m = new Map(), x = snap.docs.find(d => d.id === 'liste')?.data() || snap.docs[0]?.data();
    for (const y of Array.isArray(x?.angebote) ? x.angebote : []) { const a = gueltig(y); if (a && !m.has(a.id)) m.set(a.id, a); }
    S.A = m; S.stand = typeof x?.stand === 'string' ? x.stand : '';
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    S.fehler = m.size ? '' : (S.da ? 'Gerade sind keine Angebote gespeichert.' : '');
    if (S.angebot && (S.da || m.has(S.angebot))) nimm(S.angebot);  // seine Kosten können sich seit dem letzten Besuch geändert haben
    if (S.gebaut) { ohneKosten = {}; filterFelder(); felder(); schritt2(); schritt3(); varianten(); mittel(); angebote(); fragen(); fonds(); }
    stand();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'av'}));
  }, () => { clearTimeout(timer); weg('Die Angebote konnten nicht geladen werden.'); });
}
if (window.anlageZiel?.v === 'vorsorge') { vorher = 'vorsorge'; zeigen(window.anlageZiel.teil, true); }
verbinde();
})();
