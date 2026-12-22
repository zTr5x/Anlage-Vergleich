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

/* ---------- Anlage-Finder ---------- */
const DAUER = ['', 'bis 1 Jahr', '1 bis 3 Jahre', '3 bis 5 Jahre', '5 bis 10 Jahre', 'über 10 Jahre'];
const DAUER_J = [1, 1, 2, 4, 7, 15];
const ZIEL_NAME = {notgroschen: 'Notgroschen', anschaffung: 'Anschaffung', wohnen: 'Wohneigentum', rente: 'Altersvorsorge', aufbau: 'Vermögen aufbauen', ertrag: 'Regelmäßige Erträge'};
const RISIKO_NAME = ['', 'Sicher', 'Vorsichtig', 'Ausgewogen', 'Chancenorientiert'];
const RISIKO_TEXT = ['Wähle, wie viel Schwankung für dich in Ordnung ist.',
  'Dein Geld soll nicht weniger werden, auch nicht zwischendurch.',
  'Kleine Schwankungen sind in Ordnung, ein Minus von mehr als etwa 10 % nicht.',
  'Ein Minus von einem Viertel hältst du zwischendurch aus, wenn es langfristig mehr bringt.',
  'Für die höchsten Chancen hältst du zwischendurch auch ein Minus von 40 % und mehr aus.'];
const BAUSTEIN = {
  tg: {t: 'Tagesgeld', c: 'var(--s3)', ct: 'var(--s3t)'},
  renten: {t: 'Anleihen-ETF', c: 'var(--s1)', ct: 'var(--s1t)'},
  aktien: {t: 'Aktien-ETF weltweit', c: 'var(--s2)', ct: 'var(--s2t)'},
  aa: {t: 'Aktienanleihen', c: 'var(--s5)', ct: 'var(--s5t)'},
  bsv: {t: 'Bausparvertrag', c: 'var(--s4)', ct: 'var(--s4t)'},
};
const REIHE = ['bsv', 'tg', 'renten', 'aa', 'aktien'];
const FKEY = 'anlageFinder';

const radio = n => document.querySelector(`input[name="${n}"]:checked`)?.value || '';
const geld = s => { const v = Number(String(s ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(v) && v > 0 ? Math.min(v, 1e9) : 0; };
function eingaben() {
  return {ziel: radio('fziel'), dauer: +radio('fdauer') || 0, risiko: +radio('frisiko') || 0, betrag: geld($('fbetrag').value), rate: geld($('frate').value)};
}
function speichern() {
  try { localStorage.setItem(FKEY, JSON.stringify({ziel: radio('fziel'), dauer: radio('fdauer'), risiko: radio('frisiko'), betrag: $('fbetrag').value, rate: $('frate').value})); } catch {}
}
function laden() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(FKEY) || 'null'); } catch {}
  if (!p || typeof p !== 'object') return;
  for (const [n, v] of [['fziel', p.ziel], ['fdauer', p.dauer], ['frisiko', p.risiko]]) {
    const r = typeof v === 'string' && v ? document.querySelector(`input[name="${n}"][value="${CSS.escape(v)}"]`) : null;
    if (r) r.checked = true;
  }
  for (const [id, v] of [['fbetrag', p.betrag], ['frate', p.rate]]) if (typeof v === 'string' && v.length < 16) $(id).value = v;
}

// Aufteilung in Prozent nach festen Regeln: einmal = Einmalbetrag, rate = Sparrate
function aufteilung(e) {
  const {ziel, dauer: d, risiko: r} = e;
  let ak = Math.min([0, 0, .25, .5, .9][r] || 0, [0, 0, .2, .4, .7, 1][d] || 0);
  if (ziel === 'notgroschen') ak = 0;
  if (ziel === 'anschaffung' || ziel === 'wohnen') ak = Math.min(ak, [0, 0, 0, .2, .4, .6][d] || 0);
  const anl = ziel === 'notgroschen' || r <= 1 || d <= 2 ? 0 : r === 2 ? .5 : .6;
  const t = {tg: (1 - ak) * (1 - anl), renten: (1 - ak) * anl, aktien: ak, aa: 0, bsv: 0};
  if (r >= 3 && ak > 0 && (ziel === 'ertrag' ? d >= 2 : d === 2 && ziel !== 'wohnen')) { t.aa = ziel === 'ertrag' ? ak * .4 : ak; t.aktien -= t.aa; }
  // Sparrate: Aktienanleihen gibt es nicht als Sparplan, dieser Teil geht in den Aktien-ETF
  let rt = {...t, aktien: t.aktien + t.aa, aa: 0};
  if (ziel === 'wohnen' && d >= 3) {
    if (e.rate > 0) rt = {bsv: 1};
    else if (e.betrag >= 20000) { for (const k in t) t[k] *= .75; t.bsv = .25; }
  }
  return {einmal: prozent(t), rate: prozent(rt)};
}
// auf 5 % runden, Summe 100 %
function prozent(t) {
  const ks = Object.keys(t).filter(k => t[k] > 1e-6);
  const fuenftel = Object.fromEntries(ks.map(k => [k, Math.floor(t[k] * 20 + 1e-9)]));
  let sum = ks.reduce((s, k) => s + fuenftel[k], 0);
  for (const k of [...ks].sort((a, b) => (t[b] * 20 - Math.floor(t[b] * 20 + 1e-9)) - (t[a] * 20 - Math.floor(t[a] * 20 + 1e-9)))) { if (sum >= 20) break; fuenftel[k]++; sum++; }
  return Object.fromEntries(ks.filter(k => fuenftel[k] > 0).map(k => [k, fuenftel[k] * 5]));
}

// eine Anteilsklasse pro Fonds (thesaurierend oder ausschüttend, die gewünschte zuerst)
function eineKlasse(L, ertrag) {
  const m = new Map();
  for (const f of L) {
    const k = f.kurz || f.name, a = m.get(k);
    if (!a || (a.ertrag !== ertrag && f.ertrag === ertrag) || (a.ertrag === f.ertrag && f.ter < a.ter)) m.set(k, f);
  }
  return [...m.values()];
}
const BREIT = /^(MSCI World|MSCI ACWI|MSCI ACWI IMI|FTSE All-World|FTSE Developed( Net Tax NR USD)?)$/;
const kurzeAnleihen = e => e.dauer === 3 || e.risiko === 2;
function besteFonds(art, e, n = 3) {
  const L = fondsListe(), txt = f => (f.index || '') + ' ' + (f.name || '');
  let x = [];
  if (art === 'aktien') {
    const aus = e.ziel === 'ertrag';
    x = eineKlasse(L.filter(f => f.klasse === 'aktien' && f.typ === 'ETF' && f.region === 'welt' && ok(f.ter) && (f.vol || 0) >= 1e9
      && (BREIT.test(f.index || '') || (aus && /High Dividend Yield/i.test(f.index || '')))), aus ? 'aus' : 'thes');
    if (aus) x = x.filter(f => f.ertrag === 'aus');
  } else if (art === 'renten') {
    const kurz = kurzeAnleihen(e), kz = /1-3|0-3|ultrashort/i;
    x = eineKlasse(L.filter(f => f.klasse === 'anleihen' && f.typ === 'ETF' && (f.whg === 'EUR' || f.hedged) && ok(f.ter) && (f.vol || 0) >= 5e8
      && !/high yield|emerging|embi|inflation/i.test(txt(f)) && kz.test(txt(f)) === kurz), e.ziel === 'ertrag' ? 'aus' : 'thes');
  } else if (art === 'geldmarkt') {
    x = eineKlasse(L.filter(f => f.klasse === 'geldmarkt' && f.typ === 'ETF' && ok(f.ter) && (f.vol || 0) >= 1e9), 'thes');
  } else if (art === 'misch') {
    x = L.filter(f => f.klasse === 'misch' && ok(f.ter) && (f.vol || 0) >= 1e9);
  }
  return x.sort((a, b) => a.ter - b.ter || (b.vol || 0) - (a.vol || 0)).slice(0, n);
}

function fondsZeile(f, lang) {
  const w = lang ? (ok(f.pa?.y5) ? [f.pa.y5, 'pro Jahr, 5 Jahre'] : ok(f.pa?.y3) ? [f.pa.y3, 'pro Jahr, 3 Jahre'] : [f.perf?.y1, 'in 1 Jahr'])
    : [f.perf?.y1, 'in 1 Jahr'];
  const lg = D().fondsLogo ? D().fondsLogo(f, 'lg-opt') : '';
  const info = [f.typ === 'ETF' ? 'ETF' : 'Fonds', ok(f.ter) ? pz(f.ter) + ' Kosten im Jahr' : '', ok(f.sri) ? 'Risikoklasse ' + f.sri : ''].filter(Boolean).join(' · ');
  return `<li><a href="${esc(fondsHref(f.isin))}">${lg}<span class="pn"><b>${esc(f.kurz2 || f.kurz || f.name)}</b><small>${esc(info)}</small></span>`
    + `<span class="pw ${perfKlasse(w[0])}">${esc(pct(w[0]))}<small>${esc(w[1])}</small></span></a></li>`;
}

function tgTeil(e, betrag) {
  const M = 12;
  const liste = D().tgBeste ? D().tgBeste(betrag, M, 3) : [];
  if (!liste.length) return `<p class="fileer">${D().tgBeste ? 'Für diesen Betrag gerade kein passendes Angebot.' : 'Tagesgeld-Angebote werden geladen …'}</p>`;
  const lg = D().tgLogo || (() => '');
  return `<ul class="fip">${liste.map(({o, r}) => `<li><a href="#tagesgeld" data-tg="${esc(o.id)}" data-betrag="${Math.round(betrag)}">${lg(o, 'lg-opt')}`
    + `<span class="pn"><b>${esc(o.bank)}</b><small>${esc([o.produkt, r.akt ? 'mit Neukunden-Aktion' : ''].filter(Boolean).join(' · '))}</small></span>`
    + `<span class="pw">${esc(pz(r.rate))}<small>${esc(eur0(r.eur))} Zinsen im ersten Jahr</small></span></a></li>`).join('')}</ul>`;
}

function aaTeil(e, betrag) {
  const liste = D().aaBeste ? D().aaBeste(e, betrag, 3) : null;
  if (!liste) return `<p class="fileer">Aktienanleihen werden geladen …</p>`;
  if (!liste.length) return `<p class="fileer">Gerade keine Aktienanleihe mit genug Abstand zur Barriere und passender Laufzeit.</p>`;
  return `<ul class="fip">${liste.map(a => D().aaZeile(a)).join('')}</ul>`;
}

function bsvTeil(e, ein, mon) {
  const liste = D().bsvBeste ? D().bsvBeste(e, ein, mon, 3) : null;
  if (!liste) return `<p class="fileer">Bauspartarife werden geladen …</p>`;
  if (!liste.length) return `<p class="fileer">${esc(liste.hinweis || 'Für diese Angaben passt gerade kein Tarif.')}</p>`;
  return `<ul class="fip">${liste.map(b => D().bsvZeile(b)).join('')}</ul>`;
}

const ddMax = f => ok(f?.risk?.ddmax) ? Math.min(0, f.risk.ddmax) : null;

function finder() {
  const e = eingaben();
  $('frtext').textContent = RISIKO_TEXT[e.risiko] || RISIKO_TEXT[0];
  const el = $('fierg');
  const fehlt = [!e.ziel && 'wofür', e.ziel !== 'notgroschen' && !e.dauer && 'wie lange', e.ziel !== 'notgroschen' && !e.risiko && 'wie viel Risiko'].filter(Boolean);
  if (fehlt.length) {
    el.innerHTML = `<p class="fiwait">${fehlt.length === 3 ? 'Beantworte die Fragen, dann erscheint hier dein Vorschlag.'
      : `Noch ${fehlt.length === 1 ? 'eine Angabe' : 'zwei Angaben'}: ${esc(fehlt.join(' und '))}.`}</p>`;
    return;
  }
  if (e.ziel === 'notgroschen') { e.dauer = e.dauer || 1; e.risiko = e.risiko || 1; }
  if (!(e.betrag > 0) && !(e.rate > 0)) { el.innerHTML = '<p class="fiwait">Gib einen Betrag ein, einmalig oder monatlich.</p>'; return; }
  const auf = aufteilung(e), J = DAUER_J[e.dauer];
  // Gewicht jedes Bausteins: Einzahlungen über die Anlagedauer
  const teil = {};
  for (const k of REIHE) {
    const ein = e.betrag * (auf.einmal[k] || 0) / 100, mon = e.rate * (auf.rate[k] || 0) / 100;
    if (ein >= 0.5 || mon >= 0.5) teil[k] = {ein, mon, summe: ein + mon * 12 * J};
  }
  const gesamt = Object.values(teil).reduce((s, x) => s + x.summe, 0) || 1;
  const ks = REIHE.filter(k => teil[k]);
  const anteile = prozent(Object.fromEntries(ks.map(k => [k, teil[k].summe / gesamt])));
  const produkte = {};
  const geldText = [e.betrag > 0 ? eur0(e.betrag) : '', e.rate > 0 ? eur0(e.rate) + ' im Monat' : ''].filter(Boolean).join(' + ');
  const sum = e.ziel === 'notgroschen' ? [ZIEL_NAME[e.ziel], geldText] : [ZIEL_NAME[e.ziel], DAUER[e.dauer], RISIKO_NAME[e.risiko], geldText];
  let html = `<h3>Dein Vorschlag</h3><p class="fisum">${sum.map(esc).join(' · ')}</p>`;
  html += `<div class="fibar" aria-hidden="true">${ks.filter(k => anteile[k]).map(k => `<i style="--w:${anteile[k]};--c:${BAUSTEIN[k].c};--ct:${BAUSTEIN[k].ct}">${anteile[k] >= 12 ? anteile[k] + NB + '%' : ''}</i>`).join('')}</div><ol class="fibs">`;
  for (const k of ks) {
    const x = teil[k];
    const betragText = [x.ein >= 0.5 ? eur0(x.ein) : '', x.mon >= 0.5 ? eur0(x.mon) + ' im Monat' : ''].filter(Boolean).join(' + ');
    let inhalt = '', warum = '', alt = '';
    if (k === 'tg') {
      warum = e.ziel === 'notgroschen' ? 'Für den Notgroschen zählt, dass das Geld sicher und sofort verfügbar ist. Üblich sind drei bis sechs Monatsausgaben.'
        : 'Der sichere Teil: bis 100.000 € pro Bank gesetzlich geschützt und jederzeit verfügbar. Der Zins kann sich ändern.';
      const b = x.ein >= 1 ? x.ein : x.mon * 12;
      inhalt = tgTeil(e, b);
      if (b > 100000) alt = 'Gesetzlich geschützt sind 100.000 € pro Person und Bank. Verteile größere Beträge auf mehrere Banken.';
      else if (e.ziel === 'wohnen' && e.dauer <= 2) alt = 'Für einen Bausparvertrag ist die Zeit zu kurz: bis zur Zuteilung vergehen meist einige Jahre.';
      else if (e.ziel === 'wohnen' && !teil.bsv) alt = 'Ein Bausparvertrag lohnt sich vor allem mit einer monatlichen Sparrate. Gib oben eine ein, dann ist er im Vorschlag dabei.';
      if (alt) alt = esc(alt);
      const fgM = e.ziel === 'notgroschen' ? 0 : [0, 0, 24, 36, 60, 120][e.dauer] || 0;
      const fg = fgM && x.ein >= 1 && !alt && D().fgBeste ? D().fgBeste(Math.min(x.ein, 100000), fgM, 1)?.[0] : null;
      if (fg) {
        const lz = fg.m % 12 ? fg.m + NB + 'Monate' : fg.m === 12 ? '1' + NB + 'Jahr' : fg.m / 12 + NB + 'Jahre';
        alt = `Kannst du ${esc(lz)} auf das Geld verzichten? Dann bringt Festgeld bei <a href="#festgeld" data-fg="${esc(fg.a.id)}" data-fgp="${esc(JSON.stringify({betrag: Math.round(Math.min(x.ein, 100000)), lz: fg.m}))}">${esc(fg.a.bank)}</a> fest ${esc(pz(fg.p))} im Jahr, zusammen ${esc(eur0(fg.zins))} Zinsen.`;
      }
      const gm = besteFonds('geldmarkt', e, 1)[0];
      if (gm && !alt) alt = `Alternative im Depot: Geldmarkt-ETFs wie <a href="${esc(fondsHref(gm.isin))}">${esc(gm.kurz)}</a> bringen ungefähr den Einlagenzins der EZB und lassen sich jeden Börsentag verkaufen.`;
    } else if (k === 'renten') {
      warum = kurzeAnleihen(e) ? 'Anleihen mit 1 bis 3 Jahren Restlaufzeit schwanken wenig und bringen meist etwas mehr als Tagesgeld.'
        : 'Anleihen von Staaten und Unternehmen in Euro bringen regelmäßige Zinsen und gleichen Aktienschwankungen oft etwas aus. Steigen die Zinsen, fallen ihre Kurse zwischendurch.';
      const L = produkte[k] = besteFonds('renten', e);
      inhalt = L.length ? `<ul class="fip">${L.map(f => fondsZeile(f, false)).join('')}</ul>` : '<p class="fileer">Fonds werden geladen …</p>';
      // einzelne Bundeswertpapiere als Alternative, mit der Rendite für die passende Restlaufzeit
      const jb = kurzeAnleihen(e) ? 2 : Math.min(30, Math.max(1, J)), yb = D().anBund?.(jb);
      if (ok(yb)) alt = `Lieber einzelne Anleihen bis zum Ende halten? <a href="#bundesanleihen">Bundeswertpapiere</a> mit ${jb === 1 ? 'einem Jahr' : esc(jb + NB + 'Jahren')} Restlaufzeit bringen gerade rund ${esc(pz(yb))} im Jahr, am Ende zahlt der Bund 100 % zurück.`;
    } else if (k === 'aktien') {
      warum = (e.ziel === 'ertrag' ? 'Ausschüttende Welt-ETFs geben die Dividenden von über 1.000 Unternehmen an dich weiter, meist vierteljährlich.'
        : 'Breit gestreut über mehr als 1.000 Unternehmen weltweit und mit niedrigen Kosten. Langfristig die höchsten Chancen, zwischendurch sind Rückgänge um ein Drittel möglich.')
        + (x.mon >= 0.5 ? ' Mit einem Sparplan legst du jeden Monat automatisch an.' : '');
      const L = produkte[k] = besteFonds('aktien', e);
      inhalt = L.length ? `<ul class="fip">${L.map(f => fondsZeile(f, true)).join('')}</ul>` : '<p class="fileer">Fonds werden geladen …</p>';
      if (teil.renten && e.risiko <= 3 && e.dauer >= 4) {
        const m = besteFonds('misch', e, 1)[0];
        if (m) alt = `Lieber alles in einem Fonds? Mischfonds wie <a href="${esc(fondsHref(m.isin))}">${esc(m.kurz)}</a> kombinieren Aktien und Anleihen.`;
      }
    } else if (k === 'aa') {
      warum = 'Aktienanleihen zahlen einen festen Zins. Liegt der Basiswert am Bewertungstag unter der Schwelle (Basispreis oder Barriere), bekommst du Aktien statt Geld zurück und machst einen Verlust. Vorgeschlagen sind nur Papiere mit großem Puffer bis zur Schwelle und ohne sehr hohen Zins, denn der zeigt stark schwankende Aktien an.';
      inhalt = aaTeil(e, x.ein);
    } else if (k === 'bsv') {
      warum = 'Ein Bausparvertrag sichert dir schon heute den Darlehenszins. Du sparst einen Teil an, bei Zuteilung gibt es das Bauspardarlehen dazu. Dazu gibt der Staat 10 % Wohnungsbauprämie auf bis zu 700 € im Jahr, wenn dein zu versteuerndes Einkommen höchstens 35.000 € beträgt (Paare 70.000 €).';
      inhalt = bsvTeil(e, x.ein, x.mon);
    }
    const weiter = {tg: ['#tagesgeld', 'Alle Tagesgeld-Angebote'], renten: ['#fonds', 'Alle Anleihen-Fonds'], aktien: ['#fonds', 'Alle Fonds und ETFs'],
      aa: ['#aktienanleihen', 'Alle Aktienanleihen'], bsv: ['#bausparen', 'Alle Bauspartarife']}[k];
    html += `<li class="fib" style="--c:${BAUSTEIN[k].c}"><div class="fibk"><h4>${esc(BAUSTEIN[k].t)}</h4><span class="fiant">${anteile[k] ? anteile[k] + NB + '% · ' : ''}${esc(betragText)}</span></div>`
      + `<p class="fiwarum">${esc(warum)}</p>${inhalt}${alt ? `<p class="fialt">${alt}</p>` : ''}`
      + `<a class="fiweiter" href="${weiter[0]}"${k === 'renten' ? ' data-klasse="anleihen"' : k === 'aktien' ? ' data-klasse="aktien"' : ''}>${esc(weiter[1])} ›</a></li>`;
  }
  html += '</ol>';
  // größter bisheriger Rückgang der vorgeschlagenen Fonds, gewichtet
  let dd = 0, mitFonds = false;
  for (const k of ['renten', 'aktien']) {
    const f = produkte[k]?.[0], v = ddMax(f);
    if (anteile[k] && v != null) { dd += anteile[k] / 100 * v; mitFonds = true; }
  }
  const basis = e.betrag > 0 ? e.betrag : e.rate * 12;
  if (mitFonds) {
    html += `<div class="firisk"><b>${esc(pct(dd, 0))}</b><p>So stark wäre deine Aufteilung im schlechtesten Zeitraum der vorgeschlagenen Fonds bisher zwischendurch gefallen, bei ${esc(eur0(basis))} also um rund ${esc(eur0(-dd / 100 * basis))}.${anteile.aa ? ' Dazu kommt das Risiko der Aktienanleihen.' : ''} Danach haben sich die Kurse wieder erholt, aber nicht immer schnell.</p></div>`;
  } else if (anteile.aa) {
    html += `<div class="firisk"><b>${esc(pz(anteile.aa, 0))}</b><p>Dieser Teil steckt in Aktienanleihen und kann bei stark fallenden Aktien einen Verlust bringen. Der Rest ist sicher angelegt.</p></div>`;
  } else {
    html += `<div class="firisk"><b class="null">0${NB}%</b><p>Dein Geld schwankt nicht. Tagesgeld ist bis 100.000 € pro Person und Bank gesetzlich geschützt${anteile.bsv ? ', das Bausparguthaben bei deutschen Bausparkassen ebenso' : ''}.</p></div>`;
  }
  html += `<details class="fiwie"><summary>So entsteht der Vorschlag</summary><ul>
    <li>Der Aktienanteil richtet sich nach deinem Risiko (sicher 0 %, vorsichtig bis 25 %, ausgewogen bis 50 %, chancenorientiert bis 90 %) und wird bei kurzer Anlagedauer begrenzt (bis 1 Jahr 0 %, bis 3 Jahre 20 %, bis 5 Jahre 40 %, bis 10 Jahre 70 %).</li>
    <li>Für den Notgroschen gibt es nur Tagesgeld. Bei einer Anschaffung und beim Wohneigentum steht der Termin fest, deshalb gibt es dort weniger Aktien.</li>
    <li>Der sichere Teil liegt auf Tagesgeld. Ab 3 Jahren kommt bei „vorsichtig“ die Hälfte davon in Anleihen-ETFs, bei „ausgewogen“ und „chancenorientiert“ 60 %.</li>
    <li>Aktienanleihen gibt es ab „ausgewogen“: bei regelmäßigen Erträgen für 40 % des Aktienteils, bei 1 bis 3 Jahren statt Aktien. Ab „ausgewogen“ mit mindestens 30 % Abstand zur Barriere, bei „chancenorientiert“ mit mindestens 20 %.</li>
    <li>Beim Wohneigentum ab 3 Jahren geht die monatliche Sparrate in einen Bausparvertrag, ohne Sparrate ab 20.000 € ein Viertel des Einmalbetrags. Die Bausparsumme ist so gewählt, dass der Vertrag zum Ende deiner Anlagedauer zuteilungsreif wird.</li>
    <li>Gezeigt werden beim Tagesgeld die Angebote mit den meisten Zinsen für deinen Betrag (als Neukunde, vor Steuern), bei Fonds die günstigsten breit gestreuten ETFs mit mindestens 1 Mrd. € Fondsvolumen (Anleihen ab 500 Mio. €, nur in Euro oder gegen Währungsschwankungen gesichert).</li>
    <li>Der mögliche Rückgang ist der größte bisherige Kursverlust der jeweils ersten vorgeschlagenen Fonds, gewichtet mit ihrem Anteil.</li></ul></details>`;
  html += '<p class="fihin">Eine einfache Orientierung nach festen Regeln, keine Anlageberatung. Steuern, Kosten deines Depots und deine persönliche Lage sind nicht berücksichtigt.</p>';
  el.innerHTML = html;
  const st = ks.filter(k => anteile[k]).map(k => `${anteile[k]} % ${BAUSTEIN[k].t}`).join(', ');
  if ($('fistatus').textContent !== 'Vorschlag: ' + st) $('fistatus').textContent = 'Vorschlag: ' + st;
}

let finderT = 0;
const finderBald = () => { cancelAnimationFrame(finderT); finderT = requestAnimationFrame(finder); };
$('fiform').addEventListener('submit', e => e.preventDefault());
$('fiform').addEventListener('change', () => { speichern(); finderBald(); });
$('fiform').addEventListener('input', e => { if (e.target.type === 'text') { speichern(); finderBald(); } });
for (const id of ['fbetrag', 'frate']) $(id).addEventListener('blur', () => { const v = geld($(id).value); $(id).value = nf(0).format(Math.round(v)); speichern(); finderBald(); });
$('fierg').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  if (a.dataset.tg && D().tgZeige) { e.preventDefault(); D().tgZeige(a.dataset.tg, +a.dataset.betrag || 0, 12); return; }
  if (a.dataset.aa && D().aaZeige) { e.preventDefault(); D().aaZeige(a.dataset.aa); return; }
  if (a.dataset.fg && D().fgZeige) { e.preventDefault(); D().fgZeige(a.dataset.fg, JSON.parse(a.dataset.fgp || 'null')); return; }
  if (a.dataset.bsv && D().bsvZeige) { e.preventDefault(); D().bsvZeige(a.dataset.bsv, JSON.parse(a.dataset.bsvp || 'null')); return; }
  if (a.dataset.klasse && D().fondsKlasse) { e.preventDefault(); D().fondsKlasse(a.dataset.klasse); }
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
  // Festgeld, Aktien, Anleihen, Aktienanleihen, Edelmetalle, Bausparen und Kredite liefern ihre Treffer selbst
  for (const [k, t2] of [['fgSuche', 'Festgeld'], ['akSuche', 'Aktien'], ['anSuche', 'Anleihen'], ['aaSuche', 'Aktienanleihen'], ['emSuche', 'Edelmetalle'], ['bsvSuche', 'Bausparen'], ['dlSuche', 'Kredite']]) {
    const L = D()[k] && !(v && k === 'dlSuche') ? D()[k](t, q, v) : [];
    if (L.length) gruppen.push({t: t2, items: L});
  }
  if (v) for (const g of gruppen.splice(0)) { g.items = g.items.filter(it => it.p); if (g.items.length) gruppen.push(g); }
  // Wer nach Krediten oder Edelmetallen sucht, sieht sie zuerst
  const vor = (re, gruppe) => {
    if (!re.test(t[0] || '')) return;
    const i = gruppen.findIndex(g => g.t === gruppe);
    if (i > 0) gruppen.unshift(...gruppen.splice(i, 1));
  };
  vor(KREDIT, 'Kredite');
  vor(/^(gold|silber|platin|palladium|edelmetall|xetra|euwax|barren|muenze|munze)/, 'Edelmetalle');
  vor(/^(anleihe|bundesanl|bundesobl|bundesschatz|bundeswert|bubill|staatsanl|unternehmensanl|firmenanl|bankanl|landesanl|landeranl|laenderanl|pfandbrief|foerderbank|forderbank|kfw|rentenbank|zinskurve|rating|bond)/, 'Anleihen');
  vor(/^(aktie|top|mover|gewinner|verlierer|flop|dax|mdax|sdax|stoxx|eurostoxx|dow|nasdaq|s&p|sp500)/, 'Aktien');
  return gruppen;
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
