#!/usr/bin/env node
/* Marktdaten von comdirect.de für den "Anlage-Vergleich": Edelmetallpreise, Top Movers und Anleihen.

   Die öffentlichen Informer-Seiten von comdirect brauchen JavaScript, deshalb werden sie im Browser
   (Playwright/Chromium) geladen. Gelesen werden nur die Tabellen, die auf den Seiten stehen.

   Aufruf:
     node update_maerkte.js holen --aus ROH.json [--teile rohstoffe,movers,anleihen]
          schreibt {zeit, rohstoffe, movers, band, anleihen, fehler} als JSON.
          rohstoffe: {gold|silber|platin|palladium: {usd, diff, diffPz}, eurusd}  (USD je Feinunze)
          movers:    [{id, name, whg, gewinner: [...], verlierer: [...]}]  (je Index die 10 stärksten
                     und 10 schwächsten Aktien des letzten Handelstags, aus den Top/Flop-Listen)
          band:      [{id, name, wert, pz}]  (Indexstände aus der Kursleiste oben auf jeder Seite)
          anleihen:  {bund: [...], firmen: [...], staaten: [...]}  (aus dem Anleihen-Finder: alle Bundeswertpapiere;
                     Euro-Unternehmensanleihen von Emittenten aus dem Euroraum mit Festzins, höchstens 1.000 € Mindestanlage
                     und Börsenhandel; Festzins-Staatsanleihen der anderen Euro-Staaten, nur der Zentralstaat ohne Regionen
                     und Städte, ab 1.000 € an deutschen Börsen)
          Mit --alt EXPORT (das alte Dokument maerkte/anleihen oder die Sammlung maerkte) werden bekannte ISINs nicht neu
          nachgeschlagen. --detailzeit SEKUNDEN (Standard 540), gezählt ab Beginn des Anleihen-Abrufs: nur so lange werden
          Detailseiten für neue Anleihen geholt; der Rest kommt beim nächsten Lauf. EXPORT: Datei von db_get/db_list mit as_file (JSON oder JSONL mit id, data, version) oder ein
          Ordner mit einer JSON-Datei je Dokument.
     node update_maerkte.js plan --roh ROH.json --ops-dir OPS [--alt EXPORT]
          macht daraus die Dokumente maerkte/movers, maerkte/anleihen und maerkte/staaten und schreibt sie als Dateien für db_write_files
          (EXPORT wie oben, am besten die ganze Sammlung maerkte, damit beide Versionen bekannt sind);
          gibt {ops, unveraendert, movers, anleihen: {bund, firmen}, fehler, dateien: [[{op, path, collection, doc_id,
          file_path, vorhanden, ifVersion?}]]} aus. */
'use strict';
const fs = require('fs');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const URL_ROH = 'https://www.comdirect.de/inf/maerkte/rohstoffe.html';

function zahl(s) {
  const t = String(s ?? '').replace(/\u00a0/g, ' ').trim();
  if (!t || /^-+$/.test(t)) return null;
  const m = /[-+−]?[\d.]+(,\d+)?/.exec(t);
  if (!m) return null;
  const v = Number(m[0].replace('−', '-').replace(/\./g, '').replace(',', '.'));
  return isFinite(v) ? v : null;
}

// Alle Tabellen einer Seite als [{kopf: [...], zeilen: [[zelle, ...], ...]}]
async function tabellen(page) {
  return page.$$eval('table', ts => ts.map(t => {
    const kopf = [...t.querySelectorAll('thead th, thead td')].map(c => c.innerText.replace(/\s+/g, ' ').trim());
    const zeilen = [...t.querySelectorAll('tbody tr')].map(tr => [...tr.querySelectorAll('th, td')].map(c => {
      const txt = c.innerText.replace(/\s+/g, ' ').trim();
      const ti = c.querySelector('[title]')?.getAttribute('title') || '';
      const a = c.querySelector('a[href]');
      return {t: txt, ti: ti.trim(), href: a ? a.href : '', label: (c.getAttribute('data-label') || '').trim()};
    }));
    return {kopf, zeilen};
  }));
}

async function laden(page, url, warte) {
  for (let v = 0; ; v++) {
    try {
      const r = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 45000});
      if (r && r.status() >= 400) throw new Error('HTTP ' + r.status());
      if (warte) await page.waitForSelector(warte, {state: 'attached', timeout: 25000});
      else await page.waitForTimeout(2500);
      return;
    } catch (e) {
      if (v >= 1) throw e;
      await page.waitForTimeout(4000);
    }
  }
}

const METALLE = {Gold: 'gold', Silber: 'silber', Platin: 'platin', Palladium: 'palladium'};
async function holeRohstoffe(page) {
  await laden(page, URL_ROH, 'table');
  await page.waitForTimeout(1500);
  const T = await tabellen(page);
  const out = {};
  for (const t of T) {
    const k = t.kopf.map(s => s.toLowerCase());
    const iName = k.indexOf('name'), iAkt = k.indexOf('aktuell'), iWhg = k.findIndex(s => s.startsWith('whg')),
      iDiff = k.indexOf('diff.'), iPz = k.indexOf('diff.%');
    if (iName < 0 || iAkt < 0 || iPz < 0) continue;
    for (const z of t.zeilen) {
      const name = z[iName]?.t.replace(/^Realtime Kurs\s*/, '').trim();
      const id = METALLE[name];
      if (!id || out[id]) continue;
      const whg = iWhg >= 0 ? z[iWhg]?.t : '';
      const usd = zahl(z[iAkt]?.t.replace(/Realtime Kurs/, ''));
      if (whg !== 'USD' || !(usd > 0)) continue;
      out[id] = {usd, diff: iDiff >= 0 ? zahl(z[iDiff]?.t) : null, diffPz: zahl(z[iPz]?.t)};
    }
  }
  // EUR/USD aus der Kursleiste oben auf der Seite (nur als Ersatz, falls die EZB nicht erreichbar ist)
  const leiste = await page.evaluate(() => document.body.innerText.slice(0, 4000));
  const m = /EUR\/USD\s+([\d.,]+)/.exec(leiste);
  if (m) out.eurusd = zahl(m[1]);
  return out;
}

/* ---------- Top Movers ---------- */
const INDIZES = [
  {id: 'dax', name: 'DAX', pfad: 'dax', whg: 'EUR'},
  {id: 'mdax', name: 'MDAX', pfad: 'mdax', whg: 'EUR'},
  {id: 'sdax', name: 'SDAX', pfad: 'sdax', whg: 'EUR'},
  {id: 'estx', name: 'Euro Stoxx 50', pfad: 'eurostoxx-50', whg: 'EUR'},
  {id: 'dow', name: 'Dow Jones', pfad: 'dow-jones', whg: 'USD'},
  {id: 'ndx', name: 'Nasdaq 100', pfad: 'nasdaq-100', whg: 'USD'},
  {id: 'spx', name: 'S&P 500', pfad: 'sp-500', whg: 'USD'},
];
const ISIN = /([A-Z]{2}[A-Z0-9]{9}\d)(?:[/?#]|$)/;
const spalte = (t, z, wort) => {
  // erst über data-label, sonst über die Spaltenköpfe (die bei comdirect doppelt im Text stehen)
  const i = z.findIndex(c => c.label && c.label.toLowerCase().startsWith(wort));
  if (i >= 0) return z[i];
  const k = t.kopf.findIndex(h => h.toLowerCase().startsWith(wort));
  return k >= 0 ? z[k] : null;
};
function zeitAus(s) {
  const m = /(\d\d)\.(\d\d)\.(\d\d)\s+(\d\d):(\d\d)/.exec(String(s || '').replace(/\u00a0/g, ' '));
  return m ? `20${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}` : null;
}
// Kurznamen von comdirect etwas aufräumen: "SANDISK CORP. DL -,01" -> "Sandisk Corp."
const KLEIN = {AG: 'AG', SE: 'SE', SA: 'SA', 'S.A.': 'S.A.', NV: 'NV', 'N.V.': 'N.V.', PLC: 'PLC', KGAA: 'KGaA', 'CO.': 'Co.', CO: 'Co', 'INC.': 'Inc.', INC: 'Inc.', 'CORP.': 'Corp.', CORP: 'Corp.', 'LTD.': 'Ltd.', LTD: 'Ltd.', '&': '&', 'S.P.A.': 'S.p.A.', SPA: 'S.p.A.'};
function huebsch(n) {
  let s = String(n || '').replace(/\s+(DL|EO|SF|LS|CD)\s*-?,\d+/gi, '').replace(/\s+(REGISTERED SHARES|AZIONI NOM).*$/i, '').replace(/\s+(INH(ABER)?(-AKTIEN)?|NAMENS-AKTIEN|O\.?N\.?)(?=\s|$)/gi, '').replace(/\s+/g, ' ').trim();
  if (s && !/[a-zäöü]/.test(s)) s = s.split(' ').map(w => KLEIN[w] || (/^[A-Z]$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');
  return s;
}
function aktienZeilen(T) {
  const t = T.find(x => x.kopf.some(h => /^bezeichnung/i.test(h)) && x.kopf.some(h => /^diff\. ?%/i.test(h)));
  if (!t) return null;
  const out = [];
  for (const z of t.zeilen) {
    const nz = spalte(t, z, 'bezeichnung');
    // sichtbarer Name ("Infineon Technologies"), nur wenn er abgekürzt ist, der volle aus dem title
    const sicht = (nz?.t || '').replace(/\s+/g, ' ').trim();
    const name = (!sicht || /\.\.$/.test(sicht) ? nz?.ti || sicht : sicht).replace(/\s+/g, ' ').trim();
    const pz = zahl(spalte(t, z, 'diff')?.t);
    const kurs = zahl(spalte(t, z, 'aktuell')?.t);
    if (!name || pz === null || !(kurs > 0)) continue;
    const isin = ISIN.exec(nz?.href || '')?.[1] || null;
    out.push({n: huebsch(name).slice(0, 60), isin, kurs, pz, vol: (spalte(t, z, 'volumen')?.t || '').slice(0, 20) || null,
      br: ((b => (!b?.t || /\.\.$/.test(b.t) ? b?.ti || b?.t : b.t))(spalte(t, z, 'branche')) || '').slice(0, 70) || null, zeit: zeitAus(spalte(t, z, 'datum')?.t)});
  }
  return out;
}
async function letzteSeite(page) {
  return page.$$eval('a[href*="OFFSET="]', as => Math.max(0, ...as.map(a => +new URL(a.href, location.href).searchParams.get('OFFSET') || 0)));
}
async function holeMovers(page) {
  const out = [];
  const fehler = [];
  for (const ix of INDIZES) {
    try {
      const url = `https://www.comdirect.de/inf/aktien/topflop/${ix.pfad}.html`;
      await laden(page, url, 'table');
      await page.waitForTimeout(1200);
      const erste = aktienZeilen(await tabellen(page));
      if (!erste || !erste.length) throw new Error('keine Tabelle');
      let alle = erste.slice();
      // Die Seitenleiste zeigt nur einen Ausschnitt: so lange zur höchsten verlinkten Seite springen,
      // bis keine weitere mehr kommt (die Liste ist über alle Seiten nach Veränderung sortiert)
      let max = await letzteSeite(page), cur = 0, hinten = [];
      for (let n = 0; max > cur && n < 8; n++) {
        await laden(page, `${url}?OFFSET=${max}`, 'table');
        await page.waitForTimeout(1200);
        hinten = aktienZeilen(await tabellen(page)) || [];
        cur = max;
        max = await letzteSeite(page);
      }
      if (cur > 0) {
        if (hinten.length < 10 && cur > 1) {
          await laden(page, `${url}?OFFSET=${cur - 1}`, 'table');
          await page.waitForTimeout(1200);
          hinten = (aktienZeilen(await tabellen(page)) || []).concat(hinten);
        }
        alle = alle.concat(hinten);
      }
      // doppelte Zeilen (Seitenwechsel) entfernen, nach Veränderung sortieren
      const seen = new Set();
      alle = alle.filter(r => { const k = r.isin || r.n; if (seen.has(k)) return false; seen.add(k); return true; });
      alle.sort((a, b) => b.pz - a.pz);
      const gew = alle.filter(r => r.pz > 0).slice(0, 10);
      const ver = alle.filter(r => r.pz < 0).slice(-10).reverse();
      out.push({id: ix.id, name: ix.name, whg: ix.whg, gewinner: gew, verlierer: ver});
    } catch (e) {
      fehler.push(`${ix.id}: ${String(e.message || e).slice(0, 120)}`);
    }
  }
  if (!out.length) throw new Error(fehler.join('; ') || 'keine Daten');
  if (fehler.length) out.fehler = fehler;
  return out;
}
// Kursleiste: "DAX 25.465 +1,149", Namen sind teils abgekürzt
const BAND = [[/^DAX$/, 'dax', 'DAX'], [/^MDAX$/, 'mdax', 'MDAX'], [/^TecDAX$/i, 'tecdax', 'TecDAX'], [/^NASDAQ 1/, 'ndx', 'Nasdaq 100'],
  [/^DOW JONE/, 'dow', 'Dow Jones'], [/^S&P ?500/, 'spx', 'S&P 500'], [/^L&S BREN/, 'brent', 'Öl (Brent)'], [/^Gold$/, 'gold', 'Gold'],
  [/^EUR\/USD$/, 'eurusd', 'Euro in US-Dollar'], [/^Bitcoin/, 'btc', 'Bitcoin']];
async function holeBand(page) {
  const roh = await page.evaluate(() => {
    const t = document.querySelector('table');
    return t ? [...t.querySelectorAll('td')].map(td => td.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
  });
  const out = [];
  for (const s of roh) {
    const m = /^(.+?)\s+([\d.]+(?:,\d+)?)\s+([-+−]?\d+(?:,\d+)?)$/.exec(s);
    if (!m) continue;
    const b = BAND.find(([re]) => re.test(m[1].trim()));
    if (!b || out.some(x => x.id === b[1])) continue;
    const wert = zahl(m[2]), pz = zahl(m[3]);
    if (wert === null || pz === null) continue;
    out.push({id: b[1], name: b[2], wert, pz});
  }
  return out;
}

/* ---------- Anleihen ---------- */
const AN_URL = 'https://www.comdirect.de/inf/anleihen/selector/trefferliste.html?';
const AN_SPALTEN = ['PRICE', 'DATETIME_PRICE', 'YIELD_TO_MATURITY', 'RESIDUAL_TERM', 'DATE_MATURITY', 'COUPON', 'NAME_COUPON_PERIOD', 'DATE_NEXT_COUPON',
  'NAME_ISSUER', 'NAME_TYPE_COUPON', 'VOLUME_4_WEEKS', 'ACCRUED_INTEREST', 'MODIFY_DURATION', 'MINIMUM_ORDER_VOLUME', 'INCREMENT_ORDER_VOLUME',
  'NAME_COUNTRY_ISSUER'];
// Euro-Staaten außer Deutschland, deren Anleihen der Finder kennt (Litauen und Kroatien nimmt er nicht als Filter an, Slowenien hat keine)
const STAAT_LAENDER = ['FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'FI', 'IE', 'PT', 'LU', 'GR', 'SK', 'LV', 'EE', 'CY', 'MT'];
// "Sitz des Emittenten" -> Ländercode
const LAND_CODE = {deutschland: 'DE', frankreich: 'FR', italien: 'IT', spanien: 'ES', niederlande: 'NL', belgien: 'BE', 'österreich': 'AT',
  finnland: 'FI', irland: 'IE', portugal: 'PT', luxemburg: 'LU', griechenland: 'GR', slowakei: 'SK', slowenien: 'SI', litauen: 'LT',
  lettland: 'LV', estland: 'EE', kroatien: 'HR', zypern: 'CY', malta: 'MT'};
const KAUFBAR = '&MINIMUM_ORDER_VOLUME_MAX=1000&TRADABLE_AT_EXCHANGE=DEUTSCHE_BOERSEN';
// je Teil: [[Land der Abfrage oder null, Abfrage], ...]
const AN_ABFRAGEN = {
  // Bundeswertpapiere: Staatsanleihen deutscher Emittenten in Euro, Name mit "BUNDESREP"
  bund: [[null, 'ISSUER_TYPE=STAATSANLEIHEN&CURRENCY_TYPE=EURO&ISO_REGION_ISSUER=id_group_country_1&ISO_COUNTRY_ISSUER=iso_country_issuer_DE&SEARCH_VALUE=BUNDESREP']],
  // Unternehmensanleihen von Emittenten aus dem Euroraum: Festzins, ab 1.000 € kaufbar, an deutschen Börsen und im Direkthandel
  firmen: [[null, 'ISSUER_TYPE=UNTERNEHMENSANLEIHEN&CURRENCY_TYPE=EURO&ISO_REGION_ISSUER=id_group_country_1&TYPE_COUPON=FEST&LIVE_TRADING=true' + KAUFBAR]],
  // Staatsanleihen der anderen Euro-Staaten mit Festzins, ab 1.000 € an deutschen Börsen (Direkthandel gibt es für viele nicht)
  staaten: STAAT_LAENDER.map(l => [l, `ISSUER_TYPE=STAATSANLEIHEN&CURRENCY_TYPE=EURO&ISO_REGION_ISSUER=id_group_country_1&ISO_COUNTRY_ISSUER=iso_country_issuer_${l}&TYPE_COUPON=FEST` + KAUFBAR]),
};
const anUrl = (q, off) => AN_URL + q + '&SORT=DATE_MATURITY&SORTDIR=ASCENDING' + AN_SPALTEN.map(c => '&COLUMN=' + c).join('') + (off ? '&OFFSET=' + off : '');
async function anleihenSeite(page) {
  return page.evaluate(() => {
    const t = [...document.querySelectorAll('table')].find(x => /Rendite/.test(x.querySelector('thead')?.innerText || ''));
    const treffer = +(((document.body.innerText.match(/([\d.]+)\s+Treffer/) || [])[1]) || '0').replace(/\./g, '');
    if (!t) return {treffer, zeilen: []};
    const zeilen = [...t.querySelectorAll('tbody tr')].map(tr => {
      const o = {idn: ((tr.querySelector('input[name=SELECTED_VALUE]')?.value || '').split('|')[1] || '').trim()};
      for (const c of tr.querySelectorAll('th[data-label], td[data-label]')) {
        const l = c.getAttribute('data-label').replace(/[\s\u00ad]+/g, '').toLowerCase();
        if (!l || o[l]) continue;
        o[l] = {t: c.innerText.replace(/\s+/g, ' ').trim(), ti: (c.querySelector('[title]')?.getAttribute('title') || '').replace(/\s+/g, ' ').trim()};
      }
      return o;
    });
    return {treffer, zeilen};
  });
}
// "18.12." -> Datum im letzten Jahr; "15.02.27" -> 2027-02-15
function tagAus(s, heute) {
  const t = String(s || '').trim();
  let m = /^(\d\d)\.(\d\d)\.(\d\d)$/.exec(t);
  if (m) return `20${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d\d)\.(\d\d)\.$/.exec(t);
  if (!m) return null;
  let j = heute.getUTCFullYear();
  if (`${m[2]}-${m[1]}` > heute.toISOString().slice(5, 10)) j--;
  return `${j}-${m[2]}-${m[1]}`;
}
function mengeAus(s) {
  const v = zahl(s);
  if (v === null) return null;
  return /Mrd/.test(s) ? v * 1e9 : /Mio/.test(s) ? v * 1e6 : /Tsd/.test(s) ? v * 1e3 : v;
}
const ISIN_GANZ = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
// Zeilen der Stammdaten-Tabellen ("<th>Nominalzinssatz</th><td>0,875 %</td>") als {Bezeichnung: Text}
function stammdaten(h) {
  const o = {};
  const re = /<th[^>]*>\s*([^<]{2,40}?)\s*<\/th>\s*<td[^>]*>([\s\S]{0,600}?)<\/td>/g;
  let m;
  while ((m = re.exec(h))) {
    const k = m[1].trim();
    if (k in o) continue;
    o[k] = m[2].replace(/<[^>]+>/g, ' ').replace(/&#160;|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  }
  return o;
}
// Was nicht in den Vergleich kommt: Zins- und Kapital-Strips, inflationsindexierte Anleihen, Anleihen ohne Rendite
// und solche, deren Kurs auf einen Zahlungsausfall hindeutet (Rendite über 25 % oder Kurs unter 40 %)
const STAAT_RAUS = /INFL|INDEX|\bIDX\b|\bLKD\b|LINKED|STRIP|KUPONS PER|O\.\s?ZINSSCH|B\.?T\.?P\.?\s?ITALIA|\bOATE?I\b/i;
// Bei den Euro-Staaten nur der Zentralstaat: Der Finder führt auch Regionen und Städte als Staatsanleihen.
// Mit Emittent muss er ein Staat sein ("Frankreich, Republik"), ohne Emittent ("--") muss der Name den Staat nennen.
const STAAT_NAME = {FR: /FRANCE|FRANKREICH/, IT: /ITAL|\bB\.?T\.?P\b|BUONI/, ES: /SPAIN|SPANIEN|ESPA[ÑN]A/, NL: /NETHERLANDS|NEDERLAND|NIEDERLANDE/,
  BE: /BELGIQUE|BELGIUM|BELGIEN|\bOLO\b/, AT: /BUNDESANL|AUSTRIA|STERREICH/, FI: /FINLAND|FINNLAND/, IE: /IRELAND|IRLAND/, PT: /PORTUGAL/, LU: /LUXEMB/,
  GR: /GREECE|GRIECHENLAND|HELLENIC/, SK: /SLOVAK|SLOWAK/, LV: /LATVIA|LETTLAND/, EE: /ESTONIA|ESTLAND/, CY: /CYPRUS|ZYPERN/, MT: /MALTA/};
const KEIN_STAAT = /COMUNIDAD|COMUN\.|JUNTA|GENERALITAT|XUNTA|DIPUTACI|AYUNTAMIENTO|REGION|PROVIN|STADT|CITY OF|COMUNE|MUNICIP|GEMEINDE|COMMUNAUT|VLAAMSE|FLEMISH|WALLON|BRUXELLES|BRUSSELS|CAISSE|CADES|UNEDIC|AGENCE|SNCF|ADIF|CASSA DEPOSITI/i;
function zentralstaat(x) {
  const em = x.emittent && !/^-+$/.test(x.emittent) ? x.emittent : '';
  if (KEIN_STAAT.test(x.name) || KEIN_STAAT.test(em)) return false;
  if (em) return /(Republik|Königreich|Koenigreich|Großherzogtum|Grossherzogtum)/i.test(em);
  return !!STAAT_NAME[x.land]?.test(String(x.name).toUpperCase());
}
function anleiheRaus(teil, x) {
  if (x.rendite === null || !(x.kurs > 0)) return true;
  if (teil === 'bund') return /KUPONS PER|O\.\s?ZINSSCH|INFLATIONSINDEX/i.test(x.name);
  if (teil === 'staaten' && (STAAT_RAUS.test(x.name) || !zentralstaat(x))) return true;
  // sehr hohe Rendite oder ein Kurs unter 40 % ohne gewöhnliche Rendite deutet auf einen Zahlungsausfall hin; sehr lange
  // Anleihen mit kleinem Kupon (Bund 2052, Frankreich 2072) kosten auch ohne jedes Ausfallrisiko oft weniger als 40 %
  return x.rendite > 25 || (x.kurs < 40 && !(x.rendite < 8));
}
async function holeAnleihen(page) {
  const heute = new Date();
  const alt = ladeExport(arg('alt'));
  const cache = new Map();
  for (const d of Object.values(alt)) for (const x of [...(d.data?.bund || []), ...(d.data?.firmen || []), ...(d.data?.staaten || [])]) if (x?.id && x?.isin) cache.set(String(x.id), x);
  const out = {fehler: [], treffer: {}};
  // Detailseiten nur so lange, wie der Nachtlauf Zeit hat (--detailzeit Sekunden ab hier, also mit den Listen, Standard 9 Minuten):
  // was nicht mehr drankommt, fehlt diesmal und wird beim nächsten Lauf geholt, das schon Geholte steht dann im alten Dokument
  const detailBis = Date.now() + Math.max(0, Number(arg('detailzeit', '540')) || 0) * 1000;
  for (const [teil, abfragen] of Object.entries(AN_ABFRAGEN)) {
    const roh = new Map();
    out.treffer[teil] = 0;
    for (const [land, q] of abfragen) {
      try {
        // je Land: ohne Treffer gibt es keine Tabelle, deshalb nicht auf Zeilen warten
        await laden(page, anUrl(q, 0), land ? null : 'table tbody tr');
        let s = await anleihenSeite(page);
        if (land && s.treffer > 0 && !s.zeilen.length) { await page.waitForSelector('table tbody tr', {state: 'attached', timeout: 25000}); s = await anleihenSeite(page); }
        // Ein Land, das der Finder nicht als Filter kennt, liefert alle Anleihen der Region: dann nichts davon nehmen
        if (land && s.treffer >= 1000) { out.fehler.push(`${teil} ${land}: ${s.treffer} Treffer, Land wird nicht gefiltert`); continue; }
        out.treffer[teil] += s.treffer;
        const seiten = Math.min(25, Math.ceil(s.treffer / 20));
        for (let o = 0; ; ) {
          for (const z of s.zeilen) if (z.idn && !roh.has(z.idn)) roh.set(z.idn, Object.assign(z, {abfrageLand: land}));
          if (++o >= seiten) break;
          await laden(page, anUrl(q, o), 'table tbody tr');
          s = await anleihenSeite(page);
        }
      } catch (e) { out.fehler.push(`${teil}${land ? ' ' + land : ''}: ${String(e.message || e).slice(0, 160)}`); }
    }
    const liste = [];
    for (const z of roh.values()) {
      const f = k => z[k] || {t: '', ti: ''};
      const voll = x => (!x.t || /\.\.$/.test(x.t) ? x.ti || x.t : x.t);
      const name = voll(f('name')).replace(/\s+/g, ' ').trim();
      const kurs = zahl(f('aktuell').t);
      if (!name || !(kurs > 0)) continue;
      const sitz = LAND_CODE[f('sitzdesemittenten').t.trim().toLowerCase()] || null;
      // eine Staatsanleihe gehört zum abgefragten Land; meldet der Finder ein anderes, bleibt sie draußen
      if (z.abfrageLand && sitz && sitz !== z.abfrageLand) continue;
      const nom = f('nominale').t;
      liste.push({land: sitz || z.abfrageLand || null,
        id: z.idn, name, emittent: voll(f('emittent')) || null,
        kurs, datum: tagAus(f('datum').t, heute), rendite: /%/.test(f('rendite').t) ? zahl(f('rendite').t) : null,
        faellig: tagAus(f('fälligkeit').t, heute), kupon: /%/.test(nom) ? zahl(nom) : null, kupontyp: f('kupontyp').t || null,
        zins: f('zinszahlungsintervall').t || null, naechster: tagAus(f('zinszahlungstermin').t, heute),
        v30: mengeAus(f('handelsvolumen30tage').t), stz: zahl(f('stückzinsen').t), mdur: zahl(f('modifizierteduration').t),
        min: zahl(f('mindestanlage').t), stk: zahl(f('stückelung').t)});
    }
    // Stammdaten von der Detailseite (steht schon im HTML): ISIN, WKN, genauer Kupon, Ausgabedatum, Volumen.
    // Was im alten Dokument steht, wird nicht neu geholt; Strips, Inflationsanleihen und Anleihen ohne Rendite gar nicht.
    let neu = 0, spaeter = 0;
    for (const x of liste) {
      const c = cache.get(x.id);
      if (c?.isin && 'wkn' in c) {
        Object.assign(x, {isin: c.isin, wkn: c.wkn ?? null, ausgabe: c.ausgabe ?? null, volumen: c.volumen ?? null});
        if (typeof c.kupon === 'number' && x.kupon !== null && Math.abs(c.kupon - x.kupon) < 0.01) x.kupon = c.kupon;
        continue;
      }
      x.isin = c?.isin || null;
      if (anleiheRaus(teil, x) || neu >= 450) continue;
      if (Date.now() > detailBis) { spaeter++; continue; }
      try {
        const r = await page.request.get('https://www.comdirect.de/inf/anleihen/detail/uebersicht.html?ID_NOTATION=' + encodeURIComponent(x.id), {timeout: 30000});
        const h = await r.text();
        const sd = stammdaten(h);
        x.isin = ISIN_GANZ.test(sd.ISIN || '') ? sd.ISIN : /\/inf\/anleihen\/([A-Z]{2}[A-Z0-9]{9}\d)\b/.exec(r.url())?.[1] || /<title>[^<]*?\b([A-Z]{2}[A-Z0-9]{9}\d)\b[^<]*<\/title>/.exec(h)?.[1] || x.isin;
        x.wkn = /^[A-Z0-9]{6}$/.test(sd.WKN || '') ? sd.WKN : null;
        const k = zahl(sd.Nominalzinssatz);
        if (k !== null && x.kupon !== null && Math.abs(k - x.kupon) < 0.01) x.kupon = k;
        const a = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(sd.Ausgabedatum || '');
        x.ausgabe = a ? `${a[3]}-${a[2]}-${a[1]}` : null;
        x.volumen = mengeAus(sd.Anleihevolumen || '');
        neu++;
        await page.waitForTimeout(200);
      } catch (e) { if (out.fehler.length < 20) out.fehler.push(`${teil} Details ${x.id}: ${String(e.message || e).slice(0, 80)}`); }
    }
    out[teil] = liste;
    out['neu_' + teil] = neu;
    if (spaeter) out['spaeter_' + teil] = spaeter;
  }
  return out;
}

async function holen() {
  const {chromium} = require('playwright');
  const aus = arg('aus', 'maerkte_roh.json');
  const teile = new Set(String(arg('teile', 'rohstoffe')).split(',').map(s => s.trim()).filter(Boolean));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({locale: 'de-DE'});
  const page = await ctx.newPage();
  // Bilder, Schriften und Styles werden nicht gebraucht; static.comdirect.de und charts.comdirect.de sind nicht erreichbar
  await page.route('**/*', r => {
    const q = r.request();
    let host = '';
    try { host = new URL(q.url()).hostname; } catch {}
    return ['image', 'font', 'stylesheet', 'media'].includes(q.resourceType()) || host !== 'www.comdirect.de' ? r.abort() : r.continue();
  });
  const erg = {zeit: new Date().toISOString(), fehler: []};
  const schritte = {rohstoffe: holeRohstoffe, movers: holeMovers, anleihen: holeAnleihen};
  for (const t of teile) {
    if (!schritte[t]) { erg.fehler.push(`${t}: unbekannter Teil`); continue; }
    try {
      erg[t] = await schritte[t](page);
      if (erg[t]?.fehler) { erg.fehler.push(...erg[t].fehler.map(f => `${t} ${f}`)); delete erg[t].fehler; }
      // die Kursleiste steht auf jeder Seite: einmal mitnehmen
      if (!erg.band) { try { const b = await holeBand(page); if (b.length) erg.band = b; } catch {} }
    } catch (e) { erg.fehler.push(`${t}: ${String(e.message || e).slice(0, 200)}`); }
  }
  await browser.close();
  fs.writeFileSync(aus, JSON.stringify(erg, null, 1));
  const kurz = {zeit: erg.zeit, fehler: erg.fehler};
  if (erg.rohstoffe) kurz.rohstoffe = Object.keys(erg.rohstoffe);
  if (erg.movers) kurz.movers = erg.movers.map(x => `${x.id}:${x.gewinner.length}/${x.verlierer.length}`);
  if (erg.band) kurz.band = erg.band.length;
  if (erg.anleihen) kurz.anleihen = {treffer: erg.anleihen.treffer, bund: erg.anleihen.bund?.length, firmen: erg.anleihen.firmen?.length,
    staaten: erg.anleihen.staaten?.length,
    ohneIsin: [...(erg.anleihen.bund || []), ...(erg.anleihen.firmen || []), ...(erg.anleihen.staaten || [])].filter(x => !x.isin).length,
    neuGeholt: (erg.anleihen.neu_bund || 0) + (erg.anleihen.neu_firmen || 0) + (erg.anleihen.neu_staaten || 0),
    spaeter: (erg.anleihen.spaeter_bund || 0) + (erg.anleihen.spaeter_firmen || 0) + (erg.anleihen.spaeter_staaten || 0)};
  console.log(JSON.stringify(kurz));
}

/* ---------- plan: Dokumente für die Datenbank ---------- */
const crypto = require('crypto');
const path = require('path');
const sha = v => crypto.createHash('sha1').update(JSON.stringify(sortiert(v))).digest('hex').slice(0, 12);
function sortiert(v) {
  if (Array.isArray(v)) return v.map(sortiert);
  if (v && typeof v === 'object') return Object.keys(v).sort().reduce((o, k) => (o[k] = sortiert(v[k]), o), {});
  return v;
}
function ladeExport(p) {
  // einzelnes Dokument (db_get as_file), JSONL (db_list as_file) oder Ordner mit einer JSON-Datei je Dokument: {id: {data, version}}
  const out = {};
  if (!p || !fs.existsSync(p)) return out;
  if (fs.statSync(p).isDirectory()) {
    for (const fn of fs.readdirSync(p).filter(f => f.endsWith('.json'))) {
      let d;
      try { d = JSON.parse(fs.readFileSync(path.join(p, fn), 'utf8')); } catch { continue; }
      if (!d || typeof d !== 'object') continue;
      // mit Hülle {id, data, version} oder nur der Inhalt des Dokuments (dann ist der Dateiname die ID)
      if (d.data && typeof d.data === 'object' && 'version' in d) out[String(d.id || d.path || fn.slice(0, -5)).split('/').pop()] = {data: d.data, version: d.version};
      else out[fn.slice(0, -5)] = {data: d, version: undefined};
    }
    return out;
  }
  const text = fs.readFileSync(p, 'utf8').trim();
  const nimm = d => { if (d && typeof d === 'object' && (d.id || d.path)) out[String(d.id || d.path).split('/').pop()] = {data: d.data || {}, version: d.version}; };
  try { nimm(JSON.parse(text)); return out; } catch {}
  for (const z of text.split('\n')) { try { nimm(JSON.parse(z)); } catch {} }
  return out;
}
const kurzZahl = (x, n = 2) => (typeof x === 'number' && isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : null);

// Emittenten der Unternehmensanleihen: Schlüssel (für Ratings auf der Seite) und kurzer Name
const EMITTENTEN = [
  [/DEUTSCHE BAHN/i, 'db', 'Deutsche Bahn'], [/^E\.ON/i, 'eon', 'E.ON'], [/RENTENBANK/i, 'rentenbank', 'Rentenbank'],
  [/KREDITANST|WIEDERAUFBAU|\bKFW\b/i, 'kfw', 'KfW'], [/DEUTSCHE POST|\bDHL\b/i, 'dhl', 'DHL Group'],
  [/FRESENIUS MEDICAL/i, 'fmc', 'Fresenius Medical Care'], [/FRESENIUS/i, 'fresenius', 'Fresenius'],
  [/DEUTSCHE TELEKOM/i, 'telekom', 'Deutsche Telekom'], [/VOLKSW(AGEN|\.)? ?FINANCIAL/i, 'vwfs', 'VW Financial Services'],
  [/VOLKSWAGEN LEASING/i, 'vwl', 'VW Leasing'], [/CONTINENTAL/i, 'conti', 'Continental'], [/PORSCHE AUTOMOBIL/i, 'porsche', 'Porsche SE'],
  [/^RWE\b/i, 'rwe', 'RWE'], [/FRAPORT/i, 'fraport', 'Fraport'], [/^BASF\b/i, 'basf', 'BASF'], [/LUFTHANSA/i, 'lufthansa', 'Lufthansa'],
  [/HEIDELBERG MATERIALS/i, 'heidelberg', 'Heidelberg Materials'], [/SYMRISE/i, 'symrise', 'Symrise'], [/^METRO\b/i, 'metro', 'Metro'],
  [/^BAYER AG/i, 'bayer', 'Bayer'], [/KNORR-BREMSE/i, 'knorr', 'Knorr-Bremse'], [/\bHELLA\b/i, 'hella', 'Hella'], [/LANXESS/i, 'lanxess', 'Lanxess'],
  [/H(Ö|OE)RMANN/i, 'hoermann', 'Hörmann Industries'], [/KATJES/i, 'katjes', 'Katjes International'],
  [/BAYERISCHE LANDESBANK|BAYERNLB/i, 'bayernlb', 'BayernLB'], [/KARLSBERG/i, 'karlsberg', 'Karlsberg Brauerei'], [/\bDEAG\b/i, 'deag', 'DEAG'],
  [/\bKION\b/i, 'kion', 'Kion Group'], [/COVESTRO/i, 'covestro', 'Covestro'], [/NORDDEUTSCHE LANDESBANK|NORD\/?LB/i, 'nordlb', 'Nord/LB'],
  [/MTU AERO/i, 'mtu', 'MTU Aero Engines'], [/HOMANN/i, 'homann', 'Homann Holzwerkstoffe'], [/PLATFORM GROUP/i, 'platform', 'The Platform Group'],
];
function emittentVon(x) {
  const em = x.emittent && !/^-+$/.test(x.emittent) ? x.emittent : '';
  const s = `${em} ${x.name}`.trim();
  for (const [re, k, n] of EMITTENTEN) if (re.test(em || x.name) || re.test(x.name)) return [k, n];
  // unbekannt: Emittent ohne Rechtsform, sonst der Anfang des Namens
  const roh = em || huebsch(String(x.name).split(/\s+(?:ANLEIHE|MTN|MEDIUM|MED\.|EO-|INH|IHS|V\.\s?\d)/i)[0]);
  const n = (roh.replace(/,?\s+(AG|SE|GmbH|mbH|KGaA|KG|& Co\.?|S\.A\.|N\.V\.)(?=\s|$)/gi, '').replace(/\s+/g, ' ').trim() || roh || s).slice(0, 40);
  return [n.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'x', n];
}
const BUND_ART = [[/UNV\.?\s?SCHATZ/i, 'bubill'], [/BUNDESSCHATZ/i, 'schatz'], [/BUNDESOBL/i, 'obl']];
const GRUEN_ISIN = new Set(['DE0001030708']); // Grüne Bundesanleihe 2020 (2030): steht bei comdirect ohne "GRUENE" im Namen
// Teile des Rohlaufs als Listen für die Dokumente: ohne Ausschlüsse, je ISIN einmal, nach Fälligkeit sortiert
// Der Finder zeigt die Fälligkeit mit zweistelligem Jahr: liegt sie mehr als ein Jahr vor dem Stand, ist eine noch gehandelte
// Anleihe erst im nächsten Jahrhundert fällig (Österreich 20.09.17 ist 2117, nicht 2017)
function faelligJahr(t, stand) {
  if (typeof t !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(t)) return t;
  return t < String(+stand.slice(0, 4) - 1) + stand.slice(4) ? String(+t.slice(0, 4) + 100) + t.slice(4) : t;
}
function anleihenListen(an, zeit, teile) {
  const stand = String(zeit || new Date().toISOString()).slice(0, 10);
  const grenze = new Date(Date.parse(stand) - 7 * 864e5).toISOString().slice(0, 10);
  const doc = {raus: {}};
  for (const teil of teile) {
    doc.raus[teil] = 0;
    const nachIsin = new Map();
    for (const x of an[teil] || []) {
      if (!x || !x.id || !x.name || anleiheRaus(teil, x) || !x.isin || !x.faellig) { doc.raus[teil]++; continue; }
      if (teil === 'staaten' && !STAAT_LAENDER.includes(x.land)) { doc.raus[teil]++; continue; }
      const r = {id: String(x.id), isin: x.isin, wkn: x.wkn ?? null, kupon: kurzZahl(x.kupon, 4), kurs: kurzZahl(x.kurs, 4), datum: x.datum || null,
        rendite: kurzZahl(x.rendite, 3), faellig: faelligJahr(x.faellig, stand), naechster: x.naechster || null, zins: x.zins || null, stz: kurzZahl(x.stz, 4),
        mdur: kurzZahl(x.mdur, 3), min: kurzZahl(x.min, 2), stk: kurzZahl(x.stk, 2), v30: kurzZahl(x.v30, 0), ausgabe: x.ausgabe ?? null,
        volumen: kurzZahl(x.volumen, 0)};
      if (r.datum && r.datum < grenze) r.alt = true;  // Kurs älter als eine Woche: nicht in Zinskurve und Aufschlag
      if (teil === 'bund') {
        r.art = (BUND_ART.find(([re]) => re.test(x.name)) || [null, 'anl'])[1];
        const s = /SER\.?\s?(\d{2,4})/i.exec(x.name);
        if (s && r.art === 'obl') r.serie = +s[1];
        if (/GRUENE?\b/i.test(x.name) || GRUEN_ISIN.has(r.isin)) r.gruen = true;
      } else if (teil === 'staaten') {
        r.land = x.land;
      } else {
        [r.ek, r.e] = emittentVon(x);
        if (x.land) r.land = x.land;
        if (/\bHPF\b|PFANDBR/i.test(x.name)) r.pfand = true;
        if (/NACHR|SUBORD/i.test(x.name)) r.nachrang = true;
      }
      // dieselbe ISIN an mehreren Handelsplätzen: die mit dem jüngsten Kurs
      const vor = nachIsin.get(r.isin);
      if (vor && (vor.datum || '') >= (r.datum || '')) continue;
      nachIsin.set(r.isin, r);
    }
    doc[teil] = [...nachIsin.values()].sort((a, b) => a.faellig.localeCompare(b.faellig) || (a.kupon ?? 0) - (b.kupon ?? 0));
  }
  return doc;
}
function anleihenDoc(an, zeit) {
  const l = anleihenListen(an, zeit, ['bund', 'firmen']);
  return {stand: zeit, bund: l.bund, firmen: l.firmen, raus: l.raus, quelle: 'comdirect Anleihen-Finder'};
}
function staatenDoc(an, zeit) {
  const l = anleihenListen(an, zeit, ['staaten']);
  return {stand: zeit, staaten: l.staaten, raus: l.raus, quelle: 'comdirect Anleihen-Finder'};
}

function planen() {
  const roh = JSON.parse(fs.readFileSync(arg('roh'), 'utf8'));
  const alt = ladeExport(arg('alt'));
  const ordner = path.resolve(arg('ops-dir', 'ops-maerkte'));
  fs.mkdirSync(ordner, {recursive: true});
  const res = {ops: 0, unveraendert: 0, fehler: roh.fehler || [], dateien: []};
  const ops = [];
  const vormerken = (col, id, doc) => {
    const h = sha(doc);
    const vorher = alt[id];
    if (vorher?.data?.h === h) { res.unveraendert++; return; }
    const d = Object.assign({}, doc, {h, aktualisiert: new Date().toISOString()});
    const text = JSON.stringify(d);
    // ein Dokument darf höchstens 256 KiB groß sein: lieber das alte stehen lassen als einen Schreibfehler
    if (Buffer.byteLength(text) > 250000) { res.fehler.push(`${col}/${id}: ${Math.round(Buffer.byteLength(text) / 1024)} KB, zu groß, nicht geschrieben`); return; }
    const fn = path.join(ordner, `${String(ops.length).padStart(4, '0')}-${col}_${id}.json`);
    fs.writeFileSync(fn, text);
    const e = {op: 'set', path: `${col}/${id}`, collection: col, doc_id: id, file_path: fn, vorhanden: !!vorher};
    if (vorher?.version) e.ifVersion = vorher.version;
    ops.push(e);
  };
  if (Array.isArray(roh.movers) && roh.movers.length) {
    const zeile = r => ({n: String(r.n).slice(0, 60), isin: r.isin || null, kurs: kurzZahl(r.kurs, 4), pz: kurzZahl(r.pz, 2), vol: r.vol || null, br: r.br || null, zeit: r.zeit || null});
    const indizes = roh.movers.filter(x => x && x.id && (x.gewinner?.length || x.verlierer?.length)).map(x => ({
      id: x.id, name: x.name, whg: x.whg === 'USD' ? 'USD' : 'EUR',
      gewinner: (x.gewinner || []).slice(0, 10).map(zeile), verlierer: (x.verlierer || []).slice(0, 10).map(zeile)}));
    const band = (roh.band || []).map(b => ({id: b.id, name: b.name, wert: kurzZahl(b.wert, 4), pz: kurzZahl(b.pz, 3)}));
    res.movers = indizes.length;
    if (indizes.length) vormerken('maerkte', 'movers', {stand: roh.zeit, indizes, band, quelle: 'comdirect Informer, Top/Flop-Listen'});
  }
  if (roh.anleihen) {
    const doc = anleihenDoc(roh.anleihen, roh.zeit);
    res.anleihen = {bund: doc.bund.length, firmen: doc.firmen.length};
    // nur vollständige Läufe schreiben: sonst bleibt das alte Dokument stehen
    if (doc.bund.length >= 30 && doc.firmen.length >= 30) vormerken('maerkte', 'anleihen', doc);
    else res.fehler.push(`anleihen: nur ${doc.bund.length} Bundeswertpapiere und ${doc.firmen.length} Unternehmensanleihen, nicht geschrieben`);
    // Staatsanleihen der anderen Euro-Staaten: eigenes Dokument (ein älterer Rohlauf hat sie noch nicht)
    if (Array.isArray(roh.anleihen.staaten)) {
      const sd = staatenDoc(roh.anleihen, roh.zeit);
      res.anleihen.staaten = sd.staaten.length;
      if (sd.staaten.length >= 30) vormerken('maerkte', 'staaten', sd);
      else res.fehler.push(`staaten: nur ${sd.staaten.length} Staatsanleihen, nicht geschrieben`);
    }
  }
  res.ops = ops.length;
  if (ops.length) res.dateien = [ops];
  console.log(JSON.stringify(res, null, 1));
}

const cmd = process.argv[2];
if (cmd === 'holen') holen().catch(e => { console.error(e); process.exit(1); });
else if (cmd === 'plan') planen();
else { console.error('Aufruf: node update_maerkte.js holen --aus ROH.json [--teile rohstoffe,movers,anleihen] | plan --roh ROH.json --ops-dir OPS [--alt EXPORT.json]'); process.exit(2); }
