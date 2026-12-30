// Tagesgeld als Bestandskunde: nur der dauerhafte Zins, keine Aktionen und keine Hinweise für Neukunden oder neues Geld.
// Dazu die Suche über der Liste „Alle Angebote“. NUR=kunde|vergleich|suche prüft einen Teil.
const fs = require('fs');
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const NUR = (process.env.NUR || '').split(',').filter(Boolean), teil = n => !NUR.length || NUR.includes(n);
const kurz = x => JSON.stringify(x).slice(0, 900);
const basis = {aktiv: true, stufenart: 'teil', min: 0, max: null, land: 'Deutschland', rating: 'AAA', typ: 'Direktbank', steuer: true, stand: '2026-12-25', neukunde: null, bedingungen: null, tags: []};
const PRUEF = {
  pa: {...basis, id: 'pa', bank: 'Prüfbank Eins', produkt: 'Tagesgeld', aktion: {zins: 9, max: null, monate: 6, fuer: 'Neugeld (auch Bestandskunden)'}, stufen: [[null, 5.4]], tags: ['neugeld', 'abo'],
    neukunde: 'Der Aktionszins gilt für neues Geld, das vom 26. November bis 21. Dezember 2026 eingezahlt wurde. Der Zins gilt für Neu- und Bestandskunden.',
    bedingungen: 'Nur für Mitglieder. Aktionszins nur für neues Geld. Danach 5,40 %, mit Gehaltseingang bzw. 1.500 € Umsatz 5,90 %. Danach nur 5,40 %. Als Neukunde gilt, wer 12 Monate kein Konto hatte. Zinsen kommen jährlich.'},
  pb: {...basis, id: 'pb', bank: 'Prüfbank Eins', produkt: 'Tagesgeld + neues Girokonto', aktion: {zins: 9.5, max: null, monate: 6, fuer: 'Neukunden'}, stufen: [[null, 5.4]], tags: ['girokonto', 'neugeld'], bedingungen: 'Nur zusammen mit einem neuen Girokonto.'},
  pc: {...basis, id: 'pc', bank: 'Prüfbank Zwei', produkt: 'Startzins', aktion: {zins: 8, max: null, monate: 3, fuer: 'Neukunden'}, stufen: []},
  pd: {...basis, id: 'pd', bank: 'Prüfbank Drei', produkt: 'Tagesgeld', aktion: null, stufen: [[5000, 1], [null, 5]]},
};
const DOCS = fs.readFileSync(`/tmp/claude-0/s/621507983099/scratchpad/${process.env.EXPORT}/angebote.jsonl`, 'utf8').split('\n').filter(Boolean).map(l => { const x = JSON.parse(l); return {id: x.id, ...x.data}; }).filter(o => o.aktiv !== false);
// eigener Dauerzins im Schnitt für A Euro
function dauer(o, A) {
  A = Math.min(A, o.max || Infinity);
  const st = o.stufen || [];
  if (o.stufenart === 'gesamt') return (st.find(([b]) => b == null || A <= b) || st[st.length - 1])[1];
  let s = 0, lo = 0;
  for (const [b, z] of st) { const hi = b ?? Infinity; if (A > lo) s += (Math.min(A, hi) - lo) * z; lo = hi; }
  return s / A;
}
const nf = v => v.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const NEU = /neukund|neugeld|neue[ns]? geld|aktion|startzins|neue[mns]? \S*girokonto|kein kunde|top-zins|erste (?:eröffnete )?extra-konto|gutschrift 3,38/i;
(async () => {
  if (teil('kunde')) {
    const s = await seite({hash: '#tagesgeld', warte: 1800, dazu: {angebote: PRUEF}}), p = s.page;
    const lies = () => p.evaluate(() => {
      const t = id => document.getElementById(id).innerText.replace(/\s+/g, ' ').trim();
      return {bank: t('rBank'), rate: t('rRate'), sub: t('rSub'), badge: t('rBadge'), stats: t('stats'), info: t('info'), hb: t('hbout'), count: t('count').replace(/\u00a0/g, ' '), feld: document.getElementById('bankq').value, wert: document.getElementById('bank').value};
    });
    const kunde = async id => { await p.evaluate(id => document.querySelector(`label[for="${id}"]`).click(), id); await p.waitForTimeout(350); };
    const waehle = async t => { await p.fill('#bankq', t); await p.waitForTimeout(250); await p.locator('#banklist [role=option]').first().click(); await p.waitForTimeout(350); };
    const neu0 = await lies();
    ok('neukunde_aktion', /Prüfbank Eins/.test(neu0.bank) && neu0.rate.includes('9,50') && /Aktionszins/.test(neu0.sub), kurz(neu0));
    await kunde('kbest');
    const k = await lies();
    ok('kunde_dauerzins', k.bank === 'Prüfbank Eins Tagesgeld' && k.rate.includes('5,40') && k.sub === 'Dauerhafter Zins. Er gilt, bis die Bank ihn ändert.' && k.stats.includes('540,00 €') && !/Schnitt/.test(k.stats), kurz(k));
    ok('kunde_zaehler', k.count.startsWith(`${DOCS.concat(Object.values(PRUEF)).filter(o => (o.stufen || []).length && !/neues girokonto/i.test(o.produkt) && !(o.min > 10000)).length} Angebote · Nur dauerhafte Zinsen, vor Steuern für 10.000 € in 1 Jahr`), k.count);
    // Bedingungen: nur, was Bestandskunden angeht
    ok('kunde_info', k.info.includes('Nur für Mitglieder. 5,40 %, mit Gehaltseingang bzw. 1.500 € Umsatz 5,90 %. Zinsen kommen jährlich.') && k.info.includes('Kostenpflichtiges Abo') && !NEU.test(k.info), k.info);
    await p.click('#infobtn');
    await p.waitForTimeout(250);
    const det = (await lies()).info;
    ok('kunde_details', !NEU.test(det) && det.includes('Dauerhafter Zins') && det.includes('Der Zins gilt für Neu- und Bestandskunden.') && det.includes('Nur für Mitglieder.') && !/November|Dezember 2026/.test(det), det);
    // ganze Liste mit allen Einzelheiten: nirgends eine Aktion, jeder Satz stimmt, sortiert nach dem Dauerzins
    await p.evaluate(() => { const b = document.getElementById('alle'); if (!b.hidden) b.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelectorAll('#liste .more').forEach(b => b.click()));
    const L = await p.evaluate(() => [...document.querySelectorAll('#liste li')].map(l => ({id: l.dataset.id, name: l.querySelector('.pick').innerText.replace(/\s+/g, ' ').trim(), rate: l.querySelector('.rv b').innerText.replace(/\u00a0/g, ' '), off: l.classList.contains('off'), text: l.innerText.replace(/\s+/g, ' ')})));
    const schlecht = L.filter(x => NEU.test(x.text) || SCHLIMM.test(x.text)).map(x => [x.id, (NEU.exec(x.text) || SCHLIMM.exec(x.text))[0], x.text.slice(0, 260)]);
    ok('kunde_liste_ohne_aktion', L.length > 90 && !schlecht.length, `n=${L.length} ` + kurz(schlecht));
    ok('kunde_liste_ohne_neuprodukte', !L.some(x => ['pb', 'pc', 'raisin-startzins'].includes(x.id) || /neues Girokonto/.test(x.name)), kurz(L.filter(x => /neues Giro/.test(x.name)).map(x => x.id)));
    const alle = new Map(DOCS.concat(Object.values(PRUEF)).map(o => [o.id, o]));
    const falsch = L.filter(x => !x.off && x.rate !== nf(dauer(alle.get(x.id), 10000)) + ' %').map(x => [x.id, x.rate, nf(dauer(alle.get(x.id), 10000))]);
    ok('kunde_zins_stimmt', !falsch.length, kurz(falsch));
    // „gestaffelt“ steht nur da, wo es wirklich verschiedene Zinsen gibt
    const staffel = L.filter(x => /gestaffelt/.test(x.text) !== new Set(alle.get(x.id).stufen.map(t => t[1])).size > 1).map(x => x.id);
    ok('kunde_staffel_stimmt', !staffel.length, kurz(staffel));
    const R = L.filter(x => !x.off).map(x => parseFloat(x.rate.replace(',', '.')));
    ok('kunde_sortiert', R.every((v, i) => !i || v <= R[i - 1]), kurz(R));
    // die Auswahl kennt dieselben Angebote
    const wahl = await p.evaluate(async () => { const q = document.getElementById('bankq'); q.click(); await new Promise(r => setTimeout(r, 200)); const t = [...document.querySelectorAll('#banklist [role=option]')].map(e => e.innerText.replace(/\s+/g, ' ')); document.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); return t; });
    ok('kunde_auswahl', wahl.length > 90 && !wahl.some(t => /neues Girokonto|Startzins/.test(t)) && wahl.some(t => /Prüfbank Eins – Tagesgeld 5,40 %/.test(t)), kurz(wahl.filter(t => /Prüfbank|Giro/.test(t))));
    // zurück zum Neukunden: Aktionen sind wieder da
    await kunde('kneu');
    const n1 = await lies();
    ok('neukunde_wieder', n1.rate.includes('9,50') && /Aktion für/.test(n1.info) && !/dauerhafte Zinsen/.test(n1.count), kurz(n1));
    // gewähltes Produkt, das es als Bestandskunde nicht gibt: das normale Tagesgeld derselben Bank, sonst das beste
    await waehle('Prüfbank Eins neues');
    const g = await lies();
    await kunde('kbest');
    const g2 = await lies();
    ok('kunde_gleiche_bank', g.wert === 'pb' && g2.wert === 'pa' && g2.feld === 'Prüfbank Eins – Tagesgeld' && g2.bank === 'Prüfbank Eins Tagesgeld', kurz([g, g2]));
    await kunde('kneu');
    await waehle('Prüfbank Zwei');
    await kunde('kbest');
    const h = await lies();
    ok('kunde_sonst_bestes', h.wert === '' && h.feld === 'Bestes Angebot (automatisch)' && h.bank === 'Prüfbank Eins Tagesgeld', kurz(h));
    // gestaffelt
    await waehle('Prüfbank Drei');
    const st = await lies();
    ok('kunde_staffel', st.rate.includes('3,00') && st.sub === 'Dauerhafter Zins, gestaffelt nach Betrag. Er gilt, bis die Bank ihn ändert.', kurz(st));
    // nach dem Neuladen gilt die Wahl weiter
    await p.waitForTimeout(500);
    await p.reload();
    await p.waitForTimeout(1800);
    const r = await lies();
    ok('kunde_bleibt', await p.evaluate(() => document.getElementById('kbest').checked) && !/Aktionszins/.test(r.sub) && r.sub.startsWith('Dauerhafter Zins'), kurz(r));
    await s.zu('kunde');
  }
  if (teil('vergleich')) {
    const s = await seite({hash: '#tagesgeld', warte: 1800, dazu: {angebote: PRUEF}}), p = s.page;
    const fakt = () => p.evaluate(() => { const x = window.anlage.tgVgl('pa', {A: 10000, J: 5}); return {v: x.zahl.v, t: x.zahl.t, summe: x.ertrag.summe, wie: x.ertrag.wie, text: JSON.stringify([x.fragen, x.warn, x.daten]), daten: Object.fromEntries(x.daten)}; });
    const n = await fakt();
    ok('vergleich_neukunde', /^9,00/.test(n.v) && /Aktion/.test(n.text) && Math.abs(n.summe - (10000 * .09 * .5 + 10000 * .054 * 4.5)) < .01, kurz(n));
    await p.evaluate(() => document.querySelector('label[for=kbest]').click());
    await p.waitForTimeout(350);
    const b = await fakt();
    ok('vergleich_kunde', /^5,40/.test(b.v) && b.t === 'Zins im Jahr' && Math.abs(b.summe - 2700) < .01 && !NEU.test(b.text) && !/Aktion/.test(b.wie) && b.daten['Gerechnet als'] === 'Bestandskunde', kurz(b));
    await s.zu('vergleich');
  }
  if (teil('suche')) {
    const s = await seite({hash: '#tagesgeld', warte: 1800, dazu: {angebote: PRUEF}}), p = s.page;
    const lies = () => p.evaluate(() => ({namen: [...document.querySelectorAll('#liste li[data-id]')].map(l => l.querySelector('.pick').innerText.replace(/\s+/g, ' ').trim()), rang: [...document.querySelectorAll('#liste li[data-id] .rk')].map(e => e.innerText.trim()),
      count: document.getElementById('count').innerText.replace(/\u00a0/g, ' '), knopf: document.getElementById('fbtn').innerText.trim(), oben: document.getElementById('rBank').innerText.replace(/\s+/g, ' ').trim(), alle: !document.getElementById('alle').hidden, leer: document.querySelector('#liste .empty')?.innerText.replace(/\s+/g, ' ').trim() || ''}));
    const da = await p.evaluate(() => { const e = document.getElementById('suche'), r = e.getBoundingClientRect(), h = document.getElementById('lh').getBoundingClientRect(); return {offen: !!e.offsetParent, filter: document.getElementById('filter').hidden, h: r.height, nah: Math.abs(r.top - h.top), name: e.getAttribute('aria-label') || document.querySelector('label[for=suche]')?.innerText || e.closest('label')?.innerText}; });
    ok('suche_sichtbar', da.offen && da.filter && da.h >= 44 && da.nah < 120 && /Bank suchen/.test(da.name), kurz(da));
    const vor = await lies();
    await p.fill('#suche', 'mittweida volksbank');
    await p.waitForTimeout(350);
    const a = await lies();
    ok('suche_findet', a.namen.length === 1 && /^Volksbank Mittweida/.test(a.namen[0]) && /^1 von \d+ Angeboten passt zu deiner Suche · /.test(a.count) && a.knopf === 'Filter' && !a.alle, kurz(a));
    ok('suche_rechner_bleibt', a.oben === vor.oben && +a.rang[0] > 50, kurz([vor.oben, a.oben, a.rang]));
    await p.fill('#suche', 'SPARKASSE');
    await p.waitForTimeout(350);
    const b = await lies();
    ok('suche_mehrere', b.namen.length >= 3 && b.namen.every(n => /sparkasse/i.test(n)) && /^\d+ von \d+ Angeboten passen zu deiner Suche/.test(b.count), kurz(b));
    // mit Filter zusammen
    await p.evaluate(() => { document.getElementById('sicher').value = 'de'; document.getElementById('sicher').dispatchEvent(new Event('change', {bubbles: true})); });
    await p.waitForTimeout(350);
    const c = await lies();
    ok('suche_und_filter', c.namen.length === b.namen.length - 1 && !c.namen.some(n => /Südtirol/.test(n)) && c.knopf === 'Filter (1)' && /passen zu deinen Filtern und deiner Suche/.test(c.count), kurz(c));
    await p.fill('#suche', 'gibtesnicht');
    await p.waitForTimeout(350);
    const d = await lies();
    ok('suche_leer', !d.namen.length && d.leer === 'Kein Angebot passt. Suche und Filter zurücksetzen' && d.oben, kurz(d));
    await p.click('#liste [data-reset]');
    await p.waitForTimeout(350);
    const e = await lies();
    ok('suche_zurueck', e.namen.length === 10 && e.knopf === 'Filter' && await p.evaluate(() => document.getElementById('suche').value === ''), kurz(e));
    // beim nächsten Besuch ist die Liste wieder ganz da
    await p.fill('#suche', 'mittweida');
    await p.waitForTimeout(600);
    await p.reload();
    await p.waitForTimeout(1800);
    const f = await lies();
    ok('suche_nicht_gemerkt', f.namen.length === 10 && await p.evaluate(() => document.getElementById('suche').value === ''), kurz(f));
    // schmale Breiten: nichts ragt hinaus
    const breit = [];
    for (const w of [320, 390, 700, 1100, 1716]) {
      await p.setViewportSize({width: w, height: 900});
      await p.waitForTimeout(200);
      const x = await p.evaluate(() => { const r = document.getElementById('suche').getBoundingClientRect(), k = document.querySelector('#v-tagesgeld .lhead').getBoundingClientRect(); return [document.documentElement.scrollWidth - document.documentElement.clientWidth, Math.round(r.width), r.left >= k.left - 1 && r.right <= k.right + 1]; });
      if (x[0] > 0 || x[1] < 180 || !x[2]) breit.push([w, ...x]);
    }
    ok('suche_breiten', !breit.length, kurz(breit));
    await s.zu('suche');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
