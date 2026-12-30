// Edelmetalle: Preis, Chart und Kennzahlen kommen vom Metall selbst (Euro je Feinunze), nicht von einem Wertpapier darauf.
// Kaufwege getrennt in Physisch und Digital, Tabelle mit Preisen je Größe.
const fs = require('fs');
const {seite, ok, ende, faktenPruefen, SCHLIMM} = require('./hilfe');
const UNZE = 31.1034768;
const GROESSEN = ['1 g', '10 g', '1 Unze', '50 g', '100 g', '250 g', '500 g', '1 kg'];
// Metallpreise aus dem Datenexport (dieselben Daten, die die Seite im Test bekommt)
const lies = s => fs.readFileSync('/tmp/claude-0/s/621507983099/scratchpad/' + (process.env.EXPORT || 'live-export-neu') + `/${s}.jsonl`, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const doc = lies('edelmetalle').find(x => x.id === 'liste').data, KURSE = Object.fromEntries(lies('emkurse').map(x => [x.id, x.data]));
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const METALLE = [['gold', 'Gold'], ['silber', 'Silber'], ['platin', 'Platin'], ['palladium', 'Palladium']];
const TAG = 864e5, HEUTE = Date.UTC(...doc.spotZeit.slice(0, 10).split('-').map((x, i) => i === 1 ? x - 1 : +x));
// Veränderung bis zum Preis von jetzt, unabhängig von der Seite gerechnet: letzter Preis am oder vor dem Tag vor n Monaten
function seit(m, n) {
  const h = new Date(HEUTE), z = Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - n, h.getUTCDate()), t0 = Date.parse(KURSE[m].t0);
  const v = KURSE[m].p.filter(([t]) => t0 + t * TAG <= z).pop()[1];
  return (doc.metalle[m].eur / v - 1) * 100;
}
const spz = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '±') + new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d}).format(Math.abs(v)) + ' %';
const glatt = t => String(t ?? '').replace(/\s+/g, ' ').trim();
// ändert die gespeicherten Dokumente, bevor die Seite sie bekommt: aendern(pfad, daten) → neue Daten oder null (gibt es nicht)
async function mitDaten(s, aendern) {
  await s.ctx.addInitScript(quelle => {
    const aendern = (0, eval)('(' + quelle + ')'), use0 = window.claude.use;
    window.claude.use = async n => {
      const x = await use0(n);
      if (n !== 'db' || !x) return x;
      const um = (pfad, d) => { const v = d.exists === false ? null : aendern(pfad, JSON.parse(JSON.stringify(d.data()))); return {...d, exists: !!v, data: () => v}; };
      return {...x, doc: p => { (window.__abrufe ||= []).push(p); const d = x.doc(p); return {...d, get: () => d.get().then(r => um(p, r))}; },
        collection: c => { const q = x.collection(c); return {...q, onSnapshot: (cb, err) => q.onSnapshot(snap => cb({...snap, docs: snap.docs.map(d => um(c + '/' + d.id, d))}), err)}; }};
    };
  }, String(aendern));
  await s.page.reload();
  await s.page.waitForTimeout(2200);
}
const lage = p => p.evaluate(() => {
  const t = q => document.querySelector(q)?.textContent ?? null, el = document.getElementById('emchart');
  return {note: t('#emcnote'), pz: t('#emcnote b'), label: el.getAttribute('aria-label') || '', achse: [...el.querySelectorAll('.ax')].map(x => x.textContent), linie: !!el.querySelector('path.ln'), leer: el.querySelector('.leer')?.textContent || '',
    zahlen: [...document.querySelectorAll('#emstats .stat')].map(x => [x.querySelector('b').textContent, x.querySelector('span').textContent]), per: document.querySelector('input[name=emper]:checked')?.value,
    zu: [...document.querySelectorAll('input[name=emper]')].filter(r => r.disabled).map(r => r.value), hist: t('#emhist'), wissen: t('#emwis'), karte: document.querySelector('.emcard')?.innerText || '', alles: document.getElementById('v-edelmetalle').innerText};
});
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
const LAEUFE = {
  async preise() {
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
  },
  async ohne_preis() {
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
  },
  async chart() {
    // Preis je Feinunze in Euro bis zum Preis von jetzt; eine Auswahl „Kurs von“ gibt es nicht mehr
    const s = await seite({hash: '#edelmetalle', warte: 1500}, RUHIG), p = s.page;
    p.setDefaultTimeout(6000);
    await mitDaten(s, (pfad, d) => d);
    const MON = [['m1', 1], ['m6', 6], ['y1', 12], ['y3', 36], ['y5', 60], ['y10', 120], ['y20', 240]];
    for (const [m, n] of METALLE) {
      if (m !== 'gold') await metall(p, m);
      for (const [per, mon] of m === 'gold' ? MON : [MON[2], MON[6]]) {
        await p.click(`label[for=emp-${per}]`);
        await p.waitForTimeout(150);
        const x = await lage(p), soll = spz(seit(m, mon));
        ok(`chart_${m}_${per}`, x.linie && glatt(x.pz) === soll && x.label.startsWith(n + 'preis ') && glatt(x.note).includes('je Feinunze') && !SCHLIMM.test(x.alles), JSON.stringify({soll, pz: x.pz, label: x.label, note: x.note, leer: x.leer}));
        ok(`chart_${m}_${per}_achse`, x.achse.filter(a => a.includes('€')).length >= 3 && !x.achse.some(a => a.includes('%')), JSON.stringify(x.achse));
      }
    }
    const x = await lage(p);
    ok('ohne_kurs_von', !/Kurs von/.test(x.karte) && !/Xetra-Gold|WisdomTree|ETC/.test(x.karte) && await p.evaluate(() => !document.getElementById('emref')), x.karte.slice(0, 300));
    // am Fadenkreuz: ganz rechts der Preis von oben, ganz links der erste nach 20 Jahren
    await metall(p, 'gold');
    await p.click('label[for=emp-y20]');
    await p.focus('#emchart');
    const rechts = glatt(await p.textContent('#emchart .tip')), oben = glatt(await p.textContent('#empreis'));
    await p.keyboard.press('Home');
    const links = glatt(await p.textContent('#emchart .tip'));
    ok('fadenkreuz', rechts.includes(oben) && rechts.includes('je Feinunze') && /2006/.test(links) && !/2006/.test(rechts), JSON.stringify({oben, rechts, links}));
    // Wertpapiere stehen nur noch unten: kein Knopf zum Chart, kein Abruf ihrer Kurse
    await p.click('#eml button.bsk');
    await p.waitForTimeout(200);
    const u = await p.evaluate(() => ({text: document.querySelector('#eml .bsd').innerText, knopf: document.querySelectorAll('#v-edelmetalle [data-chart]').length, abrufe: [...new Set(window.__abrufe.filter(a => a.startsWith('emkurse/')))]}));
    ok('wertpapiere_nur_unten', !/Im Chart/.test(u.text) && u.knopf === 0 && u.abrufe.length === 4 && u.abrufe.every(a => /^emkurse\/(gold|silber|platin|palladium)$/.test(a)), JSON.stringify(u).slice(0, 400));
    await s.zu('chart');
  },
  async zahlen() {
    // Kennzahlen, Barren, Rechner und Erklärung nennen das Metall, nicht ein Wertpapier
    const s = await seite({hash: '#edelmetalle', warte: 2000}, RUHIG), p = s.page;
    p.setDefaultTimeout(6000);
    for (const [m, n] of METALLE) {
      if (m !== 'gold') await metall(p, m);
      const x = await lage(p), d = doc.metalle[m], z = Object.fromEntries(x.zahlen.map(([a, b]) => [b, glatt(a)]));
      ok(`zahlen_${m}`, z['in einem Jahr'] === spz(d.perf.y1, 1) && z['pro Jahr in 5 Jahren'] === spz(d.pa.y5, 1) && z['pro Jahr in 10 Jahren'] === spz(d.pa.y10, 1) && z['größter Rückgang seit 2006'] === spz(d.dd, 1), JSON.stringify(z));
      const barren = await p.evaluate(() => [...document.querySelectorAll('#eml-phys .fk')].find(k => k.lastElementChild.textContent === '1 Jahr')?.firstElementChild.textContent);
      ok(`barren_${m}`, glatt(barren) === spz(d.perf.y1, 1), String(barren));
      ok(`rechner_${m}`, glatt(x.hist).includes(`${n}preis`) && glatt(x.hist).includes(spz(d.pa.y10, 1)) && glatt(x.hist).includes(spz(d.perf.y1, 1)), x.hist);
      ok(`wissen_${m}`, new RegExp(`${n}preis.*seit 2006.*${Math.round(-d.dd)} %`, 'i').test(glatt(x.wissen)) && !/Xetra-Gold lag|WisdomTree/.test(x.wissen), glatt(x.wissen).slice(-260));
    }
    // Vergleich über alle Anlagearten: Barren rechnen mit dem Metallpreis, bei Silber, Platin und Palladium geht die Umsatzsteuer ab
    const f = (await faktenPruefen(p, {em: METALLE.map(([m]) => 'phys-' + m)})).em;
    ok('vergleich_fakten', f.da === 4 && !f.fehlt && !f.laedt && !f.fehler.length, JSON.stringify(f));
    for (const [m, ust] of [['gold', 1], ['silber', 1.19]]) {
      const e = await p.evaluate(m => window.anlage.emVgl('phys-' + m, {A: 10000, J: 5}), m), soll = 1e4 / ust * (1 + doc.metalle[m].perf.y5 / 100) - 1e4;
      ok(`vergleich_${m}`, e.ertrag?.art === 'rueck' && Math.abs(e.ertrag.summe - soll) < .01 && e.fragen.zusage[1].includes('seit 2006'), JSON.stringify([e.ertrag, soll, e.fragen.zusage]));
    }
    await s.zu('zahlen');
  },
  async ohne_verlauf() {
    // direkt nach der Umstellung oder wenn comdirect nicht antwortet: kein Verlauf, keine Kennzahlen, alles andere geht
    const s = await seite({hash: '#edelmetalle', warte: 1500}, RUHIG), p = s.page;
    p.setDefaultTimeout(6000);
    await mitDaten(s, (pfad, d) => { if (pfad.startsWith('emkurse/')) return null; if (pfad === 'edelmetalle/liste') for (const x of Object.values(d.metalle)) for (const k of ['perf', 'pa', 'dd', 'ab']) delete x[k]; return d; });
    const x = await lage(p);
    ok('ohne_verlauf', !x.linie && x.leer === 'Der Kursverlauf folgt mit der nächsten Aktualisierung.' && !x.note && !x.zahlen.length && x.zu.length === 7 && !SCHLIMM.test(x.alles), JSON.stringify([x.leer, x.note, x.zahlen, x.zu]));
    const y = await p.evaluate(() => ({bar: document.querySelectorAll('#emres .cr').length, hist: document.getElementById('emhist').textContent, phys: document.querySelector('#eml-phys .bsz').innerText, v: window.anlage.emVgl('phys-gold', {A: 1000, J: 3})}));
    ok('ohne_verlauf_rechner', y.bar >= 4 && y.hist === '' && /–/.test(y.phys) && y.v.ertrag === null && !SCHLIMM.test(JSON.stringify(y.v).replace(/null/g, '')), JSON.stringify(y).slice(0, 500));
    await s.zu('ohne_verlauf');
  },
  async kurz() {
    // reicht ein Verlauf nur zwei Jahre zurück, sind längere Zeiträume zu; gezeigt wird der längste. Bei Gold gilt wieder die eigene Wahl
    const s = await seite({hash: '#edelmetalle', warte: 1500}, RUHIG), p = s.page;
    p.setDefaultTimeout(6000);
    await mitDaten(s, (pfad, d) => { if (pfad === 'emkurse/platin') { const a = d.p.length - 540, t = d.p[a][0]; d.t0 = new Date(Date.parse(d.t0) + t * 864e5).toISOString().slice(0, 10); d.p = d.p.slice(a).map(([x, v]) => [x - t, v]); } return d; });
    await p.click('label[for=emp-y10]');
    await metall(p, 'platin');
    let x = await lage(p);
    ok('kurz_laengster', x.per === 'y1' && x.zu.join() === 'y3,y5,y10,y20' && x.linie && glatt(x.note).startsWith('In einem Jahr'), JSON.stringify([x.per, x.zu, x.note]));
    await metall(p, 'gold');
    x = await lage(p);
    ok('kurz_wahl_bleibt', x.per === 'y10' && !x.zu.length && glatt(x.note).startsWith('In 10 Jahren'), JSON.stringify([x.per, x.zu, x.note]));
    await s.zu('kurz');
  },
  async mitte() {
    // der Zeitraum steht in der Mitte über dem Chart, auch auf dem Handy
    for (const w of [1716, 760, 390, 320]) {
      const s = await seite({hash: '#edelmetalle', w, h: 900, warte: 1600}, RUHIG);
      const r = await s.page.evaluate(() => { const m = e => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }, k = document.querySelector('.emcard'), z = document.querySelector('.emper');
        return {um: Math.abs(m(k) - m(z)), breit: z.getBoundingClientRect().width, quer: document.documentElement.scrollWidth - innerWidth, eng: [...z.querySelectorAll('label')].filter(l => l.scrollWidth > l.clientWidth + 1).length}; });
      ok('mitte_' + w, r.um < 1.5 && r.quer <= 0 && !r.eng, JSON.stringify(r));
      await s.zu('mitte_' + w);
    }
  },
};
(async () => {
  for (const n of (process.env.NUR || Object.keys(LAEUFE).join()).split(',')) await LAEUFE[n]().catch(e => ok(n + '_abbruch', false, String(e.message || e).slice(0, 300)));
  ende();
})();
