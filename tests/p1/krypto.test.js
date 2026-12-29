// Kryptowährungen (#krypto): Kurse, Diagramm, Tabelle, Kaufwege, Rechner, Suche, Vergleich, Farben, alle Wege dorthin, fehlende Daten.
// Es geht nur um die Währungen selbst: Wertpapiere darauf (ETC, ETN, ETP) und Chainlink zeigt die Seite nicht, auch wenn sie noch in alten Daten stehen.
// Die Erwartungen kommen aus den Rohdaten und werden hier unabhängig vom Code der Seite nachgerechnet.
// NUR=kurse,chart,… führt einzelne Durchgänge aus.
const fs = require('fs');
const {seite, ok, ende, kaputt, faktenPruefen, SCHLIMM} = require('./hilfe');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const roh = n => fs.readFileSync(EXP + n + '.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const DOC = roh('krypto').find(x => x.id === 'liste').data, KURSE = Object.fromEntries(roh('krkurse').map(x => [x.id, x.data]));
const COINS = [['btc', 'Bitcoin'], ['eth', 'Ethereum'], ['sol', 'Solana'], ['xrp', 'XRP'], ['ada', 'Cardano'], ['ltc', 'Litecoin'],
  ['dot', 'Polkadot'], ['trx', 'Tron'], ['uni', 'Uniswap'], ['algo', 'Algorand']];
const NAME = Object.fromEntries(COINS), IDS = COINS.map(c => c[0]);
const PER = {m1: 1, m6: 6, y1: 12, y3: 36, y5: 60}, TAG = 864e5;
// Wörter, die es im Bereich nicht mehr gibt
const FREMD = /Wertpapier|\bET[CNPF]s?\b|Schuldverschreibung|Sondervermögen|Chainlink|\bFonds\b|[A-Z]{2}[A-Z0-9]{9}\d/;
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => JSON.stringify(x).slice(0, 1100);
const glatt = s => String(s ?? '').replace(/[\u00a0\s]+/g, ' ').trim();

/* ---------- So schreibt die Seite Zahlen ---------- */
const nf = (v, d) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d}).format(v);
const stellen = v => v >= 1 ? 2 : v >= .01 ? 4 : 6;
const kurs = (v, w = '€') => `${nf(v, stellen(v))} ${w}`;
const spz = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(Math.abs(v), d) + ' %';
const zahl = s => { const m = /([+−-]?)\s*([\d.]+(?:,\d+)?)/.exec(glatt(s)); return m ? (m[1] === '−' || m[1] === '-' ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN; };

const STAND = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'}).format(Date.parse(DOC.spotZeit)) + ' Uhr';

/* ---------- Kursreihe: Tageskurse der Währung, am Ende der Kurs von jetzt; Stichtag und Veränderung ---------- */
const HEUTE = Date.parse(new Date(DOC.spotZeit).toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'}) + 'T00:00:00Z');
const reihe = c => { const k = KURSE[c], t0 = Date.parse(k.t0 + 'T00:00:00Z'); return [...k.p.map(([d, v]) => [t0 + d * TAG, v]).filter(x => x[0] < HEUTE).sort((a, b) => a[0] - b[0]), [HEUTE, DOC.coins[c].eur]]; };
const stichtag = (t, n) => { const d = new Date(t), m = d.getUTCFullYear() * 12 + d.getUTCMonth() - n, j = Math.floor(m / 12), mo = m % 12; return Date.UTC(j, mo, Math.min(d.getUTCDate(), new Date(Date.UTC(j, mo + 1, 0)).getUTCDate())); };
function teil(c, per) {
  const P = reihe(c);
  if (per === 'max') return P;
  const z = stichtag(P[P.length - 1][0], PER[per]), i = P.findLastIndex(x => x[0] <= z);
  return i >= 0 && z - P[i][0] <= 15 * TAG ? P.slice(i) : null;
}
const wandel = T => (T[T.length - 1][1] / T[0][1] - 1) * 100;

/* ---------- Seite bedienen und lesen ---------- */
const waehle = async (p, c, ms = 260) => { await p.evaluate(c => document.querySelector(`label[for=krc-${c}]`).click(), c); await p.waitForTimeout(ms); };
const zeitraum = async (p, per, ms = 160) => { await p.evaluate(x => document.querySelector(`label[for=krp-${x}]`).click(), per); await p.waitForTimeout(ms); };
const geh = async (p, h, ms = 900) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
const lies = p => p.evaluate(() => {
  const t = i => { const e = document.getElementById(i); return e ? e.innerText.replace(/[\u00a0\s]+/g, ' ').trim() : '(fehlt)'; };
  return {titel: t('krk'), preis: t('krpreis'), einheit: t('kreinh'), sub: t('krsub'), klasse: document.querySelector('#krsub span')?.className || '', was: t('krwas'), quelle: t('krquelle'),
    note: t('krcnote'), noteKlasse: document.querySelector('#krcnote b')?.className || '', tausend: t('krtausend'), linie: !!document.querySelector('#krchart path.ln'), chart: document.getElementById('krchart')?.getAttribute('aria-label') || '', achse: [...document.querySelectorAll('#krchart text.ax')].map(e => e.textContent).filter(x => /€/.test(x)),
    wahl: document.querySelector('input[name=krcoin]:checked')?.value || '', per: document.querySelector('input[name=krper]:checked')?.value || '', zuPer: [...document.querySelectorAll('input[name=krper]')].filter(i => i.disabled).map(i => i.value),
    stats: [...document.querySelectorAll('#krstats .stat')].map(s => [s.querySelector('b').innerText, s.querySelector('span').innerText].map(x => x.replace(/[\u00a0\s]+/g, ' ').trim())),
    bereich: document.getElementById('v-krypto')?.dataset.krypto || '', stand: t('krstand'), alles: document.getElementById('v-krypto')?.innerText || '', auswahl: !!document.querySelector('.krcard select, #v-krypto [data-chart]')};
});
const zeilen = (p, liste) => p.evaluate(id => [...document.querySelectorAll(`#${id} > li.bsr`)].map(li => ({id: li.querySelector('.bsk').dataset.id, name: li.querySelector('.bsm b').innerText.trim(),
  sub: li.querySelector('.bsm small').innerText.replace(/\u00a0/g, ' ').trim(), logo: !!li.querySelector('.bsk > .logo'), werte: [...li.querySelectorAll('.bsz .fk')].map(f => [f.querySelector(':scope > span').innerText, f.querySelector(':scope > b').innerText].map(x => x.replace(/[\u00a0\s]+/g, ' ').trim()))})), liste);
const auf = async (p, liste, id) => {
  await p.evaluate(([l, id]) => { const b = document.querySelector(`#${l} button.bsk[data-id="${id}"]`); if (b.getAttribute('aria-expanded') !== 'true') b.click(); }, [liste, id]);
  await p.waitForTimeout(120);
  return p.evaluate(([l, id]) => { const li = document.querySelector(`#${l} button.bsk[data-id="${id}"]`).closest('li'), d = li.querySelector('.bsd'); return {offen: !d.hidden && li.querySelector('.bsk').getAttribute('aria-expanded') === 'true', text: d.innerText.replace(/[\u00a0\s]+/g, ' ').trim(),
    links: [...d.querySelectorAll('a[href]')].map(a => [a.innerText.trim(), a.href, a.rel, a.target]), knopf: !!d.querySelector('button[data-vgl]')}; }, [liste, id]);
};
// Verändert die Dokumente der Datenbank, bevor die Seite sie bekommt. wie: Text einer Funktion (Dokument, Kennung) → Dokument oder nichts (fehlt dann)
const verdreht = async (opts, liste, reihen = 'd => d') => {
  const s = await seite({...opts, warte: 300}, RUHIG);
  await s.ctx.addInitScript(([liste, reihen]) => {
    const L = eval(liste), K = eval(reihen), use0 = window.claude.use;
    window.claude.use = async n => {
      const x = await use0(n);
      if (n !== 'db' || !x) return x;
      return {...x, collection: c => {
        const q = x.collection(c);
        if (c !== 'krypto') return q;
        return {...q, onSnapshot: (cb, err) => q.onSnapshot(snap => cb({...snap, docs: snap.docs.map(d => ({...d, v: L(d.data(), d.id)})).filter(d => d.v !== undefined).map(d => ({...d, data: () => d.v}))}), err)};
      }, doc: pf => {
        const d = x.doc(pf);
        if (!pf.startsWith('krkurse/')) return d;
        return {...d, get: async () => { const r = await d.get(), v = K(r.data(), r.id); return {...r, exists: v !== undefined, data: () => v}; }};
      }};
    };
  }, [liste, reihen]);
  await s.page.reload();
  await s.page.waitForTimeout(2300);
  return s;
};

/* ---------- Farben messen ---------- */
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const hell = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
const kontrast = (a, b) => { const [x, y] = [hell(a), hell(b)].sort((m, n) => n - m); return Math.round((x + .05) / (y + .05) * 100) / 100; };
function lab([r, g, b]) {
  const [R, G, B] = [r, g, b].map(lin), c = Math.cbrt;
  const l = c(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = c(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = c(.0883024619 * R + .2817188376 * G + .6299787005 * B);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
const lch = f => { const [, a, b] = lab(f); return {C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360}; };
const abstand = (a, b) => { const [x, y] = [lab(a), lab(b)]; return Math.hypot(...x.map((v, i) => v - y[i])) * 100; };
// Bitcoin orange, Ethereum blauviolett, Solana violett (nicht grün, das heißt hier „gestiegen“), Tron rot, Uniswap pink, XRP und Algorand fast grau
const PASST = {btc: x => x.C > .08 && x.H > 40 && x.H < 80, eth: x => x.C > .05 && x.H > 260 && x.H < 290, sol: x => x.C > .08 && x.H > 285 && x.H < 325, trx: x => x.C > .08 && (x.H > 10 && x.H < 35), uni: x => x.C > .08 && (x.H > 345 || x.H < 12), xrp: x => x.C < .04, algo: x => x.C < .02};
const farben = p => p.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  const f = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const q = (s, e) => { const x = document.querySelector(s); return x ? f(getComputedStyle(x)[e]) : null; };
  const cs = getComputedStyle(document.getElementById('krpreis')), satz = [...document.querySelectorAll('#hg .hg-satz')];
  return {kurs: f(cs.color), linie: q('#krchart path.ln', 'stroke'), ergebnis: q('#krerg .krerg2', 'color'), karte: q('.krcard', 'backgroundColor'),
    verlauf: (cs.backgroundImage.match(/(?:rgba?|color|oklab|oklch)\([^)]*\)/g) || []).map(f), satz: satz.map(s => s.dataset.krypto), stimmung: satz.length ? getComputedStyle(satz[satz.length - 1].querySelector('.hg-farbe')).backgroundImage : '',
    wahl: document.querySelector('input[name=krcoin]:checked')?.value};
});
const gleich = (a, b) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= 1);

const LAEUFE = {
  async kurse() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const wahl = await p.evaluate(() => [...document.querySelectorAll('.krwahl input[type=radio]')].map(i => { const l = document.querySelector(`label[for="${i.id}"]`); return [i.value, l.innerText.trim(), !!l.querySelector('.logo svg')]; }));
    ok('zehn_waehrungen', wahl.map(w => w[0]).join() === IDS.join() && wahl.every((w, i) => w[1] === COINS[i][1] && w[2]), kurz(wahl));
    const fehl = [], was = new Set();
    for (const [c, name] of COINS) {
      await waehle(p, c);
      const x = await lies(p), d = DOC.coins[c], nein = (w, y) => fehl.push(`${c} ${w}: ${kurz(y)}`);
      if (x.wahl !== c || x.bereich !== c) nein('wahl', [x.wahl, x.bereich]);
      if (x.titel !== name + '-Kurs') nein('titel', x.titel);
      if (x.preis !== kurs(d.eur)) nein('preis', [x.preis, kurs(d.eur)]);
      if (!/^für 1 \S/.test(x.einheit)) nein('einheit', x.einheit);
      if (!x.sub.includes(`${d.diffPz > 0 ? '▲' : '▼'} ${nf(Math.abs(d.diffPz), 2)} % zum Vortag (in US-Dollar)`) || x.klasse !== (d.diffPz > 0 ? 'up' : 'down')) nein('vortag', [x.sub, x.klasse]);
      // beim Kurs steht nur der Stand; woran gemessen wird, ist kein Thema mehr: Alles gilt für die Währung selbst
      if (x.quelle !== 'Stand ' + STAND) nein('stand', x.quelle);
      if (/gemessen/i.test(x.alles) || x.auswahl) nein('gemessen an', /.{60}gemessen.{60}/i.exec(x.alles)?.[0]);
      if (x.was.length < 40 || x.was.length > 200) nein('was', x.was);
      if (SCHLIMM.test(x.alles)) nein('text', SCHLIMM.exec(x.alles)?.[0] + x.alles.slice(0, 200));
      if (FREMD.test(x.alles)) nein('Fonds und Wertpapiere', new RegExp('.{0,60}(?:' + FREMD.source + ').{0,60}').exec(x.alles)?.[0]);
      was.add(x.was);
    }
    ok('kurs_je_waehrung', !fehl.length, fehl.join(' | ').slice(0, 1200));
    ok('beschreibung_je_waehrung', was.size === 10, [...was].join(' | ').slice(0, 400));
    const w = await p.evaluate(() => { const e = document.querySelector('#v-krypto .krwarn'), k = document.querySelector('.krcard'); return e && {t: e.innerText, oben: e.getBoundingClientRect().bottom <= k.getBoundingClientRect().top + 1, h: e.getBoundingClientRect().height}; });
    ok('warnung_steht_oben', !!w && /wertlos/.test(w.t) && /Einlagensicherung/.test(w.t) && w.oben && w.h > 20, kurz(w));
    const st = (await lies(p)).stand;
    ok('stand', /^10 Kryptowährungen ·/.test(st) && st.includes(STAND), st);
    const kopf = await p.evaluate(() => document.querySelector('#v-krypto .lead').innerText);
    ok('kopf_nur_waehrungen', /Bitcoin, Ethereum und acht weiteren/.test(kopf) && !FREMD.test(kopf), kopf);
    // Kurs, Stand, darunter gleich die Grafik mit den Zeiträumen
    const lage = await p.evaluate(() => ['krpreis', 'krquelle', 'krchart', 'krcnote'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().top)));
    ok('kurs_stand_grafik', lage.every((y, i) => !i || y > lage[i - 1]) && lage[2] - lage[1] < 160, lage.join());
    await s.zu('kurse');
  },

  // Der Chart zeigt den Kurs der Währung in Euro bis zu dem Kurs, der darüber steht. Linie, Prozentzahl, Tabelle und Kennzahlen meinen dieselben Tage
  async chart() {
    const s = await seite({hash: '#bitcoin', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const fehl = [], geld = [], tipp = [];
    let n = 0;
    for (const c of IDS) {
      await waehle(p, c);
      const d = DOC.coins[c];
      for (const per of [...Object.keys(PER), 'max']) {
        const T = teil(c, per);
        if (!T) { fehl.push(`${c} ${per} ohne Kurse`); continue; }
        await zeitraum(p, per);
        const x = await lies(p), v = wandel(T);
        n++;
        if (per !== 'max' && Math.abs(v - d.perf[per]) > .011) fehl.push(`${c} ${per} Rohdaten ${v} ${d.perf[per]}`);
        if (x.per !== per || !x.linie || !x.note.includes(spz(v)) || x.noteKlasse !== (v > 0 ? 'up' : 'down') || !x.chart.startsWith(NAME[c] + '-Kurs ') || !x.chart.includes(spz(v, 1).replace(' ', '\u00a0'))) fehl.push(`${c} ${per} ${spz(v)}: ${kurz([x.per, x.linie, x.note, x.noteKlasse, x.chart])}`);
        // die Achse zählt in Euro, vom tiefsten bis zum höchsten Kurs
        const A = x.achse.map(zahl), W = T.map(q => q[1]), lo = Math.min(...W), hi = Math.max(...W), rand = (hi - lo) * .09;
        if (A.length < 2 || new Set(x.achse).size !== A.length || !A.every(a => a >= lo - rand && a <= hi + rand)) fehl.push(`${c} ${per} Achse ${lo}–${hi}: ${x.achse.join(' ')}`);
        // „Aus 1.000 € wären … geworden“, mit dem tiefsten Stand dazwischen
        const heute = 1000 * T[T.length - 1][1] / T[0][1], tief = 1000 * lo / T[0][1];
        if (!x.tausend.includes('1.000 €') || !x.tausend.includes(nf(heute, 0) + ' €')) geld.push(`${c} ${per} ${heute.toFixed(0)}: ${x.tausend}`);
        if (tief < Math.min(1000, heute) * .97 && !x.tausend.includes(nf(tief, 0) + ' €')) geld.push(`${c} ${per} tief ${tief.toFixed(0)}: ${x.tausend}`);
      }
      // am rechten Rand steht derselbe Kurs wie oben
      await p.focus('#krchart');
      const t = await p.evaluate(() => { const e = document.querySelector('#krchart .tip'), r = e.innerText.replace(/[\u00a0\s]+/g, ' '); document.activeElement.blur(); return r; });
      if (!t.includes(kurs(d.eur)) || !t.includes(String(new Date(HEUTE).getUTCDate()) + '. Dez. 2026')) tipp.push(`${c} ${t}`);
    }
    ok('veraenderung_stimmt', n === 60 && !fehl.length, `${n} · ${fehl.join(' | ')}`.slice(0, 1200));
    ok('tausend_euro', !geld.length, geld.join(' | ').slice(0, 900));
    ok('chart_endet_beim_kurs', !tipp.length, tipp.join(' | ').slice(0, 900));
    const x = await lies(p);
    ok('umrechnung_steht_unter_dem_chart', /US-Dollar/.test(x.note) && /EZB vom 22\.12\.2026 \(1 € = 1,0690 US-\$\)/.test(x.note), x.note);
    await s.zu('chart');
    // Eine Währung mit kurzem Verlauf: Was es noch nicht gibt, lässt sich nicht wählen; der gewünschte Zeitraum gilt danach wieder
    const j = await verdreht({hash: '#bitcoin', w: 1280, h: 900}, 'd => { for (const k of ["y1", "y3", "y5"]) delete d.coins.dot.perf[k]; return d; }', `(d, id) => id === 'dot' ? {...d, p: d.p.slice(-300)} : d`), q = j.page;
    await zeitraum(q, 'y5');
    const a = await lies(q);
    await waehle(q, 'dot');
    const b = await lies(q);
    await waehle(q, 'btc');
    const e = await lies(q);
    ok('zeitraum_ohne_kurse', a.per === 'y5' && !a.zuPer.length && b.zuPer.join() === 'y1,y3,y5' && b.per === 'max' && b.linie && /Seit Beginn/.test(b.note) && e.per === 'y5', kurz([a.per, a.zuPer, b.zuPer, b.per, b.note, e.per]));
    await j.zu('kurzer_verlauf');
  },

  async kennzahlen() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const fehl = [];
    for (const c of IDS) {
      await waehle(p, c);
      const x = await lies(p), r = DOC.coins[c], soll = [];
      if (r.perf.y1 !== undefined) soll.push([spz(r.perf.y1, 1), 'in einem Jahr']);
      if (r.perf.y3 !== undefined) soll.push([spz(r.perf.y3, 1), 'in 3 Jahren']);
      if (r.perf.y5 !== undefined) soll.push([spz(r.perf.y5, 1), 'in 5 Jahren']);
      soll.push([`−${nf(Math.abs(r.dd), 1)} %`, `größter Rückgang seit ${r.ab.slice(0, 4)}`]);
      if (JSON.stringify(x.stats) !== JSON.stringify(soll)) fehl.push(c + ' ' + kurz([x.stats, soll]));
    }
    ok('kennzahlen', !fehl.length, fehl.join(' | ').slice(0, 900));
    await waehle(p, 'btc');
    const reihen = [];
    for (const w of [1280, 820, 600]) {
      await p.setViewportSize({width: w, height: 900}); await p.waitForTimeout(500);
      reihen.push(await p.evaluate(() => { const L = [...document.querySelectorAll('#krstats .stat')].map(x => x.getBoundingClientRect()), k = document.querySelector('.krcard').getBoundingClientRect(); return [L.length, new Set(L.map(r => Math.round(r.top))).size, L.every(r => r.left >= k.left && r.right <= k.right)].join(); }));
    }
    ok('kennzahlen_in_einer_reihe', reihen.every(x => x === '4,1,true'), reihen.join(' | '));
    await s.zu('kennzahlen');
  },

  async tabelle() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const t = await p.evaluate(() => { const x = document.getElementById('krtab'); return x && {kopf: [...x.tHead.rows[0].cells].map(c => c.innerText.trim()), z: [...x.tBodies[0].rows].map(r => [r.dataset.coin, ...[...r.cells].map(c => c.innerText.replace(/[\u00a0\s]+/g, ' ').trim()), !!r.querySelector('.logo svg'), [...r.cells].slice(2).map(c => c.className.match(/up|down/)?.[0] || '').join()])}; });
    ok('tabelle_kopf', t?.kopf.join('|') === 'Währung|Kurs|1 Tag|1 Monat|1 Jahr', kurz(t?.kopf));
    const fehl = COINS.map(([c, name], i) => {
      const d = DOC.coins[c], soll = [c, `${name} ${c.toUpperCase()}`, kurs(d.eur), spz(d.diffPz), spz(d.perf.m1), spz(d.perf.y1), true, [d.diffPz, d.perf.m1, d.perf.y1].map(v => v > 0 ? 'up' : 'down').join()];
      return JSON.stringify(t?.z[i]) === JSON.stringify(soll) ? null : kurz([t?.z[i], soll]);
    }).filter(Boolean);
    ok('tabelle_werte', t?.z.length === 10 && !fehl.length, fehl.join(' | ').slice(0, 900));
    await p.click('#krtab tr[data-coin=xrp] button'); await p.waitForTimeout(500);
    const x = await p.evaluate(() => ({w: document.querySelector('input[name=krcoin]:checked').value, k: document.querySelector('.krcard').getBoundingClientRect().top, titel: document.getElementById('krk').innerText, h2: document.getElementById('krkh').innerText,
      an: [...document.querySelectorAll('#krtab button[aria-pressed=true]')].map(b => b.closest('tr').dataset.coin)}));
    ok('tabelle_waehlt', x.w === 'xrp' && x.titel === 'XRP-Kurs' && x.h2 === 'So kaufst du XRP' && x.k > -20 && x.k < 400 && x.an.join() === 'xrp', kurz(x));
    await s.zu('tabelle');
  },

  async kaufen() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const BANK = {vr: ['btc', 'eth', 'ltc', 'ada'], spk: ['btc', 'eth', 'sol', 'xrp']}, falsch = [];
    for (const [c, name] of COINS) {
      await waehle(p, c);
      const b = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#krbank li[data-bank]')].map(l => [l.dataset.bank, [l.querySelector('.embd').className, l.querySelector('.embd').innerText.trim(), l.innerText, !!l.querySelector('.logo :is(img,i)'), l.querySelectorAll('a[href^="https://"]').length]])));
      for (const k of ['vr', 'spk']) {
        const da = BANK[k].includes(c), x = b[k];
        if (!x || x[1] !== `${name} ${da ? 'dabei' : 'nicht dabei'}` || /frei/.test(x[0]) !== da || !x[3] || x[4] < 1) falsch.push(`${c} ${k} ${kurz(x)}`);
      }
    }
    ok('hausbanken', !falsch.length, falsch.join(' | ').slice(0, 900));
    // zwei Wege, die Währung selbst zu kaufen, sonst nichts
    const wege = await p.evaluate(() => ({h: [...document.querySelectorAll('section[aria-labelledby=krkh] .emteil')].map(e => e.innerText), listen: ['krwp', 'krkorb', 'krwweg'].filter(i => document.getElementById(i)), t: document.querySelector('section[aria-labelledby=krkh]').innerText}));
    ok('kaufwege', wege.h.join('|') === 'Bei deiner Hausbank|Bei einer Börse oder App' && !wege.listen.length && !FREMD.test(wege.t), kurz(wege));
    const bank = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#krbank li[data-bank]')].map(l => [l.dataset.bank, l.innerText.replace(/[\u00a0\s]+/g, ' ')])));
    ok('hausbanken_text', /meinKrypto/.test(bank.vr) && /VR Banking App/.test(bank.vr) && /Jede Bank entscheidet selbst/.test(bank.vr) && /0,99 €/.test(bank.spk) && /Jede Sparkasse entscheidet selbst/.test(bank.spk), kurz(bank));
    // Börsen und Apps: nach Kosten für 500 €, mit Quelle und Datum, nirgends erfundene Angaben
    await waehle(p, 'btc');
    const B = await zeilen(p, 'krboersen'), A = [...DOC.anbieter.liste].sort((x, y) => x.kosten500 - y.kosten500);
    const bf = B.map((z, i) => { const a = A[i], w = Object.fromEntries(z.werte); return z.id === a.id && z.name === a.name && z.logo && w['Kosten für 500 €'] === nf(a.kosten500, 2) + ' €' && w['Gebühr je Kauf'] === (a.gebuehrEur ? `${nf(a.gebuehrEur, 2).replace(',00', '')} €` : `${nf(a.gebuehrPz, 2)} %`) && w['Währungen'] === (a.coins.endsWith('+') ? 'über ' + a.coins.slice(0, -1) : a.coins) && w['Sparplan'] === (a.sparplan ? 'ja' : 'nein') ? null : kurz([z, a]); }).filter(Boolean);
    ok('boersen', B.length === 12 && !bf.length, bf.join(' | ').slice(0, 900));
    const q = await p.evaluate(() => { const n = document.getElementById('krbnote'); return n && {t: n.innerText.replace(/[\u00a0\s]+/g, ' '), a: n.querySelector('a')?.href}; });
    ok('boersen_quelle', q?.a === 'https://www.finanzfluss.de/vergleich/krypto-boersen/' && /12\.11\.2026/.test(q.t) && /Kursaufschlag/.test(q.t), kurz(q));
    // nur diese einzeln geprüften Gebührenseiten: Bei Krypto gibt es viele gefälschte Adressen
    const GEPRUEFT = {finst: 'help.finst.com/de/category/gebuhren-1rr0r6n/', 'bitpanda-fusion': 'www.bitpanda.com/en/fusion', bitvavo: 'bitvavo.com/en/fees', 'kraken-pro': 'www.kraken.com/pro/fees',
      bsdex: 'support.bsdex.de/hc/de/articles/26263557412765-Wie-hoch-sind-die-Entgelte-bei-der-BSDEX', flatex: 'www.flatex.de/produkte-handel/produkte/krypto/', 'trade-republic': 'traderepublic.com/de-de/crypto',
      'coinbase-advanced': 'help.coinbase.com/en/coinbase/trading-and-funding/pricing-and-fees/fees', coinbase: 'help.coinbase.com/en/coinbase/trading-and-funding/pricing-and-fees/fees',
      bison: 'support.bisonapp.com/hc/de/sections/32281149492765-Geb%C3%BChren-Spreads', bitpanda: 'cdn.bitpanda.com/terms-and-conditions/cost-transparency-crypto-bitpanda-de-latest.pdf', revolut: 'www.revolut.com/de-DE/legal/crypto-exchange-fees/'};
    const det = [];
    for (const a of A) {
      const d = await auf(p, 'krboersen', a.id), l = d.links[0];
      if (!d.offen || !d.text.includes(a.firma) || !d.text.includes(a.lizenz) || d.links.length !== 1 || l[1] !== 'https://' + GEPRUEFT[a.id] || !/noopener/.test(l[2]) || l[3] !== '_blank' || SCHLIMM.test(d.text)) det.push(a.id + ' ' + kurz(d));
      if (a.auszahlung === false ? !/nicht möglich/.test(d.text) : a.auszahlungBtc === 0 ? !/kostenlos/.test(d.text) : !d.text.includes(nf(a.auszahlungBtc, 2) + ' €')) det.push(a.id + ' Auszahlung ' + d.text);
    }
    ok('boersen_details', !det.length, det.join(' | ').slice(0, 900));
    ok('logos_heil', !(await kaputt(p, '#v-krypto')).length, kurz(await kaputt(p, '#v-krypto')));
    await s.zu('kaufen');
  },

  // Rechner: Währung, Betrag, Rendite, Dauer und Börse; Kosten beim Kauf und beim Verkauf, Steuer nach § 23 EStG
  async rechner() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const L = [...DOC.anbieter.liste].sort((x, y) => x.kosten500 - y.kosten500), billig = L[0], teuer = L[L.length - 1], mitte = L.find(a => a.gebuehrEur && a !== billig && a !== teuer), T = {m6: .5, j1: 1 + 1 / 365, j3: 3};
    const kosten = (a, x) => { const fix = a.gebuehrEur || 0; return Math.min(x, fix + x * (a.kosten500 - fix) / 500); };
    const soll = (a, A, g, t, est) => { const auf = kosten(a, A), wert = (A - auf) * (1 + g / 100), ab = kosten(a, wert), raus = wert - ab, gewinn = raus - A, steuer = t > 1 || gewinn < 1000 ? 0 : Math.round(gewinn * est) / 100; return {netto: raus - steuer, gewinn, kosten: auf + ab, steuer}; };
    const glattE = t => t.replace(/[\u00a0\s]+/g, ' ').trim();
    const lesen = async () => { const x = await p.evaluate(() => ({kopf: document.querySelector('#krerg .krerg1')?.innerText || '', zahl: document.querySelector('#krerg .krerg2')?.innerText || '', unten: document.querySelector('#krerg .krerg3')?.innerText || '', fazit: document.getElementById('krfazit').innerText, aus: document.getElementById('kraus').hidden,
      steuer: document.getElementById('stx-kr').innerText, stZu: document.getElementById('stx-kr').hidden, note: document.getElementById('krrnote').innerText, bereich: document.querySelector('section[aria-labelledby=krrh]').innerText})); return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? glattE(v) : v])); };
    const setze = async (A, g, d, a) => { await p.fill('#krbetrag', String(A)); await p.evaluate(([g, d, a]) => { const r = document.getElementById('krrendite'); r.value = g; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); document.querySelector(`label[for=krd-${d}]`).click(); const b = document.getElementById('krboerse'); b.value = a; b.dispatchEvent(new Event('change', {bubbles: true})); }, [g, d, a]); await p.waitForTimeout(220); };
    const wahl = await p.evaluate(() => ({w: [...document.getElementById('krwaehrung').options].map(o => [o.value, o.text]), b: [...document.getElementById('krboerse').options].map(o => [o.value, o.text.replace(/[\u00a0\s]+/g, ' ')]), da: [document.getElementById('krwaehrung').value, document.getElementById('krboerse').value], namen: ['krwaehrung', 'krbetrag', 'krrendite', 'krboerse'].map(i => document.querySelector(`label[for=${i}]`)?.innerText || '')}));
    ok('rechner_felder', kurz(wahl.w) === kurz(COINS) && wahl.namen.join('|') === 'Währung|Betrag|Rendite bis zum Verkauf|Gekauft bei', kurz(wahl));
    ok('rechner_boersen', wahl.b.map(b => b[0]).join() === L.map(a => a.id).join() && wahl.b.every(([, t], i) => t === `${L[i].name}, ${nf(L[i].kosten500, 2)} € je 500 €`) && wahl.da.join() === `btc,${billig.id}`, kurz(wahl.b));
    const fehl = [];
    let n = 0;
    for (const an of [false, true]) {
      await p.evaluate(an => { window.anlageSteuer.setzen({kirche: false, frei: 1000, est: 35}); if (an) document.getElementById('stx-kr-k').click(); }, an);
      for (const [A, g, d, c, a] of [[10000, 50, 'j1', 'btc', billig], [10000, 50, 'm6', 'btc', teuer], [10000, -50, 'j3', 'btc', mitte], [1000, 105, 'j3', 'eth', billig], [500, 0, 'm6', 'sol', teuer], [25000, 300, 'm6', 'algo', mitte], [1000, -100, 'j1', 'xrp', billig]]) {
        await waehle(p, c, 120); await setze(A, g, d, a.id);
        const x = await lesen(), y = soll(a, A, g, T[d], an ? 35 : 0), betrag = v => Math.abs(v) < 100 ? nf(v, 2) : nf(v, 0), nein = (w, z) => fehl.push(`${an ? 'nach' : 'vor'} ${A} ${g} ${d} ${c} ${a.id} ${w}: ${kurz(z)}`);
        n++;
        if (x.kopf !== `Aus ${nf(A, 0)} € in ${NAME[c]} werden` || x.zahl !== `${nf(y.netto, 0)} €`) nein('Ergebnis', [x.kopf, x.zahl, y]);
        const teile = [Math.abs(y.gewinn) < .005 ? 'kein Gewinn' : `${betrag(Math.abs(y.gewinn))} € ${y.gewinn > 0 ? 'Gewinn' : 'Verlust'}`, `${betrag(y.kosten)} € Kosten`, ...(!an ? [] : [y.steuer > 0 ? `${betrag(y.steuer)} € Steuer` : y.gewinn > 0 ? 'steuerfrei' : 'keine Steuer'])];
        if (x.unten !== teile.join(' · ')) nein('Zeile', [x.unten, teile]);
        // im Vergleich zur günstigsten Börse, bei ihr zur teuersten
        const b = a === billig ? teuer : billig, u = Math.abs(soll(b, A, g, T[d], an ? 35 : 0).netto - y.netto);
        if (u < 1 ? !/kaum einen Unterschied/.test(x.fazit) : x.fazit !== `Bei ${b.name}, der ${b === teuer ? 'teuersten' : 'günstigsten'} Börse hier, wären es ${betrag(u)} € ${b === teuer ? 'weniger' : 'mehr'}.`) nein('Vergleich', [x.fazit, u]);
        if (an !== x.aus) nein('Hinweis zum Steuerrechner', x.aus);
        if (SCHLIMM.test(kurz(x)) || FREMD.test(x.bereich)) nein('Text', x.bereich);
      }
    }
    ok('rechner_stimmt', n === 14 && !fehl.length, fehl.join(' | ').slice(0, 1300));
    // nach mehr als einem Jahr steuerfrei, vorher nicht; ein Verlust zählt dann auch nicht
    const erklaert = async (A, g, d) => { await waehle(p, 'btc', 120); await setze(A, g, d, billig.id); return lesen(); };
    const a = await erklaert(10000, 50, 'j1'), b = await erklaert(10000, 50, 'm6'), v = await erklaert(10000, -50, 'j3');
    ok('steuer_direkt', !a.stZu && /steuerfrei/i.test(a.steuer) && /§ 23 EStG/.test(a.steuer) && /Einkommensteuer 35 %/.test(b.steuer), kurz([a.steuer, b.steuer]));
    ok('verlust_zaehlt_nicht', !/Steuerfrei/.test(v.steuer) && /Verlust/.test(v.steuer) && /zählt/.test(v.steuer) && !/späteren Gewinnen verrechnen/.test(v.steuer), kurz(v.steuer));
    const h = await p.evaluate(() => document.getElementById('krhist').innerText.replace(/[\u00a0\s]+/g, ' '));
    ok('rechner_rueckblick', h.includes(`im letzten Jahr ${spz(DOC.coins.btc.perf.y1, 0)}`) && h.includes(`in den letzten 3 Jahren zusammen ${spz(DOC.coins.btc.perf.y3, 0)}`), h);
    ok('rechner_hinweise', /Kursaufschlag/.test(a.note) && /Volksbanken/.test(a.note) && /Sparkassen/.test(a.note), a.note);
    // Währung im Rechner: gilt für die ganze Seite, und der Rechner bleibt dabei an seinem Platz
    await p.evaluate(() => document.getElementById('krwaehrung').scrollIntoView({block: 'center', behavior: 'instant'})); await p.waitForTimeout(200);
    const oben = () => p.evaluate(() => Math.round(document.getElementById('krwaehrung').getBoundingClientRect().top)), y0 = await oben(), sprung = [];
    for (const c of ['eth', 'algo', 'xrp', 'btc', 'sol']) { await p.selectOption('#krwaehrung', c); await p.waitForTimeout(350); const x = await lies(p), y = await oben(); if (x.wahl !== c || x.bereich !== c || x.titel !== NAME[c] + '-Kurs' || !(await lesen()).kopf.includes(' in ' + NAME[c] + ' ') || Math.abs(y - y0) > 2) sprung.push(`${c} ${x.wahl} ${x.titel} ${y0}→${y}`); }
    ok('rechner_waehrung', !sprung.length, sprung.join(' | '));
    await waehle(p, 'ada');
    ok('rechner_folgt_oben', await p.evaluate(() => document.getElementById('krwaehrung').value) === 'ada', '');
    // Eingaben bleiben gespeichert
    await setze(2500, 135, 'm6', mitte.id);
    await p.reload(); await p.waitForTimeout(2200);
    const m = await p.evaluate(() => ['krwaehrung', 'krbetrag', 'krrendite', 'krboerse'].map(i => document.getElementById(i).value).concat(document.querySelector('input[name=krdauer]:checked').value, document.getElementById('krrendite-w').innerText.replace(/\u00a0/g, ' ')).join());
    ok('rechner_gemerkt', m === `ada,2.500,135,${mitte.id},m6,+135 %`, m);
    await s.zu('rechner');
  },

  // Regler für die Rendite: von −100 % bis +300 % in kleinen Schritten, mit Maus, Finger und Tastatur; der Wert steht daneben
  async regler() {
    for (const [w, tipp] of [[1280, false], [390, true], [320, false]]) {
      const s = await seite({hash: '#krypto', w, h: 800, warte: 2200}, RUHIG), p = s.page, fehl = [];
      const lage = () => p.evaluate(() => { const r = document.getElementById('krrendite'), k = r.getBoundingClientRect(), o = document.getElementById('krrendite-w'), c = r.closest('.ctl').getBoundingClientRect(), S = getComputedStyle(r);
        return {typ: r.type, min: r.min, max: r.max, step: r.step, v: +r.value, wort: r.getAttribute('aria-valuetext')?.replace(/\u00a0/g, ' '), wert: o?.innerText.replace(/\u00a0/g, ' '), gross: parseFloat(getComputedStyle(o).fontSize), x: k.left, y: k.top + k.height / 2, b: k.width, h: k.height, drin: k.left >= c.left - 1 && k.right <= c.right + 1, seite: r.dataset.r || '', a: S.getPropertyValue('--a').trim(), bis: S.getPropertyValue('--b').trim(), quer: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          marken: [...r.closest('.ctl').querySelectorAll('.rglm span')].filter(e => e.offsetWidth).map(e => { const q = e.getBoundingClientRect(); return [e.innerText.replace(/\u00a0/g, ' '), Math.round(q.left + q.width / 2 - k.left), q.left >= c.left - 1 && q.right <= c.right + 1, Math.round(q.left), Math.round(q.right)]; }), erg: document.querySelector('#krerg .krerg2')?.innerText.replace(/\u00a0/g, ' ')}; });
      await p.evaluate(() => document.getElementById('krrendite')?.scrollIntoView({block: 'center', behavior: 'instant'})); await p.waitForTimeout(200);
      const x0 = await lage();
      if (x0.typ !== 'range' || x0.min !== '-100' || x0.max !== '300' || !(+x0.step <= 5) || x0.v !== 0 || x0.wert !== '0 %' || x0.wort !== '0 %' || x0.gross < 20 || x0.h < 44 || !x0.drin || x0.quer > 0) fehl.push('Anfang ' + kurz(x0));
      if (x0.marken.map(m => m[0]).join() !== (w < 360 ? '−100 %,0 %,+100 %,+300 %' : '−100 %,0 %,+100 %,+200 %,+300 %') || !x0.marken.every((m, i, M) => m[2] && (!i || m[3] >= M[i - 1][4] + 4))) fehl.push('Marken ' + kurz(x0.marken));
      // die Marke steht dort, wo der Knopf bei diesem Wert steht (Knopf 28 breit)
      for (const [t, v] of [['0 %', 0], ['+100 %', 100], ...(w < 360 ? [] : [['+200 %', 200]])]) { const m = x0.marken.find(m => m[0] === t); if (!m || Math.abs(m[1] - (14 + (x0.b - 28) * (v + 100) / 400)) > 3) fehl.push(`Marke ${t} ${m?.[1]}`); }
      // ziehen: Der Wert folgt sofort, das Ergebnis auch
      const stelle = v => x0.x + 14 + (x0.b - 28) * (v + 100) / 400;
      if (tipp) { await p.mouse.click(stelle(200), x0.y); }
      else { await p.mouse.move(stelle(0), x0.y); await p.mouse.down(); await p.mouse.move(stelle(120), x0.y, {steps: 6}); await p.mouse.move(stelle(200), x0.y, {steps: 6}); await p.mouse.up(); }
      await p.waitForTimeout(260);
      const x1 = await lage();
      if (Math.abs(x1.v - 200) > 5 || x1.wert !== `+${x1.v} %` || x1.wort !== x1.wert || x1.seite !== 'plus' || x1.erg === x0.erg || !(zahl(x1.erg) > 2800)) fehl.push('Ziehen ' + kurz(x1));
      // Tastatur: ein Schritt, dann ganz nach links: alles weg
      await p.focus('#krrendite'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
      const x2 = await lage();
      if (x2.v !== x1.v + +x0.step || x2.wert !== `+${x2.v} %`) fehl.push('Pfeil ' + kurz([x1.v, x2.v, x2.wert]));
      await p.keyboard.press('Home'); await p.waitForTimeout(200);
      const x3 = await lage();
      if (x3.v !== -100 || x3.wert !== '−100 %' || x3.seite !== 'minus' || x3.erg !== '0 €') fehl.push('Anschlag ' + kurz(x3));
      ok('regler_' + w, !fehl.length, fehl.join(' | ').slice(0, 1200));
      // Gewinn grün, Verlust rot, gefärbt ab der Null
      if (w === 1280) {
        const f = {};
        for (const v of [100, -50]) f[v] = await p.evaluate(v => { const r = document.getElementById('krrendite'); r.value = v; r.dispatchEvent(new Event('input', {bubbles: true})); const S = getComputedStyle(r); const c = document.createElement('i'); c.style.color = 'var(--up)'; document.querySelector('#v-krypto').append(c); const auf = getComputedStyle(c).color; c.style.color = 'var(--down)'; const ab = getComputedStyle(c).color; c.remove(); return {a: S.getPropertyValue('--a').trim(), b: S.getPropertyValue('--b').trim(), wert: getComputedStyle(document.getElementById('krrendite-w')).color, auf, ab}; }, v);
        ok('regler_farbe', f[100].a === '0.25' && f[100].b === '0.5' && f[100].wert === f[100].auf && f[-50].a === '0.125' && f[-50].b === '0.25' && f[-50].wert === f[-50].ab && f[100].auf !== f[100].ab, kurz(f));
      }
      await s.zu('regler_' + w);
    }
  },

  async wissen() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const x = await p.evaluate(() => ({k: [...document.querySelectorAll('#krwis li')].map(l => l.innerText.replace(/[\u00a0\s]+/g, ' ')), q: [...document.querySelectorAll('#krq a[href]')].map(a => [a.href, a.rel, a.innerText])}));
    const t = x.k.join(' | ');
    ok('wissen', [/wertlos/, /Einlagensicherung/, /keine Zinsen/i, /mehr als einem Jahr/, /1\.000 €/, /nicht beschlossen/, /23\.12\.2026/, /Zugangsdaten/, /Betrüger/, /Bundeszentralamt für Steuern/, /fünf Prozent/].every(r => r.test(t)), t.slice(0, 1200));
    ok('wissen_quellen', x.q.length >= 6 && x.q.every(([h, r, n]) => /^https:\/\//.test(h) && /noopener/.test(r) && n.length > 5) && ['bafin.de', 'finanztip.de', 'test.de', 'verbraucherzentrale.de'].every(d => x.q.some(([h]) => new URL(h).hostname.endsWith(d))), kurz(x.q.map(q => q[0])));
    ok('keine_empfehlung', !/empfehlen wir|unser Tipp|sichere Anlage|garantiert/i.test(await p.evaluate(() => document.getElementById('v-krypto').innerText)), 'wertend');
    await s.zu('wissen');
  },

  async suche() {
    const s = await seite({w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const f = (...t) => p.evaluate(t => (window.anlage.krSuche?.(t, t.join(' ')) || []).map(x => ({key: x.p?.key || '', name: x.p?.name || '', text: x.html.replace(/<[^>]+>/g, ' ').replace(/[\u00a0\s]+/g, ' ').trim(), logo: /class="logo/.test(x.html), mehr: !!x.mehr})), t);
    const E = {};
    for (const [t, key] of [['bitcoin', 'kr:coin-btc'], ['btc', 'kr:coin-btc'], ['ether', 'kr:coin-eth'], ['ripple', 'kr:coin-xrp'], ['xrp', 'kr:coin-xrp'], ['ada', 'kr:coin-ada'], ['polkadot', 'kr:coin-dot'], ['krypto', 'kr:coin-btc'], ['crypto', 'kr:coin-btc'], ['kryptowahrung', 'kr:coin-btc']]) { const L = await f(t); if (L[0]?.key !== key || !L.every(x => x.mehr || x.logo) || L.filter(x => !x.mehr).length > 4 || SCHLIMM.test(kurz(L))) E[t] = L.slice(0, 2); }
    ok('suche_findet', !Object.keys(E).length, kurz(E));
    const nix = {};
    for (const t of ['sparbuch', 'chainlink', 'ch0445689208', 'a3gkgk', 'wisdomtree', '21shares', 'etp']) { const L = await f(t); if (L.length) nix[t] = L; }
    ok('suche_ohne_treffer', !Object.keys(nix).length, kurz(nix));
    const alle = await f('krypto');
    ok('suche_nur_waehrungen', alle.length > 3 && alle.every(x => x.mehr || /^kr:coin-/.test(x.key)), kurz(alle));
    await p.click('#gsuche'); await p.keyboard.type('Bitcoin'); await p.waitForTimeout(500);
    const g = await p.evaluate(() => ({k: [...document.querySelectorAll('#gsliste .gsh')].map(e => e.innerText.trim()), o: document.querySelector('#gsliste [role=option]').innerText.replace(/[\u00a0\s]+/g, ' ')}));
    ok('suche_startseite', /^Kryptow/i.test(g.k[0] || '') && /Bitcoin/.test(g.o) && g.o.includes(kurs(DOC.coins.btc.eur)), kurz(g));
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(1100);
    const z = await lies(p), h = await p.evaluate(() => [location.hash, document.body.dataset.view].join());
    ok('suche_oeffnet', h === '#krypto,krypto' && z.titel === 'Bitcoin-Kurs', kurz([h, z.titel]));
    await p.evaluate(() => window.anlage.krSuche(['bitvavo'], 'bitvavo')[0].go()); await p.waitForTimeout(700);
    const b = await p.evaluate(() => [document.querySelector('#krboersen button[data-id=bitvavo]').getAttribute('aria-expanded'), document.activeElement?.dataset?.id].join());
    ok('boerse_oeffnet', b === 'true,bitvavo', b);
    await s.zu('suche');
  },

  async vergleich() {
    const s = await seite({w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const F = await faktenPruefen(p, {kr: IDS.map(c => 'coin-' + c)});
    ok('fakten_kr', F.kr.da === 10 && !F.kr.fehler.length && !F.kr.laedt && !F.kr.fehlt, kurz(F));
    const f = (id, o) => p.evaluate(([id, o]) => { const x = window.anlage.krVgl(id, o); return x && JSON.parse(JSON.stringify(x)); }, [id, o]);
    const btc = await f('coin-btc', {A: 10000, J: 5}), j1 = await f('coin-btc', {A: 10000, J: 1}), pap = await f('GB00BJYDH287', {A: 10000, J: 3}), kette = await f('coin-link', {A: 10000, J: 3}), zehn = await f('coin-eth', {A: 10000, J: 10}), lang = await f('coin-btc', {A: 10000, J: 10}), weg = await f('XX0000000000', {A: 1, J: 1});
    ok('fakten_direkt', Math.abs(btc.ertrag.summe - 100 * DOC.coins.btc.perf.y5) < 1 && btc.ertrag.steuer.steuerfrei === true && j1.ertrag.steuer.privat === true && btc.ertrag.art === 'rueck' && !/Wertpapier|gemessen/.test(kurz(btc)) && /wertlos/.test(btc.warn.join()) && /mehr als einem Jahr/.test(btc.fragen.steuer.join()) && /nicht beschlossen/.test(btc.fragen.steuer.join()), kurz(btc));
    ok('fakten_nur_waehrungen', pap === null && kette === null, kurz([pap, kette]));
    ok('fakten_ohne_zahlen', zehn.ertrag === null && /10 Jahre/.test(zehn.warum) && /15\.3\.2018/.test(zehn.warum) && weg === null, kurz([zehn.warum, weg]));
    ok('fakten_zehn_jahre', Math.abs(lang.ertrag?.summe - 100 * DOC.coins.btc.perf.y10) < 1, kurz(lang.ertrag));
    // die Seite „Vergleich“ mit Währung und Gold; was es hier nicht mehr gibt, sagt das und lässt sich entfernen
    await p.evaluate(() => { localStorage.setItem('anlageVergleich', JSON.stringify([{key: 'kr:coin-btc', name: 'Bitcoin', f: 0}, {key: 'kr:GB00BJYDH287', name: 'WisdomTree', f: 1}, {key: 'em:phys-gold', name: 'Gold', f: 2}, {key: 'kr:coin-link', name: 'Chainlink', f: 3}])); localStorage.setItem('anlageVergleichRechnung', JSON.stringify({A: 10000, J: 5})); location.hash = 'vergleich'; });
    await p.reload(); await p.waitForTimeout(3000);
    const v = await p.evaluate(() => ({k: [...document.querySelectorAll('#vkarten li[data-key]')].map(l => [l.dataset.key, l.innerText.replace(/[\u00a0\s]+/g, ' ')]), b: [...document.querySelectorAll('#vbringt li[data-key]')].map(l => l.dataset.key), t: document.getElementById('v-vergleich').innerText}));
    ok('vergleich_karten', v.k.length === 4 && /Bitcoin/.test(v.k[0][1]) && [1, 3].every(i => /bei den Kryptowährungen nicht mehr/.test(v.k[i][1])) && v.b.slice().sort().join() === 'em:phys-gold,kr:coin-btc' && !SCHLIMM.test(v.t), kurz(v));
    await p.click('#vkarten li[data-key="kr:coin-btc"] .vkn'); await p.waitForTimeout(1000);
    const z = await p.evaluate(() => ({v: document.body.dataset.view, c: document.querySelector('input[name=krcoin]:checked')?.value, knopf: [...document.querySelectorAll('button[data-vgl="kr:coin-btc"]')].filter(b => b.offsetParent).map(b => b.getAttribute('aria-pressed')).join()}));
    ok('vergleich_zurueck', z.v === 'krypto' && z.c === 'btc' && z.knopf === 'true', kurz(z));
    await s.zu('vergleich');
  },

  async farben() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200, theme: 'dark'}, RUHIG), p = s.page, F = {};
    for (const c of [...IDS.slice(1), 'btc']) { await waehle(p, c); F[c] = await farben(p); }
    const fehl = IDS.filter(c => F[c].wahl !== c || !gleich(F[c].kurs, F[c].linie) || !gleich(F[c].kurs, F[c].ergebnis) || F[c].satz.join() !== c);
    ok('kurs_linie_rechner_gleich', !fehl.length, kurz(fehl.map(c => F[c])));
    ok('farbe_passt', Object.keys(PASST).every(c => PASST[c](lch(F[c].kurs))), kurz(Object.keys(PASST).map(c => [c, lch(F[c].kurs)])));
    ok('stimmung_je_waehrung', new Set(IDS.map(c => F[c].stimmung)).size === 10, kurz(IDS.map(c => F[c].stimmung.slice(0, 60))));
    // zwei Währungen sehen nie gleich aus
    const nah = [];
    for (let i = 0; i < 10; i++) for (let j = 0; j < i; j++) { const d = abstand(F[IDS[i]].kurs, F[IDS[j]].kurs); if (d < 2) nah.push(`${IDS[i]}/${IDS[j]} ${d.toFixed(1)}`); }
    ok('farben_unterscheidbar', !nah.length, nah.join());
    // Grün und Rot heißen „gestiegen“ und „gefallen“: keine Währung ist grün
    ok('keine_waehrung_gruen', IDS.every(c => { const x = lch(F[c].kurs); return x.C < .04 || x.H < 100 || x.H > 190; }), kurz(IDS.map(c => [c, lch(F[c].kurs)])));
    await s.zu('farben');
  },
  async lesbar() {
    const schwach = [];
    let n = 0;
    await Promise.all([['dunkel', 'dark', 'blau'], ['hell', 'light', 'blau'], ['dunkel', 'dark', 'pink'], ['hell', 'light', 'pink']].map(async ([modus, theme, thema]) => {
      const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2000, theme}, {lokal: {v: 2, modus, thema, bewegung: false, t: 5}}), p = s.page;
      for (const c of IDS) {
        await waehle(p, c, 200);
        const f = await farben(p), wo = `${modus}/${thema}/${c}`;
        n++;
        if (f.verlauf.length < 2) schwach.push(wo + ' ohne Verlauf');
        for (const v of f.verlauf) if (kontrast(v, f.karte) < 3) schwach.push(`${wo} Kurs ${kontrast(v, f.karte)}`);
        if (kontrast(f.kurs, f.karte) < 4.5) schwach.push(`${wo} Schrift ${kontrast(f.kurs, f.karte)}`);
        if (!f.ergebnis || kontrast(f.ergebnis, f.karte) < 4.5) schwach.push(`${wo} Ergebnis ${f.ergebnis && kontrast(f.ergebnis, f.karte)}`);
      }
      await s.zu('lesbar_' + modus + thema);
    }));
    ok('gut_lesbar', n === 40 && !schwach.length, schwach.join(' | ').slice(0, 900));
  },

  // Egal auf welchem Weg man kommt: die richtige Währung, das richtige Bild, der richtige Eintrag links
  async wege() {
    const s = await seite({hash: '#ethereum', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const stand = () => p.evaluate(() => [document.body.dataset.view, document.getElementById('v-krypto').hidden ? 'zu' : 'offen', document.querySelector('input[name=krcoin]:checked')?.value, [...document.querySelectorAll('#hg .hg-satz')].map(x => x.dataset.krypto).join('+'), document.querySelector('.sbnav a[aria-current]')?.dataset.nav].join());
    const E = {direkt: [await stand(), 'krypto,offen,eth,eth,krypto']};
    for (const [h, c] of [['bitcoin', 'btc'], ['solana', 'sol'], ['xrp', 'xrp'], ['cardano', 'ada'], ['litecoin', 'ltc'], ['polkadot', 'dot'], ['tron', 'trx'], ['uniswap', 'uni'], ['algorand', 'algo']]) { await geh(p, '#' + h, 260); E[h] = [await stand(), `krypto,offen,${c},${c},krypto`]; }
    for (const h of ['krypto', 'kryptowaehrungen', 'crypto', 'chainlink']) { await geh(p, '#start', 200); await geh(p, '#' + h, 260); E[h] = [await stand(), 'krypto,offen,algo,algo,krypto']; }
    await p.reload(); await p.waitForTimeout(2000);
    E.gemerkt = [await stand(), 'krypto,offen,algo,algo,krypto'];
    ok('adressen', Object.values(E).every(([a, b]) => a === b), kurz(Object.entries(E).filter(([, [a, b]]) => a !== b)));
    // Kachel der Startseite, Eintrag links und der Weg am Ende des Anlage-Finders
    await geh(p, '#start', 500);
    const k = await p.evaluate(() => { const t = document.querySelector('.tiles .t-kr'), rechts = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; }; return t && {h: t.querySelector('a.tcl')?.getAttribute('href'), titel: t.querySelector('h3')?.innerText.trim(), zahl: document.getElementById('t-kr-zins')?.innerText.replace(/[\u00a0\s]+/g, ' ').trim(), live: document.getElementById('t-kr-live')?.innerText.replace(/[\u00a0\s]+/g, ' ').trim(), passt: [...t.querySelectorAll('h3,.tbig,.tlive')].every(e => rechts(e) <= t.getBoundingClientRect().right - parseFloat(getComputedStyle(t).paddingRight) + 1), bild: !!t.querySelector('svg.bild'), n: document.querySelectorAll('.tiles > .tile').length}; });
    ok('kachel', k?.h === '#krypto' && k.titel === 'Krypto' && k.passt && zahl(k.zahl) === Math.round(DOC.coins.btc.eur) && k.live === '1 Bitcoin' && k.bild && k.n === 12, kurz(k));
    const l = await p.evaluate(() => ({nav: [...document.querySelectorAll('.sbnav a[data-nav]')].map(a => a.dataset.nav), finder: !!document.querySelector('.filinks a[href="#krypto"]'), fuss: null}));
    ok('links_im_menue', l.nav.indexOf('krypto') === l.nav.indexOf('edelmetalle') + 1 && l.finder, kurz(l));
    await p.click('.tiles .t-kr a.tcl'); await p.waitForTimeout(900);
    ok('kachel_oeffnet', (await stand()).startsWith('krypto,offen'), await stand());
    const fuss = await p.evaluate(() => [...document.querySelectorAll('.foot [data-fuer~=krypto]')].filter(e => e.offsetParent).map(e => e.innerText).join(' '));
    ok('fuss', /comdirect/.test(fuss) && /finanzfluss/.test(fuss) && !FREMD.test(fuss) && /keine Beratung|keine Anlageberatung/i.test(fuss + await p.evaluate(() => document.querySelector('.foot').innerText)), fuss.slice(0, 400));
    await s.zu('wege');
  },
  // Flug von der Kachel: landet bei der zuletzt gewählten Währung, die Kachel bleibt beim Bitcoin
  async flug() {
    const s = await seite({hash: '#solana', w: 1280, h: 900, warte: 2200}), p = s.page;
    await geh(p, '#start', 1100);
    const kachel = await p.evaluate(() => document.querySelector('.tiles .t-kr svg.bild').innerHTML.length);
    await p.click('.tiles .t-kr a.tcl'); await p.waitForTimeout(2700);
    const x = await p.evaluate(() => ({flug: !!document.querySelector('.flug'), satz: [...document.querySelectorAll('#hg .hg-satz')].map(e => e.dataset.krypto).join(), v: document.body.dataset.view, c: document.querySelector('input[name=krcoin]:checked').value}));
    ok('flug_landet', !x.flug && x.satz === 'sol' && x.v === 'krypto' && x.c === 'sol' && kachel > 500, kurz(x));
    // Wechsel der Währung: das neue Bild blendet über das alte, danach gibt es wieder nur eins
    const w = await p.evaluate(async () => {
      const lage = () => [...document.querySelectorAll('#hg .hg-satz')].map(e => e.dataset.krypto), L = [];
      document.querySelector('label[for=krc-btc]').click();
      for (let i = 0; i < 10; i++) { await new Promise(r => requestAnimationFrame(r)); L.push(lage().length); }
      await new Promise(r => setTimeout(r, 800));
      return {L, nach: lage().join()};
    });
    ok('bild_wechselt', w.L.some(n => n === 2) && w.L.every(n => n <= 2) && w.nach === 'btc', kurz(w));
    await s.zu('flug');
  },

  // Fehlende oder kaputte Daten: die Seite bleibt bedienbar und zeigt nirgends Programmreste
  async leer() {
    const gut = async (p, name, ...R) => { const t = await p.evaluate(() => document.getElementById('v-krypto').innerText); ok(name, R.every(r => typeof r === 'boolean' ? r : r.test(t)) && !SCHLIMM.test(t), t.slice(0, 700)); };
    const eins = async (name, h, liste, reihen, pruefe) => { const s = await verdreht({hash: h, w: 1280, h: 900}, liste, reihen); await pruefe(s.page); await s.zu(name); };
    await Promise.all([
      eins('ohne_dokument', '#krypto', '() => undefined', undefined, async p => {
        await gut(p, 'leer_ohne_dokument', /keine Kurse gespeichert/);
        await geh(p, '#start', 400);
        ok('leer_kachel', await p.evaluate(() => document.getElementById('t-kr-zins').innerText === '' && document.getElementById('t-kr-live').innerText === ''), 'Zahl ohne Daten');
      }),
      eins('muell', '#krypto', `() => ({coins: 'abc', produkte: [null, 5], anbieter: {stand: 7, liste: [null, {id: 'x'}, {id: 'leer', name: 'Ohne Preis'}, {id: 'gut', name: 'Mit Preis', kosten500: 5}]}})`, '() => ({t0: 5, p: [[null, "x"]]})', async p => {
        for (const c of ['eth', 'btc']) await waehle(p, c);
        const L = await zeilen(p, 'krboersen');
        await gut(p, 'leer_muell', L.length === 1 && L[0].name === 'Mit Preis', /gerade keinen Kurs/);
      }),
      // alte Daten mit Wertpapieren und Chainlink: nichts davon steht auf der Seite
      eins('altbestand', '#krypto', `d => { d.coins.link = {...d.coins.btc, ref: 'GB00BMWB4910'}; d.coins.btc.ref = 'GB00BJYDH287'; d.produkte = [{isin: 'GB00BJYDH287', name: 'WisdomTree Physical Bitcoin', coin: 'btc', ter: .15, perf: {}, risk: {}}, {isin: 'CH0445689208', name: '21shares Crypto Basket', coin: 'korb', ter: 2.5, perf: {}, risk: {}}]; return d; }`, undefined, async p => {
        const x = await lies(p), n = await p.evaluate(() => document.querySelectorAll('.krwahl input').length);
        await gut(p, 'alte_daten_ohne_wertpapiere', n === 10 && /^10 Krypto/.test(x.stand) && !FREMD.test(x.alles) && !/WisdomTree|21shares/i.test(x.alles));
      }),
    ]);
    await Promise.all([
      eins('luecken', '#ethereum', `d => { delete d.coins.eth.eur; delete d.coins.eth.usd; delete d.coins.xrp; delete d.anbieter; delete d.eurusd; delete d.spotZeit; return d; }`, undefined, async p => {
        const e = await lies(p);
        await gut(p, 'leer_ohne_kurs', e.preis === '–', /Für Ethereum gibt es gerade keinen Kurs/, e.linie, /Gebühren der Börsen/);
        // ohne Gebühren: Die Rechnung geht trotzdem, sagt aber, dass die Kosten fehlen
        const r = await p.evaluate(() => ({z: document.querySelector('#krerg .krerg2').innerText.replace(/\u00a0/g, ' '), t: document.querySelector('section[aria-labelledby=krrh]').innerText, b: document.getElementById('krboerse').closest('.ctl').hidden}));
        ok('leer_ohne_boersen', r.z === '1.000 €' && r.b && /ohne Kosten gerechnet/.test(r.t) && !SCHLIMM.test(r.t), kurz(r));
        await waehle(p, 'xrp');
        const x = await lies(p);
        ok('leer_ohne_waehrung', x.preis === '–' && x.titel === 'XRP-Kurs' && !SCHLIMM.test(x.alles), kurz([x.preis, x.titel, x.note]));
      }),
      eins('ohne_reihe', '#bitcoin', 'd => { delete d.coins.trx.perf; delete d.coins.trx.dd; delete d.coins.trx.ab; return d; }', '() => undefined', async p => {
        const x = await lies(p);
        await gut(p, 'leer_ohne_reihe', !x.linie, x.tausend === '', /Kursverlauf/);
        await waehle(p, 'trx');
        const y = await lies(p);
        ok('leer_ohne_kennzahlen', y.preis === kurs(DOC.coins.trx.eur) && !y.stats.length && !SCHLIMM.test(y.alles), kurz([y.preis, y.stats]));
      }),
    ]);
  },

  async handy() {
    for (const w of [390, 320]) {
      const s = await seite({hash: '#krypto', w, h: 800, warte: 2200}, RUHIG), p = s.page;
      const fehl = [];
      for (const c of ['btc', 'algo']) {
        await waehle(p, c, 400);
        await p.evaluate(() => { const b = document.querySelector('#krboersen button.bsk'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); });
        await p.waitForTimeout(200);
        const x = await p.evaluate(() => {
          const B = document.documentElement.clientWidth, raus = [];
          for (const e of document.querySelectorAll('#v-krypto *')) { if (e.closest('svg,.sr')) continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > B + 1 || r.left < -1)) raus.push((e.id || e.className || e.tagName) + ' ' + Math.round(r.right)); }
          const t = document.getElementById('krtab').getBoundingClientRect(), k = document.querySelector('.krtabk').getBoundingClientRect(), pr = document.getElementById('krpreis').getBoundingClientRect(), kk = document.querySelector('.krcard').getBoundingClientRect();
          const chips = [...document.querySelectorAll('.krwahl label')].map(l => l.getBoundingClientRect());
          return {quer: document.documentElement.scrollWidth - B, raus: raus.slice(0, 6), tab: t.right <= k.right && t.left >= k.left, preis: pr.left >= kk.left && pr.right <= kk.right, flach: chips.filter(r => r.height < 44).length, eng: [...document.querySelectorAll('.krwahl label')].filter(l => { const t = l.querySelector('span:last-child'), g = document.createRange(); g.selectNodeContents(t); return g.getBoundingClientRect().width > l.getBoundingClientRect().width + 1; }).map(l => l.innerText).join(), reihen: Object.values([...document.querySelectorAll('.krwahl label')].reduce((o, l) => { const y = Math.round(l.getBoundingClientRect().top); o[y] = (o[y] || 0) + 1; return o; }, {})).join('+'), monat: getComputedStyle(document.querySelector('#krtab th.krm1')).display,
            // kompakt: Kennzahlen zu zweit nebeneinander, je Zeile zwei Werte, die übrigen stehen in den Details
            zahlen: new Set([...document.querySelectorAll('#krstats .stat')].map(e => Math.round(e.getBoundingClientRect().top))).size,
            werte: [...document.querySelector('#krboersen .bsz').children].filter(e => e.offsetWidth).map(e => e.querySelector(':scope > span').textContent).join('+')};
        });
        if (x.quer > 0 || x.raus.length || !x.tab || !x.preis || x.flach || x.eng || x.reihen !== (w < 375 ? '4+4+2' : '5+5') || x.monat !== 'none' || x.zahlen !== 2 || x.werte !== 'Kosten für 500 €+Gebühr je Kauf') fehl.push(c + ' ' + kurz(x));
      }
      ok('handy_' + w, !fehl.length, fehl.join(' | '));
      await s.zu('handy_' + w);
    }
  },
};
(async () => {
  const L = (process.env.NUR || Object.keys(LAEUFE).join()).split(',');
  const los = async () => { while (L.length) { const n = L.shift(); await LAEUFE[n]().catch(e => ok(n, false, 'Absturz: ' + String(e).slice(0, 500))); } };
  await Promise.all([los(), los(), los()]);
  ende();
})();
