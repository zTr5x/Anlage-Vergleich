// Firmenlogos: eine gemeinsame Tabelle (firmen.js) für Top Movers, Aktienanleihen, Anleihen, Fonds-Positionen und „Meine Anlagen“.
// Wer kein geprüftes Logo hat, behält die Buchstaben; ähnliche Namen anderer Firmen dürfen nie ein fremdes Logo bekommen.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const fs = require('fs'), path = require('path');
const {seite, ok, ende, datei, kaputt} = require('./hilfe');
const REPO = path.join(__dirname, '..', '..');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const docs = f => fs.readFileSync(EXP + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const maerkte = Object.fromEntries(docs('maerkte').map(x => [x.id, x.data]));

/* ---------- Tabelle ---------- */
// „# 7“ leitet die Logos aus dem Paket logos/firmen-7.css ein; mit „=“ davor steht eine eigene Datei in logos/
const LOGOS = path.join(REPO, 'logos'), js = path.join(REPO, 'firmen.js');
const tabelle = ((fs.existsSync(js) ? fs.readFileSync(js, 'utf8') : '').match(/const TABELLE = `\n([\s\S]*?)\n`/) || ['', ''])[1];
const T = [];
let nr = 0;
for (const z of tabelle.split('\n').filter(Boolean)) { if (/^# \d+$/.test(z)) nr = +z.slice(2); else T.push([...z.split('|'), z[0] === '=' ? 0 : nr]); }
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
const krumm = T.filter(z => z.length !== 4 || !/^=?[a-z0-9-]+$/.test(z[0]) || !z[2].trim() || (z[0][0] !== '=' && !z[3]));
ok('tabelle_form', T.length >= 1100 && !krumm.length, `Zeilen=${T.length} ` + JSON.stringify(krumm.slice(0, 4)));
const falsch = isins.filter(s => !isinGut(s)), doppelt = isins.filter((s, i) => isins.indexOf(s) !== i);
ok('tabelle_isin', isins.length >= 900 && !falsch.length && !doppelt.length, `n=${isins.length} falsch=${falsch} doppelt=${doppelt}`);
// Pakete: eine Regel je Zeile, das Bild steckt als WebP darin. Was die Tabelle zu einem Paket nennt, steht genau dort und nirgends sonst
const alle = fs.readdirSync(LOGOS), REGEL = /^\.(fa-[a-z0-9]+)\{background-image:url\(data:image\/webp;base64,([A-Za-z0-9+\/]+={0,2})\)\}$/;
const pakete = new Map(alle.filter(f => /^firmen-\d+\.css$/.test(f)).map(f => [+f.slice(7, -4), fs.readFileSync(path.join(LOGOS, f), 'utf8').trim().split('\n').map(z => { const m = REGEL.exec(z); return {id: m?.[1] || '', bild: Buffer.from(m?.[2] || '', 'base64')}; })]));
const webp = b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length;
const keinBild = [...pakete].flatMap(([n, L]) => L.filter(x => !x.id || !webp(x.bild)).map(x => n + ':' + (x.id || '?')));
ok('pakete_form', pakete.size > 0 && !keinBild.length, `Pakete=${pakete.size} ` + keinBild.slice(0, 8));
const inTabelle = T.filter(z => z[3]).map(z => z[3] + ':' + dateiVon(z[0])), inPaketen = [...pakete].flatMap(([n, L]) => L.map(x => n + ':' + x.id));
const fehlt = [...inTabelle.filter(x => !inPaketen.includes(x)), ...T.filter(z => !z[3] && !alle.includes(dateiVon(z[0]) + '.webp')).map(z => z[0])];
const ungenutzt = [...inPaketen.filter(x => !inTabelle.includes(x)), ...alle.filter(f => f.startsWith('fa-'))];
ok('tabelle_dateien', inTabelle.length > 0 && inTabelle.length === inPaketen.length && !fehlt.length && !ungenutzt.length, `fehlt=${fehlt.slice(0, 8)} ungenutzt=${ungenutzt.slice(0, 8)}`);
// Klein genug, dass eine Liste mit zehn Logos schnell da ist. Eine Fassung des Artifacts darf höchstens 512 Dateien haben, gut 150 davon sind keine Logos.
const zuGross = [...pakete].flatMap(([n, L]) => [...L.filter(x => x.bild.length > 24e3).map(x => x.id), ...(L.length > 6 || L.reduce((a, x) => a + x.bild.length, 0) > 60e3 ? ['Paket ' + n] : [])]);
ok('dateien_klein', !zuGross.length && alle.length <= 350, `${alle.length} Dateien in logos/ ` + zuGross.join(' '));

const nachIsin = new Map(T.flatMap(z => (z[1] || '').split(' ').filter(Boolean).map(i => [i, dateiVon(z[0])])));

(async () => {
  {
    const s = await seite({hash: '#aktien', warte: 2200});
    const p = s.page;

    /* ---------- Pakete: nur was gezeigt wird, und jedes einmal ---------- */
    const geholt = () => p.$$eval('link[href^="logos/firmen-"]', L => L.map(l => +l.getAttribute('href').match(/\d+/)[0]));
    const paketVon = new Map(T.map(z => [dateiVon(z[0]), z[3]]));
    const gezeigt = (await p.$$eval('.logo i', L => L.map(i => i.className))).map(k => paketVon.get(k));
    const H0 = await geholt();
    ok('pakete_bei_bedarf', gezeigt.length >= 4 && gezeigt.every(n => H0.includes(n)) && new Set(H0).size === H0.length && H0.length <= 30, `gezeigt=${gezeigt} geholt=${H0}`);
    // kommt ein Paket nicht an (Netz kurz weg), wird es beim nächsten Anzeigen noch einmal geholt
    const zweiter = T.find(z => z[3] && !H0.includes(z[3])) || [], [name2] = (zweiter[2] || '').split(',');
    const zeige = () => p.evaluate(n => { let k = document.getElementById('t-fa'); if (!k) { k = document.createElement('div'); k.id = 't-fa'; document.body.append(k); } k.innerHTML = window.anlage?.firma?.({name: n}, 'lg-row') || ''; }, name2);
    const adresse = '**/logos/firmen-' + zweiter[3] + '.css';
    await p.route(adresse, r => r.abort());
    await zeige();
    await p.waitForTimeout(400);
    const ohne = await geholt();
    await p.unroute(adresse);
    await zeige();
    const k0 = await kaputt(p, '#t-fa'), mit = await geholt();
    ok('paket_neuer_versuch', !!name2 && !ohne.includes(zweiter[3]) && mit.includes(zweiter[3]) && !k0.length, `${name2} Paket=${zweiter[3]} nach Fehler=${ohne.includes(zweiter[3])} danach=${mit.includes(zweiter[3])} kaputt=${k0}`);

    /* ---------- Namen und ISIN ---------- */
    const soll = {'BAYERISCHE MOTOREN WERKE AG': 'fa-bmw', 'DEUTSCHE TELEKOM AG': 'fa-telekom', 'SANDISK CORP. REGISTERED SHARES DL -,01': 'fa-sandisk',
      'AMAZON.COM INC.': 'fa-amazon', 'COINBASE GLOBAL INC. CLASS A': 'fa-coinbase', 'BANCO SANTANDER SA': 'fa-santander', 'MERCK & CO. INC.': 'fa-merckus',
      'ING GROEP N.V.': 'ing', 'DEUTSCHE BANK AG': 'deutsche-bank', 'Eli Lilly and Co': 'fa-lilly', 'Alphabet Inc Class A': 'fa-alphabet', 'Walt Disney Company (The)': 'fa-disney',
      'Deutsche Post AG': 'fa-dhl', 'Sartorius AG Participating Preferred': 'fa-sartorius', 'AT&T Inc': 'fa-att', 'E.ON SE': 'fa-eon', '3m Co': 'fa-3m', 'Nestlé': 'fa-nestle',
      'Nike B': 'fa-nike', 'Telefónica': 'fa-telefonica', 'Palantir Technologies Inc Ordinary Shares - Class A': 'fa-palantir', 'Ibm': 'fa-ibm', 'HP Inc': 'fa-hp',
      // Namen, wie sie in den Aktienanleihen, den Top Movers, den Anleihen und den Fonds-Positionen stehen
      'SIEMENS ENERGY AG': 'fa-siemensenergy', 'Omterra AG': 'fa-omterra', 'Siemens Healthineers AG': 'fa-siemenshealthineers', 'INFINEON TECHNOLOGIES AG': 'fa-infineon', 'RHEINMETALL AG': 'fa-rheinmetall', 'BASF SE': 'fa-basf',
      'LVMH MOET HENNESSY LOUIS VUITTON SE': 'fa-lvmh', 'HERMES INTERNATIONAL SA': 'fa-hermes', 'MUENCHENER RUECKVERSICHERUNGS-GESELLSCHAFT AG': 'fa-munichre', 'Munchener Ruckversicherungs-Gesellschaft AG': 'fa-munichre',
      'ROCHE HOLDING AG GS': 'fa-roche', 'VOLKSWAGEN AG VZ': 'fa-vw', 'MERCEDES-BENZ GROUP AG': 'fa-mercedes', 'MERCK KGAA INHABER-AKTIEN O.N.': 'fa-merckde', 'Merck KGaA': 'fa-merckde', 'NEWMONT CORP.': 'fa-newmont',
      'Taiwan Semiconductor Manufacturing Co Ltd ADR': 'fa-tsmc', 'Samsung Electronics Co Ltd': 'fa-samsungelectronics', 'Shell PLC': 'fa-shell', 'AstraZeneca PLC': 'fa-astrazeneca', 'SK hynix Inc': 'fa-skhynix', 'Tencent Holdings Ltd': 'fa-tencent',
      'Alibaba Group Holding Ltd Ordinary Shares': 'fa-alibaba', "L'Oreal SA": 'fa-loreal', 'Iberdrola SA': 'fa-iberdrola', 'Johnson & Johnson': 'fa-johnsonjohnson', 'Prologis Inc': 'fa-prologis', 'Welltower Inc': 'fa-welltower',
      'LBBW': 'fa-lbbw', 'KfW': 'fa-kfw', 'Helaba': 'fa-helaba', 'BayernLB': 'fa-bayernlb', 'EFSF': 'fa-efsf', 'ESM': 'fa-esm', 'Rentenbank': 'fa-rentenbank', 'Münchener Hyp': 'fa-muenchenerhyp', 'VW Leasing': 'fa-vw', 'VW Financial Services': 'fa-vw', 'EDF': 'fa-edf',
      // Porsche SE (Beteiligungen) und Porsche AG (Autos) unterscheiden sich nur in der Rechtsform
      'Porsche SE': 'fa-porschese', 'Porsche Automobil Holding SE Participating Preferred': 'fa-porschese', 'Dr. Ing. h.c. F. Porsche AG Bearer Shares': 'fa-porsche',
      // Anleihen in Fonds: Der Zinssatz hinter dem Namen stört nicht
      'BNP Paribas SA 3.583%': 'fa-bnp', 'Kreditanstalt Fuer Wiederaufbau 0%': 'fa-kfw', 'European Investment Bank 2.375%': 'fa-eib', 'Merck & Co FRN 4.29818%': 'fa-merckus', 'Deutsche Bank AG 1.75%': 'deutsche-bank', 'L OREAL SA FRN Sep28 EMTN': 'fa-loreal',
      // Rechtsformen anderer Länder und Zweigstellen
      'Vestas Wind Systems AS': 'fa-vestas', 'Danske Bank A/S 0.3461%': 'fa-danskebank', 'Swedbank AB (publ) 3.625%': 'fa-swedbank', 'Skandinaviska Enskilda Banken AB (publ) 3.375%': 'fa-seb', 'Cooperatieve Rabobank U.A. 3.875%': 'fa-rabobank', 'Ferrari N V 366%': 'fa-ferrari',
      'Royal Bank of Canada, London Branch': 'fa-royalbankofcanada', 'Deutsche Bank Aktiengesellschaft, Frankfurt Branch 7.375%': 'deutsche-bank', 'UBS AG Stamford Branch 4.632%': 'kvg-ubs', 'Grupo Mexico SAB de CV Class B': 'fa-grupomexico', 'Siemens AG Namen-Akt aus Konv.': 'fa-siemens',
      // Töchter, die nur Geld für die Firma aufnehmen
      'BMW Finance N.V. 1.5%': 'fa-bmw', 'Nestle Finance International Limited 3%': 'fa-nestle', 'Siemens Financieringsmaatschappij N.V. 3.125%': 'fa-siemens', 'BP Capital Markets PLC 3.63%': 'fa-bp', 'Fiserv Funding ULC 2.875%': 'fa-fiserv', 'Telefonica Emisiones S.A.U. 4.881%': 'fa-telefonica',
      'Grenke Finance Plc 7.875%': 'grenke', 'Thermo Fisher Scientific (Finance I) B.V. 0.3061%': 'fa-thermofisherscientific', 'Nordea Bank ABP 0%': 'kvg-nordea', 'ABN AMRO Bank N.V. 3.375%': 'fa-abnamro', 'TotalEnergies Capital International S.A. 3.16%': 'fa-totalenergies',
      // abgekürzte Schreibweisen aus Kurslisten und Fonds
      'Honeywell Intl New': 'fa-honeywell', 'Philip Morris Intl': 'fa-philipmorris', 'Marriott Intl': 'fa-marriott', 'ASML Hldg': 'fa-asml', 'Bk Of Amer FRN 4.76394%': 'fa-bofa', 'Lloyds Bk FRN 2.6871%': 'fa-lloyds',
      'European Invt Bk 1.25%': 'fa-eib', 'Asian Dev Bk Adb FRN 4.20828%': 'fa-adb', 'Abn Amro Bk N.V. FRN 4.50267%': 'fa-abnamro', 'Hsbc Hldgs FRN 3.37%': 'kvg-hsbc',
      // Töchter und frühere Namen mit eigenem Logo
      'TUI Cruises GmbH 5%': 'fa-tuicruises', 'Philips Lighting NV': 'fa-signify', 'Volkswagen Bank GmbH': 'fa-vwbank', 'Adtran Networks': 'fa-adtran', 'AvalonBay Communities Inc': 'fa-avalonbay',
      'Airbnb A': 'fa-airbnb', 'Dell Technologies C': 'fa-dell', 'Blackstone Inc': 'fa-blackstone', 'United Airlines Hldgs.': 'fa-unitedairlines', 'LPKF Laser & Electronics': 'fa-lpkf', 'Robert Bosch GmbH 4%': 'fa-bosch', 'Federal National Mortgage Association 6%': 'fa-fanniemae'};
    // andere Firmen mit ähnlichem Namen, Indizes, Staaten und Unsinn: kein Logo
    const leer = ['NASDAQ 100', 'EURO STOXX 50', 'COCA-COLA EUROPACIFIC PARTNERS PLC', 'Allianz Global Investors', 'Telefonica Deutschland Holding AG', 'Germany (Federal Republic Of) 0%', 'Orange County', 'AG', '', null, 'constructor', '__proto__', '<img src=x>',
      'Hörmann Industries', 'Vistra Corp.', 'EQT Corp', 'Sampo Oyj', 'Shelly Group', 'SEB SA', 'Volvo Car AB', 'Mitsubishi Chemical Group Corp', 'Metro Bank Holdings Plc 12%', 'Hessen Land 2.5%', 'United States Treasury Notes 4.25%', 'France (Republic Of) 366%', 'Italy(Rep Of) 5%', '4.25%',
      'Matchpoint Finance PLC', 'PGE SA', 'International', 'New', 'Neu', 'Bank', 'Development Bank', 'Metropole Television SA', 'Generalitat de Catalunya 4.22%', 'Industrivarden AB C', 'MSCI Europe Index Net Total Return Future Sept 26', 'Finance', 'London Branch', 'Capital Markets PLC'];
    const H = await p.evaluate(({soll, leer, tab}) => {
      const f = window.anlage?.firma;
      if (!f) return null;
      return {tab: tab.map(([d, n]) => [d, n, f({name: n}, 'lg-row')]), soll: Object.keys(soll).map(n => [n, f({name: n}, 'lg-row')]), leer: leer.map(n => [n, f({name: n}, 'lg-row')]),
        isin: f({isin: 'DE0007164600', name: 'ganz anders'}, 'lg-row'), land: f({isin: 'JP3435000009', name: 'SAP SE'}, 'lg-row'),
        neueIsin: f({isin: 'DE000SAP0004', name: 'SAP SE'}, 'lg-row'), nichts: f({}, 'lg-row'),
        ersatz: window.anlage.firmaZeichen({name: 'Neue ZWL Zahnradwerk Leipzig'}, 'lg-row')};
    }, {soll, leer, tab: T.flatMap(z => z[2].split(',').map(n => [dateiVon(z[0]), n.trim()]))});
    ok('firma_da', !!H, 'window.anlage.firma fehlt');
    if (H) {
      const f1 = H.soll.filter(([n, h]) => datei(h) !== soll[n]).map(([n, h]) => n + ' → ' + (datei(h) || 'nichts'));
      ok('namen_erkannt', !f1.length, f1.join(' | '));
      // jeder Name aus der Tabelle führt zu seiner eigenen Zeile (kein Name doppelt vergeben, keiner wird leer)
      const f0 = H.tab.filter(([d, , h]) => datei(h) !== d).map(([d, n, h]) => `${n}: ${datei(h) || 'nichts'} statt ${d}`);
      ok('namen_eindeutig', H.tab.length >= 1350 && !f0.length, `n=${H.tab.length} ` + f0.slice(0, 12).join(' | '));
      const f2 = H.leer.filter(([, h]) => h !== '').map(([n, h]) => n + ' → ' + datei(h));
      ok('keine_verwechslung', !f2.length, f2.join(' | '));
      ok('ersatz_buchstaben', /class="logo mono lg-row"/.test(H.ersatz) && />NZ</.test(H.ersatz), H.ersatz);
      ok('isin_vor_name', datei(H.isin) === 'fa-sap' && H.land === '' && datei(H.neueIsin) === 'fa-sap' && H.nichts === '', JSON.stringify([H.isin, H.land, H.neueIsin, H.nichts]));
    }
    // jedes Logo aus der Tabelle: kommt an, ist höchstens 320 x 128 Pixel groß und füllt seinen Kasten, ohne ihn zu verzerren
    await p.evaluate(N => { document.getElementById('t-fa').innerHTML = N.map(n => window.anlage.firma({name: n}, 'lg-row')).join(''); }, T.map(z => z[2].split(',')[0].trim()));
    const B = await kaputt(p, '#t-fa');
    const G = await p.$$eval('#t-fa .logo i', async L => (await Promise.all(L.map(async b => {
      const c = getComputedStyle(b), i = new Image();
      i.src = c.backgroundImage.slice(5, -2);
      await i.decode().catch(() => {});
      return i.naturalWidth <= 320 && i.naturalHeight <= 128 && c.backgroundSize === 'contain' && c.backgroundRepeat === 'no-repeat' && c.backgroundPosition === '50% 50%' ? null : `${b.className} ${i.naturalWidth}x${i.naturalHeight} ${c.backgroundSize}`;
    }))).filter(Boolean));
    const anzahl = await p.$$eval('#t-fa .logo :is(img, i)', L => L.length);
    ok('bilder_laden', anzahl === T.length && !B.length && !G.length, `n=${anzahl} ` + [...B, ...G].slice(0, 8).join(' | '));
    await p.evaluate(() => document.getElementById('t-fa').remove());

    /* ---------- Top Movers ---------- */
    const schlecht = [];
    let bilder = 0, buchstaben = 0;
    for (const x of maerkte.movers.indizes) {
      await p.click(`label[for=aki-${x.id}]`);
      await p.waitForTimeout(250);
      if (await p.$eval('#akmehr', b => b.getAttribute('aria-expanded') !== 'true' && !b.parentElement.hidden)) { await p.click('#akmehr'); await p.waitForTimeout(250); }
      const R = await p.$$eval('#ak-inhalt li.akr', L => L.map(li => ({k: li.querySelector('button').dataset.k, n: li.querySelector('.akm b').textContent,
        logos: li.querySelectorAll('.akk .logo').length, bild: li.querySelector('.akk .logo :is(img, i)')?.outerHTML || '', text: li.querySelector('.akk .logo')?.textContent.trim() || ''})));
      if (R.length < 4) schlecht.push(`${x.id}: nur ${R.length} Zeilen`);
      for (const r of R) {
        if (r.logos !== 1 || (!r.bild && !/^[A-Z0-9]{1,3}$/.test(r.text))) schlecht.push(`${r.n}: Zeichen=${r.logos} „${r.text}“`);
        if (nachIsin.has(r.k) && datei(r.bild) !== nachIsin.get(r.k)) schlecht.push(`${r.n}: ${datei(r.bild) || 'kein Bild'} statt ${nachIsin.get(r.k)}`);
        if (r.bild) bilder++; else buchstaben++;
      }
      const k = await kaputt(p, '#ak-inhalt');
      if (k.length) schlecht.push('kaputt: ' + k);
    }
    ok('movers_logos', !schlecht.length && bilder >= 4 * buchstaben && buchstaben > 0, `Bilder=${bilder} Buchstaben=${buchstaben} ` + schlecht.slice(0, 6).join(' | '));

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
    const A = await p.$$eval('#v-aa li.bsr', L => L.map(li => ({isin: li.id.slice(4), bild: li.querySelector('.logo :is(img, i)')?.outerHTML || '', text: li.querySelector('.logo')?.textContent.trim() || ''})));
    const bw = new Map(items.map(x => [x.isin, x]));
    const erwartet = {'DEUTSCHE TELEKOM AG': 'fa-telekom', 'BAYERISCHE MOTOREN WERKE AG': 'fa-bmw', 'SIEMENS AG': 'fa-siemens', 'ALLIANZ SE': 'fa-allianz', 'SAP SE': 'fa-sap', 'INFINEON TECHNOLOGIES AG': 'fa-infineon', 'RHEINMETALL AG': 'fa-rheinmetall', 'SIEMENS ENERGY AG': 'fa-siemensenergy'};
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
      return p.$$eval('#anl li.bsr', L => L.map(li => ({isin: li.id.slice(4), bild: li.querySelector('.logo :is(img, i)')?.outerHTML || '', flagge: !!li.querySelector('.logo.flagge svg'), text: li.querySelector('.logo')?.textContent.trim() || ''})));
    };
    const ANL = {telekom: 'fa-telekom', eon: 'fa-eon', bmw: 'fa-bmw', nestle: 'fa-nestle', db: 'fa-db', dhl: 'fa-dhl', siemens: 'fa-siemens', oebb: 'fa-oebb', deutschebank: 'deutsche-bank', commerzbank: 'commerzbank',
      mercedes: 'fa-mercedes', fresenius: 'fa-fresenius', enbw: 'fa-enbw', porsche: 'fa-porschese', lbbw: 'fa-lbbw', bayernlb: 'fa-bayernlb', helaba: 'fa-helaba', nordlb: 'fa-nordlb'};
    // bei den Banken stehen auch Häuser ohne freies Logo: dort bleiben die Buchstaben
    for (const [g, L] of [['firma', await gruppe('firma')], ['bank', await gruppe('bank')]]) {
      const f = L.filter(a => ANL[ekVon.get(a.isin)] ? datei(a.bild) !== ANL[ekVon.get(a.isin)] : !a.bild && !a.text).map(a => ekVon.get(a.isin) + ' → ' + (datei(a.bild) || a.text || 'nichts'));
      ok('anleihen_' + g, L.length >= 40 && L.filter(a => a.bild).length >= .8 * L.length && (g === 'firma' || L.some(a => !a.bild && a.text)) && !f.length, `n=${L.length} Bilder=${L.filter(a => a.bild).length} ` + [...new Set(f)].slice(0, 8).join(' | '));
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
    const karten = () => p.$$eval('#v-meine li.mak', L => L.map(li => ({name: li.querySelector('.makt b').textContent, bild: li.querySelector('.logo :is(img, i)')?.outerHTML || '', flagge: !!li.querySelector('.logo.flagge svg'), text: li.querySelector('.logo')?.textContent.trim() || ''})));
    const K = await karten();
    const karte = t => K.find(k => k.name.toLowerCase().startsWith(t.toLowerCase())) || {};
    ok('meine_logos', Object.values(M).every(Boolean) && K.length === 5 && datei(karte('Deutsche Telekom').bild) === 'fa-telekom' && datei(karte('SAP').bild) === 'fa-sap'
      && datei(karte(fonds.name.slice(0, 12)).bild) === 'kvg-union-investment' && K.filter(k => k.flagge).length === 1 && K.some(k => !k.bild && !k.flagge && k.text), JSON.stringify(M) + ' ' + JSON.stringify(K));
    await s.zu('desktop');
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
