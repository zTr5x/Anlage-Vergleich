/* Anlage-Vergleich: Aktien (#aktien) mit den Top Movers.
   Daten aus maerkte/movers (Top/Flop-Listen von comdirect.de): je Index die zehn Aktien,
   die am letzten Handelstag am stärksten gestiegen und am stärksten gefallen sind, dazu Indexstände aus der Kursleiste. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const spz = (v, d = 2) => ok(v) ? (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(d).format(Math.abs(v)) + NB + '%' : '–';
const rund = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const klasse = v => ok(v) ? (rund(v, 2) > 0 ? 'up' : rund(v, 2) < 0 ? 'down' : '') : '';
const pfeil = v => ok(v) && rund(v, 2) !== 0 ? (v > 0 ? '▲ ' : '▼ ') : '';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const D = () => window.anlage || (window.anlage = {});
const bewegt = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.bewegung !== 'aus';
const WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const SKEY = 'aktienAnsicht';

// Reihenfolge der Indizes und Suchwörter
const IX = [['dax', 'DAX', 'dax deutschland'], ['mdax', 'MDAX', 'mdax'], ['sdax', 'SDAX', 'sdax'], ['estx', 'Euro Stoxx 50', 'euro stoxx 50 eurostoxx estoxx europa'],
  ['dow', 'Dow Jones', 'dow jones usa'], ['ndx', 'Nasdaq 100', 'nasdaq 100 usa technologie'], ['spx', 'S&P 500', 's&p 500 sp500 s p 500 usa']];
const IXNAME = Object.fromEntries(IX.map(x => [x[0], x[1]]));
// ETFs, die genau diesen Index abbilden (Feld „index“ im Fonds-Vergleich), und die Suche für „mehr“
const ETF = {dax: 'DAX', mdax: 'MDAX', sdax: 'SDAX', estx: 'Euro Stoxx 50', dow: 'Dow Jones', ndx: 'Nasdaq 100', spx: 'S&P 500'};
const IDXF = {dax: /^dax$/, mdax: /^mdax$/, sdax: /^sdax$/, estx: /^euro stoxx 50$/, dow: /^dow jones industrial average$/, ndx: /^nasdaq 100$/, spx: /^s&p 500$/};
// Kursleiste: diese Werte zeigen, in dieser Reihenfolge
const BAND = ['dax', 'mdax', 'tecdax', 'dow', 'ndx', 'spx'];
const KURZ = 5;
const CHEV = '<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const AUF = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 14.5 8 9.5l3 3 6-6.5"/><path d="M12.5 6H17v4.5"/></svg>';
const AB = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5 8 10.5l3-3 6 6.5"/><path d="M12.5 14H17V9.5"/></svg>';

// Rechner: kleinster und größter Wert der Eingaben
const GRENZE = {betrag: [1, 1e9], rendite: [-10, 15], jahre: [1, 40]};
const S = {doc: null, ix: 'dax', mehr: false, offen: new Set(), gebaut: false, fehler: '', da: false, betrag: 10000, rendite: 6, jahre: 10};
window.anlageAnfang(S, ['ix', 'mehr', 'offen', 'betrag', 'rendite', 'jahre'], wieder => {
  if (!wieder && istDa() && IXNAME[window.anlageZiel.ix]) S.ix = window.anlageZiel.ix;  // #aktien-dow
  speichern(); S.gebaut = false;  // baut sich beim nächsten Zeigen neu auf
  if (istDa()) zeigen();
});
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || '{}');
  if (IXNAME[x.ix]) S.ix = x.ix;
  S.mehr = x.mehr === true;
  for (const [k, [lo, hi]] of Object.entries(GRENZE)) if (ok(x[k]) && x[k] >= lo && x[k] <= hi) S[k] = x[k];
} catch {}
function speichern() { try { localStorage.setItem(SKEY, JSON.stringify({ix: S.ix, mehr: S.mehr, betrag: S.betrag, rendite: S.rendite, jahre: S.jahre})); } catch {} }

const whgZ = w => (w === 'USD' ? 'US-$' : '€');
const kurs = (v, w) => ok(v) ? nf(v < 10 ? 3 : 2, 2).format(v) + NB + whgZ(w) : '–';
const eur0 = v => nf(0).format(Math.round(v) || 0).replace('-', '−') + NB + '€';
const pz = v => nf(1, 0).format(v).replace('-', '−') + NB + '%';
const punkte = v => ok(v) ? nf(v >= 1000 ? 0 : 2, v >= 1000 ? 0 : 2).format(v) : '–';
const tag = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])) : null; };
const datum = iso => { const d = tag(iso); return d ? `${d.getUTCDate()}.${d.getUTCMonth() + 1}.${d.getUTCFullYear()}` : ''; };
const uhr = iso => { const m = /T(\d\d):(\d\d)/.exec(String(iso || '')); return m ? `${m[1]}:${m[2]}` : ''; };
const ZEIT = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'});
const index = id => S.doc?.indizes.find(x => x.id === id) || null;
const alleZeilen = x => (x ? x.gewinner.concat(x.verlierer) : []);
// letzte Kurszeit eines Index (Ortszeit Deutschland, wie in der Quelle)
function stand(x) {
  const z = alleZeilen(x).map(r => r.zeit).filter(Boolean).sort();
  return z.length ? z[z.length - 1] : null;
}
// lief der Handel beim Abruf noch? Xetra schließt um 17:30 Uhr, die US-Börsen um 16 Uhr New Yorker Zeit:
// meist 22 Uhr deutscher Zeit, in den Wochen, in denen nur eine Seite schon Sommerzeit hat, 21 Uhr
const STUNDE = tz => new Intl.DateTimeFormat('en-GB', {timeZone: tz, hour: '2-digit', hourCycle: 'h23'});
const HB = STUNDE('Europe/Berlin'), HN = STUNDE('America/New_York');
function usSchluss(iso) {
  const d = tag(iso);
  if (!d) return '22:00';
  const t = d.getTime() + 12 * 3600e3;
  const diff = ((+HB.format(t) - +HN.format(t)) % 24 + 24) % 24;
  return `${16 + (diff || 6)}:00`;
}
const laeuft = (x, z) => !!z && uhr(z) < (x.whg === 'USD' ? usSchluss(z) : '17:30');

/* ---------- Rechner ---------- */
(window.anlageGeld ||= {}).akbetrag = {max: 1e6, chips: [1e3, 5e3, 1e4, 25e3, 5e4]};
const jahre = (n, dativ) => `${n}${NB}${n === 1 ? 'Jahr' : dativ ? 'Jahren' : 'Jahre'}`;
const link = (t, url) => `<a href="${url}" target="_blank" rel="noopener">${t}<span class="sr"> (öffnet ein neues Fenster)</span></a>`;
// Einmal gekauft, jedes Jahr die gleiche Rendite, am Ende verkauft
function rechner() {
  if (!S.gebaut) return;
  const ST = window.anlageSteuer, an = ST.offen('stx-ak'), A = S.betrag, J = S.jahre, nach = 'nach ' + jahre(J, true), wert = t => A * (1 + S.rendite / 100) ** t;
  const gewinn = rund(wert(J) - A, 2), steuer = an ? ST.rechne({ertrag: gewinn}).summe : 0, z = eur0(A + gewinn - steuer);
  const teile = [gewinn ? `${eur0(Math.abs(gewinn))} ${gewinn > 0 ? 'Gewinn' : 'Verlust'}` : 'kein Gewinn', !an ? '' : steuer > 0 ? eur0(steuer) + ' Steuer' : 'keine Steuer'].filter(Boolean).map(t => t.replace(/ /g, NB));
  $('akerg').innerHTML = `<p class="krerg1">Aus ${eur0(A)} werden ${nach}</p><p class="krerg2" style="--n:${z.length}">${z}</p><p class="krerg3">${teile.join(NB + '· ')}</p>`;
  $('akaus').hidden = an;
  ST.zeige('stx-ak', {ertrag: gewinn, was: gewinn < 0 ? 'Verlust' : 'Gewinn', wann: nach,
    hinweis: gewinn < 0 ? ST.AKTIENVERLUST.text : `Vereinfacht gerechnet: Steuer beim Verkauf ${nach} mit dem Freibetrag eines Jahres. Auf Dividenden zahlst du sie schon, wenn du sie bekommst.`});
  window.anlageInflation?.zeige('inf-ak', {name: 'Aktien', mit: 'Aktien', wo: 'Im Depot', jahre: J, ein: () => A, wert, steuer: () => ({}), verlaengern: 'Gerechnet wird durchgehend mit der gleichen Rendite.'});
}
function rechnerBinden() {
  const form = $('akform'), feld = $('akbetrag'), text = () => nf(0).format(S.betrag);
  let t = 0;
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    const k = e.target.id.slice(2), v = e.target === feld ? Number(feld.value.replace(/[^\d,]/g, '').replace(',', '.')) : +e.target.value, g = GRENZE[k];
    if (!g || !(v >= g[0] && v <= g[1])) return;
    S[k] = v;
    speichern();
    clearTimeout(t);
    if (e.target === feld) t = setTimeout(rechner, 120); else rechner();
  });
  feld.addEventListener('focusout', () => { feld.value = text(); });
}

/* ---------- Aufbau ---------- */
function bauen() {
  const el = $('ak-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  const regler = window.anlageRegler.html, stufen = (k, step) => ({min: GRENZE[k][0], max: GRENZE[k][1], step, wert: S[k]});
  el.innerHTML = `
  <section class="wrap" aria-label="Indizes">
    <ul class="akb" id="akb"></ul>
    <p class="cnote akbnote" id="akbnote"></p>
  </section>
  <section class="wrap sec akseite" aria-labelledby="akh">
    <h2 id="akh">Top Movers</h2>
    <p class="lead2">Welche Aktien am letzten Handelstag am stärksten gestiegen und am stärksten gefallen sind.</p>
    <div class="card akcard">
      <div class="seg akix" id="akix" role="radiogroup" aria-label="Index">${IX.map(([v, t]) => `<input type="radio" name="akix" id="aki-${v}" value="${v}"${v === S.ix ? ' checked' : ''}><label for="aki-${v}">${esc(t)}</label>`).join('')}</div>
      <p class="akstand" id="akstand" aria-live="polite"></p>
      <div class="akgrid">
        <section class="akspalte" aria-labelledby="akgh"><h3 class="akh up" id="akgh">${AUF}Gewinner</h3><ol class="akl" id="akg"><li class="leer">Wird geladen …</li></ol></section>
        <section class="akspalte" aria-labelledby="akvh"><h3 class="akh down" id="akvh">${AB}Verlierer</h3><ol class="akl" id="akv"><li class="leer">Wird geladen …</li></ol></section>
      </div>
      <div class="akfuss">
        <button type="button" class="pill ghost" id="akmehr" aria-expanded="${S.mehr}">${S.mehr ? 'Weniger zeigen' : 'Alle 10 zeigen'}</button>
      </div>
      <div class="aketf" id="aketf" hidden></div>
      <p class="cnote" id="aknote"></p>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="akrh">
    <h2 id="akrh">Was wird aus deinem Geld?</h2>
    <p class="lead2">Rechne durch, was aus einem Betrag in Aktien werden kann. Wie es an der Börse weitergeht, weiß niemand.</p>
    <div class="card emrech">
      <form class="controls emform" id="akform" autocomplete="off" novalidate>
        <div class="ctl"><label for="akbetrag">Betrag</label><div class="unit"><input type="text" id="akbetrag" inputmode="numeric" autocomplete="off" value="${nf(0).format(S.betrag)}"><span>€</span></div></div>
        ${regler({id: 'akjahre', name: 'Wie lange du sie behältst', ...stufen('jahre', 1), text: v => jahre(v), marken: [1, 10, 20, 30, 40].map(v => [v, v])})}
        ${regler({id: 'akrendite', name: 'Rendite im Jahr', ...stufen('rendite', .5), null: 0, text: pz, marken: [-10, 0, 5, 10, 15].map(v => [v, pz(v)]), cls: 'krrgl',
          unten: `<p class="bshint">Mit 6${NB}% rechnet ${link('Finanztip', 'https://www.finanztip.de/aktien/')} auf lange Sicht, wenn du breit streust. Mit dem Dax gab es über 15${NB}Jahre je nach Einstieg zwischen 2,3 und 15,4${NB}% im Jahr.</p>`})}
      </form>
      <div class="krerg" id="akerg" aria-live="polite"></div>
      <p class="emaus" id="akaus" hidden>Vor Steuern gerechnet. Klapp unten den <b>Steuerrechner</b> auf, dann siehst du, was dir nach Steuern bleibt.</p>
      <div class="stx" id="stx-ak" hidden></div>
      <div class="inf" id="inf-ak" hidden></div>
      <p class="cnote">Ohne Ordergebühren gerechnet. Mehr zur Steuer: ${link('Finanztip', 'https://www.finanztip.de/abgeltungsteuer/')}</p>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="akwh">
    <h2 id="akwh">Gut zu wissen</h2>
    <ul class="bsweg akwis">
      <li><b>Was die Zahl zeigt</b><p>Die Veränderung des Kurses gegenüber dem Schlusskurs des Vortags, an der Heimatbörse der Aktie: bei deutschen Werten in Euro, bei US-Werten in US-Dollar.</p></li>
      <li><b>Warum Aktien springen</b><p>Große Tagesbewegungen haben meist einen Anlass, zum Beispiel neue Geschäftszahlen, eine geänderte Prognose oder eine Übernahme. Sie sagen nichts darüber, wie es weitergeht.</p></li>
      <li><b>Breit streuen</b><p>Einzelne Aktien schwanken stark. Ein ETF auf einen ganzen Index verteilt dein Geld auf viele Unternehmen. ETFs findest du im <a href="#fonds">Fonds-Vergleich</a>.</p></li>
    </ul>
  </section>`;
  el.querySelector('#akix').addEventListener('change', e => { if (e.target.name === 'akix') indexWahl(e.target.value); });
  el.querySelector('#akix').addEventListener('scroll', () => kanten(false), {passive: true});
  $('akmehr').addEventListener('click', () => { S.mehr = !S.mehr; speichern(); listen(); });
  $('aketf').addEventListener('click', e => { if (!e.target.closest('button[data-mehr]')) return; const q = ETF[S.ix]; if (q && D().fondsSuchen) D().fondsSuchen(q); else location.hash = 'fonds'; });
  el.querySelector('.akgrid').addEventListener('click', e => {
    const b = e.target.closest('button.akk');
    if (!b) return;
    const k = b.dataset.k, li = b.closest('li'), d = li.querySelector('.akd');
    const auf = !S.offen.has(k);
    if (auf) S.offen.add(k); else S.offen.delete(k);
    // dieselbe Aktie kann in beiden Listen anderer Indizes stehen: nur diese Zeile umschalten
    b.setAttribute('aria-expanded', String(auf));
    li.classList.toggle('auf', auf);
    if (auf) { const r = zeileVon(k); d.innerHTML = r ? details(r, index(S.ix)) : ''; }
    d.hidden = !auf;
  });
  rechnerBinden();
  rechner();
}
addEventListener('resize', () => kanten(false), {passive: true});
// Index-Leiste am Handy: zeigen, dass es seitlich weitergeht, und den gewählten Index sichtbar halten
function kanten(mitte) {
  const e = $('akix');
  if (!e || !e.clientWidth) return;
  if (mitte) {
    const l = e.querySelector('input:checked + label');
    if (l && e.scrollWidth > e.clientWidth) e.scrollLeft = Math.max(0, l.offsetLeft - (e.clientWidth - l.offsetWidth) / 2);
  }
  e.toggleAttribute('data-l', e.scrollLeft > 2);
  e.toggleAttribute('data-r', e.scrollWidth - e.clientWidth - e.scrollLeft > 2);
}
function indexWahl(id) {
  if (!IXNAME[id] || id === S.ix) return;
  S.ix = id;
  speichern();
  const r = $('aki-' + id);
  if (r && !r.checked) r.checked = true;
  listen(true);
  kanten(false);
}
const zeileVon = k => alleZeilen(index(S.ix)).find(r => (r.isin || r.n) === k) || null;

/* ---------- Kursleiste ---------- */
function band() {
  const ul = $('akb'), note = $('akbnote');
  if (!ul) return;
  const B = (S.doc?.band || []).filter(b => BAND.includes(b.id)).sort((a, b) => BAND.indexOf(a.id) - BAND.indexOf(b.id));
  ul.hidden = !B.length;
  ul.innerHTML = B.map(b => `<li class="akbi"><span>${esc(b.name)}</span><b>${esc(punkte(b.wert))}</b><small class="${klasse(b.pz)}">${esc(pfeil(b.pz) + spz(b.pz).replace(/^[+−]/, ''))}</small></li>`).join('');
  const t = Date.parse(S.doc?.stand || '');
  note.textContent = B.length ? `Indexstände in Punkten und Veränderung zum Vortag, abgerufen am ${isFinite(t) ? ZEIT.format(t) + ' Uhr' : '–'}.` : '';
}

/* ---------- ETFs auf den Index ---------- */
function etfs(id) {
  const m = D().fonds, re = IDXF[id];
  if (!m || !re) return [];
  return [...m.values()].filter(f => f && f.typ === 'ETF' && typeof f.isin === 'string' && re.test(norm(f.index)) && !/\b(esg|active|premium income|covered call)\b/i.test(f.name || ''))
    .sort((a, b) => (b.vol || 0) - (a.vol || 0));
}
function etfZeile() {
  const el = $('aketf');
  if (!el) return;
  const L = etfs(S.ix);
  el.hidden = !L.length;
  if (!L.length) { el.textContent = ''; return; }
  const a = L.slice(0, 3).map(f => `<a class="akchip" href="#fonds-${esc(f.isin.toLowerCase())}">${esc(f.kurz2 || f.kurz || f.name)}</a>`);
  el.innerHTML = `<p>Lieber breit streuen? ${L.length === 1 ? 'Ein ETF' : 'ETFs'} auf den ${esc(IXNAME[S.ix])} im Fonds-Vergleich:</p><div class="akchips">${a.join('')}${L.length > 3 ? '<button type="button" class="akchip" data-mehr>Mehr ›</button>' : ''}</div>`;
}

/* ---------- Listen ---------- */
function zeile(r, i, art, x, max) {
  const k = r.isin || r.n, auf = S.offen.has(k), id = `${x.id}-${art}-${i}`;
  const w = max > 0 ? Math.max(4, Math.abs(r.pz) / max * 100) : 4;
  return `<li class="akr${auf ? ' auf' : ''}"><button type="button" class="akk" data-k="${esc(k)}" aria-expanded="${auf}" aria-controls="akd-${esc(id)}">`
    + `<span class="akn" aria-hidden="true">${i + 1}</span>${D().firmaZeichen?.({isin: r.isin, name: r.n}, 'lg-ak') || ''}`
    + `<span class="akm"><b>${esc(r.n)}</b><small>${esc(r.br || '')}</small><i class="akbar ${art === 'g' ? 'up' : 'down'}" style="--w:${w.toFixed(1)}%" aria-hidden="true"></i></span>`
    + `<span class="akw"><b class="${klasse(r.pz)}">${esc(spz(r.pz))}</b><small>${esc(kurs(r.kurs, x.whg))}</small></span>${CHEV}</button>`
    + `<div class="akd" id="akd-${esc(id)}"${auf ? '' : ' hidden'}>${auf ? details(r, x) : ''}</div></li>`;
}
function details(r, x) {
  const dl = [['Kurs', kurs(r.kurs, x.whg)], ['Zum Vortag', spz(r.pz)], ['Zeit', r.zeit ? `${datum(r.zeit)}, ${uhr(r.zeit)} Uhr` : null],
    ['Tagesumsatz', r.vol ? `${r.vol} ${whgZ(x.whg)}` : null], ['Branche', r.br], ['ISIN', r.isin]].filter(z => z[1]);
  const link = r.isin ? `<a class="aklink" href="https://www.comdirect.de/inf/aktien/${encodeURIComponent(r.isin)}" target="_blank" rel="noopener">Kurs und Chart bei comdirect<span class="sr"> (öffnet ein neues Fenster)</span> ↗</a>` : '';
  const vgl = r.isin ? window.anlageVergleich?.knopf({key: 'ak:' + r.isin, name: r.n}) || '' : '';
  return `<dl>${dl.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${vgl || link ? `<p class="fglinks">${vgl}${link}</p>` : ''}`;
}
function listen(anim) {
  const g = $('akg'), v = $('akv');
  if (!g) return;
  const x = index(S.ix);
  const n = IXNAME[S.ix];
  etfZeile();
  if (!x) {
    const t = S.doc ? `Für den ${n} sind gerade keine Daten gespeichert.` : (S.fehler || 'Wird geladen …');
    g.innerHTML = `<li class="leer">${esc(t)}</li>`;
    v.innerHTML = '';
    $('akstand').textContent = '';
    $('akmehr').parentElement.hidden = true;
    $('aknote').textContent = '';
    return;
  }
  const z = stand(x), d = tag(z);
  $('akstand').textContent = z ? `${n} · Kurse vom ${WT[d.getUTCDay()]}, ${datum(z)}, ${uhr(z)} Uhr${laeuft(x, z) ? ', der Handel lief da noch' : ''}` : n;
  const max = Math.max(0, ...alleZeilen(x).map(r => Math.abs(r.pz)));
  const zahl = S.mehr ? 10 : KURZ;
  const leer = art => `<li class="leer">${art === 'g' ? `An diesem Tag ist keine Aktie im ${esc(n)} gestiegen.` : `An diesem Tag ist keine Aktie im ${esc(n)} gefallen.`}</li>`;
  g.innerHTML = x.gewinner.length ? x.gewinner.slice(0, zahl).map((r, i) => zeile(r, i, 'g', x, max)).join('') : leer('g');
  v.innerHTML = x.verlierer.length ? x.verlierer.slice(0, zahl).map((r, i) => zeile(r, i, 'v', x, max)).join('') : leer('v');
  const mehrGeht = x.gewinner.length > KURZ || x.verlierer.length > KURZ;
  const mb = $('akmehr');
  mb.parentElement.hidden = !mehrGeht;
  mb.textContent = S.mehr ? 'Weniger zeigen' : `Alle ${Math.max(x.gewinner.length, x.verlierer.length)} zeigen`;
  mb.setAttribute('aria-expanded', String(S.mehr));
  $('aknote').textContent = `Gewinner und Verlierer laut den Top/Flop-Listen von comdirect, Kurse ${x.whg === 'USD' ? 'in US-Dollar von der US-Börse' : 'in Euro'}. Die Balken zeigen, wie stark sich der Kurs bewegt hat.`;
  if (anim && bewegt()) for (const ol of [g, v]) ol.animate([{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}], {duration: 260, easing: 'ease-out'});
}
function alles() { kopf(); band(); listen(false); }
function kopf() {
  const el = $('akstand0');
  if (!el) return;
  if (!S.doc) { el.textContent = S.fehler || 'Kurse werden geladen …'; return; }
  const z = S.doc.indizes.map(stand).filter(Boolean).sort().pop();
  el.textContent = `${S.doc.indizes.length} Indizes${z ? '\u00a0· letzter Handelstag\u00a0' + datum(z) : ''}\u00a0· Quelle: comdirect`;
}
function zeigen() {
  bauen();
  alles();
  requestAnimationFrame(() => kanten(true));
}
const istDa = () => window.anlageZiel?.v === 'aktien';

/* ---------- Startseite ---------- */
function kachel() {
  const pz = S.doc?.band?.find(x => x.id === 'dax')?.pz, x = index('dax'), d = x && stand(x);
  window.anlageKachel('ak', x && ok(pz) && spz(pz).slice(0, -2), '%', 'DAX' + (d ? ' am ' + datum(d).replace(/\d{4}$/, '') : ''));
}

/* ---------- Für Startseite und Suche ---------- */
function zeige(p) {
  bauen();
  if (p?.ix && IXNAME[p.ix] && p.ix !== S.ix) { S.ix = p.ix; speichern(); const r = $('aki-' + p.ix); if (r) r.checked = true; }
  if (p?.k) {
    S.offen.add(p.k);
    const x = index(S.ix);
    const i = x ? Math.max(x.gewinner.findIndex(r => (r.isin || r.n) === p.k), x.verlierer.findIndex(r => (r.isin || r.n) === p.k)) : -1;
    if (i >= KURZ && !S.mehr) { S.mehr = true; speichern(); }
  }
  if (S.doc) alles();
  const hin = () => requestAnimationFrame(() => {
    const b = p?.k ? [...document.querySelectorAll('#ak-inhalt button.akk')].find(x => x.dataset.k === p.k) : null;
    if (b) { window.anlageRolle(b, {mitte: true}); b.focus({preventScroll: true}); }
  });
  if (istDa()) hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = p?.ix && p.ix !== 'dax' && !p.k ? 'aktien-' + p.ix : 'aktien'; }
}
// v: Suche auf der Seite „Vergleich“, dann nur einzelne Aktien; „aktien“ allein zeigt die mit der größten Bewegung
function suche(tok, _, v) {
  if (!S.doc || !tok.length) return [];
  if (v) tok = tok.filter(w => !/^aktien?$/.test(w));
  const T = [];
  const q = tok.join(' ');
  const allg = /^(aktie|top|mover|gewinner|verlierer|flop|boerse|borse|kurs)/.test(tok[0]);
  for (const [id, n, worte] of v ? [] : IX) {
    const x = index(id);
    if (!x) continue;
    const s = norm(`${n} ${worte} aktien top movers gewinner verlierer flop boerse index`);
    if (!tok.every(w => s.includes(w))) continue;
    const g = x.gewinner[0], v = x.verlierer[0];
    const nm = norm(n);
    T.push([allg ? 300 - IX.findIndex(y => y[0] === id) : (nm === q ? 600 : nm.startsWith(tok[0]) ? 450 : 260), {
      html: `<span class="logo mono lg-opt akico" aria-hidden="true">${AUF}</span><span class="ot"><span class="sr">Aktien: </span><b>${esc(n)}: Gewinner und Verlierer</b><small>${esc([g ? `Top ${g.n} ${spz(g.pz)}` : '', v ? `Flop ${v.n} ${spz(v.pz)}` : ''].filter(Boolean).join(' · '))}</small></span>`,
      go: () => zeige({ix: id})}]);
  }
  const gesehen = new Set();
  for (const [id, n] of IX) {
    const x = index(id);
    if (!x) continue;
    for (const [art, L] of [['Gewinner', x.gewinner], ['Verlierer', x.verlierer]]) {
      for (const r of L) {
        const k = r.isin || r.n;
        if (gesehen.has(k)) continue;
        const nm = norm(r.n);
        if (!tok.every(w => (nm + ' ' + norm(r.isin || '')).includes(w))) continue;
        gesehen.add(k);
        T.push([(nm.startsWith(tok[0] || '') ? 520 : 380) + Math.abs(r.pz), {
          html: `${D().firma?.({isin: r.isin, name: r.n}, 'lg-opt') || `<span class="logo mono lg-opt akico ${art === 'Gewinner' ? 'up' : 'down'}" aria-hidden="true">${art === 'Gewinner' ? AUF : AB}</span>`}<span class="ot"><span class="sr">Aktie: </span><b>${esc(r.n)}</b><small>${esc([`${art} im ${n}`, r.br].filter(Boolean).join(' · '))}</small></span><span class="ow ${klasse(r.pz)}">${esc(spz(r.pz))}<small>${esc(r.zeit ? 'am ' + datum(r.zeit).replace(/\d{4}$/, '') : 'Tag')}</small></span>`,
          p: r.isin ? {key: 'ak:' + r.isin, name: r.n} : null, go: () => zeige({ix: id, k})}]);
      }
    }
  }
  if (!T.length) return [];
  T.sort((a, b) => b[0] - a[0]);
  const items = T.slice(0, 4).map(x => x[1]);
  if (T.length > 4) items.push({mehr: true, html: 'Alle Top Movers ›', go: () => { location.hash = 'aktien'; }});
  return items;
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// Gibt es nur für Aktien, die gerade in den Listen stehen. undefined: lädt noch, null: steht nicht mehr darin
function vglFakten(isin) {
  const V = window.anlageVergleich, av = window.anlageSteuer.AKTIENVERLUST;
  const x = S.doc?.indizes.find(i => alleZeilen(i).some(r => r.isin === isin)), r = x && alleZeilen(x).find(z => z.isin === isin);
  if (!r) return S.da ? null : undefined;
  const usd = x.whg === 'USD', aus = !isin.startsWith('DE');
  return {
    name: r.n, kurz: V.kuerze(r.n, 60), art: V.kuerze(['Aktie', x.name, r.br].filter(Boolean).join(' · '), 70),
    logo: cls => D().firmaZeichen?.({isin, name: r.n}, cls) || `<span class="logo mono akico ${cls}" aria-hidden="true">${AUF}</span>`,
    zeig: () => zeige({ix: x.id, k: isin}),
    zahl: {v: spz(r.pz), t: r.zeit ? `am ${datum(r.zeit)} zum Vortag` : 'zum Vortag'},
    ertrag: null, warum: 'Für einzelne Aktien haben wir hier nur den Kurs des letzten Handelstags und keinen Rückblick über Jahre. Eine Zahl in Euro wäre geraten.',
    warn: [],
    fragen: {
      zusage: ['Nichts', 'Weder Kurs noch Dividende sind zugesagt. Ob es eine Dividende gibt und wie hoch sie ist, entscheidet sich jedes Jahr neu.'],
      sicher: ['Volles Kursrisiko', 'Eine einzelne Aktie kann stark fallen und bei einer Pleite des Unternehmens wertlos werden. Im Depot bleibt sie dein Eigentum, auch wenn die Bank pleitegeht.'],
      frei: ['Jeden Börsentag', 'Du kannst an jedem Handelstag an der Börse verkaufen, zum Kurs des Tages.'],
      kosten: ['Ordergebühr beim Kauf und beim Verkauf', `Laufende Kosten wie bei einem Fonds gibt es nicht. Ordergebühren und Depotkosten hängen von deiner Bank ab.${usd ? ' Kaufst du in US-Dollar, kommt meist noch der Umtausch dazu.' : ''}`],
      steuer: ['Abgeltungsteuer', `Kursgewinne und Dividenden sind Kapitalerträge.${aus ? ' Auf Dividenden aus dem Ausland kann dort zusätzlich Quellensteuer anfallen.' : ''} ${av.text}`, av.quelle],
    },
    daten: [['ISIN', isin], ['Kurs', kurs(r.kurs, x.whg)], ['Kurs vom', r.zeit ? `${datum(r.zeit)}, ${uhr(r.zeit)} Uhr` : ''], ['Index', x.name], ['Branche', r.br]].filter(z => z[1]).map(([k, v]) => [k, V.kuerze(v, 200)]),
  };
}
Object.assign(D(), {akSuche: suche, akZeige: zeige, akVgl: vglFakten});

/* ---------- Datenbank ---------- */
function aufbereiten(doc) {
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.indizes)) return null;
  const t = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
  const zeile = r => {
    if (!r || typeof r !== 'object' || !t(r.n, 80) || !ok(r.pz) || Math.abs(r.pz) > 1000 || !ok(r.kurs) || r.kurs <= 0) return null;
    return {n: t(r.n, 60), isin: typeof r.isin === 'string' && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(r.isin) ? r.isin : null, kurs: r.kurs, pz: r.pz,
      vol: t(r.vol, 20), br: t(r.br, 70), zeit: typeof r.zeit === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(r.zeit) ? r.zeit.slice(0, 16) : null};
  };
  const indizes = [];
  for (const x of doc.indizes) {
    if (!x || !IXNAME[x.id] || indizes.some(y => y.id === x.id)) continue;
    const gewinner = (Array.isArray(x.gewinner) ? x.gewinner : []).map(zeile).filter(r => r && r.pz > 0).slice(0, 10);
    const verlierer = (Array.isArray(x.verlierer) ? x.verlierer : []).map(zeile).filter(r => r && r.pz < 0).slice(0, 10);
    if (!gewinner.length && !verlierer.length) continue;
    indizes.push({id: x.id, name: IXNAME[x.id], whg: x.whg === 'USD' ? 'USD' : 'EUR', gewinner, verlierer});
  }
  if (!indizes.length) return null;
  indizes.sort((a, b) => IX.findIndex(y => y[0] === a.id) - IX.findIndex(y => y[0] === b.id));
  const band = (Array.isArray(doc.band) ? doc.band : []).filter(b => b && typeof b.id === 'string' && t(b.name, 30) && ok(b.wert) && b.wert > 0 && ok(b.pz) && Math.abs(b.pz) < 50)
    .map(b => ({id: b.id, name: t(b.name, 30), wert: b.wert, pz: b.pz}));
  return {indizes, band, stand: typeof doc.stand === 'string' ? doc.stand : null};
}
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Kurse können hier nicht geladen werden.'; kopf(); listen(false); return; }
  const timer = setTimeout(() => { if (!S.da && !S.doc) { S.fehler = 'Die Kurse antworten gerade nicht. Bitte später noch einmal öffnen.'; kopf(); listen(false); } }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Kurse können hier gerade nicht geladen werden.'; kopf(); listen(false); return; }
  db.doc('maerkte/movers').onSnapshot(snap => {
    const x = snap?.exists ? aufbereiten(snap.data()) : null;
    if (!snap?.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    if (x) { S.doc = x; S.fehler = ''; }
    else if (S.da) { S.doc = null; S.fehler = 'Gerade sind keine Kurse gespeichert.'; }
    if (S.gebaut) alles();
    kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'ak'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Kurse konnten nicht geladen werden.'; kopf(); listen(false); });
}
document.addEventListener('anlage-daten', e => { if (e.detail === 'fonds' && S.gebaut) etfZeile(); });
document.addEventListener('anlage-steuer', rechner);
addEventListener('ansicht', e => {
  if (e.detail?.v !== 'aktien') return;
  if (e.detail.ix && IXNAME[e.detail.ix] && e.detail.ix !== S.ix) { S.ix = e.detail.ix; speichern(); const r = $('aki-' + S.ix); if (r) r.checked = true; }
  zeigen();
});
if (istDa()) { if (window.anlageZiel.ix && IXNAME[window.anlageZiel.ix]) S.ix = window.anlageZiel.ix; zeigen(); }
verbinde();
})();
