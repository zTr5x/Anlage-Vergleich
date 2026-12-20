#!/usr/bin/env node
/* Aktualisierung des Aktienanleihen-Vergleichs (Datenbank des Artifacts "Anlage-Vergleich").

   Quelle: die öffentliche Liste "Meistgehandelte Aktienanleihen" im Zertifikate-Finder von comdirect.de.
   Die Seite braucht JavaScript, deshalb wird sie im Browser (Playwright/Chromium) geladen.

   Aufrufe:
     node update_aa.js holen --seiten 10 --aus ROH.json
          lädt die Seiten 1..N (je 20 Papiere) und schreibt die gelesenen Zeilen als JSON
     node update_aa.js plan --roh ROH.json --ops-dir OPS [--alt EXPORT]
          baut das Dokument aktienanleihen/liste (alle Papiere in einem Dokument) und schreibt es als
          Datei für db_write_files. Ausgabe: JSON mit "dateien" (mit "vorhanden" und, wenn bekannt, "ifVersion").
          EXPORT: der gespeicherte Stand, als Datei von db_get/db_list (as_file) oder als Ordner mit einer
          JSON-Datei je Dokument. Daraus kommen die Version und, wo die Quelle gerade keine Kurse zeigt
          (Wochenende, Feiertag), Briefkurs und Rendite vom letzten Handelstag (höchstens 7 Tage alt, mit
          "qStand"). Liest der Abruf weniger als halb so viele Papiere wie bisher, wird nichts geschrieben.

   Felder je Papier: isin, wkn, bw (Basiswert), em (Emittent), kup (Kupon % p.a.), fael (Bewertungstag),
   strike (Ausübungspreis), barr (Barriere bzw. Sicherheitslevel, null bei klassischen Aktienanleihen),
   whg, kurs (Kurs des Basiswerts, aus Ausübungspreis und Abstand), puffer (Abstand in % bis zur
   Barriere bzw. zum Ausübungspreis), brief (Briefkurs in %), rend (max. Rendite p.a.), vol (Handelsvolumen),
   kid (Link zum Basisinformationsblatt), idx (true bei Indizes), qStand (Zeitpunkt von brief/rend, wenn
   sie aus einem früheren Abruf stammen). */
'use strict';
const fs = require('fs');
const path = require('path');

const BASIS = 'https://www.comdirect.de/inf/zertifikate/finder/meistgehandelt/aktienanleihen.html';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };

function zahl(s) {
  const t = String(s ?? '').replace(/\u00a0/g, ' ').trim();
  if (!t || /^-+$/.test(t)) return null;
  const m = /-?[\d.]+(,\d+)?/.exec(t);
  if (!m) return null;
  const v = Number(m[0].replace(/\./g, '').replace(',', '.'));
  return isFinite(v) ? v : null;
}
function datum(s) {
  const m = /(\d\d)\.(\d\d)\.(\d\d(\d\d)?)/.exec(String(s || ''));
  if (!m) return null;
  const j = m[3].length === 2 ? '20' + m[3] : m[3];
  return `${j}-${m[2]}-${m[1]}`;
}
const INDEX = /\b(DAX|MDAX|TECDAX|SDAX|EURO ?STOXX|STOXX|S&P|NASDAQ|DOW JONES|NIKKEI|SMI|FTSE|CAC|IBEX|MSCI|HANG SENG|ATX|AEX|RUSSELL)\b/i;

async function holen() {
  const {chromium} = require('playwright');
  const seiten = Math.max(1, Math.min(20, Number(arg('seiten', 10)) || 10));
  const aus = arg('aus', 'aa_roh.json');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({locale: 'de-DE'});
  const page = await ctx.newPage();
  // Bilder, Schriften und Styles werden nicht gebraucht
  await page.route('**/*', r => ['image', 'font', 'stylesheet', 'media'].includes(r.request().resourceType()) ? r.abort() : r.continue());
  const zeilen = [], fehler = [];
  for (let s = 0; s < seiten; s++) {
    const url = s ? `${BASIS}?OFFSET=${s}` : BASIS;
    try {
      for (let v = 0; ; v++) {
        try {
          await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 45000});
          await page.waitForSelector('tr[id^="benchmarkNo_outer_"]', {state: 'attached', timeout: 25000});
          break;
        } catch (e) { if (v >= 1) throw e; await page.waitForTimeout(4000); }
      }
      const L = await page.$$eval('tr[id^="benchmarkNo_outer_"]', rows => rows.map(tr => {
        const z = {};
        for (const td of tr.querySelectorAll('td[data-label], th[data-label]')) {
          const k = td.getAttribute('data-label').trim();
          if (k && !(k in z)) z[k] = td.innerText.replace(/\s+/g, ' ').trim();
          // gekürzte Namen ("…IN..") stehen im title vollständig
          const t = td.querySelector('[title]')?.getAttribute('title');
          if (k && t && /\.\.$/.test(z[k]) && !/\.\.$/.test(t)) z[k] = t.trim();
        }
        const bt = tr.querySelector('td[data-label^="Basiswert("] [title]')?.getAttribute('title');
        if (bt) z._bw = bt.trim();
        const kid = tr.querySelector('a[title^="Basisinformationsblatt"]');
        z._kid = kid ? kid.href : '';
        return z;
      }));
      zeilen.push(...L.map((z, i) => ({...z, _rang: s * 20 + i + 1})));
      console.error(`Seite ${s + 1}: ${L.length} Zeilen`);
    } catch (e) {
      fehler.push({seite: s + 1, fehler: String(e.message || e).slice(0, 200)});
      console.error(`Seite ${s + 1}: Fehler ${e.message}`);
      if (s === 0) break;
    }
    await page.waitForTimeout(1500);
  }
  await browser.close();
  fs.writeFileSync(aus, JSON.stringify({geholt: new Date().toISOString(), quelle: BASIS, zeilen, fehler}));
  console.log(JSON.stringify({zeilen: zeilen.length, fehler}, null, 1));
}

function lesen(z) {
  const isin = String(z.ISIN || '').trim().toUpperCase();
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin)) return null;
  const strikeText = z['Ausübungspreis'] || '';
  const strike = zahl(strikeText);
  const kup = zahl(z['Kupon p.a.']);
  const fael = datum(z['Fälligkeit']);
  if (!(strike > 0) || !(kup > 0) || kup > 60 || !fael) return null;
  const barr = zahl(z['Absich.niveau']);
  const abs = zahl(z['Abstand zum Ausübungspreis']);
  let kurs = zahl(z['(theor.) Kurs Basiswert']);
  if (!(kurs > 0) && abs != null) kurs = strike + abs;
  const whg = (/\b([A-Z]{3})\b/.exec(strikeText) || [])[1] || '';
  const level = barr > 0 ? barr : strike;
  const puffer = kurs > 0 ? Math.round((kurs - level) / kurs * 1000) / 10 : null;
  const bw = String(z._bw || z.Basiswert || '').trim();
  const r = {
    isin, wkn: String(z.WKN || '').trim().toUpperCase(), bw, em: String(z.Emittent || '').trim(),
    kup, fael, strike, barr: barr > 0 ? barr : null, whg, kurs: kurs > 0 ? Math.round(kurs * 100) / 100 : null, puffer,
    brief: zahl(z.Brief), rend: zahl(z['Max. Rendite p.a.']), vol: zahl(z.Handelsvolumen), rang: z._rang,
    idx: INDEX.test(bw),
  };
  if (/^https:\/\/[a-z0-9.-]+\//i.test(z._kid || '')) r.kid = z._kid;
  if (!r.bw || !r.em) return null;
  return r;
}

// Gespeicherter Stand von aktienanleihen/liste: {data, version} oder null. Versteht eine Datei von
// db_get/db_list (JSON, JSON-Liste oder JSONL mit id, data, version) und einen Ordner mit einer
// JSON-Datei je Dokument (dann ist die Version unbekannt, außer die Datei enthält sie).
function altLesen(p) {
  if (!p || !fs.existsSync(p)) return null;
  const recs = [];
  const nimm = (v, name) => {
    if (Array.isArray(v)) { v.forEach(x => nimm(x)); return; }
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v.documents) || Array.isArray(v.docs)) { nimm(v.documents || v.docs); return; }
    if (v.data && typeof v.data === 'object' && !Array.isArray(v.data)) {
      recs.push({id: String(v.id || v.path || name || '').split('/').pop(), data: v.data, version: v.version ?? null});
    } else if (Array.isArray(v.items)) recs.push({id: name || 'liste', data: v, version: null});
  };
  if (fs.statSync(p).isDirectory()) {
    for (const f of fs.readdirSync(p).sort()) {
      if (!f.endsWith('.json')) continue;
      try { nimm(JSON.parse(fs.readFileSync(path.join(p, f), 'utf8')), f.slice(0, -5)); } catch (e) { /* keine JSON-Datei */ }
    }
  } else {
    const txt = fs.readFileSync(p, 'utf8').trim();
    try { nimm(JSON.parse(txt)); } catch (e) {
      for (const l of txt.split('\n')) {
        const t = l.trim();
        if (t.startsWith('{')) try { nimm(JSON.parse(t)); } catch (e2) { /* Zeile überspringen */ }
      }
    }
  }
  return recs.find(r => r.id === 'liste') || null;
}

function plan() {
  const roh = JSON.parse(fs.readFileSync(arg('roh'), 'utf8'));
  const ops = path.resolve(arg('ops-dir', 'ops-aa'));
  fs.mkdirSync(ops, {recursive: true});
  const heute = new Date().toISOString().slice(0, 10);
  const items = [], seen = new Set();
  let verworfen = 0;
  for (const z of roh.zeilen || []) {
    const r = lesen(z);
    if (!r || seen.has(r.isin) || r.fael <= heute) { verworfen++; continue; }
    seen.add(r.isin);
    items.push(r);
  }
  const alt = altLesen(arg('alt'));
  const altItems = new Map((Array.isArray(alt?.data?.items) ? alt.data.items : []).filter(x => x && x.isin).map(x => [x.isin, x]));
  const stopp = grund => { console.log(JSON.stringify({fehler: grund + ', nichts geschrieben', papiere: items.length, bisher: altItems.size})); process.exit(1); };
  if (items.length < 20) stopp('zu wenige Papiere gelesen');
  if (altItems.size >= 40 && items.length < altItems.size / 2) stopp('deutlich weniger Papiere als bisher gelesen');
  // Zeigt die Quelle gerade keine Kurse (Wochenende, Feiertag), gelten die vom letzten Abruf mit Kursen
  const altStand = typeof alt?.data?.stand === 'string' ? alt.data.stand : null;
  let uebernommen = 0;
  for (const r of items) {
    if (r.brief != null || r.rend != null) continue;
    const o = altItems.get(r.isin);
    if (!o || (o.brief == null && o.rend == null)) continue;
    const qs = typeof o.qStand === 'string' ? o.qStand : altStand;
    const t = Date.parse(qs || '');
    if (!(t > 0) || Date.now() - t > 7 * 864e5) continue;
    r.brief = typeof o.brief === 'number' ? o.brief : null;
    r.rend = typeof o.rend === 'number' ? o.rend : null;
    r.qStand = qs;
    uebernommen++;
  }
  const doc = {stand: roh.geholt, quelle: roh.quelle, anzahl: items.length, items};
  const fn = path.join(ops, '0000-aktienanleihen_liste.json');
  fs.writeFileSync(fn, JSON.stringify(doc));
  const eintrag = {op: 'set', collection: 'aktienanleihen', doc_id: 'liste', file_path: fn, vorhanden: !!alt};
  if (alt && alt.version != null) eintrag.ifVersion = alt.version;
  console.log(JSON.stringify({papiere: items.length, bisher: altItems.size, verworfen,
    mitKurs: items.filter(r => r.brief != null && !r.qStand).length, kurseVomLetztenAbruf: uebernommen,
    bytes: fs.statSync(fn).size, dateien: [[eintrag]]}, null, 1));
}

const cmd = process.argv[2];
if (cmd === 'holen') holen().catch(e => { console.error(e); process.exit(1); });
else if (cmd === 'plan') plan();
else { console.error('Aufruf: node update_aa.js holen|plan …'); process.exit(2); }
