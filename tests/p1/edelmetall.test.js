// Task 6: Edelmetalle getrennt in Physisch und Digital, Tabelle mit Preisen je Größe.
const fs = require('fs');
const {seite, ok, ende} = require('./hilfe');
const UNZE = 31.1034768;
const GROESSEN = ['1 g', '10 g', '1 Unze', '50 g', '100 g', '250 g', '500 g', '1 kg'];
// Metallpreise aus dem Datenexport (dieselben Daten, die die Seite im Test bekommt)
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + (process.env.EXPORT || 'live-export-neu') + '/edelmetalle.jsonl';
const doc = fs.readFileSync(EXP, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).find(x => x.id === 'liste').data;
// „109.854 €“ / „1.288,40 €“ → Zahl
const zahl = t => { const s = String(t || '').replace(/[^\d,−-]/g, '').replace(',', '.').replace('−', '-'); return s === '' ? NaN : Number(s); };
// so formatiert die Seite: unter 1.000 € mit Cent, darüber ganze Euro
const fmt = v => (v < 1000 ? new Intl.NumberFormat('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2}).format(v)
  : new Intl.NumberFormat('de-DE', {maximumFractionDigits: 0}).format(Math.round(v))) + '\u00a0€';
const tabelle = p => p.evaluate(() => {
  const t = document.getElementById('emgr');
  if (!t) return null;
  return {kopf: [...t.querySelectorAll('thead th')].map(th => th.textContent.trim()),
    zeilen: [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent.trim()))};
});
const metall = async (p, m) => { await p.click(`label[for=emm-${m}]`); await p.waitForTimeout(900); };
(async () => {
  {
    const s = await seite({hash: '#edelmetalle', warte: 2500});
    const p = s.page;
    await metall(p, 'silber'); await metall(p, 'gold');
    const t = await tabelle(p);
    const erste = t ? t.zeilen.map(z => z[0]) : [];
    ok('acht_groessen', t && t.zeilen.length === 8 && JSON.stringify(erste) === JSON.stringify(GROESSEN), JSON.stringify(erste));
    const held = await p.evaluate(() => document.getElementById('empreis').textContent.trim());
    const unze = t?.zeilen.find(z => z[0] === '1 Unze');
    ok('unze_gleich_preis', !!unze && unze[1] === fmt(zahl(held)) && Math.abs(zahl(unze[1]) - zahl(held)) <= 0.5, `held=${held} zeile=${JSON.stringify(unze)}`);
    const kg = t?.zeilen.find(z => z[0] === '1 kg');
    const soll = 1000 * doc.metalle.gold.eur / UNZE;
    ok('kilo', !!kg && Math.abs(zahl(kg[1]) - soll) <= 1, `zeile=${JSON.stringify(kg)} soll=${soll.toFixed(2)}`);
    const goldOhneUst = t ? !t.kopf.some(k => /Umsatzsteuer/.test(k)) : false;
    await metall(p, 'silber');
    const ts = await tabelle(p);
    const i = ts ? ts.kopf.findIndex(k => k.includes('19 % Umsatzsteuer')) : -1;
    const kgS = ts?.zeilen.find(z => z[0] === '1 kg');
    const gutS = i > 0 && kgS && Math.abs(zahl(kgS[i]) - 1.19 * zahl(kgS[1])) <= 1;
    ok('silber_ust', goldOhneUst && gutS, `goldOhneUst=${goldOhneUst} kopfSilber=${JSON.stringify(ts?.kopf)} kg=${JSON.stringify(kgS)}`);
    const g = await p.evaluate(() => ({phys: document.querySelectorAll('#eml-phys li').length,
      physInWp: [...document.querySelectorAll('#eml li button[data-id]')].filter(b => b.dataset.id.startsWith('phys-')).length,
      wp: document.querySelectorAll('#eml li').length, ph: document.getElementById('emph')?.textContent, dh: document.getElementById('emdh')?.textContent}));
    ok('getrennt', g.phys === 1 && g.physInWp === 0 && g.wp >= 1 && g.ph === 'Physisch: Barren und Münzen' && g.dh === 'Digital: Wertpapiere', JSON.stringify(g));
    // Die Barren-Zeile steht in ihrer eigenen Liste und klappt trotzdem auf
    await p.click('#eml-phys button.bsk');
    await p.waitForTimeout(600);
    const auf = await p.evaluate(() => { const b = document.querySelector('#eml-phys button.bsk'), d = document.querySelector('#eml-phys .bsd');
      return {aria: b?.getAttribute('aria-expanded'), offen: !!d && !d.hidden, text: (d?.textContent || '').slice(0, 40)}; });
    ok('barren_klappt_auf', auf.aria === 'true' && auf.offen && /Steuer/.test(auf.text), JSON.stringify(auf));
    await s.zu('preise');
  }
  {
    // Ein Metall ohne Preis im gespeicherten Dokument
    const s = await seite({hash: '#edelmetalle'});
    await s.ctx.addInitScript(() => {
      const use0 = window.claude.use;
      window.claude.use = async n => {
        const x = await use0(n);
        if (n !== 'db' || !x) return x;
        return {...x, collection: c => {
          const q = x.collection(c);
          if (c !== 'edelmetalle') return q;
          return {...q, onSnapshot: (cb, err) => q.onSnapshot(snap => cb({...snap, docs: snap.docs.map(d => d.id !== 'liste' ? d
            : {...d, data: () => { const v = d.data(); if (v && v.metalle) delete v.metalle.platin; return v; }})}), err)};
        }};
      };
    });
    await s.page.reload();
    await s.page.waitForTimeout(2500);
    await metall(s.page, 'platin');
    const t = await tabelle(s.page);
    const werte = t ? t.zeilen.flatMap(z => z.slice(1)) : [];
    const nan = await s.page.evaluate(() => /NaN/.test(document.body.innerText));
    ok('ohne_preis', t && t.zeilen.length === 8 && werte.length >= 8 && werte.every(w => w === '–') && !nan, `werte=${JSON.stringify(werte.slice(0, 4))} NaN=${nan}`);
    await s.zu('ohne_preis');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
