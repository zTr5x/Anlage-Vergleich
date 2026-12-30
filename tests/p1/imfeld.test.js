// Aufgeklappte Zeilen: Kein Text ragt aus seinem Kasten, in keinem Bereich und bei keiner Fensterbreite.
// Und bei Anleihen und Festgeld stehen Steuer- und Inflationsrechner nur oben, nicht noch einmal in jeder Zeile.
// NUR=an,fg,… führt einzelne Bereiche aus.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende} = require('./hilfe');
const kurz = x => JSON.stringify(x).slice(0, 900);
const BREITEN = [1716, 1280, 1000, 700, 390, 320];
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
// Zeilen aufklappen: von jeder Sorte (hier zählt das Logo-Kürzel, die Unterzeile und die Länge des Namens) genug, dass auch lange Wörter dabei sind
const klappAuf = (p, sel, n) => p.evaluate(async ({sel, n}) => {
  let auf = 0;
  for (const b of document.querySelectorAll(sel)) {
    if (auf >= n) break;
    if (!b.checkVisibility()) continue;
    if (b.getAttribute('aria-expanded') === 'false') b.click();
    auf++;
  }
  await new Promise(f => setTimeout(f, 250));
  return auf;
}, {sel, n});
// Jedes Stück Text gegen den Innenraum seines Kastens und jeden Kasten gegen das Fenster
const raus = (p, view) => p.evaluate(view => {
  const out = [], r = document.createRange();
  for (const k of document.querySelectorAll(`${view} .bsb, ${view} .bsn, ${view} .fglinks`)) {
    if (!k.checkVisibility()) continue;
    const s = getComputedStyle(k), b = k.getBoundingClientRect(), re = b.right - (k.matches('.bsb') ? parseFloat(s.paddingRight) : 0), li = b.left + (k.matches('.bsb') ? parseFloat(s.paddingLeft) : 0);
    if (b.right > innerWidth + .5) out.push(['Kasten', Math.round(b.right - innerWidth), k.innerText.slice(0, 40)]);
    const w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
    for (let t; (t = w.nextNode());) {
      if (!t.data.trim() || t.parentElement.closest('.sr, svg, [hidden]')) continue;
      r.selectNodeContents(t);
      for (const q of r.getClientRects()) if (q.width > 1 && (q.right > re + 1 || q.left < li - 1)) { out.push([Math.round(q.right - re), t.data.trim().slice(0, 60)]); break; }
    }
  }
  return out;
}, view);

const LAEUFE = {
  async an() {
    const s = await seite({hash: '#anleihen', w: BREITEN[0], h: 1000, warte: 2600}, RUHIG), p = s.page;
    for (const g of ['bund', 'staat', 'land', 'foerder', 'bank', 'firma']) {
      await p.click(`label[for=angr-${g}]`); await p.waitForTimeout(250);
      await p.click('label[for=anlz-alle]'); await p.waitForTimeout(350);
      // beim Bund alle Arten: Anleihe, Obligation, Schatzanweisung, Bubill und die grünen
      if (g === 'bund') await p.evaluate(async () => { const m = document.getElementById('analle'); if (!m.hidden) m.click(); await new Promise(f => setTimeout(f, 200)); });
      const n = await klappAuf(p, '#anl li.bsr > button.bsk', g === 'bund' ? 85 : 15);
      const doppelt = await p.evaluate(() => [...document.querySelectorAll('#anl .stx, #anl .inf, #anl .stxk, #anl .infk')].map(e => e.id || e.className));
      ok('an_zeile_ohne_rechner_' + g, n > 5 && !doppelt.length, kurz([n, doppelt.slice(0, 4)]));
      for (const w of BREITEN) {
        await p.setViewportSize({width: w, height: 1000}); await p.waitForTimeout(120);
        const R = await raus(p, '#v-anleihen');
        ok(`an_${g}_${w}`, !R.length, `${R.length} ` + kurz(R.slice(0, 5)));
      }
      await p.setViewportSize({width: BREITEN[0], height: 1000});
    }
    // oben stehen beide Rechner weiterhin
    ok('an_rechner_oben', await p.evaluate(() => ['stx-an', 'inf-an'].every(i => document.getElementById(i)?.checkVisibility())), 'fehlt oben');
    await s.zu('an');
  },
  async fg() { await liste('fg', 'festgeld', '#fgl li.bsr > button.bsk', 40, async p => {
    const doppelt = await p.evaluate(() => [...document.querySelectorAll('#fgl .stx, #fgl .inf, #fgl .stxk, #fgl .infk')].map(e => e.id || e.className));
    ok('fg_zeile_ohne_rechner', !doppelt.length, kurz(doppelt.slice(0, 4)));
    ok('fg_rechner_oben', await p.evaluate(() => ['stx-fg', 'inf-fg'].every(i => document.getElementById(i)?.checkVisibility())), 'fehlt oben');
  }); },
  async bs() { await liste('bs', 'bausparen', '#v-bauspar li.bsr > button.bsk', 30); },
  async aa() { await liste('aa', 'aktienanleihen', '#v-aa li.bsr > button.bsk', 15); },
  async dl() { await liste('dl', 'darlehen', '#v-darlehen li.bsr > button.bsk', 30); },
  async em() { await liste('em', 'edelmetalle', '#v-edelmetalle li.bsr > button.bsk', 20); },
  async kr() { await liste('kr', 'krypto', '#v-krypto button.bsk', 20); },
  async av() { await liste('av', 'altersvorsorge', '#v-vorsorge li.bsr > button.bsk', 25); },
  async rv() { await liste('rv', 'rentenversicherung', '#v-rv li.bsr > button.bsk', 51); },
  async lv() { await liste('lv', 'lebensversicherung', '#v-lv li.bsr > button.bsk', 20); },
  async rlv() { await liste('rlv', 'risikolebensversicherung', '#v-rlv li.bsr > button.bsk', 20); },
  async bu() { await liste('bu', 'berufsunfaehigkeit', '#v-bu li.bsr > button.bsk', 22); },
};
async function liste(k, hash, sel, n, extra) {
  const s = await seite({hash: '#' + hash, w: BREITEN[0], h: 1000, warte: 2600}, RUHIG), p = s.page;
  const auf = await klappAuf(p, sel, n), view = '#' + await p.evaluate(sel => document.querySelector(sel)?.closest('.view')?.id || 'nichts', sel);
  ok(k + '_zeilen_offen', auf > 3, `${auf} Zeilen, ${view}`);
  await extra?.(p);
  for (const w of BREITEN) {
    await p.setViewportSize({width: w, height: 1000}); await p.waitForTimeout(150);
    const R = await raus(p, view);
    ok(`${k}_${w}`, !R.length, `${R.length} ` + kurz(R.slice(0, 5)));
  }
  await s.zu(k);
}
(async () => {
  const nur = (process.env.NUR || Object.keys(LAEUFE).join(',')).split(',');
  for (const n of nur) await LAEUFE[n]();
  ende();
})().catch(e => { console.log('FAIL abbruch: ' + e.stack.slice(0, 500)); process.exit(1); });
