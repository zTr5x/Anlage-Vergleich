// Festgeld: oben „Welches Festgeld möchtest du?“ mit Suche (das beste ist vorgewählt), die Region steht bei den Hausbanken.
// NUR=auswahl|grenzen|region prüft einen Teil.
const fs = require('fs');
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const NUR = (process.env.NUR || '').split(',').filter(Boolean), teil = n => !NUR.length || NUR.includes(n);
const kurz = x => JSON.stringify(x).slice(0, 900);
const DOC = JSON.parse(fs.readFileSync(`/tmp/claude-0/s/621507983099/scratchpad/${process.env.EXPORT}/festgeld.jsonl`, 'utf8').split('\n').find(l => JSON.parse(l).id === 'liste')).data;
const nf = (v, d = 2) => v.toLocaleString('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d});
const eur = (a, m, A) => { const z = a.z[m], f = typeof z[1] === 'number' && z[1] >= 0 && z[1] < 3 ? z[1] : z[0] / 100 * m / 12; return Math.round(A * f * 100) / 100; };
// Angebote für Laufzeit und Betrag, das beste zuerst
const rang = (m, A) => DOC.angebote.filter(a => a.z[m] && a.z[m][0] > 0 && !(a.min > A) && !(a.max > 0 && A > a.max))
  .sort((x, y) => y.z[m][0] - x.z[m][0] || eur(y, m, A) - eur(x, m, A) || x.bank.localeCompare(y.bank, 'de'));
const LZ = [3, 6, 12, 24, 36, 60, 120];
const lies = p => p.evaluate(() => {
  const t = id => (document.getElementById(id)?.innerText || '').replace(/\s+/g, ' ').trim(), v = id => document.getElementById(id)?.value;
  return {feld: v('fgangq'), wert: v('fgang'), bank: t('fgbank'), zins: t('fgnum'), sub: t('fgsub'), badge: document.getElementById('fgbadge').hidden ? '' : t('fgbadge'),
    auto: !!document.getElementById('fgauto')?.offsetWidth, stats: t('fgstats'), info: t('fginfo'), logo: !!document.querySelector('#fglogo .logo'),
    vgl: document.querySelector('#fginfo [data-vgl]')?.dataset.vgl || '', lz: +document.querySelector('input[name=fglz]:checked').value, count: t('fgcount')};
});
const waehle = async (p, tipp, name) => {
  await p.click('#fgangq'); await p.fill('#fgangq', tipp); await p.waitForTimeout(250);
  await p.locator('#fganglist [role=option]').filter({hasText: name}).first().click(); await p.waitForTimeout(700);
};
const lz = async (p, m) => { await p.evaluate(m => document.querySelector(`label[for="fglz-${m}"]`).click(), m); await p.waitForTimeout(700); };

(async () => {
  const R = rang(12, 10000), best = R[0];
  const spk = DOC.angebote.find(a => a.art === 'bayern' && /^Sparkasse \S+$/.test(a.bank) && a.orte?.length && a.z[12] && a.z[24] && !a.z[3]), tipp = 'spark ' + spk.bank.split(' ')[1].toLowerCase();
  if (teil('auswahl')) {
    const s = await seite({hash: '#festgeld', w: 1716, h: 1000, warte: 2200}), p = s.page;
    p.setDefaultTimeout(6000);
    const f = await p.evaluate(() => {
      const r = id => { const b = document.getElementById(id)?.getBoundingClientRect(); return b && {x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height)}; };
      return {name: document.querySelector('label[for=fgangq]')?.innerText.trim(), im: !!document.querySelector('#fgform #fgangq'), region: !!document.querySelector('#fgform #fgort'), a: r('fgbetrag'), b: r('fgangq')};
    });
    ok('wahl_feld', f.name === 'Welches Festgeld möchtest du?' && f.im && !f.region && f.b.x > f.a.x + f.a.w && Math.abs(f.b.y - f.a.y) < 3 && f.b.h >= 44, kurz(f));
    const v = await lies(p);
    ok('wahl_automatisch_bestes', v.feld === 'Bestes Angebot (automatisch)' && v.wert === '' && v.bank.startsWith(best.bank) && v.zins.includes(nf(best.z[12][0])) && v.badge === `Bestes von ${R.length} Angeboten` && !v.auto, kurz(v));
    await p.click('#fgangq'); await p.waitForTimeout(300);
    const L = await p.evaluate(() => [...document.querySelectorAll('#fganglist [role=option]')].map(li => ({t: li.querySelector('.ot').firstChild.textContent, sub: li.querySelector('.ot small')?.innerText || '', r: (li.querySelector('b')?.innerText || '').replace(/\u00a0/g, ' '), logo: !!li.querySelector('.logo')})));
    ok('wahl_alle', L.length === DOC.angebote.length + 1 && L[0].t === 'Bestes Angebot (automatisch)' && L.slice(1).every(x => x.logo && x.sub), kurz([L.length, L.slice(0, 3), L.filter(x => !x.logo || !x.sub).slice(0, 4)]));
    // Namen und Zinsen stimmen mit den Daten überein, gleich heißende Angebote unterscheidet die kleine Zeile
    const soll = DOC.angebote.map(a => `${a.bank} – ${a.produkt}|${a.z[12] ? nf(a.z[12][0]) + ' %' : ''}`).sort(), ist = L.slice(1).map(x => `${x.t}|${x.r}`).sort();
    ok('wahl_zinsen_stimmen', soll.length === ist.length && soll.every((x, i) => x === ist[i]), kurz(soll.map((x, i) => [x, ist[i]]).filter(([a, b]) => a !== b).slice(0, 4)));
    const gleich = L.map(x => x.t + '|' + x.sub + '|' + x.r).filter((x, i, A) => A.indexOf(x) !== i);
    ok('wahl_unterscheidbar', !gleich.length, kurz(gleich));
    await p.keyboard.press('Escape');
    // Suche: Name, Ort und Wortteile in jeder Reihenfolge
    const such = async t => { await p.fill('#fgangq', t); await p.waitForTimeout(250); return p.evaluate(() => [...document.querySelectorAll('#fganglist [role=option]')].map(li => li.querySelector('.ot').firstChild.textContent)); };
    await p.click('#fgangq');
    const s1 = await such(spk.bank.split(' ')[1].toLowerCase() + ' spark'), s2 = await such('sparbrief kempten'), s3 = await such('xqxq');
    ok('wahl_suche', s1[0].startsWith(spk.bank) && s1[s1.length - 1] === 'Bestes Angebot (automatisch)' && s2.length > 1 && s2.length < 40 && s3.length === 1, kurz([s1, s2.length, s2.slice(0, 3), s3]));
    // eigenes Angebot im Rechner
    await waehle(p, tipp, spk.produkt);
    const e = await lies(p), n = R.findIndex(a => a.id === spk.id) + 1;
    ok('wahl_ergebnis', e.wert === spk.id && e.feld === `${spk.bank} – ${spk.produkt}` && e.bank === `${spk.bank} ${spk.produkt}` && e.zins.includes(nf(spk.z[12][0])) && e.stats.replace(/\u00a0/g, ' ').includes(nf(eur(spk, 12, 10000)) + ' €') && e.logo && e.vgl.includes(spk.id), kurz(e));
    ok('wahl_platz', n > 1 && e.badge === `Platz ${n} von ${R.length}` && e.auto, kurz([n, e.badge, e.auto]));
    await p.reload(); await p.waitForTimeout(2200);
    const e2 = await lies(p);
    ok('wahl_bleibt', e2.wert === spk.id && e2.bank === e.bank && e2.badge === e.badge, kurz(e2));
    await p.click('#fgauto'); await p.waitForTimeout(700);
    const e3 = await lies(p);
    ok('wahl_zurueck_zum_besten', e3.wert === '' && e3.feld === 'Bestes Angebot (automatisch)' && e3.bank.startsWith(best.bank) && !e3.auto && await p.evaluate(() => document.activeElement?.id) === 'fgbank', kurz(e3));
    // aus der Liste in den Rechner
    const dritte = R[2];
    await p.evaluate(id => document.querySelector(`#fgl .bsk[data-id="${id}"]`).click(), dritte.id); await p.waitForTimeout(400);
    const knopf = p.locator('#fgl .bsd:not([hidden]) [data-rechner]');
    ok('zeile_knopf', await knopf.count() === 1 && (await knopf.innerText()).trim() === 'Oben im Rechner zeigen', String(await knopf.count()));
    if (await knopf.count()) await knopf.click();
    await p.waitForTimeout(900);
    const e4 = await lies(p), y = await p.evaluate(() => document.getElementById('fgres').getBoundingClientRect().top);
    ok('zeile_in_den_rechner', e4.wert === dritte.id && e4.badge === `Platz 3 von ${R.length}` && y >= 0 && y < 700, kurz([e4, y]));
    ok('auswahl_ohne_fehler', !SCHLIMM.test(await p.evaluate(() => document.getElementById('fg-inhalt').innerText)), '');
    await s.zu('auswahl');
  }
  if (teil('grenzen')) {
    const s = await seite({hash: '#festgeld', w: 1300, h: 900, warte: 2200}), p = s.page;
    p.setDefaultTimeout(6000);
    await waehle(p, tipp, spk.produkt);
    // Laufzeit, die es bei diesem Angebot nicht gibt
    await lz(p, 3);
    const a = await lies(p), knoepfe = await p.evaluate(() => [...document.querySelectorAll('#fgres [data-lz]')].map(b => b.innerText.replace(/\u00a0/g, ' ').trim()));
    const hat = LZ.filter(m => spk.z[m]);
    ok('laufzeit_fehlt', a.bank.startsWith(spk.bank) && a.zins === '–' && a.sub.replace(/\u00a0/g, ' ') === 'Für 3 Monate gibt es dieses Festgeld nicht.' && knoepfe.length === hat.length && knoepfe.includes('2 Jahre') && !a.badge && a.auto && !SCHLIMM.test(a.stats + a.info), kurz([a, knoepfe]));
    await p.locator('#fgres [data-lz="24"]').click(); await p.waitForTimeout(700);
    const b = await lies(p);
    ok('laufzeit_knopf', b.lz === 24 && b.zins.includes(nf(spk.z[24][0])) && b.sub.replace(/\u00a0/g, ' ').includes('fest für 2 Jahre'), kurz(b));
    // Wer ein Angebot ohne die eingestellte Laufzeit wählt, bekommt die nächste, die es gibt
    await p.click('#fgauto'); await lz(p, 3);
    await waehle(p, tipp, spk.produkt);
    const c = await lies(p), nah = [...hat].sort((x, y) => Math.abs(x - 3) - Math.abs(y - 3))[0];
    ok('laufzeit_passt_sich_an', c.lz === nah && c.zins.includes(nf(spk.z[nah][0])), kurz(c));
    // Betrag außerhalb der Grenzen
    const min = DOC.angebote.find(x => x.min >= 5000 && x.min <= 25000 && x.z[12]), max = DOC.angebote.find(x => x.max > 0 && x.max <= 100000 && x.z[12]);
    await lz(p, 12);
    for (const [name, o, A, text] of [['betrag_zu_klein', min, 1000, 'Dieses Festgeld gibt es erst ab '], ['betrag_zu_gross', max, 5e6, 'Dieses Festgeld gibt es nur bis ']]) {
      if (!o) { ok(name, false, 'kein Beispiel'); continue; }
      await p.fill('#fgbetrag', String(A)); await p.waitForTimeout(300);
      await p.evaluate(id => { const h = document.getElementById('fgang'); h.value = id; h.dispatchEvent(new Event('change', {bubbles: true})); }, o.id); await p.waitForTimeout(700);
      const d = await lies(p);
      ok(name, d.bank.startsWith(o.bank) && d.stats.replace(/\u00a0/g, ' ') === text + nf(A < 5000 ? o.min : o.max, 0) + ' €.' && !d.badge && d.auto && await p.evaluate(() => document.getElementById('stx-fg').hidden && document.getElementById('inf-fg').hidden), kurz([o.bank, o.min, o.max, d]));
    }
    // Filter der Liste lassen die eigene Wahl stehen, dann ohne Platz
    await p.fill('#fgbetrag', '10000'); await p.evaluate(id => { const h = document.getElementById('fgang'); h.value = id; h.dispatchEvent(new Event('change', {bubbles: true})); }, spk.id); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('label[for="fga-bund"]').click()); await p.waitForTimeout(700);
    const g = await lies(p);
    ok('filter_laesst_wahl', g.wert === spk.id && g.bank.startsWith(spk.bank) && !g.badge && g.auto, kurz(g));
    // gibt es das gemerkte Angebot nicht mehr, gilt wieder das beste
    await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('festgeldRechner')); x.wahl = 'gibt-es-nicht'; x.art = ''; localStorage.setItem('festgeldRechner', JSON.stringify(x)); });
    await p.reload(); await p.waitForTimeout(2200);
    const w = await lies(p);
    ok('wahl_verschwunden', w.wert === '' && w.bank.startsWith(best.bank), kurz(w));
    await s.zu('grenzen');
  }
  if (teil('region')) {
    const s = await seite({hash: '#festgeld', w: 1716, h: 1000, warte: 2200}), p = s.page;
    const f = await p.evaluate(() => {
      const o = document.getElementById('fgort'), h = document.getElementById('fghbq') || document.getElementById('fghb'), a = o.getBoundingClientRect(), b = h.getBoundingClientRect(), sec = document.getElementById('fghh').closest('section');
      return {im: sec.contains(o) && sec.contains(h), name: document.querySelector('label[for=fgort]').innerText.trim(), neben: Math.abs(a.y - b.y) < 3 && a.x + a.width < b.x, hin: document.getElementById('fghbh').innerText};
    });
    ok('region_bei_hausbank', f.im && f.name === 'Deine Region' && f.neben && !/oben/.test(f.hin), kurz(f));
    const ort = DOC.orte.find(o => o.name === 'Rosenheim') || DOC.orte[3];
    p.setDefaultTimeout(6000);
    await p.selectOption('#fgort', ort.id); await p.waitForTimeout(500);
    const n = R.filter(a => !Array.isArray(a.orte) || !a.orte.length || a.orte.includes(ort.id)).length;
    const g = await p.evaluate(() => ({cmp: document.getElementById('fgcmp').innerText, count: document.getElementById('fgcount').innerText.replace(/\u00a0/g, ' '), badge: document.getElementById('fgbadge').innerText}));
    // Hausbank mit Suche und Logos wie beim Tagesgeld; nur Banken aus der Region
    const hb = async t => { await p.click('#fghbq'); await p.fill('#fghbq', t); await p.waitForTimeout(250); return p.evaluate(() => [...document.querySelectorAll('#fghblist [role=option]')].map(li => ({t: li.querySelector('.ot').firstChild.textContent, logo: !!li.querySelector('.logo'), r: li.querySelector('b')?.innerText || ''}))); };
    const eigene = new Set(DOC.angebote.filter(a => a.art === 'bayern' && (!a.orte?.length || a.orte.includes(ort.id))).map(a => a.bank));
    await p.click('#fghbq').catch(() => {}); await p.waitForTimeout(250);
    const H = await p.evaluate(() => [...document.querySelectorAll('#fghblist [role=option]')].map(li => ({t: li.querySelector('.ot').firstChild.textContent, logo: !!li.querySelector('.logo')})));
    ok('hausbank_liste', H.length === eigene.size + 1 && H[0].t === `Hausbanken in ${ort.name} im Schnitt` && H.slice(1).every(x => eigene.has(x.t) && x.logo), kurz([H.length, eigene.size, H.slice(0, 4)]));
    if (H.length) {
      await p.keyboard.press('Escape');
      const T = await hb('hypo');
      ok('hausbank_suche', T.length === 2 && T[0].t === 'Hypovereinsbank' && /%/.test(T[0].r), kurz(T));
      await p.locator('#fghblist [role=option]').first().click(); await p.waitForTimeout(600);
      const c = await p.evaluate(() => [document.getElementById('fgcmp').innerText, document.getElementById('fghbq').value]);
      ok('hausbank_gewaehlt', /Hypovereinsbank\s+Deine Hausbank/.test(c[0]) && c[1] === 'Hypovereinsbank', kurz(c));
    }
    ok('region_wirkt', g.cmp.includes(`für ${ort.name}`) && g.count.startsWith(`${n} Angebote`) && g.count.includes(`Hausbanken nur für ${ort.name}`) && g.badge === `Bestes von ${n} Angeboten`, kurz([n, g]));
    await s.zu('region');
    // schmal bis breit: nichts ragt heraus
    const weg = [];
    for (const w of [320, 390, 700, 1024, 1300]) {
      const t = await seite({hash: '#festgeld', w, h: 850, warte: 1800});
      const r = await t.page.evaluate(() => {
        const eng = [], W = document.documentElement.clientWidth;
        for (const e of document.querySelectorAll('#fgform *, #fgres *, .fghbs *')) { const b = e.getBoundingClientRect(); if (b.width && !e.closest('svg') && (b.right > W + 1 || b.left < -1)) eng.push(e.id || e.className || e.tagName); }
        const o = document.getElementById('fgort').getBoundingClientRect(), h = document.getElementById('fghbq').getBoundingClientRect(), q = document.getElementById('fgangq').getBoundingClientRect();
        return {eng: eng.slice(0, 5), quer: document.documentElement.scrollWidth > W, o: Math.round(o.width), h: Math.round(h.width), q: Math.round(q.width)};
      });
      if (r.eng.length || r.quer || r.o < 150 || r.h < 200 || r.q < 230) weg.push([w, r]);
      await t.zu('breite' + w);
    }
    ok('festgeld_breiten', !weg.length, kurz(weg));
  }
  ende();
})().catch(e => { ok('absturz', false, e.message); ende(); });
