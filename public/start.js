/* Anlage-Vergleich: Startseite mit Anlage-Finder und Suche über alle Produkte.
   Die Daten kommen aus den anderen Bereichen über window.anlage: Tagesgeld (index.html), Fonds (fonds.js),
   Aktienanleihen (aa.js), Edelmetalle (edelmetall.js), Bausparen (bauspar.js) und Darlehen (darlehen.js). Jeder Bereich meldet neue Daten mit dem Ereignis „anlage-daten“. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const NF = new Map();
const nf = d => { let f = NF.get(d); if (!f) NF.set(d, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d})); return f; };
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const zahl = (v, d) => nf(d).format(v).replace('-', '−');
const pz = (v, d = 2) => ok(v) ? zahl(v, d) + NB + '%' : '–';
const pct = (v, d = 2) => ok(v) ? (Math.round(v * 10 ** d) > 0 ? '+' : '') + zahl(v, d) + NB + '%' : '–';
const eur0 = v => ok(v) ? zahl(Math.round(v), 0) + NB + '€' : '–';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const perfKlasse = v => ok(v) ? (Math.round(v * 100) > 0 ? 'up' : Math.round(v * 100) < 0 ? 'down' : '') : '';
const D = () => window.anlage || {};
const fondsListe = () => { const m = D().fonds; return m ? [...m.values()] : []; };
const fondsHref = isin => '#fonds-' + String(isin).toLowerCase();

/* ---------- Anlage-Finder: genau eine Empfehlung, kein Mix ---------- */
const DAUER = ['', 'bis 1 Jahr', '1 bis 3 Jahre', '3 bis 5 Jahre', '5 bis 10 Jahre', 'über 10 Jahre'];
const ZIEL_NAME = {notgroschen: 'Notgroschen', anschaffung: 'Konsum', wohnen: 'Wohneigentum', rente: 'Altersvorsorge', aufbau: 'Vermögen aufbauen', ertrag: 'Regelmäßige Erträge'};
// übliche Dauer je Ziel: ist vorausgewählt, bis jemand selbst eine Dauer wählt
const ZIEL_DAUER = {anschaffung: 2, wohnen: 4, rente: 5, aufbau: 4, ertrag: 4};
// Laufzeit für Festgeld in Monaten: die kürzeste Zeit der gewählten Dauer, damit das Geld rechtzeitig frei wird
const FG_MONATE = [0, 0, 12, 36, 60, 120];
const RISIKO_NAME = ['', 'Sicher', 'Vorsichtig', 'Ausgewogen', 'Chancenorientiert'];
const RISIKO_TEXT = ['Wähle, wie viel Schwankung für dich in Ordnung ist.',
  'Dein Geld soll möglichst nicht weniger werden, auch nicht zwischendurch.',
  'Kleinere Schwankungen sind in Ordnung, zwischendurch auch einmal ein Minus von 10 bis 20 %.',
  'Ein Minus von 20 bis 40 % hältst du zwischendurch aus, wenn es langfristig mehr bringt.',
  'Für die höchsten Chancen hältst du zwischendurch auch ein Minus von 50 % und mehr aus.'];
const ART = {tg: ['Tagesgeld', 'var(--s3)'], fg: ['Festgeld', 'var(--s3)'], kurz: ['Fonds mit kurzer Laufzeit', 'var(--s1)'],
  misch: ['Mischfonds', 'var(--s5)'], aktien: ['Aktienfonds weltweit', 'var(--s2)'], bsv: ['Bausparvertrag', 'var(--s4)']};
const FKEY = 'anlageFinder';
// der Trennpunkt bleibt am Wort davor, so beginnt keine Zeile mit einem Punkt
const PUNKT = NB + '· ';
// Zahl und Einheit bleiben in einer Zeile
const fest = s => String(s).replace(/(\d|Mio\.|Mrd\.) (?=%|€|Mio\.|Mrd\.)/g, '$1' + NB).replace(/Risikoklasse (?=\d)/g, 'Risikoklasse' + NB);
const satz = s => esc(fest(s));
let dauerSelbst = false;

const radio = n => document.querySelector(`input[name="${n}"]:checked`)?.value || '';
const geld = s => { const v = Number(String(s ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(v) && v > 0 ? Math.min(v, 1e9) : 0; };
function eingaben() {
  return {ziel: radio('fziel'), dauer: +radio('fdauer') || 0, risiko: +radio('frisiko') || 0, betrag: geld($('fbetrag').value), rate: geld($('frate').value)};
}
const angaben = () => ({ziel: radio('fziel'), dauer: radio('fdauer'), risiko: radio('frisiko'), betrag: $('fbetrag').value, rate: $('frate').value, selbst: dauerSelbst});
function speichern() { try { localStorage.setItem(FKEY, JSON.stringify(angaben())); } catch {} }
function laden() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(FKEY) || 'null'); } catch {}
  if (p && typeof p === 'object') eintragen(p);
}
function eintragen(p) {
  for (const [n, v] of [['fziel', p.ziel], ['fdauer', p.dauer], ['frisiko', p.risiko]]) {
    const r = typeof v === 'string' && v ? document.querySelector(`input[name="${n}"][value="${CSS.escape(v)}"]`) : null;
    if (r) r.checked = true;
  }
  for (const [id, v] of [['fbetrag', p.betrag], ['frate', p.rate]]) if (typeof v === 'string' && v.length < 16) $(id).value = v;
  dauerSelbst = !!radio('fdauer') && p.selbst !== false;
}
// Alles zurücksetzen (Rädchen in der Seitenleiste)
window.anlageStaende.push({stand: angaben, setzen(x) {
  for (const r of $('fiform').querySelectorAll('input')) if (r.type === 'radio') r.checked = false; else r.value = r.defaultValue;
  eintragen(x || {});
  speichern(); finder();
}});
function dauerVorwaehlen() {
  const d = ZIEL_DAUER[radio('fziel')] || 0;
  for (const r of document.querySelectorAll('input[name="fdauer"]')) r.checked = +r.value === d;
}

// Erst zählt das Ziel, dann die Zeit, dann das Risiko. Einmalbetrag und Rate gehen in dieselbe Anlage.
function wahl(e) {
  const {ziel, dauer: d, risiko: r} = e;
  if (ziel === 'notgroschen') return 'tg';
  if (ziel === 'wohnen' && d >= 3) return 'bsv';
  const termin = ziel === 'anschaffung' || ziel === 'wohnen'; // das Geld wird zu einem festen Zeitpunkt gebraucht
  if (termin && (d === 1 || (d === 2 && r === 1))) return 'tg';
  if (r === 1) return d >= 2 && e.betrag > 0 && !(e.rate > 0) ? 'fg' : 'kurz';
  const zeit = termin ? d - 1 : d;
  if (zeit <= 2) return 'kurz';
  return r === 4 && zeit >= 4 ? 'aktien' : 'misch';
}
// Führt jedes Risiko zur selben Anlage, muss es niemand angeben
const risikoEgal = e => new Set([1, 2, 3, 4].map(risiko => wahl({...e, risiko}))).size === 1;

const BREIT = /^(MSCI World|MSCI ACWI|MSCI ACWI IMI|FTSE All-World|FTSE Developed( Net Tax NR USD)?)$/;
const ddMax = f => ok(f?.risk?.ddmax) ? Math.min(0, f.risk.ddmax) : null;
const nachGroesse = (a, b) => (b.vol || 0) - (a.vol || 0);
// der günstigste zuerst, bei gleichen Kosten der bisher weniger gefallene
const nachKosten = (a, b) => a.ter - b.ter || (ddMax(b) ?? -100) - (ddMax(a) ?? -100) || nachGroesse(a, b);
// Der Finder schlägt nur Fonds dieser Gesellschaft vor. Findet sich dort keiner, gilt dieselbe Auswahl über alle Anbieter.
const HAUS = 'Union Investment';
const OFT = {monthly: 12, quarterly: 4, twice_a_year: 2, annually: 1};
const nachAusschuettung = (a, b) => (OFT[b.intervall] || 0) - (OFT[a.intervall] || 0) || nachGroesse(a, b);
// Fonds für eine Art der Empfehlung, der passendste zuerst: der günstigste weltweite ETF, sonst der größte Fonds.
// Bei regelmäßigen Erträgen nur Fonds, die ausschütten. haus: nur Fonds dieser Gesellschaft, ohne die
// „Vorsorge“-Fonds (UniGlobal Vorsorge gibt es nur in den Riester-Verträgen UniProfiRente)
function besteFonds(art, e = {}, n = 1, haus = '') {
  const aus = e.ziel === 'ertrag', L = fondsListe().filter(f => ok(f.ter) && (!aus || f.ertrag === 'aus') && (!haus || (f.kvg === haus && !/Vorsorge/.test(f.name))));
  const etf = mrd => f => f.typ === 'ETF' && (f.vol || 0) >= mrd * 1e9;
  let x = [];
  if (art === 'kurz') x = L.filter(f => f.klasse === 'anleihen' && f.sri === 1 && f.whg === 'EUR' && !(f.aa > 0)).sort(nachGroesse);
  else if (art === 'misch') {
    const M = L.filter(f => f.klasse === 'misch' && f.region === 'welt' && f.sri === (e.risiko === 2 ? 2 : 3));
    x = M.filter(etf(.1)).filter(f => ok(f.pa?.y5) && !/infrastru/i.test(f.name)).sort(nachKosten);
    if (!x.length) x = M.sort(aus ? nachAusschuettung : nachGroesse);
  } else if (art === 'aktien') {
    const A = L.filter(f => f.klasse === 'aktien' && f.region === 'welt'), W = A.filter(etf(1));
    if (aus) x = W.filter(f => /High Dividend Yield/i.test(f.index || '')).sort(nachKosten);
    // thesaurierend zuerst, wenn es denselben Preis kostet
    if (!x.length) x = W.filter(f => BREIT.test(f.index || '')).sort((a, b) => a.ter - b.ter || (b.ertrag === 'thes') - (a.ertrag === 'thes') || nachGroesse(a, b));
    if (!x.length) x = A.filter(f => !aus || /Dividende/.test(f.name)).sort(nachGroesse);
  }
  return x.slice(0, n);
}
// Seit wann der größte Rückgang zählt: Kurse gibt es frühestens ab 1999, an der Börse gehandelte ETFs haben oft erst später welche
function seitWann(f) {
  const jahr = +/^\d{4}/.exec(f.auflage || '')?.[0];
  return !jahr || f.typ === 'ETF' ? 'bisher' : jahr < 1999 ? 'seit 1999' : 'seit dem Start ' + jahr;
}

function fondsZeile(f, lang) {
  const w = lang && ok(f.pa?.y5) ? [f.pa.y5, 'pro Jahr, 5 Jahre'] : lang && ok(f.pa?.y3) ? [f.pa.y3, 'pro Jahr, 3 Jahre'] : [f.perf?.y1, 'in 1 Jahr'];
  const lg = D().fondsLogo ? D().fondsLogo(f, 'lg-opt') : '';
  const info = [f.typ === 'ETF' ? 'ETF' : 'Fonds', pz(f.ter) + ' Kosten im Jahr', f.aa > 0 ? `bis ${pz(f.aa, 0)} Ausgabeaufschlag` : '', ok(f.sri) ? `Risikoklasse ${f.sri} von 7` : ''].filter(Boolean).join(PUNKT);
  return `<li><a href="${esc(fondsHref(f.isin))}">${lg}<span class="pn"><b>${esc(f.kurz2 || f.kurz || f.name)}</b><small>${satz(info)}</small></span>`
    + `<span class="pw ${perfKlasse(w[0])}">${esc(pct(w[0]))}<small>${esc(w[1])}</small></span></a></li>`;
}
function tgZeile({o, r}, betrag) {
  return `<li><a href="#tagesgeld" data-tg="${esc(o.id)}" data-betrag="${Math.round(betrag)}">${D().tgLogo ? D().tgLogo(o, 'lg-opt') : ''}`
    + `<span class="pn"><b>${esc(o.bank)}</b><small>${esc([o.produkt, r.akt ? 'mit Neukunden-Aktion' : ''].filter(Boolean).join(PUNKT))}</small></span>`
    + `<span class="pw">${esc(pz(r.rate))}<small>${esc(eur0(r.eur))} Zinsen im ersten Jahr</small></span></a></li>`;
}

// Die eine Empfehlung: Zeile mit dem Produkt (li), warum sie passt, Hinweise und der Link zu allen dieser Art
function empfehlung(e) {
  const d = D(), art = wahl(e), termin = e.ziel === 'anschaffung' || e.ziel === 'wohnen', hin = [];
  const x = {titel: ART[art][0], farbe: ART[art][1], li: '', leer: 'Die Daten werden geladen …', warum: '', hin, knopf: 'Angebot ansehen', fonds: null, weiter: []};
  if (art === 'bsv') {
    const L = d.bsvBeste?.(e, e.betrag, e.rate, 1);
    if (L?.[0]) x.li = d.bsvZeile(L[0]); else if (L) x.leer = L.hinweis || 'Für diese Angaben passt gerade kein Tarif.';
    x.warum = 'Ein Bausparvertrag sichert dir schon heute den Zins für dein späteres Darlehen. Du sparst einen Teil an, bei der Zuteilung kommt das Bauspardarlehen dazu.';
    hin.push('Der Staat gibt 10 % Wohnungsbauprämie auf bis zu 700 € im Jahr dazu, wenn dein zu versteuerndes Einkommen höchstens 35.000 € beträgt (Paare 70.000 €).');
    return Object.assign(x, {knopf: 'Tarif ansehen', weiter: ['#bausparen', 'Alle Bauspartarife']});
  }
  if (art === 'tg' || art === 'fg') {
    const basis = e.betrag > 0 ? e.betrag : e.rate * 12, A = Math.min(basis, 100000);
    if (basis > 100000) hin.push('Gesetzlich geschützt sind 100.000 € pro Person und Bank. Gerechnet ist deshalb mit 100.000 €, den Rest legst du besser bei einer zweiten Bank an.');
    if (art === 'tg') {
      const b = d.tgAngebote?.().length ? d.tgBeste(A, 12, 1)[0] : undefined;
      if (b) x.li = tgZeile(b, A); else if (d.tgAngebote?.().length) x.leer = 'Für diesen Betrag gibt es gerade kein passendes Tagesgeld.';
      x.warum = e.ziel === 'notgroschen' ? 'Der Notgroschen muss sicher und sofort verfügbar sein. Üblich sind drei bis sechs Monatsausgaben.'
        : `Du brauchst das Geld bald${e.dauer > 1 ? ' und willst kein Risiko eingehen' : ''}. Auf dem Tagesgeldkonto schwankt es nicht, und du kommst jederzeit dran. Den Zins kann die Bank aber ändern.`;
      if (e.ziel === 'wohnen') hin.push('Für einen Bausparvertrag ist die Zeit zu kurz: Bis zur Zuteilung vergehen meist einige Jahre.');
      x.weiter = ['#tagesgeld', 'Alle Tagesgeld-Angebote'];
    } else {
      const m = FG_MONATE[e.dauer], jaehrlich = e.ziel === 'ertrag' && m > 12, L = d.fgBeste?.(A, m, 1, jaehrlich);
      if (L?.[0]) {
        x.li = d.fgZeile(L[0]);
        if (L[0].a.land && L[0].a.land !== 'Deutschland') hin.push(`Für dein Geld gilt hier die gesetzliche Einlagensicherung aus ${L[0].a.land}.`);
      } else if (L) x.leer = 'Für diesen Betrag gibt es gerade kein passendes Festgeld.';
      x.warum = 'Du willst kein Risiko eingehen und kannst eine Weile auf das Geld verzichten. Beim Festgeld steht der Zins von Anfang an fest, dafür kommst du bis zum Ende nicht an das Geld.'
        + (jaehrlich ? ' Die Zinsen bekommst du jedes Jahr ausgezahlt.' : '');
      x.weiter = ['#festgeld', 'Alle Festgeld-Angebote'];
    }
  } else {
    const f = x.fonds = besteFonds(art, e, 1, HAUS)[0] || besteFonds(art, e)[0] || null, etf = f?.typ === 'ETF', zeit = {monthly: 'jeden Monat', quarterly: 'alle drei Monate', twice_a_year: 'jedes halbe Jahr', annually: 'einmal im Jahr'}[f?.intervall];
    if (f) x.li = fondsZeile(f, art !== 'kurz'); else if (fondsListe().length) x.leer = 'Gerade passt kein Fonds zu diesen Angaben.';
    if (art === 'kurz') {
      x.warum = (e.risiko === 1 && e.dauer >= 3 ? 'Du willst möglichst kein Risiko eingehen. ' : termin ? 'Du brauchst das Geld in absehbarer Zeit. ' : 'Für Aktien ist die Zeit zu kurz. ')
        + 'Der Fonds steckt in vielen Anleihen mit kurzer Laufzeit oder variablem Zins. Sein Kurs schwankt wenig, und du kannst jeden Börsentag verkaufen.';
    } else if (art === 'misch') {
      x.warum = 'Ein Mischfonds verteilt dein Geld auf Aktien und Anleihen aus aller Welt. '
        + (e.risiko === 2 ? 'In Risikoklasse 2 überwiegen meist die Anleihen, deshalb schwankt er weniger.' : 'Die Aktien bringen Chancen, die Anleihen dämpfen die Schwankungen.')
        + (e.risiko === 4 ? ' Für einen reinen Aktienfonds ist die Zeit zu kurz.' : '');
    } else {
      const viele = f?.pos >= 1000 ? `über ${zahl(Math.floor(f.pos / 1000) * 1000, 0)}` : 'vielen';
      if (etf) x.titel = 'Aktien-ETF weltweit';
      if (e.ziel === 'ertrag') {
        x.titel = `Dividenden${etf ? '-ETF' : 'fonds'} weltweit`;
        x.warum = `Der Fonds steckt in ${viele} Unternehmen weltweit${etf ? ', die viel Dividende zahlen' : ' und achtet bei der Auswahl auf die Dividende'}.`;
      } else x.warum = `Du hast viel Zeit, und langfristig haben Aktien die höchsten Chancen. Der Fonds steckt in ${viele} Unternehmen weltweit${etf ? ' und kostet wenig' : ', die ein Fondsmanagement aussucht'}.`;
    }
    if (e.ziel === 'ertrag' && zeit) x.warum += ` Die Erträge zahlt er ${zeit} aus.`;
    if (e.rate > 0) x.warum += e.betrag > 0 ? ` Den Einmalbetrag und die ${eur0(e.rate)} im Monat legst du in denselben Fonds an, die Rate mit einem Sparplan.` : ` Die ${eur0(e.rate)} im Monat legst du mit einem Sparplan automatisch an.`;
    const k = {kurz: ['anleihen', 'Anleihen-Fonds'], misch: ['misch', 'Mischfonds'], aktien: ['aktien', 'Aktienfonds']}[art];
    Object.assign(x, {knopf: 'Fonds ansehen', weiter: ['#fonds', `Alle ${k[1]}${f ? ' der Risikoklasse ' + f.sri : ''}`, ` data-klasse="${k[0]}" data-sri="${f?.sri || ''}"`]});
  }
  if (e.risiko === 1 && e.dauer >= 4 && !termin) hin.push('Über so viele Jahre kann die Inflation mehr kosten, als die Zinsen bringen. Mehr Chancen hast du ab „Vorsichtig“.');
  return x;
}

const REGELN = [
  'Zuerst zählt dein Ziel. Für den Notgroschen gibt es Tagesgeld, für Wohneigentum ab 3 Jahren einen Bausparvertrag.',
  'Bei Konsum brauchst du das Geld zu einem festen Zeitpunkt: bis 1 Jahr Tagesgeld, danach ein Fonds mit kurzer Laufzeit, ab 5 Jahren ein Mischfonds, ab 10 Jahren bei „Chancenorientiert“ ein Aktienfonds.',
  'Bei Altersvorsorge, Vermögensaufbau und regelmäßigen Erträgen gibt es kein Tagesgeld: bis 3 Jahre ein Fonds mit kurzer Laufzeit, danach ein Mischfonds, ab 5 Jahren bei „Chancenorientiert“ ein weltweiter Aktienfonds.',
  'Dein Risiko bestimmt die Risikoklasse des Fonds (1 bis 7): „Sicher“ 1, „Vorsichtig“ 2, „Ausgewogen“ 3. Bei „Sicher“ und nur einem Einmalbetrag gibt es Festgeld.',
  'Tagesgeld, Festgeld: das Angebot mit den meisten Zinsen für deinen Betrag, als Neukunde und vor Steuern.',
  'Fonds: der größte passende von Union Investment. Fonds mit kurzer Laufzeit in Euro und ohne Ausgabeaufschlag, Mischfonds in deiner Risikoklasse, Aktienfonds weltweit. Bei regelmäßigen Erträgen der Mischfonds, der am häufigsten ausschüttet, oder ein Dividendenfonds. Fonds, die es nur in Riester-Verträgen gibt, zählen nicht mit.',
  'Beim Ziel Altersvorsorge zeigen wir dazu den Weg zum Altersvorsorgedepot mit staatlicher Förderung.'];

function finder() {
  const e = eingaben(), el = $('fierg'), st = $('fistatus');
  const dauerDa = e.ziel === 'notgroschen' || e.dauer > 0, egal = !!e.ziel && dauerDa && risikoEgal(e);
  $('fdtext').textContent = e.ziel === 'notgroschen' ? 'Beim Notgroschen spielt die Dauer keine Rolle.'
    : e.ziel && e.dauer && !dauerSelbst ? `Für „${ZIEL_NAME[e.ziel]}“ ist „${DAUER[e.dauer]}“ vorausgewählt. Du kannst das ändern.` : '';
  $('frtext').textContent = egal ? 'Bei diesen Angaben ist die Empfehlung bei jedem Risiko gleich.' : fest(RISIKO_TEXT[e.risiko] || RISIKO_TEXT[0]);
  const fehlt = [!e.ziel && 'wofür', !dauerDa && 'wie lange', !egal && !e.risiko && 'wie viel Risiko'].filter(Boolean);
  const warten = fehlt.length === 3 ? 'Beantworte die Fragen, dann erscheint hier deine Empfehlung.'
    : fehlt.length ? `Noch ${fehlt.length === 1 ? 'eine Angabe' : 'zwei Angaben'}: ${fehlt.join(' und ')}.`
    : !(e.betrag > 0) && !(e.rate > 0) ? 'Gib einen Betrag ein, einmalig oder monatlich.' : '';
  if (warten) {
    el.innerHTML = `<p class="fiwait">${esc(warten)}</p>`;
    if (st.textContent.startsWith('Empfehlung')) st.textContent = '';
    return;
  }
  const x = empfehlung(e);
  const geldText = [e.betrag > 0 ? eur0(e.betrag) : '', e.rate > 0 ? eur0(e.rate) + ' im Monat' : ''].filter(Boolean).join(' + ');
  const sum = [ZIEL_NAME[e.ziel], e.ziel !== 'notgroschen' && DAUER[e.dauer], !egal && RISIKO_NAME[e.risiko], geldText].filter(Boolean);
  let html = `<h3>Deine Empfehlung</h3><p class="fisum">${sum.map(esc).join(PUNKT)}</p>`
    + `<div class="fib" style="--c:${x.farbe}"><h4>${esc(x.titel)}</h4>${x.li ? `<ul class="fip">${x.li}</ul>` : `<p class="fileer">${esc(x.leer)}</p>`}`
    + `<p class="fiwarum"><b>Warum das passt:</b> ${satz(x.warum)}</p>${x.hin.map(h => `<p class="fialt">${satz(h)}</p>`).join('')}`
    + (e.ziel === 'rente' ? `<p class="fialt">${satz('Im Altersvorsorgedepot zahlt der Staat bis zu 540 € im Jahr dazu. Das Geld ist dann bis 65 gebunden.')} <a href="#altersvorsorge-rechner">Ausrechnen${NB}›</a></p><p class="fialt">${satz('Wie viel dir im Alter fehlt, zeigt der Rentenrechner.')} <a href="#rente">Rentenlücke berechnen${NB}›</a></p>` : '')
    + `<p class="fiak">${x.li ? `<a class="pill">${esc(x.knopf)}</a>` : ''}<a class="fiweiter" href="${x.weiter[0]}"${x.weiter[2] || ''}>${satz(x.weiter[1])}${NB}›</a></p></div>`;
  const dd = ddMax(x.fonds);
  if (dd != null) {
    // größter bisheriger Rückgang des Fonds, in Euro für den Einmalbetrag oder als Beispiel für 10.000 €
    const b = e.betrag > 0 ? e.betrag : 10000;
    html += `<div class="firisk"><b>${esc(pct(dd, 0))}</b><p>So weit ist der Fonds ${esc(seitWann(x.fonds))} zwischendurch gefallen. Bei ${esc(eur0(b))} wären das rund ${esc(eur0(-dd / 100 * b))} weniger. Es kann auch mehr werden.</p></div>`;
  } else if (x.li && !x.fonds) {
    html += `<div class="firisk"><b class="null">0${NB}%</b><p>Dein Geld schwankt nicht. Bis 100.000${NB}€ pro Person und Bank ist es gesetzlich geschützt.</p></div>`;
  }
  html += `<details class="fiwie"><summary>So entsteht die Empfehlung</summary><ul>${REGELN.map(r => `<li>${satz(r)}</li>`).join('')}</ul></details>`
    + `<p class="fihin">Eine einfache Orientierung nach festen Regeln, keine Anlageberatung.${x.fonds?.kvg === HAUS ? ` Vorgeschlagen werden hier nur Fonds von ${HAUS}, andere Anbieter findest du im Fonds-Vergleich.` : ''} Steuern, Kosten deines Depots und deine persönliche Lage sind nicht berücksichtigt. Frühere Erträge sagen nichts über die Zukunft.</p>`;
  el.innerHTML = html;
  // Der Knopf führt genau dorthin wie die Zeile mit dem Produkt
  const zeile = el.querySelector('.fip a');
  if (zeile) for (const {name, value} of zeile.attributes) if (name !== 'class') el.querySelector('.fiak .pill').setAttribute(name, value);
  const neu = 'Empfehlung: ' + [x.titel, zeile?.querySelector('.pn b').textContent].filter(Boolean).join(', ');
  if (st.textContent !== neu) st.textContent = neu;
}

let finderT = 0;
const finderBald = () => { cancelAnimationFrame(finderT); finderT = requestAnimationFrame(finder); };
$('fiform').addEventListener('submit', e => e.preventDefault());
$('fiform').addEventListener('change', e => {
  if (e.target.name === 'fdauer') dauerSelbst = true;
  if (!radio('fdauer')) dauerSelbst = false;
  if (e.target.name === 'fziel' && !dauerSelbst) dauerVorwaehlen();
  speichern();
  finderBald();
});
$('fiform').addEventListener('input', e => { if (e.target.type === 'text') { speichern(); finderBald(); } });
for (const id of ['fbetrag', 'frate']) $(id).addEventListener('blur', () => { const v = geld($(id).value); $(id).value = nf(0).format(Math.round(v)); speichern(); finderBald(); });
$('fierg').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  if (a.dataset.tg && D().tgZeige) { e.preventDefault(); D().tgZeige(a.dataset.tg, +a.dataset.betrag || 0, 12); return; }
  if (a.dataset.fg && D().fgZeige) { e.preventDefault(); D().fgZeige(a.dataset.fg, JSON.parse(a.dataset.fgp || 'null')); return; }
  if (a.dataset.bsv && D().bsvZeige) { e.preventDefault(); D().bsvZeige(a.dataset.bsv, JSON.parse(a.dataset.bsvp || 'null')); return; }
  if (a.dataset.klasse && D().fondsKlasse) { e.preventDefault(); D().fondsKlasse(a.dataset.klasse, [+a.dataset.sri]); }
});

/* ---------- Suche über alle Produkte (Startseite und Seitenleiste) ---------- */
const felder = [];
const KREDIT = /^(kredit|ratenkredit|privatkredit|sofortkredit|autokredit|darlehen|baufi|hypothek|immobilienkredit|finanzier)/;
// v: Suche auf der Seite „Vergleich“ ({J: Dauer in Jahren}). Dann zählen nur einzelne Produkte (Treffer mit der Kennung p), keine Kredite
function treffer(q, v = null) {
  const t = norm(q).split(' ').filter(Boolean);
  if (!t.length) return [];
  const passt = s => t.every(w => s.includes(w));
  const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
  const gruppen = [];
  // Fonds und ETFs
  const F = [];
  for (const f of fondsListe()) {
    const name = norm(f.kurz2 || f.kurz || f.name);
    const s = name + ' ' + norm([f.name, f.isin, f.wkn, f.kvg, f.index].join(' '));
    if (!passt(s)) continue;
    const exakt = t.length === 1 && (norm(f.isin) === t[0] || norm(f.wkn) === t[0]);
    F.push([(exakt ? 1e4 : 0) + (start(name, t[0]) ? 100 : 0) + Math.log10((f.vol || 0) + 10), f]);
  }
  F.sort((a, b) => b[0] - a[0]);
  if (F.length) {
    const lg = D().fondsLogo || (() => '');
    const items = F.slice(0, 6).map(([, f]) => ({
      html: `${lg(f, 'lg-opt')}<span class="ot"><span class="sr">Fonds: </span><b>${esc(f.kurz2 || f.kurz || f.name)}</b><small>${esc([f.typ === 'ETF' ? 'ETF' : 'Fonds', f.kvg, f.isin].filter(Boolean).join(' · '))}</small></span><span class="ow ${perfKlasse(f.perf?.y1)}">${esc(pct(f.perf?.y1))}<small>1 Jahr</small></span>`,
      p: {key: 'fd:' + f.isin, name: f.kurz2 || f.kurz || f.name}, go: () => { location.hash = fondsHref(f.isin).slice(1); }}));
    if (F.length > 6) items.push({mehr: true, html: `Alle ${nf(0).format(F.length)} Fonds zu „${esc(q.trim())}“ ›`, go: () => D().fondsSuchen ? D().fondsSuchen(q.trim()) : (location.hash = 'fonds')});
    gruppen.push({t: 'Fonds und ETFs', items});
  }
  // Tagesgeld
  const T = [];
  for (const o of D().tgAngebote ? D().tgAngebote() : []) {
    const name = norm(o.bank);
    if (!passt(name + ' ' + norm(o.produkt) + ' ' + norm(o.typ))) continue;
    T.push([(start(name, t[0]) ? 100 : 0) + (D().tgZins?.(o) || 0), o]);
  }
  T.sort((a, b) => b[0] - a[0]);
  if (T.length) {
    const lg = D().tgLogo || (() => '');
    gruppen.push({t: 'Tagesgeld', items: T.slice(0, 5).map(([, o]) => {
      const z = D().tgZins?.(o);
      return {html: `${lg(o, 'lg-opt')}<span class="ot"><span class="sr">Tagesgeld: </span><b>${esc(o.bank)}</b><small>${esc(o.produkt || '')}</small></span><span class="ow">${esc(pz(z))}<small>Zins</small></span>`,
        p: {key: 'tg:' + o.id, name: [o.bank, o.produkt || 'Tagesgeld'].join(' ')}, go: () => D().tgZeige?.(o.id, 0, 0)};
    })});
  }
  // Festgeld, Aktien, Anleihen, Aktienanleihen, Edelmetalle, Kryptowährungen, Rente, Altersvorsorge, Versicherungen, Bausparen und Kredite liefern ihre Treffer selbst
  for (const [k, t2] of [['fgSuche', 'Festgeld'], ['akSuche', 'Aktien'], ['anSuche', 'Anleihen'], ['aaSuche', 'Aktienanleihen'], ['emSuche', 'Edelmetalle'], ['krSuche', 'Kryptowährungen'], ['rtSuche', 'Rente'], ['avSuche', 'Altersvorsorge'], ['vsSuche', 'Versicherungen'], ['bsvSuche', 'Bausparen'], ['dlSuche', 'Kredite']]) {
    const L = D()[k] && !(v && k === 'dlSuche') ? D()[k](t, q, v) : [];
    if (L.length) gruppen.push({t: t2, items: L});
  }
  if (v) for (const g of gruppen.splice(0)) { g.items = g.items.filter(it => it.p); if (g.items.length) gruppen.push(g); }
  // Wer nach Altersvorsorge, Krediten, Edelmetallen oder Kryptowährungen sucht, sieht sie zuerst
  const vor = (re, gruppe) => {
    if (!re.test(t[0] || '')) return;
    const i = gruppen.findIndex(g => g.t === gruppe);
    if (i > 0) gruppen.unshift(...gruppen.splice(i, 1));
  };
  vor(KREDIT, 'Kredite');
  vor(/^(altersvorsorge|avdepot|av$|vorsorge|riester|rente$|zulage|grundzulage|kinderzulage|standarddepot|foerderung|forderung|eigenheimrente)/, 'Altersvorsorge');
  vor(/^(rente|gesetzliche|ausgaben|ruhestand|altersrente|pension)/, 'Rente');
  vor(/^(versicher|rentenv|leben|kapitall|risikol|berufsunf|bu$|sofortr|leibr|ruerup|rurup|basisr|erwerbs|todesf|police)/, 'Versicherungen');
  vor(/^(gold|silber|platin|palladium|edelmetall|xetra|euwax|barren|muenze|munze)/, 'Edelmetalle');
  vor(/^(krypto|crypto|bitcoin|btc$|ether|eth$|solana|xrp|ripple|cardano|ada$|litecoin|ltc$|polkadot|tron$|trx$|uniswap|algorand|algo$|coin$|blockchain)/, 'Kryptowährungen');
  vor(/^(anleihe|bundesanl|bundesobl|bundesschatz|bundeswert|bubill|staatsanl|unternehmensanl|firmenanl|bankanl|landesanl|landeranl|laenderanl|pfandbrief|foerderbank|forderbank|kfw|rentenbank|zinskurve|rating|bond)/, 'Anleihen');
  vor(/^(aktie|top|mover|gewinner|verlierer|flop|dax|mdax|sdax|stoxx|eurostoxx|dow|nasdaq|s&p|sp500)/, 'Aktien');
  // Der Inflationsrechner steht in jedem Bereich; von hier geht es zu dem beim Tagesgeld
  if (!v && /^(inflation|kaufkraft|sparbuch|teuerung|geldentwertung)/.test(t[0])) gruppen.unshift({t: 'Rechner', items: [{
    html: '<span class="logo mono akico lg-opt" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 6.5l6 6 4-4 7 7.5M20.5 10.5V16H15"/></svg></span><span class="ot"><span class="sr">Rechner: </span><b>Inflationsrechner</b><small>Was ist dein Geld später noch wert?</small></span>',
    go: inflationZeigen}]});
  return gruppen;
}
function inflationZeigen() {
  const hin = () => requestAnimationFrame(() => {
    window.anlageInflation.oeffne('inf-tg');
    const zu = $('inf-tg').hidden, el = zu ? $('betrag') : $('inf-tg');  // ohne Betrag gibt es nichts zu rechnen
    window.anlageRolle(el, {mitte: zu});
    (zu ? el : $('inf-tg-k')).focus({preventScroll: true});
  });
  if (window.anlageZiel?.v === 'tagesgeld') { hin(); return; }
  addEventListener('ansicht', hin, {once: true});
  location.hash = 'tagesgeld';
}
// Ein Suchfeld mit Trefferliste. Die Angaben sind die ids von Eingabe, Liste (mit ul und Hinweis) und Rahmen;
// pre ist der Anfang der ids der Optionen. Jedes Feld hat seinen eigenen Zustand.
// vgl ({dauer, waehle}) macht daraus das Feld der Seite „Vergleich“: Ein Treffer öffnet nichts, er geht als {key, name} an waehle,
// das Feld wird leer und behält den Cursor.
function suchfeld({inp, box, ul, note, wrap, pre, vgl = null}) {
  const I = $(inp), B = $(box), U = $(ul), N = $(note), W = $(wrap);
  if (!I || !B || !U || !N || !W) return;
  const st = {items: [], akt: -1, q: ''};
  // In der Seitenleiste: Treffer erscheinen nur in der ausgeklappten Leiste
  const inLeiste = !!W.closest('#sb');
  function zeigen() {
    const q = I.value;
    st.q = q;
    if (!q.trim()) { zu(); return; }
    if (inLeiste) window.anlageLeiste?.oeffnen();
    const gruppen = treffer(q, vgl ? {J: vgl.dauer()} : null);
    st.items = [];
    let html = '';
    for (const g of gruppen) {
      html += `<li class="gsh" role="presentation" aria-hidden="true">${esc(g.t)}</li>`;
      for (const it of g.items) {
        const i = st.items.length;
        st.items.push(it);
        const da = !!vgl && window.anlageVergleich.hat(it.p.key);
        html += `<li class="gso${it.mehr ? ' mehr' : ''}${da ? ' da' : ''}" role="option" id="${pre}${i}" data-i="${i}" aria-selected="false">${it.html}${da ? '<span class="gda">schon dabei</span>' : ''}</li>`;
      }
    }
    U.innerHTML = html;
    const geladen = D().fonds && D().tgAngebote;
    N.textContent = st.items.length ? '' : !geladen ? 'Die Daten werden noch geladen …' : `Nichts gefunden zu „${q.trim()}“. `
      + (!vgl ? 'Versuche einen Namen, eine ISIN oder WKN.' : KREDIT.test(norm(q)) ? 'Kredite lassen sich hier nicht vergleichen.' : 'Versuche einen Namen, eine ISIN oder WKN. Aktien gibt es hier nur aus den Top Movers.');
    st.akt = -1;
    I.removeAttribute('aria-activedescendant');
    B.hidden = false;
    I.setAttribute('aria-expanded', 'true');
  }
  function zu() {
    B.hidden = true;
    I.setAttribute('aria-expanded', 'false');
    I.removeAttribute('aria-activedescendant');
    st.akt = -1;
  }
  function aktiv(i) {
    const n = st.items.length;
    if (!n) return;
    st.akt = (i + n) % n;
    for (const li of U.querySelectorAll('.gso')) {
      const on = +li.dataset.i === st.akt;
      li.classList.toggle('act', on);
      li.setAttribute('aria-selected', String(on));
      if (on) li.scrollIntoView({block: 'nearest'});
    }
    I.setAttribute('aria-activedescendant', pre + st.akt);
  }
  function waehle(i) {
    const it = st.items[i];
    if (!it) return;
    zu();
    if (vgl) { I.value = st.q = ''; vgl.waehle(it.p); return; }
    I.blur();
    it.go();
  }
  let T = 0;
  I.addEventListener('input', () => { clearTimeout(T); T = setTimeout(zeigen, 60); });
  I.addEventListener('focus', () => { if (I.value.trim()) zeigen(); });
  I.addEventListener('keydown', e => {
    const offen = !B.hidden;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!offen) zeigen(); aktiv(st.akt + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (offen) aktiv(st.akt - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(T); if (!offen || st.q !== I.value) zeigen(); waehle(st.akt >= 0 ? st.akt : 0); }
    else if (e.key === 'Escape') { if (offen) { e.preventDefault(); zu(); } }
  });
  U.addEventListener('pointerdown', e => { if (e.target.closest('.gso')) e.preventDefault(); });
  U.addEventListener('click', e => { const li = e.target.closest('.gso'); if (li) waehle(+li.dataset.i); });
  document.addEventListener('pointerdown', e => { if (!B.hidden && !W.contains(e.target)) zu(); });
  I.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== I) zu(); }, 0));
  felder.push({zeigen, zu, offen: () => !B.hidden, start: !inLeiste && !vgl});
  window.anlageStaende.push({stand: () => I.value, setzen(x) { clearTimeout(T); I.value = st.q = x || ''; zu(); }});
}
window.anlage = window.anlage || {};
Object.assign(window.anlage, {suchfeld, besteFonds});
suchfeld({inp: 'gsuche', box: 'gsbox', ul: 'gsliste', note: 'gsnote', wrap: 'gs', pre: 'gso-'});
suchfeld({inp: 'sbsuche', box: 'sbsbox', ul: 'sbsliste', note: 'sbsnote', wrap: 'sbs', pre: 'sbo-'});
// Lupe in der Leiste: klappt die schmale Leiste aus und setzt den Cursor ins Suchfeld (der Fokus bleibt beim Drücken, wo er ist)
$('sblupe')?.addEventListener('pointerdown', e => e.preventDefault());
$('sblupe')?.addEventListener('click', () => { window.anlageLeiste?.oeffnen(); $('sbsuche')?.focus(); });

/* ---------- Daten der Bereiche ---------- */
let datT = 0;
document.addEventListener('anlage-daten', () => {
  clearTimeout(datT);
  datT = setTimeout(() => {
    if ((window.anlageZiel?.v || 'start') === 'start') finder();
    for (const f of felder) if (f.offen()) f.zeigen();
  }, 40);
});
// Neue Ansicht: Trefferlisten schließen (die der Startseite bleibt auf der Startseite offen)
addEventListener('ansicht', e => {
  if (e.detail.v === 'start') finder();
  for (const f of felder) if (!(f.start && e.detail.v === 'start')) f.zu();
});
laden();
finder();
})();
