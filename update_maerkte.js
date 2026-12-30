#!/usr/bin/env node
/* Marktdaten von comdirect.de für den "Anlage-Vergleich": Edelmetallpreise, Kryptowährungen, Top Movers und Anleihen.

   Die öffentlichen Informer-Seiten von comdirect brauchen JavaScript, deshalb werden sie im Browser
   (Playwright/Chromium) geladen. Gelesen werden nur die Tabellen, die auf den Seiten stehen.

   Aufruf:
     node update_maerkte.js holen --aus ROH.json [--teile rohstoffe,metallverlauf,krypto,kryptoverlauf,movers,anleihen] [--alt-metall EXPORT] [--alt-verlauf EXPORT]
          schreibt {zeit, rohstoffe, metallverlauf, krypto, kryptoverlauf, movers, band, anleihen, fehler} als JSON.
          rohstoffe: {gold|silber|platin|palladium: {usd, diff, diffPz}, eurusd}  (USD je Feinunze)
          metallverlauf: {gold|silber|platin|palladium: [[Tag, USD], …]}  (Preis der Feinunze am Ende jedes Werktags, aufsteigend, bis zu
                     zwanzig Jahre zurück; mit --alt-metall (die Sammlung emkurse) nur die Tage seit dem letzten gespeicherten Preis;
                     weiter mit update_edelmetall.py)
          krypto:    {btc|eth|…: {usd, diffPz, m1, y1}}  (USD je Coin, Veränderungen in US-Dollar; weiter mit update_krypto.py)
          kryptoverlauf: {btc|eth|…: [[Tag, USD], …]}  (Schlusskurse je Tag, aufsteigend, bis zu zehn Jahre zurück; mit --alt-verlauf
                     (die Sammlung krkurse) nur die Tage seit dem letzten gespeicherten Kurs)
          movers:    [{id, name, whg, gewinner: [...], verlierer: [...]}]  (je Index die 10 stärksten
                     und 10 schwächsten Aktien des letzten Handelstags, aus den Top/Flop-Listen)
          band:      [{id, name, wert, pz}]  (Indexstände aus der Kursleiste oben auf jeder Seite)
          anleihen:  {bund: [...], staaten: [...], firmen: [...]}  (aus dem Anleihen-Finder: alle Bundeswertpapiere; alle
                     Staatsanleihen in Euro, darunter die der Bundesländer; Anleihen aller übrigen Herausgeber, die im
                     Direkthandel sind oder in 30 Tagen für mindestens V30_AB Euro gehandelt wurden; außer beim Bund nur
                     Festzins, höchstens 1.000 € Mindestanlage und Handel an deutschen Börsen)
          Mit --alt EXPORT (die Sammlung maerkte) werden bekannte ISINs nicht neu nachgeschlagen. --detailzeit SEKUNDEN (Standard 540), gezählt ab Beginn des Anleihen-Abrufs: nur so lange werden
          Detailseiten für neue Anleihen geholt; der Rest kommt beim nächsten Lauf. EXPORT: Datei von db_get/db_list mit as_file (JSON oder JSONL mit id, data, version) oder ein
          Ordner mit einer JSON-Datei je Dokument.
     node update_maerkte.js plan --roh ROH.json --ops-dir OPS [--alt EXPORT]
          macht daraus die Dokumente maerkte/movers, maerkte/anleihen (Bund und Unternehmen), maerkte/staaten, maerkte/laender
          (Bundesländer und Städte), maerkte/foerder (Förderbanken, EU und ihre Einrichtungen) und maerkte/banken und schreibt
          sie als Dateien für db_write_files (EXPORT wie oben, damit die Versionen bekannt sind);
          gibt {ops, unveraendert, movers, anleihen: {bund, firmen, staaten, laender, foerder, banken}, fehler, dateien: [[{op, path, collection, doc_id,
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

/* ---------- Kryptowährungen ---------- */
const URL_KRYPTO = 'https://www.comdirect.de/inf/maerkte/kryptowaehrungen.html';
// Name auf der Seite (ohne Zusatz in Klammern) -> ID wie in update_krypto.py
const KRYPTO = {bitcoin: 'btc', ethereum: 'eth', solana: 'sol', ripple: 'xrp', xrp: 'xrp', cardano: 'ada', litecoin: 'ltc', polkadot: 'dot',
  tron: 'trx', uniswap: 'uni', algorand: 'algo'};
async function holeKrypto(page) {
  await laden(page, URL_KRYPTO, 'table');
  await page.waitForTimeout(1500);
  const out = {};
  for (const t of await tabellen(page)) for (const z of t.zeilen) {
    // jede Zelle trägt ihre Bezeichnung: „Kürzel“, „Aktuell“, „Perf.. Diff.%“, „Perf.. 1 Monat“, „Perf.. 1 Jahr“
    const feld = wort => z.find(c => c.label.endsWith(wort))?.t || '';
    const name = feld('Kürzel'), id = KRYPTO[name.toLowerCase().split(/[\s(]/)[0]];
    if (!id || out[id] || !/USD/.test(name)) continue;
    const usd = zahl(feld('Aktuell'));
    if (!(usd > 0)) continue;
    out[id] = {usd};
    for (const [k, wort] of [['diffPz', 'Diff.%'], ['m1', '1 Monat'], ['y1', '1 Jahr']]) { const v = zahl(feld(wort)); if (v !== null) out[id][k] = v; }
  }
  if (!Object.keys(out).length) throw new Error('keine Kurse gelesen');
  return out;
}
/* ---------- Tageskurse von Kryptowährungen und Edelmetallen ----------
   „Historische Kurse“ auf den Detailseiten gibt je Abruf 100 Tage als Datei aus, die neuesten zuerst. ids: Kennungen (ID_NOTATION).
   monate: So weit zurück, einen Monat mehr als die Jahre im Chart, damit es den Kurs von vor genau zehn oder zwanzig Jahren gibt.
   kopf: Muss in der ersten Zeile der Datei stehen, sonst gehört die Kennung zu etwas anderem */
const VERLAUF_SEITE = 100, TAG_MS = 864e5;
const VERLAUF = {
  // der Handelsplatz, der am weitesten zurückreicht: Bitstamp, sonst Bitfinex
  krypto: {ids: {btc: 213086262, eth: 213086261, sol: 325191038, xrp: 213086265, ada: 325191580, ltc: 213086266, dot: 325192668, trx: 234033231, uni: 325191213, algo: 325191189},
    monate: 121, kopf: /USD/, seite: URL_KRYPTO, merk: 'alt-verlauf'},
  // US-Dollar je Feinunze, FactSet Forex Rates. Am Wochenende ruht der Handel, die Zeilen dort sind keine eigenen Preise
  metall: {ids: {gold: 1326189, silber: 1288094, platin: 1031430, palladium: 1031431}, monate: 241, kopf: /\(Feinunze\)/, seite: URL_ROH, merk: 'alt-metall', werktags: true},
};
const isoTag = t => new Date(t).toISOString().slice(0, 10);
const werktag = t => { const d = new Date(t).getUTCDay(); return d > 0 && d < 6; };
// [[JJJJ-MM-TT, Schlusskurs in US-Dollar], …] einer Datei, neueste zuerst
function verlaufZeilen(csv, kopf) {
  const z = String(csv).split(/\r?\n/).map(x => x.split(';').map(f => f.trim().replace(/^"|"$/g, ''))), k = z.findIndex(x => x[0] === 'Datum'), i = k < 0 ? -1 : z[k].indexOf('Schluss');
  if (i < 0 || !kopf.test(z[0].join(' '))) throw new Error('keine passenden Kurse');
  return z.slice(k + 1).flatMap(x => { const m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(x[0]), v = zahl(x[i]); return m && v > 0 ? [[`${m[3]}-${m[2]}-${m[1]}`, v]] : []; });
}
// opt.alt: gespeicherte Verläufe. Gibt es einen, kommen nur die Tage danach dazu, mit zehn Tagen Überschneidung: Der letzte
// gespeicherte Kurs war vielleicht noch kein Schlusskurs. Ist der letzte abgeschlossene Tag schon da, gibt es nichts Neues.
// {btc: [[Tag, US-Dollar], …] aufsteigend, …, fehler: []}
async function holeVerlauf(page, w, opt = {}) {
  const alt = opt.alt || ladeExport(arg(w.merk)), heute = new Date(opt.heute || new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'}));
  const beginn = isoTag(new Date(heute).setUTCMonth(heute.getUTCMonth() - w.monate)), out = {fehler: []};
  let fertig = heute - TAG_MS;
  while (w.werktags && !werktag(fertig)) fertig -= TAG_MS;
  const letzter = c => { const a = alt[c]?.data; return Array.isArray(a?.p) && a.p.length ? Date.parse(a.t0) + a.p[a.p.length - 1][0] * TAG_MS : NaN; };
  const offen = (opt.nur || Object.keys(w.ids)).filter(c => !(letzter(c) >= fertig));
  if (offen.length && !String(page.url()).startsWith('https://www.comdirect.de/')) await laden(page, w.seite, 'table');
  for (const c of offen) {
    try {
      const ab = isFinite(letzter(c)) ? isoTag(letzter(c) - 10 * TAG_MS) : beginn, tage = new Map();
      for (let o = 0; o < 90; o++) {
        const z = verlaufZeilen(await page.evaluate(async u => (await fetch(u)).text(),
          `/inf/kursdaten/historic.csv?DATETIME_TZ_START_RANGE_FORMATED=01.01.2000&ID_NOTATION=${w.ids[c]}&INTERVALL=16&WITH_EARNINGS=false&OFFSET=${o}`), w.kopf);
        for (const [t, v] of z) if (t >= ab && !tage.has(t) && (!w.werktags || werktag(t))) tage.set(t, v);
        await page.waitForTimeout(400);
        if (z.length < VERLAUF_SEITE || z[z.length - 1][0] <= ab) break;
      }
      if (!tage.size) throw new Error('keine neuen Tage');
      out[c] = [...tage].sort((x, y) => x[0] < y[0] ? -1 : 1);
    } catch (e) { out.fehler.push(`${c}: ${String(e.message || e).slice(0, 120)}`); }
  }
  if (offen.length && Object.keys(out).length < 2) throw new Error(out.fehler.join('; '));
  return out;
}
const holeKryptoVerlauf = (page, opt) => holeVerlauf(page, VERLAUF.krypto, opt);
const holeMetallVerlauf = (page, opt) => holeVerlauf(page, VERLAUF.metall, opt);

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
  'NAME_COUNTRY_ISSUER', 'NAME_TYPE_ISSUER'];
// "Sitz des Emittenten" -> Ländercode
const LAND_CODE = {deutschland: 'DE', frankreich: 'FR', italien: 'IT', spanien: 'ES', niederlande: 'NL', belgien: 'BE', 'österreich': 'AT',
  finnland: 'FI', irland: 'IE', portugal: 'PT', luxemburg: 'LU', griechenland: 'GR', slowakei: 'SK', slowenien: 'SI', litauen: 'LT',
  lettland: 'LV', estland: 'EE', kroatien: 'HR', zypern: 'CY', malta: 'MT', 'slowakische republik': 'SK', bulgarien: 'BG', 'rumänien': 'RO',
  polen: 'PL', ungarn: 'HU', tschechien: 'CZ', 'tschechische republik': 'CZ', schweden: 'SE', 'dänemark': 'DK', norwegen: 'NO', island: 'IS',
  schweiz: 'CH', liechtenstein: 'LI', 'großbritannien': 'GB', usa: 'US', kanada: 'CA', japan: 'JP', australien: 'AU', israel: 'IL',
  chile: 'CL', argentinien: 'AR', uruguay: 'UY', mexiko: 'MX'};
const STAATEN = new Set(Object.values(LAND_CODE).filter(c => c !== 'DE'));
const KAUFBAR = '&MINIMUM_ORDER_VOLUME_MAX=1000&TRADABLE_AT_EXCHANGE=DEUTSCHE_BOERSEN';
const V30_AB = 5000;  // so viel Umsatz in 30 Tagen (€) muss eine Anleihe außerhalb des Direkthandels haben
// je Teil die Abfragen {q, seiten (höchstens), sort, v30 (Mindestumsatz, nur nach Umsatz sortiert)}
const AN_ABFRAGEN = {
  // Bundeswertpapiere: Staatsanleihen deutscher Emittenten in Euro, Name mit "BUNDESREP"
  bund: [{q: 'ISSUER_TYPE=STAATSANLEIHEN&CURRENCY_TYPE=EURO&ISO_REGION_ISSUER=id_group_country_1&ISO_COUNTRY_ISSUER=iso_country_issuer_DE&SEARCH_VALUE=BUNDESREP'}],
  // alle Staatsanleihen in Euro mit Festzins, auch Bundesländer und Staaten außerhalb des Euroraums
  staaten: [{q: 'ISSUER_TYPE=STAATSANLEIHEN&CURRENCY_TYPE=EURO&TYPE_COUPON=FEST' + KAUFBAR, seiten: 75}],
  // Unternehmen im Direkthandel, dann alle Herausgeber nach dem Umsatz der letzten 30 Tage: Banken, Förderbanken, EU, Unternehmen
  firmen: [{q: 'ISSUER_TYPE=UNTERNEHMENSANLEIHEN&CURRENCY_TYPE=EURO&TYPE_COUPON=FEST&LIVE_TRADING=true' + KAUFBAR, seiten: 30},
    {q: 'CURRENCY_TYPE=EURO&TYPE_COUPON=FEST' + KAUFBAR, sort: 'VOLUME_4_WEEKS', seiten: 140, v30: V30_AB}],
};
const anUrl = (a, off) => AN_URL + a.q + (a.sort ? `&SORT=${a.sort}&SORTDIR=DESCENDING` : '&SORT=DATE_MATURITY&SORTDIR=ASCENDING')
  + AN_SPALTEN.map(c => '&COLUMN=' + c).join('') + (off ? '&OFFSET=' + off : '');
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
// Bei den Staaten nur der Zentralstaat: Der Finder führt auch Regionen und Städte als Staatsanleihen.
// Mit Emittent muss er ein Staat sein ("Frankreich, Republik"), ohne Emittent ("--") muss der Name den Staat nennen.
const STAAT_NAME = {FR: /FRANCE|FRANKREICH/, IT: /ITAL|\bB\.?T\.?P\b|BUONI/, ES: /SPAIN|SPANIEN|ESPA[ÑN]A/, NL: /NETHERLANDS|NEDERLAND|NIEDERLANDE/,
  BE: /BELGIQUE|BELGIUM|BELGIEN|\bOLO\b/, AT: /BUNDESANL|AUSTRIA|STERREICH/, FI: /FINLAND|FINNLAND/, IE: /IRELAND|IRLAND/, PT: /PORTUGAL/, LU: /LUXEMB/,
  GR: /GREECE|GRIECHENLAND|HELLENIC/, SK: /SLOVAK|SLOWAK/, LV: /LATVIA|LETTLAND/, EE: /ESTONIA|ESTLAND/, CY: /CYPRUS|ZYPERN/, MT: /MALTA/,
  LT: /LITAUEN|LITHUANIA/, HR: /KROATIEN|CROATIA/, SI: /SLOWENIEN|SLOVENIA/, BG: /BULGARI/, RO: /RUM(Ä|AE)NIEN|ROMANIA/, PL: /POLEN|POLAND/,
  HU: /UNGARN|HUNGARY/, CZ: /TSCHECH|CZECH/, IL: /ISRAEL/, CL: /CHILE/, AR: /ARGENTIN/, UY: /URUGUAY/, MX: /MEXI[KC]O/};
const KEIN_STAAT = /COMUNIDAD|COMUN\.|JUNTA|GENERALITAT|XUNTA|DIPUTACI|AYUNTAMIENTO|REGION|PROVIN|STADT|CITY OF|COMUNE|MUNICIP|GEMEINDE|COMMUNAUT|VLAAMSE|FLEMISH|WALLON|BRUXELLES|BRUSSELS|CAISSE|CADES|UNEDIC|AGENCE|SNCF|ADIF|CASSA DEPOSITI/i;
// Regionen und Städte anderer Länder kommen in keine Gruppe
const REGION = /COMUNIDAD|COMUN\.|JUNTA DE|GENERALITAT|XUNTA|DIPUTACI|AYUNTAMIENTO|REGI[OÓ]N\b|PROVIN[CZ]|COMUNE DI|COMMUNAUT|VLAAMSE|FLEMISH|WALLON|,\s*STADT$/i;
const emittentText = x => (x.emittent && !/^-+$/.test(x.emittent) ? x.emittent : '');
function zentralstaat(x) {
  const em = emittentText(x);
  if (KEIN_STAAT.test(x.name) || KEIN_STAAT.test(em)) return false;
  if (em) return /(Republik|Königreich|Koenigreich|Großherzogtum|Grossherzogtum|,\s*Staat$)/i.test(em);
  return !!STAAT_NAME[x.land]?.test(String(x.name).toUpperCase());
}

/* Herausgeber: Muster, Schlüssel (für Ratings und Filter auf der Seite) und kurzer Name */
const schluessel = n => String(n).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'x';
const BUNDESLAND = [[/^NORDRHEIN-WESTFALEN/i, 'nw', 'Nordrhein-Westfalen'], [/^BADEN-W(Ü|UE)RTTEMBERG/i, 'bw', 'Baden-Württemberg'], [/^BAYERN/i, 'by', 'Bayern'],
  [/^BERLIN/i, 'be', 'Berlin'], [/^BRANDENBURG/i, 'bb', 'Brandenburg'], [/^BREMEN/i, 'hb', 'Bremen'], [/^HAMBURG/i, 'hh', 'Hamburg'], [/^HESSEN/i, 'he', 'Hessen'],
  [/^MECKLENBURG/i, 'mv', 'Mecklenburg-Vorpommern'], [/^NIEDERSACHSEN/i, 'ni', 'Niedersachsen'], [/^RHEINLAND-PFALZ/i, 'rp', 'Rheinland-Pfalz'],
  [/^SAARLAND/i, 'sl', 'Saarland'], [/^SACHSEN-ANHALT/i, 'st', 'Sachsen-Anhalt'], [/^SACHSEN/i, 'sn', 'Sachsen'], [/^SCHLESWIG-HOLSTEIN/i, 'sh', 'Schleswig-Holstein'],
  [/^TH(Ü|UE)RINGEN/i, 'th', 'Thüringen']];
// Förderbanken, die EU und Einrichtungen, die Staaten gemeinsam gehören
const FOERDER = [
  [/EUROP\S* BANK (FOR|F(Ü|UE)R) (RECONSTR|WIEDERAUF)|\bEBRD\b/i, 'ebrd', 'EBRD'], [/INTERNATIONAL (BANK|BK).*(REC|WIEDERAUF)|\bIBRD\b/i, 'weltbank', 'Weltbank'],
  [/INTERNATIONAL DEVELOPMENT ASS|INTL? DEV\S* ASS/i, 'ida', 'IDA (Weltbankgruppe)'],
  // vor der KfW: heißt auch "…kreditanstalt"
  [/LANDESBODENKREDIT|BAYERNLABO/i, 'bayernlabo', 'BayernLabo'], [/INSTITUTO DE CR(É|E)DITO OFICIAL/i, 'ico', 'ICO Spanien'],
  [/KREDITANST|WIEDERAUFBAU|\bKFW\b/i, 'kfw', 'KfW'], [/RENTENBANK/i, 'rentenbank', 'Rentenbank'], [/NRW\.?\s?BANK/i, 'nrwbank', 'NRW.BANK'],
  [/\bLFA\b/i, 'lfa', 'LfA Förderbank Bayern'], [/LANDESKREDITBANK|\bL-BANK\b/i, 'lbank', 'L-Bank'],
  [/EUROP(Ä|AE)ISCHE UNION|EUROPEAN UNION/i, 'eu', 'Europäische Union'], [/EUROP(EAN|(Ä|AE)ISCHE) INVEST(MENT|ITIONS)\s?BANK/i, 'eib', 'Europäische Investitionsbank'],
  [/FINANCIAL STABILITY FACILITY|\bEFSF\b/i, 'efsf', 'EFSF'], [/STABILIT(Ä|AE)TS(MECHANISMUS|\.)|EUROPEAN STABILITY|\bESM\b/i, 'esm', 'ESM'],
  [/COUNCIL OF EUROPE/i, 'ceb', 'Entwicklungsbank des Europarats'], [/ASIAN DEVELOPMENT/i, 'adb', 'Asiatische Entwicklungsbank'],
  [/AFRICAN DEVELOPMENT/i, 'afdb', 'Afrikanische Entwicklungsbank'], [/NORDIC INVESTMENT/i, 'nib', 'Nordische Investitionsbank'],
  [/ASIAN INFRASTRUCTURE/i, 'aiib', 'Asiatische Infrastrukturbank']];
const FOERDER_ART = /F(Ö|OE)RDERBANK|INVESTITIONSBANK|AUFBAUBANK/i;
const BANKEN = [
  [/LANDESBANK BADEN-W|^LBBW\b/i, 'lbbw', 'LBBW'], [/^DEUTSCHE BANK\b/i, 'deutschebank', 'Deutsche Bank'], [/BAYERISCHE LANDESBANK|BAYERNLB/i, 'bayernlb', 'BayernLB'],
  [/COMMERZBANK/i, 'commerzbank', 'Commerzbank'], [/HESSEN-TH(Ü|UE)RINGEN GIRO|HELABA/i, 'helaba', 'Helaba'], [/\bDZ HYP\b/i, 'dzhyp', 'DZ HYP'], [/\bDZ BANK\b/i, 'dzbank', 'DZ BANK'],
  [/M(Ü|UE)NCHENER HYPOTHEKEN/i, 'muenchenerhyp', 'Münchener Hyp'], [/NORDDEUTSCHE LANDESBANK|NORD\/?LB\b/i, 'nordlb', 'Nord/LB'], [/DEUTSCHE PFANDBRIEFBANK/i, 'pbb', 'Deutsche Pfandbriefbank'],
  [/BANK AUSTRIA/i, 'bankaustria', 'Bank Austria'], [/UNICREDIT BANK (AG|GMBH)|HYPOVEREINSBANK/i, 'hvb', 'HypoVereinsbank'], [/AAREAL/i, 'aareal', 'Aareal Bank'],
  [/DEUTSCHE KREDITBANK/i, 'dkb', 'DKB'], [/HAMBURG COMMERCIAL/i, 'hcob', 'Hamburg Commercial Bank'], [/BERLIN HYP\b/i, 'berlinhyp', 'Berlin Hyp'],
  [/DEUTSCHE HYPOTHEKENBANK/i, 'dthypo', 'Deutsche Hypo'], [/\bIKB\b/i, 'ikb', 'IKB'], [/GOLDMAN SACHS/i, 'goldman', 'Goldman Sachs'], [/\bRCI BANQUE\b/i, 'rci', 'RCI Banque'],
  [/FINANCEMENT FONCIER/i, 'cff', 'Compagnie de Financement Foncier'], [/INTESA SANPAOLO/i, 'intesa', 'Intesa Sanpaolo'], [/RABOBANK/i, 'rabobank', 'Rabobank']];
// Banken ohne eigenen Eintrag erkennt man am Namen
const BANK_ART = /BANK\b|SPARKASSE|GIROZENTRALE|\bBANQUE\b|\bBANC[OA]\b|UNICREDIT|RAIFFEISEN|ERSTE GROUP|\bING GROEP|BNP PARIBAS|SOCI(É|E)T(É|E) G(É|E)N(É|E)RALE|CR(É|E)DIT AGRICOLE|SANTANDER|CAIXABANK|MORGAN STANLEY|J\.?P\.? ?MORGAN|CITIGROUP|BARCLAYS|\bHSBC\b|\bUBS\b/i;
const EMITTENTEN = [
  [/DEUTSCHE BAHN/i, 'db', 'Deutsche Bahn'], [/^E\.ON/i, 'eon', 'E.ON'], [/DEUTSCHE POST|\bDHL\b/i, 'dhl', 'DHL Group'],
  [/FRESENIUS MEDICAL/i, 'fmc', 'Fresenius Medical Care'], [/FRESENIUS/i, 'fresenius', 'Fresenius'],
  [/DEUTSCHE TELEKOM/i, 'telekom', 'Deutsche Telekom'], [/VOLKSW(AGEN|\.)? ?FINANCIAL/i, 'vwfs', 'VW Financial Services'],
  [/VOLKSWAGEN LEASING/i, 'vwl', 'VW Leasing'], [/VOLKSWAGEN INTERNATIONAL/i, 'vw', 'Volkswagen'], [/CONTINENTAL/i, 'conti', 'Continental'], [/PORSCHE AUTOMOBIL/i, 'porsche', 'Porsche SE'],
  [/^RWE\b/i, 'rwe', 'RWE'], [/FRAPORT/i, 'fraport', 'Fraport'], [/^BASF\b/i, 'basf', 'BASF'], [/LUFTHANSA/i, 'lufthansa', 'Lufthansa'],
  [/HEIDELBERG MATERIALS/i, 'heidelberg', 'Heidelberg Materials'], [/SYMRISE/i, 'symrise', 'Symrise'], [/^METRO\b/i, 'metro', 'Metro'],
  [/^BAYER AG/i, 'bayer', 'Bayer'], [/KNORR-BREMSE/i, 'knorr', 'Knorr-Bremse'], [/\bHELLA\b/i, 'hella', 'Hella'], [/LANXESS/i, 'lanxess', 'Lanxess'],
  [/H(Ö|OE)RMANN/i, 'hoermann', 'Hörmann Industries'], [/KATJES INTERNATIONAL/i, 'katjes', 'Katjes International'], [/KARLSBERG/i, 'karlsberg', 'Karlsberg Brauerei'],
  [/\bDEAG\b/i, 'deag', 'DEAG'], [/\bKION\b/i, 'kion', 'Kion Group'], [/COVESTRO/i, 'covestro', 'Covestro'],
  [/MTU AERO/i, 'mtu', 'MTU Aero Engines'], [/HOMANN/i, 'homann', 'Homann Holzwerkstoffe'], [/PLATFORM GROUP/i, 'platform', 'The Platform Group'],
  [/^BMW\b/i, 'bmw', 'BMW'], [/^MERCEDES-BENZ/i, 'mercedes', 'Mercedes-Benz'], [/^NESTL(É|E)/i, 'nestle', 'Nestlé'], [/^SIEMENS/i, 'siemens', 'Siemens'],
  [/^ENBW\b/i, 'enbw', 'EnBW'], [/^GRENKE/i, 'grenke', 'Grenke'], [/^TOYOTA/i, 'toyota', 'Toyota'], [/^W(Ü|UE)RTH/i, 'wuerth', 'Würth'],
  [/^S(Ü|UE)DZUCKER/i, 'suedzucker', 'Südzucker'], [/^LINDE\b/i, 'linde', 'Linde'], [/ANHEUSER-BUSCH/i, 'abinbev', 'AB InBev'], [/HOCHTIEF/i, 'hochtief', 'Hochtief'],
  [/DEUTSCHE B(Ö|OE)RSE/i, 'dboerse', 'Deutsche Börse'], [/^TENNET/i, 'tennet', 'TenneT'], [/^SIXT\b/i, 'sixt', 'Sixt'], [/(Ö|OE)BB-/i, 'oebb', 'ÖBB-Infrastruktur'],
  [/ELECTRICIT(É|E) DE FRANCE/i, 'edf', 'EDF'], [/^TELEF(Ó|O)NICA/i, 'telefonica', 'Telefónica'], [/TELECOM ITALIA/i, 'telecomitalia', 'Telecom Italia'],
  [/^(GE CAPITAL|GE AEROSPACE|GENERAL ELECTRIC)/i, 'ge', 'General Electric'], [/SCHALKE 04/i, 'schalke', 'FC Schalke 04'], [/WERDER BREMEN/i, 'werder', 'SV Werder Bremen'],
  [/PSA TRESORERIE/i, 'psa', 'PSA (Stellantis)'], [/WIENER ST(Ä|AE)DTISCHE/i, 'vig', 'Wiener Städtische'],
];
// "Homann Holzwerkstoffe GmbH" -> "Homann Holzwerkstoffe"
const RECHTSFORM = /[\s,]+(?:&\s?Co\.?|AG|SE|GmbH|mbH|KGaA|KG|PLC|LLC|Corp\.?|Inc\.?|Ltd\.?|eG|AB|ASA|Oyj|S\.A\.(?:\/N\.V\.)?|N\.V\.|B\.V\.|S\.p\.A\.|S\.à\.?\s?r\.?\s?l\.?|L\.P\.|U\.A\.|e\.V\.)(?=[\s,]|$)/gi;
function kurzerName(em, name) {
  const roh = em || huebsch(String(name).replace(/^\d+([.,]\d+)?\s?%\s+/, '').split(/\s+(?:ANLEIHE|MTN|MEDIUM|MED\.|EO-|INH|IHS|BDS|V\.\s?\d|\d\d\.\d\d\.\d\d)/i)[0]);
  const n = roh.replace(/\s*[[(][^\])]*[\])]/g, '').replace(RECHTSFORM, ' ').replace(/\s*-Girozentrale-|\s+Girozentrale\b/i, '').replace(/\s+/g, ' ').trim();
  return (n || roh || String(name)).slice(0, 60).trim();
}
function bundesland(x) {
  const em = emittentText(x), s = em || String(x.name);
  if (x.land && x.land !== 'DE') return null;
  if (/EMISSIONSKONSORTIUM/i.test(em) || /^(BUNDESLAENDER|KONSORTIUM)\b.*L(Ä|AE)NDERSCH/i.test(x.name)) return ['landgemeinsam', 'Mehrere Bundesländer'];
  if (/,\s*(LAND|FREISTAAT|FREIE)\b/i.test(s) || /^SAARLAND$/i.test(s)) for (const [re, k, n] of BUNDESLAND) if (re.test(s)) return ['land' + k, n];
  const stadt = /^LANDESHAUPTSTADT\s+(.+)$/i.exec(em) || /^(.+?),\s*(?:LANDESHAUPT)?STADT$/i.exec(em);
  if (stadt) return [('stadt' + schluessel(stadt[1])).slice(0, 20), 'Stadt ' + stadt[1]];
  if (/ST(Ä|AE)DTEANLEIHE/i.test(em)) { const n = em.replace(/\s+\d+$/, ''); return [schluessel(n), n]; }
  return null;
}
// Gruppe und Herausgeber einer Anleihe: {g, ek, e} oder null, wenn sie in keine Gruppe gehört
function einordnen(teil, x) {
  const em = emittentText(x), name = String(x.name || '');
  // einige Bundesanleihen stehen nur in den anderen Abfragen
  if (teil === 'bund' || /^DEUTSCHLAND,\s*BUNDESREP/i.test(em)) return {g: 'bund'};
  const aus = L => L.find(([re]) => re.test(em || name) || re.test(name));
  const mit = (g, t) => (t ? {g, ek: t[1], e: t[2]} : (e => ({g, ek: schluessel(e), e}))(kurzerName(em, name)));
  // ohne Emittent nur bei den Treffern der Staatsanleihen: "BANK OF IRELAND" ist nicht der Staat
  if ((em || teil === 'staaten') && zentralstaat(x)) return STAATEN.has(x.land) ? {g: 'staaten'} : null;
  const bl = bundesland(x);
  if (bl) return {g: 'laender', ek: bl[0], e: bl[1]};
  if (REGION.test(em || name)) return null;
  const f = aus(FOERDER);
  if (f || x.typ === 'supranational' || FOERDER_ART.test(em || name)) return mit('foerder', f);
  if (teil === 'staaten') return null;
  const b = aus(BANKEN);
  if (b) return mit('banken', b);
  const u = aus(EMITTENTEN);
  return u || !BANK_ART.test(em || name) ? mit('firmen', u) : mit('banken', null);
}
// g: Gruppe aus einordnen()
function anleiheRaus(g, x) {
  if (x.rendite === null || !(x.kurs > 0)) return true;
  if (g === 'bund') return /KUPONS PER|O\.\s?ZINSSCH|INFLATIONSINDEX/i.test(x.name);
  if ((g === 'staaten' || g === 'laender') && STAAT_RAUS.test(x.name)) return true;
  // sehr hohe Rendite oder ein Kurs unter 40 % ohne gewöhnliche Rendite deutet auf einen Zahlungsausfall hin; sehr lange
  // Anleihen mit kleinem Kupon (Bund 2052, Frankreich 2072) kosten auch ohne jedes Ausfallrisiko oft weniger als 40 %
  return x.rendite > 25 || (x.kurs < 40 && !(x.rendite < 8));
}
const GLEICHZEITIG = 3;  // so viele Detailseiten auf einmal
async function holeAnleihen(page, opt = {}) {
  const heute = new Date();
  const alt = opt.alt || ladeExport(arg('alt'));
  // bekannte Anleihen aus allen Listen aller alten Dokumente
  const cache = new Map();
  for (const d of Object.values(alt)) for (const L of Object.values(d.data || {})) if (Array.isArray(L)) for (const x of L) if (x?.id && x?.isin) cache.set(String(x.id), x);
  const out = {fehler: [], treffer: {}};
  // Detailseiten nur so lange, wie der Lauf Zeit hat (--detailzeit Sekunden ab hier, also mit den Listen, Standard 9 Minuten):
  // was nicht mehr drankommt, fehlt diesmal und wird beim nächsten Lauf geholt, das schon Geholte steht dann im alten Dokument
  const detailBis = Date.now() + Math.max(0, Number(opt.detailzeit ?? arg('detailzeit', '540')) || 0) * 1000;
  const gesehen = new Set();
  for (const [teil, abfragen] of Object.entries(AN_ABFRAGEN)) {
    const roh = new Map();
    out.treffer[teil] = 0;
    for (const a of abfragen) {
      try {
        await laden(page, anUrl(a, 0), 'table tbody tr');
        let s = await anleihenSeite(page);
        out.treffer[teil] += s.treffer;
        const seiten = Math.min(a.seiten || 25, Math.ceil(s.treffer / 20));
        const genug = z => !a.v30 || mengeAus(z.handelsvolumen30tage?.t) >= a.v30;
        for (let o = 0; ; ) {
          for (const z of s.zeilen) if (z.idn && genug(z) && !gesehen.has(z.idn) && !roh.has(z.idn)) roh.set(z.idn, z);
          // nach Umsatz sortiert: ab hier wird zu wenig gehandelt
          if (a.v30 && s.zeilen.length && !genug(s.zeilen[s.zeilen.length - 1])) break;
          if (++o >= seiten) break;
          await laden(page, anUrl(a, o), 'table tbody tr');
          s = await anleihenSeite(page);
        }
      } catch (e) { out.fehler.push(`${teil}: ${String(e.message || e).slice(0, 160)}`); }
    }
    const liste = [];
    for (const z of roh.values()) {
      gesehen.add(z.idn);
      const f = k => z[k] || {t: '', ti: ''};
      const voll = x => (!x.t || /\.\.$/.test(x.t) ? x.ti || x.t : x.t);
      const name = voll(f('name')).replace(/\s+/g, ' ').trim();
      const kurs = zahl(f('aktuell').t);
      if (!name || !(kurs > 0)) continue;
      const nom = f('nominale').t;
      liste.push({land: LAND_CODE[f('sitzdesemittenten').t.trim().toLowerCase()] || null,
        id: z.idn, name, emittent: voll(f('emittent')) || null, typ: f('emittentenkategorie').t || null,
        kurs, datum: tagAus(f('datum').t, heute), rendite: /%/.test(f('rendite').t) ? zahl(f('rendite').t) : null,
        faellig: tagAus(f('fälligkeit').t, heute), kupon: /%/.test(nom) ? zahl(nom) : null, kupontyp: f('kupontyp').t || null,
        zins: f('zinszahlungsintervall').t || null, naechster: tagAus(f('zinszahlungstermin').t, heute),
        v30: mengeAus(f('handelsvolumen30tage').t), stz: zahl(f('stückzinsen').t), mdur: zahl(f('modifizierteduration').t),
        min: zahl(f('mindestanlage').t), stk: zahl(f('stückelung').t)});
    }
    // Stammdaten von der Detailseite (steht schon im HTML): ISIN, WKN, genauer Kupon, Ausgabedatum, Volumen.
    // Was in den alten Dokumenten steht, wird nicht neu geholt; was in keine Gruppe gehört oder ausgeschlossen ist, gar nicht.
    let neu = 0, spaeter = 0;
    const offen = [];
    for (const x of liste) {
      const c = cache.get(x.id);
      if (c) {
        Object.assign(x, {isin: c.isin, wkn: c.wkn ?? null, ausgabe: c.ausgabe ?? null, volumen: c.volumen ?? null});
        if (typeof c.kupon === 'number' && x.kupon !== null && Math.abs(c.kupon - x.kupon) < 0.01) x.kupon = c.kupon;
        continue;
      }
      x.isin = null;
      const g = einordnen(teil, x);
      if (g && !anleiheRaus(g.g, x)) offen.push(x);
    }
    let i = 0;
    const arbeiter = async () => {
      while (i < offen.length) {
        const x = offen[i++];
        if (Date.now() >= detailBis) { spaeter++; continue; }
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
    };
    await Promise.all(Array.from({length: GLEICHZEITIG}, arbeiter));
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
  const schritte = {rohstoffe: holeRohstoffe, metallverlauf: holeMetallVerlauf, krypto: holeKrypto, kryptoverlauf: holeKryptoVerlauf, movers: holeMovers, anleihen: holeAnleihen};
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
  if (erg.krypto) kurz.krypto = Object.keys(erg.krypto);
  for (const v of ['metallverlauf', 'kryptoverlauf']) if (erg[v]) kurz[v] = Object.fromEntries(Object.entries(erg[v]).map(([c, t]) => [c, t.length]));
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

const BUND_ART = [[/UNV\.?\s?SCHATZ/i, 'bubill'], [/BUNDESSCHATZ/i, 'schatz'], [/BUNDESOBL/i, 'obl']];
const GRUEN_ISIN = new Set(['DE0001030708']); // Grüne Bundesanleihe 2020 (2030): steht bei comdirect ohne "GRUENE" im Namen
// Teile des Rohlaufs als Listen für die Dokumente: ohne Ausschlüsse, je ISIN einmal, nach Fälligkeit sortiert
// Der Finder zeigt die Fälligkeit mit zweistelligem Jahr: liegt sie mehr als ein Jahr vor dem Stand, ist eine noch gehandelte
// Anleihe erst im nächsten Jahrhundert fällig (Österreich 20.09.17 ist 2117, nicht 2017)
function faelligJahr(t, stand) {
  if (typeof t !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(t)) return t;
  return t < String(+stand.slice(0, 4) - 1) + stand.slice(4) ? String(+t.slice(0, 4) + 100) + t.slice(4) : t;
}
// Pfandbrief: 'h' durch Immobilienkredite gedeckt, 'o' durch Kredite an Staat und Gemeinden, true ohne nähere Angabe;
// die Deutsche Pfandbriefbank gibt auch gewöhnliche Anleihen aus
const pfandArt = n => (/\bOPF\b|\b(OE|Ö)FF\.?\s?PF/i.test(n) ? 'o' : /\bHPF\b|\bHYPF\b|YP\.?-?\s?PF/i.test(n) ? 'h' : /PFANDBR(?!IEFBANK)|PFD?BR/i.test(n) ? true : null);
const GRUPPEN = ['bund', 'firmen', 'staaten', 'laender', 'foerder', 'banken'];
// alle Teile des Rohlaufs als Listen je Gruppe: ohne Ausschlüsse, je ISIN einmal, nach Fälligkeit sortiert
function anleihenListen(an, zeit) {
  const stand = String(zeit || new Date().toISOString()).slice(0, 10);
  const grenze = new Date(Date.parse(stand) - 7 * 864e5).toISOString().slice(0, 10);
  const doc = {raus: {}};
  const nachIsin = new Map();
  for (const teil of ['bund', 'staaten', 'firmen']) for (const x of an[teil] || []) {
    const wo = x && x.id && x.name ? einordnen(teil, x) : null, g = wo?.g || 'andere';
    if (!wo || anleiheRaus(g, x) || !x.isin || !x.faellig) { doc.raus[g] = (doc.raus[g] || 0) + 1; continue; }
    const r = {id: String(x.id), isin: x.isin, wkn: x.wkn, kupon: kurzZahl(x.kupon, 4), kurs: kurzZahl(x.kurs, 4), datum: x.datum,
      rendite: kurzZahl(x.rendite, 3), faellig: faelligJahr(x.faellig, stand), zins: x.zins, stz: kurzZahl(x.stz, 4),
      mdur: kurzZahl(x.mdur, 3), min: kurzZahl(x.min, 2), stk: kurzZahl(x.stk, 2), v30: kurzZahl(x.v30, 0), ausgabe: x.ausgabe,
      volumen: kurzZahl(x.volumen, 0)};
    if (r.datum && r.datum < grenze) r.alt = true;  // Kurs älter als eine Woche: nicht in Zinskurve und Aufschlag
    if (g === 'bund') {
      r.art = (BUND_ART.find(([re]) => re.test(x.name)) || [null, 'anl'])[1];
      const s = /SER\.?\s?(\d{2,4})/i.exec(x.name);
      if (s && r.art === 'obl') r.serie = +s[1];
      if (/GRUENE?\b/i.test(x.name) || GRUEN_ISIN.has(r.isin)) r.gruen = true;
    } else if (g === 'staaten') {
      r.land = x.land;
    } else {
      r.ek = wo.ek; r.e = wo.e;
      if (x.land && g !== 'laender') r.land = x.land;
      const p = pfandArt(x.name);
      if (p && (g === 'banken' || g === 'foerder')) r.pfand = p;
      if (/NACHR|SUBORD/i.test(x.name)) r.nachrang = true;
    }
    for (const k of Object.keys(r)) if (r[k] === null || r[k] === undefined) delete r[k];
    // dieselbe ISIN an mehreren Handelsplätzen: die mit dem jüngsten Kurs
    const vor = nachIsin.get(r.isin);
    if (vor && (vor.r.datum || '') >= (r.datum || '')) continue;
    nachIsin.set(r.isin, {g, r});
  }
  for (const g of GRUPPEN) doc[g] = [...nachIsin.values()].filter(z => z.g === g).map(z => z.r)
    .sort((a, b) => a.faellig.localeCompare(b.faellig) || (a.kupon ?? 0) - (b.kupon ?? 0));
  return doc;
}
// Ein Dokument darf höchstens 256 KiB groß sein: sonst fallen die am wenigsten gehandelten Anleihen weg
const PLATZ = 240000;
function passend(liste) {
  const gross = x => Buffer.byteLength(JSON.stringify(x)) + 1;
  let summe = liste.reduce((n, x) => n + gross(x), 0);
  if (summe <= PLATZ) return liste;
  const weg = new Set();
  for (const x of [...liste].sort((a, b) => (a.v30 ?? 0) - (b.v30 ?? 0))) { if (summe <= PLATZ) break; weg.add(x); summe -= gross(x); }
  return liste.filter(x => !weg.has(x));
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
    const l = anleihenListen(roh.anleihen, roh.zeit), quelle = 'comdirect Anleihen-Finder';
    res.anleihen = {bund: l.bund.length, firmen: l.firmen.length};
    // nur vollständige Läufe schreiben: sonst bleibt das alte Dokument stehen
    const zuWenig = (id, g) => {
      const n = l[g].length, m = Array.isArray(alt[id]?.data?.[g]) ? alt[id].data[g].length : 0;
      return n < 30 ? `nur ${n}` : m >= 2 * n ? `nur ${n} statt ${m}` : '';
    };
    const w = [['Bundeswertpapiere', zuWenig('anleihen', 'bund')], ['Unternehmensanleihen', zuWenig('anleihen', 'firmen')]].filter(x => x[1]);
    if (w.length) res.fehler.push(`anleihen: ${w.map(([t, z]) => `${z} ${t}`).join(' und ')}, nicht geschrieben`);
    else vormerken('maerkte', 'anleihen', {stand: roh.zeit, bund: l.bund, firmen: passend(l.firmen), raus: l.raus, quelle});
    // jede weitere Gruppe in einem eigenen Dokument (ein älterer Rohlauf hat sie noch nicht)
    for (const g of ['staaten', 'laender', 'foerder', 'banken']) {
      if (!l[g].length && !(g === 'staaten' && Array.isArray(roh.anleihen.staaten)) && !alt[g]) continue;
      res.anleihen[g] = l[g].length;
      const z = zuWenig(g, g);
      if (z) res.fehler.push(`${g}: ${z} Anleihen, nicht geschrieben`);
      else vormerken('maerkte', g, {stand: roh.zeit, [g]: passend(l[g]), raus: l.raus, quelle});
    }
  }
  res.ops = ops.length;
  if (ops.length) res.dateien = [ops];
  console.log(JSON.stringify(res, null, 1));
}

module.exports = {holeAnleihen, holeKrypto, holeKryptoVerlauf, holeMetallVerlauf};
const cmd = require.main === module ? process.argv[2] : null;
if (require.main !== module) { /* als Modul geladen: nichts ausführen */ }
else if (cmd === 'holen') holen().catch(e => { console.error(e); process.exit(1); });
else if (cmd === 'plan') planen();
else { console.error('Aufruf: node update_maerkte.js holen --aus ROH.json [--teile rohstoffe,metallverlauf,krypto,kryptoverlauf,movers,anleihen] | plan --roh ROH.json --ops-dir OPS [--alt EXPORT.json]'); process.exit(2); }
