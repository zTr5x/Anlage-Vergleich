// Firmenlogos: eine gemeinsame Tabelle (firmen.js) für Top Movers, Aktienanleihen, Anleihen, Fonds-Positionen und „Meine Anlagen“.
// Wer kein geprüftes Logo hat, behält die Buchstaben; ähnliche Namen anderer Firmen dürfen nie ein fremdes Logo bekommen.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const fs = require('fs'), path = require('path');
const {seite, ok, ende} = require('./hilfe');
const REPO = path.join(__dirname, '..', '..');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const docs = f => fs.readFileSync(EXP + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const maerkte = Object.fromEntries(docs('maerkte').map(x => [x.id, x.data]));

/* ---------- Tabelle ---------- */
const js = path.join(REPO, 'firmen.js');
const tabelle = ((fs.existsSync(js) ? fs.readFileSync(js, 'utf8') : '').match(/const TABELLE = `\n([\s\S]*?)\n`/) || ['', ''])[1];
const T = tabelle.split('\n').filter(Boolean).map(z => z.split('|'));
const dateiVon = d => d.startsWith('=') ? d.slice(1) : 'fa-' + d;
const isins = T.flatMap(z => (z[1] || '').split(' ').filter(Boolean));
// Prüfziffer einer ISIN: Buchstaben als Zahlen (A = 10), dann Luhn
const isinGut = s => {
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s)) return false;
  const z = [...s].map(c => parseInt(c, 36)).join('');
  let sum = 0;
  [...z].reverse().forEach((c, i) => { let n = +c; if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; });
  return sum % 10 === 0;
};
ok('tabelle_form', T.length >= 140 && T.every(z => z.length === 3 && z[0] && z[2].trim()), `Zeilen=${T.length} ` + JSON.stringify(T.filter(z => z.length !== 3 || !z[2]?.trim()).slice(0, 4)));
const falsch = isins.filter(s => !isinGut(s)), doppelt = isins.filter((s, i) => isins.indexOf(s) !== i);
ok('tabelle_isin', isins.length >= 140 && !falsch.length && !doppelt.length, `n=${isins.length} falsch=${falsch} doppelt=${doppelt}`);
const da = fs.readdirSync(path.join(REPO, 'logos')).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5));
const fehlt = T.map(z => dateiVon(z[0])).filter(d => !da.includes(d));
const ungenutzt = da.filter(d => d.startsWith('fa-') && !T.some(z => dateiVon(z[0]) === d));
ok('tabelle_dateien', T.length > 0 && !fehlt.length && !ungenutzt.length, `fehlt=${fehlt} ungenutzt=${ungenutzt}`);
const zuGross = da.filter(d => d.startsWith('fa-') && fs.statSync(path.join(REPO, 'logos', d + '.webp')).size > 24e3);
ok('dateien_klein', !zuGross.length, zuGross.join(' '));

const datei = h => /logos\/([\w-]+)\.webp/.exec(h || '')?.[1] || '';
const nachIsin = new Map(T.flatMap(z => (z[1] || '').split(' ').filter(Boolean).map(i => [i, dateiVon(z[0])])));
// alle Bilder in einem Bereich wirklich laden (sie laden sonst erst beim Hinscrollen) und kaputte melden
const kaputt = (p, wo) => p.evaluate(async wo => {
  const B = [...document.querySelectorAll(wo + ' .logo img')];
  await Promise.all(B.map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
  return B.filter(i => !i.naturalWidth).map(i => i.getAttribute('src'));
}, wo);

(async () => {
  {
    const s = await seite({hash: '#aktien', warte: 2200});
    const p = s.page;

    /* ---------- Namen und ISIN ---------- */
    const soll = {'BAYERISCHE MOTOREN WERKE AG': 'fa-bmw', 'DEUTSCHE TELEKOM AG': 'fa-telekom', 'SANDISK CORP. REGISTERED SHARES DL -,01': 'fa-sandisk',
      'AMAZON.COM INC.': 'fa-amazon', 'COINBASE GLOBAL INC. CLASS A': 'fa-coinbase', 'BANCO SANTANDER SA': 'fa-santander', 'MERCK & CO. INC.': 'fa-merckus',
      'ING GROEP N.V.': 'ing', 'DEUTSCHE BANK AG': 'deutsche-bank', 'Eli Lilly and Co': 'fa-lilly', 'Alphabet Inc Class A': 'fa-alphabet', 'Walt Disney Company (The)': 'fa-disney',
      'Deutsche Post AG': 'fa-dhl', 'Sartorius AG Participating Preferred': 'fa-sartorius', 'AT&T Inc': 'fa-att', 'E.ON SE': 'fa-eon', '3m Co': 'fa-3m', 'Nestlé': 'fa-nestle',
      'Nike B': 'fa-nike', 'Telefónica': 'fa-telefonica', 'Palantir Technologies Inc Ordinary Shares - Class A': 'fa-palantir', 'Ibm': 'fa-ibm', 'HP Inc': 'fa-hp'};
    // andere Firmen mit ähnlichem Namen, Indizes, Staaten und Unsinn: kein Logo
    const leer = ['Hewlett Packard Enterprise Co', 'MERCK KGAA INHABER-AKTIEN O.N.', 'Merck', 'Merck KGaA', 'SIEMENS ENERGY AG', 'Siemens Healthineers', 'NASDAQ 100', 'EURO STOXX 50', 'COCA-COLA EUROPACIFIC PARTNERS PLC',
      'Allianz Global Investors', 'Telefonica Deutschland Holding AG', 'Germany (Federal Republic Of) 0%', 'Orange County', 'AG', '', null, 'constructor', '__proto__', '<img src=x>'];
    const H = await p.evaluate(({soll, leer}) => {
      const f = window.anlage?.firma;
      if (!f) return null;
      return {soll: Object.keys(soll).map(n => [n, f({name: n}, 'lg-row')]), leer: leer.map(n => [n, f({name: n}, 'lg-row')]),
        isin: f({isin: 'DE0007164600', name: 'ganz anders'}, 'lg-row'), land: f({isin: 'JP3435000009', name: 'SAP SE'}, 'lg-row'),
        neueIsin: f({isin: 'DE000SAP0004', name: 'SAP SE'}, 'lg-row'), nichts: f({}, 'lg-row')};
    }, {soll, leer});
    ok('firma_da', !!H, 'window.anlage.firma fehlt');
    if (H) {
      const f1 = H.soll.filter(([n, h]) => datei(h) !== soll[n]).map(([n, h]) => n + ' → ' + (datei(h) || 'nichts'));
      ok('namen_erkannt', !f1.length, f1.join(' | '));
      const f2 = H.leer.filter(([, h]) => h !== '').map(([n, h]) => n + ' → ' + datei(h));
      ok('keine_verwechslung', !f2.length, f2.join(' | '));
      ok('isin_vor_name', datei(H.isin) === 'fa-sap' && H.land === '' && datei(H.neueIsin) === 'fa-sap' && H.nichts === '', JSON.stringify([H.isin, H.land, H.neueIsin, H.nichts]));
    }
    // jedes Logo aus der Tabelle: lädt und ist höchstens 320 x 128
    const B = await p.evaluate(async L => (await Promise.all(L.map(async d => {
      const i = new Image(); i.src = 'logos/' + d + '.webp';
      await i.decode().catch(() => {});
      return i.naturalWidth > 0 && (!d.startsWith('fa-') || (i.naturalWidth <= 320 && i.naturalHeight <= 128)) ? null : `${d} ${i.naturalWidth}x${i.naturalHeight}`;
    }))).filter(Boolean), T.map(z => dateiVon(z[0])));
    ok('bilder_laden', T.length > 0 && !B.length, B.slice(0, 8).join(' | '));

    /* ---------- Top Movers ---------- */
    const schlecht = [];
    let bilder = 0, buchstaben = 0;
    for (const x of maerkte.movers.indizes) {
      await p.click(`label[for=aki-${x.id}]`);
      await p.waitForTimeout(250);
      if (await p.$eval('#akmehr', b => b.getAttribute('aria-expanded') !== 'true' && !b.parentElement.hidden)) { await p.click('#akmehr'); await p.waitForTimeout(250); }
      const R = await p.$$eval('#ak-inhalt li.akr', L => L.map(li => ({k: li.querySelector('button').dataset.k, n: li.querySelector('.akm b').textContent,
        logos: li.querySelectorAll('.akk .logo').length, bild: li.querySelector('.akk .logo img')?.getAttribute('src') || '', text: li.querySelector('.akk .logo')?.textContent.trim() || ''})));
      if (R.length < 4) schlecht.push(`${x.id}: nur ${R.length} Zeilen`);
      for (const r of R) {
        if (r.logos !== 1 || (!r.bild && !/^[A-Z0-9]{1,3}$/.test(r.text))) schlecht.push(`${r.n}: Zeichen=${r.logos} „${r.text}“`);
        if (nachIsin.has(r.k) && datei(r.bild) !== nachIsin.get(r.k)) schlecht.push(`${r.n}: ${datei(r.bild) || 'kein Bild'} statt ${nachIsin.get(r.k)}`);
        if (r.bild) bilder++; else buchstaben++;
      }
      const k = await kaputt(p, '#ak-inhalt');
      if (k.length) schlecht.push('kaputt: ' + k);
    }
    ok('movers_logos', !schlecht.length && bilder >= 20 && buchstaben > 0, `Bilder=${bilder} Buchstaben=${buchstaben} ` + schlecht.slice(0, 6).join(' | '));

    /* ---------- Suche ---------- */
    const su = await p.evaluate(() => {
      const h = L => (L || []).filter(x => x.html).map(x => x.html).join('');
      return {aktie: h(window.anlage.akSuche(['cisco'])), anleihe: h(window.anlage.anSuche(['telekom'])), aa: h(window.anlage.aaSuche(['allianz']))};
    });
    ok('suche_logos', datei(su.aktie) === 'fa-cisco' && datei(su.anleihe) === 'fa-telekom' && datei(su.aa) === 'fa-allianz', [su.aktie, su.anleihe, su.aa].map(h => datei(h) || h.slice(0, 160)).join(' | '));

    /* ---------- Aktienanleihen: Logo der Aktie, Indizes behalten die Schrift ---------- */
    const items = docs('aktienanleihen').find(x => x.id === 'liste').data.items;
    await p.evaluate(() => { location.hash = '#aktienanleihen'; });
    await p.waitForTimeout(1200);
    for (let i = 0; i < 8; i++) { const b = await p.$('#aamehr:not([hidden])'); if (!b || !(await b.isVisible())) break; await b.click(); await p.waitForTimeout(200); }
    const A = await p.$$eval('#v-aa li.bsr', L => L.map(li => ({isin: li.id.slice(4), bild: li.querySelector('.logo img')?.getAttribute('src') || '', text: li.querySelector('.logo')?.textContent.trim() || ''})));
    const bw = new Map(items.map(x => [x.isin, x]));
    const erwartet = {'DEUTSCHE TELEKOM AG': 'fa-telekom', 'BAYERISCHE MOTOREN WERKE AG': 'fa-bmw', 'SIEMENS AG': 'fa-siemens', 'ALLIANZ SE': 'fa-allianz', 'SAP SE': 'fa-sap'};
    const f3 = A.filter(a => { const b = bw.get(a.isin); return b && (b.idx ? a.bild || !a.text : erwartet[b.bw] ? datei(a.bild) !== erwartet[b.bw] : !a.bild && !a.text); })
      .map(a => bw.get(a.isin).bw + ' → ' + (datei(a.bild) || a.text || 'nichts'));
    ok('aa_logos', A.length >= 40 && A.some(a => bw.get(a.isin)?.idx) && A.some(a => datei(a.bild) === 'fa-telekom') && !f3.length, `n=${A.length} ` + [...new Set(f3)].slice(0, 6).join(' | '));
    const k2 = await kaputt(p, '#v-aa');
    ok('aa_bilder', !k2.length, k2.join(' '));

    /* ---------- Anleihen: Unternehmen und Banken; Flaggen bleiben ---------- */
    await p.evaluate(() => { location.hash = '#anleihen'; });
    await p.waitForTimeout(1200);
    await p.click('label[for=anlz-alle]');
    const ekVon = new Map([...maerkte.anleihen.firmen, ...maerkte.banken.banken].map(x => [x.isin, x.ek]));
    const gruppe = async g => {
      await p.click(`label[for=angr-${g}]`);
      await p.waitForTimeout(600);
      const b = await p.$('#analle:not([hidden])');
      if (b) { await b.click(); await p.waitForTimeout(500); }
      return p.$$eval('#anl li.bsr', L => L.map(li => ({isin: li.id.slice(4), bild: li.querySelector('.logo img')?.getAttribute('src') || '', flagge: !!li.querySelector('.logo.flagge svg'), text: li.querySelector('.logo')?.textContent.trim() || ''})));
    };
    const ANL = {telekom: 'fa-telekom', eon: 'fa-eon', bmw: 'fa-bmw', nestle: 'fa-nestle', db: 'fa-db', dhl: 'fa-dhl', siemens: 'fa-siemens', oebb: 'fa-oebb', deutschebank: 'deutsche-bank', commerzbank: 'commerzbank'};
    for (const [g, L] of [['firma', await gruppe('firma')], ['bank', await gruppe('bank')]]) {
      const f = L.filter(a => ANL[ekVon.get(a.isin)] ? datei(a.bild) !== ANL[ekVon.get(a.isin)] : !a.bild && !a.text).map(a => ekVon.get(a.isin) + ' → ' + (datei(a.bild) || a.text || 'nichts'));
      ok('anleihen_' + g, L.length >= 40 && L.filter(a => a.bild).length >= 20 && L.some(a => !a.bild && a.text) && !f.length, `n=${L.length} Bilder=${L.filter(a => a.bild).length} ` + [...new Set(f)].slice(0, 8).join(' | '));
      const k = await kaputt(p, '#anl');
      if (k.length) ok('anleihen_bilder_' + g, false, k.join(' '));
    }
    const bund = await gruppe('bund');
    ok('flaggen_bleiben', bund.length > 0 && bund.every(a => a.flagge && !a.bild), JSON.stringify(bund.slice(0, 2)));

    /* ---------- Meine Anlagen: dieselben Zeichen wie in den Listen ---------- */
    const merke = async (hash, isin, art) => {
      await p.evaluate(h => { location.hash = h; }, hash);
      await p.waitForTimeout(700);
      if (art) await p.evaluate(({isin, art}) => window.anlage[art](art === 'aaZeige' ? isin : {isin}), {isin, art});
      await p.waitForTimeout(900);
      const b = await p.evaluateHandle(isin => [...document.querySelectorAll('button[data-merk]')].find(b => b.dataset.merk.endsWith(isin) && b.offsetParent), isin);
      if (!b.asElement()) return false;
      await b.asElement().click();
      await p.waitForFunction(() => document.getElementById('merkdlg')?.open, null, {timeout: 5000});
      if (!await p.inputValue('#merkbetrag')) await p.fill('#merkbetrag', '1000');
      await p.click('#merkok');
      await p.waitForFunction(() => !document.getElementById('merkdlg')?.open, null, {timeout: 5000});
      return true;
    };
    const telekom = maerkte.anleihen.firmen.find(x => x.ek === 'telekom'), staat = maerkte.staaten.staaten.find(x => x.land === 'FR');
    const sap = items.find(x => x.bw === 'SAP SE'), index = items.find(x => x.idx);
    const fonds = docs('fonds').map(x => x.data).find(f => f.kvg === 'Union Investment' && f.isin);
    const M = {[telekom.isin]: await merke('#anleihen', telekom.isin, 'anZeige'), [staat.isin]: await merke('#anleihen', staat.isin, 'anZeige'), [sap.isin]: await merke('#aktienanleihen', sap.isin, 'aaZeige'),
      [index.isin]: await merke('#aktienanleihen', index.isin, 'aaZeige'), [fonds.isin]: await merke('#fonds-' + fonds.isin.toLowerCase(), fonds.isin)};
    await p.evaluate(() => { location.hash = '#meine-anlagen'; });
    await p.waitForTimeout(1500);
    const karten = () => p.$$eval('#v-meine li.mak', L => L.map(li => ({name: li.querySelector('.makt b').textContent, bild: li.querySelector('.logo img')?.getAttribute('src') || '', flagge: !!li.querySelector('.logo.flagge svg'), text: li.querySelector('.logo')?.textContent.trim() || ''})));
    const K = await karten();
    const karte = t => K.find(k => k.name.toLowerCase().startsWith(t.toLowerCase())) || {};
    ok('meine_logos', Object.values(M).every(Boolean) && K.length === 5 && datei(karte('Deutsche Telekom').bild) === 'fa-telekom' && datei(karte('SAP').bild) === 'fa-sap'
      && datei(karte(fonds.name.slice(0, 12)).bild) === 'kvg-union-investment' && K.filter(k => k.flagge).length === 1 && K.some(k => !k.bild && !k.flagge && k.text), JSON.stringify(M) + ' ' + JSON.stringify(K));
    await s.zu('desktop');
  }

  /* ---------- Größte Positionen eines Fonds ---------- */
  {
    const infos = docs('fondsinfo').map(x => x.data).filter(d => Array.isArray(d.top10));
    const welt = infos.find(d => ['NVIDIA Corp', 'Apple Inc', 'Microsoft Corp', 'Amazon.com Inc'].every(n => d.top10.some(t => t.n === n)));
    const renten = infos.find(d => d.top10.length >= 5 && d.top10.every(t => /Republic|Treasury|Kingdom/.test(t.n)));
    const s = await seite({hash: '#fonds-' + welt.isin.toLowerCase(), warte: 2600});
    const p = s.page;
    const lies = () => p.$$eval('#dtop li', L => L.map(li => ({n: li.querySelector('.bn').textContent, logos: li.querySelectorAll('.logo').length, bild: li.querySelector('.logo img')?.getAttribute('src') || ''})));
    const P = await lies(), von = n => datei(P.find(x => x.n.trim() === n)?.bild);
    ok('fonds_positionen', P.length >= 5 && P.every(x => x.logos === 1) && von('Apple Inc') === 'fa-apple' && von('Microsoft Corp') === 'fa-microsoft' && von('NVIDIA Corp') === 'fa-nvidia', JSON.stringify(P));
    const k = await kaputt(p, '#dtop');
    ok('fonds_bilder', !k.length, k.join(' '));
    if (renten) {
      await p.evaluate(i => { location.hash = '#fonds-' + i.toLowerCase(); }, renten.isin);
      await p.waitForTimeout(1800);
      const R = await lies();
      ok('fonds_staatsanleihen', R.length >= 5 && R.every(x => x.logos === 0), renten.isin + ' ' + JSON.stringify(R.slice(0, 3)));
    } else ok('fonds_staatsanleihen', false, 'kein Rentenfonds im Export');
    await s.zu('fonds');
  }

  /* ---------- Handy: Zeilen der Top Movers bleiben lesbar ---------- */
  {
    const s = await seite({hash: '#aktien', device: 'iPhone 13', warte: 2200});
    const p = s.page;
    const eng = [];
    for (const id of ['dax', 'dow', 'spx']) {
      await p.evaluate(id => document.getElementById('aki-' + id).click(), id);
      await p.waitForTimeout(300);
      eng.push(...await p.evaluate(id => {
        const aus = [];
        if (document.documentElement.scrollWidth > innerWidth) aus.push(`${id}: Seite ${document.documentElement.scrollWidth} px breit`);
        const L = [...document.querySelectorAll('#ak-inhalt li.akr')];
        if (L.length < 4) aus.push(id + ': keine Zeilen');
        for (const li of L) {
          const r = s => li.querySelector(s)?.getBoundingClientRect() || {left: 0, right: 0, width: 0, height: 0};
          const lg = r('.akk .logo'), m = r('.akm'), w = r('.akw'), n = li.querySelector('.akm b').textContent;
          if (lg.width < 40 || lg.height < 26) aus.push(`${n}: Logo ${lg.width}x${lg.height}`);
          if (lg.right > m.left || m.right > w.left) aus.push(`${n}: überlappt`);
          if (m.width < 118) aus.push(`${n}: Name nur ${Math.round(m.width)} px`);
        }
        return aus;
      }, id));
    }
    ok('handy_movers', !eng.length, eng.slice(0, 6).join(' | '));
    await s.zu('handy');
  }
  ende();
})();
