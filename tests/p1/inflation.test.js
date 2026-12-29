// Inflationsrechner (inflation.js): aufklappbarer Kasten in jedem Bereich, wie der Steuerrechner. Hier: auf- und zuklappen, Zahlen, Regler,
// Grafik, Steuern, Merken, Handy, Suche und der Einbau in allen Bereichen. Das Rechenwerk selbst prüft tests/web/inflation.test.mjs.
// Die Sollwerte werden hier unabhängig vom Code der Seite nachgerechnet.  NUR=kasten,regler,… führt einzelne Durchgänge aus.
// Daten: Export mit allen Bereichen (EXPORT_FONDS, sonst live-export-voll).
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const NB = '\u00a0', RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => JSON.stringify(x).slice(0, 1200);
const glatt = s => String(s ?? '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim();
const eur = (v, d = 0) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d}).format(Math.abs(v) < .5 * 10 ** -d ? 0 : v) + ' €';
const nah = (a, b, tol) => Math.abs(a - b) <= tol;
const zahl = s => { const m = /([−-]?)\s*([\d.]+(?:,\d+)?)/.exec(glatt(s)); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN; };
// Eine Bank mit glatten Werten: 2 % ohne Aktion, damit sich alles im Kopf nachrechnen lässt
const PRUEF = {id: 'pruef', bank: 'Prüfbank Eins', produkt: 'Tagesgeld', aktiv: true, aktion: null, stufen: [[null, 2]], stufenart: 'teil', min: 0, max: null, land: 'Deutschland', rating: 'AAA',
  neukunde: null, bedingungen: null, tags: [], typ: 'Direktbank', steuer: true, stand: '2026-12-25'};

const auf = async (opts = {}, einst = RUHIG) => seite({hash: '#tagesgeld', warte: 1900, dazu: {angebote: {pruef: PRUEF}}, ...opts}, einst);
const bank = async p => { await p.fill('#bankq', 'Prüfbank Eins'); await p.waitForTimeout(200); await p.locator('#banklist [role=option]').first().click(); await p.waitForTimeout(250); };
const klapp = async (p, id = 'inf-tg') => { await p.click(`#${id}-k`); await p.waitForTimeout(160); };
const schieb = async (p, id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }, [id, v]); await p.waitForTimeout(90); };
const lies = (p, id = 'inf-tg') => p.evaluate(id => {
  const g = s => document.getElementById(id + s), t = e => e ? e.innerText.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim() : '(fehlt)', el = document.getElementById(id);
  if (!el) return null;
  const sp = s => { const e = el.querySelector(`.infs[data-s=${s}]`); return e ? {name: t(e.querySelector('.infn')), wert: t(e.querySelector('b')), diff: t(e.querySelector('.infd')), art: e.querySelector('.infd')?.dataset.r || '', konto: t(e.querySelector('small'))} : null; };
  return {da: !el.hidden && el.checkVisibility(), gebaut: el.classList.contains('gebaut'), offen: el.classList.contains('auf') && !g('-b').hidden, exp: g('-k')?.getAttribute('aria-expanded'), knopf: t(g('-k')),
    kopf: t(g('-h')), spar: sp('spar'), anlage: sp('anlage'), satz: t(g('-u')), preis: t(g('-p')), hin: t(g('-hin')), quellen: [...el.querySelectorAll('.infq a')].map(a => [a.innerText.trim(), a.href, a.rel, a.target]),
    regler: ['-ir', '-is', '-ij'].map(s => { const e = g(s); return e ? [e.min, e.max, e.step, e.value, t(g(s + '-w'))] : null; }), leg: [...el.querySelectorAll('.infl li')].map(t), alles: el.innerText};
}, id);
const grafik = (p, id = 'inf-tg') => p.evaluate(id => {
  const c = document.getElementById(id + '-c'), svg = c?.querySelector('svg');
  if (!svg) return null;
  return {linien: [...svg.querySelectorAll('path.ln')].map(x => x.getAttribute('class').replace('ln ', '')), d: [...svg.querySelectorAll('path.ln')].map(x => x.getAttribute('d')), band: svg.querySelectorAll('path.bd').length,
    achse: [...svg.querySelectorAll('text.ax')].map(x => x.textContent.replace(/\u00a0/g, ' ')), label: c.getAttribute('aria-label'), breite: svg.getBoundingClientRect().width, tip: c.querySelector('.tip')?.hidden === false ? c.querySelector('.tip').innerText.replace(/[\u00a0\s]+/g, ' ').trim() : ''};
}, id);

/* ---------- Einbau in den Bereichen ----------
   Überall gilt: Der Kasten steht direkt unter dem Steuerrechner, ist erst zu, rechnet mit genau dem Ergebnis, das der Bereich selbst nennt,
   und geht mit, wenn sich dort etwas ändert. Verglichen wird mit dem Text auf der Seite, nicht mit dem Code dahinter. */
const text = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.innerText.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim() : ''; }, sel);
const davor = (p, id) => p.evaluate(id => document.getElementById(id)?.previousElementSibling?.id || '', id);
// Die Regler nutzen die ganze Breite des Kastens: gleich breit, und der letzte endet am rechten Rand
const reglerBreit = (p, id) => p.evaluate(id => {
  const box = document.getElementById(id + '-c').getBoundingClientRect(), L = [...document.querySelectorAll(`#${id} .infr input[type=range]`)].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
  const oben = L.filter(r => Math.abs(r.top - L[0].top) < 30);
  return {n: L.length, reihe: oben.length, breiten: oben.map(r => Math.round(r.width)), rest: Math.round(box.right - Math.max(...oben.map(r => r.right)))};
}, id);
const breitGenug = b => b.rest <= 2 && Math.max(...b.breiten) - Math.min(...b.breiten) <= 1;
const wahl = async (p, fuer) => { await p.evaluate(f => document.querySelector(`label[for="${f}"]`).click(), fuer); await p.waitForTimeout(260); };
const betrag = async (p, id, v) => { await p.fill('#' + id, String(v)); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(420); };
// Die Steuerrechner, die gerade zu sehen sind, auf- oder zuklappen: Nur der offene rechnet in den Inflationsrechner darunter hinein
const steuern = async (p, an) => { await p.evaluate(an => { for (const e of document.querySelectorAll('.stx.gebaut')) if (!e.hidden && e.checkVisibility() && e.classList.contains('auf') !== an) document.getElementById(e.id + '-k').click(); }, an); await p.waitForTimeout(350); };
const ganz = v => eur(Math.round(v));
// Erst zu und an der richtigen Stelle, dann aufklappen
async function oeffnen(p, was, id, vor) {
  const zu = await lies(p, id);
  ok(was + '_kasten_da', zu?.da && zu.gebaut && !zu.offen, kurz(zu));
  if (!zu?.da) return false;
  ok(was + '_unter_dem_steuerrechner', await davor(p, id) === vor, await davor(p, id));
  await p.evaluate(id => document.getElementById(id + '-k').scrollIntoView({block: 'center', behavior: 'instant'}), id);
  await klapp(p, id);
  const x = await lies(p, id);
  ok(was + '_geht_auf', x.offen, kurz(x));
  return x.offen;
}
// Stimmt der Kasten? soll: {kopf, name, konto, ein (vor Kaufkraft), jahre, rate, rund}
async function stimmt(p, was, id, soll) {
  const x = await lies(p, id), g = await grafik(p, id), r = soll.rund || 1, rd = v => Math.round(v / r) * r, q = (1 + (soll.rate ?? 2) / 100) ** soll.jahre, det = [];
  if (!x?.offen) { ok(was, false, kurz(x)); return x; }
  if (x.kopf !== soll.kopf + ', in heutiger Kaufkraft') det.push('Kopf ' + x.kopf);
  if (x.anlage.name !== soll.name) det.push('Name ' + x.anlage.name);
  if (!x.anlage.konto.endsWith(': ' + eur(rd(soll.konto)))) det.push(`Ende ${x.anlage.konto} statt ${eur(rd(soll.konto))}`);
  if (!nah(zahl(x.anlage.wert), soll.konto / q, r + .5)) det.push(`Kaufkraft ${x.anlage.wert} statt ${soll.konto / q}`);
  if (soll.spar !== undefined && !nah(zahl(x.spar.konto.replace(/^.*: /, '')), soll.spar, r + .5)) det.push(`Sparbuch ${x.spar.konto} statt ${soll.spar}`);
  if (soll.satz && !x.satz.startsWith(`Mit ${soll.satz} ${soll.ihr ? 'habt ihr' : 'hast du'} am Ende `)) det.push('Satz ' + x.satz);
  if (g?.linien.length !== 3 || !g.label.includes(soll.name)) det.push('Grafik ' + kurz(g));
  if (SCHLIMM.test(x.alles)) det.push('Text ' + SCHLIMM.exec(x.alles)[0]);
  if (/\. \.|,,| {2}[a-z]|\.\./.test(x.hin + x.satz + x.preis)) det.push('Satzzeichen ' + x.hin);
  ok(was, !det.length, det.join(' | ').slice(0, 900));
  return x;
}
const stats = (p, sel) => p.evaluate(sel => Object.fromEntries([...document.querySelectorAll(sel + ' .stat')].map(s => [s.querySelector('span').textContent.replace(/[\u00a0\s]+/g, ' ').trim(), s.querySelector('b').textContent.replace(/[\u00a0\s]+/g, ' ').trim()])), sel);
const zeilen = (p, sel) => p.evaluate(sel => Object.fromEntries([...document.querySelectorAll(sel + ' dt')].map(d => [d.textContent.replace(/[\u00a0\s]+/g, ' ').trim(), d.nextElementSibling?.textContent.replace(/[\u00a0\s]+/g, ' ').trim()])), sel);
// Erste Zeile einer Liste aufklappen, liefert die id der Zeile
const zeileAuf = async (p, sel) => { const id = await p.evaluate(sel => { const li = [...document.querySelectorAll(sel)].find(x => x.offsetParent); const b = li?.querySelector('button.bsk'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); return li?.id || ''; }, sel); await p.waitForTimeout(400); return id; };

const LAEUFE = {
  async festgeld() {
    const s = await seite({hash: '#festgeld', w: 1280, h: 900, warte: 1900}, RUHIG), p = s.page;
    if (await oeffnen(p, 'festgeld', 'inf-fg', 'stx-fg')) {
      const ende = async () => zahl((await stats(p, '#fgstats'))['Guthaben am Ende']);
      await stimmt(p, 'festgeld_1_jahr', 'inf-fg', {kopf: 'Nach 1 Jahr', name: 'Festgeld', satz: 'dem Festgeld', konto: await ende(), jahre: 1, spar: 10050});
      await wahl(p, 'fglz-36');
      const e3 = await ende();
      await stimmt(p, 'festgeld_3_jahre', 'inf-fg', {kopf: 'Nach 3 Jahren', name: 'Festgeld', konto: e3, jahre: 3, spar: 1e4 * 1.005 ** 3});
      await betrag(p, 'fgbetrag', 200000);
      await steuern(p, true);
      const n = await stimmt(p, 'festgeld_nach_steuern', 'inf-fg', {kopf: 'Nach 3 Jahren', name: 'Festgeld', konto: await ende(), jahre: 3});
      ok('festgeld_steuer_wirkt', await ende() < 2e5 * e3 / 1e4 - 100 && /nach Steuern/.test(n.hin), kurz([await ende(), n.hin]));
      await steuern(p, false);
      await schieb(p, 'inf-fg-ij', 9);
      const l = await stimmt(p, 'festgeld_weiter_angelegt', 'inf-fg', {kopf: 'Nach 9 Jahren', name: 'Festgeld', konto: 2e5 * (e3 / 1e4) ** 3, jahre: 9});
      ok('festgeld_sagt_annahme', /Nach 3 Jahren wird das Geld in der Rechnung zum gleichen Zins neu angelegt\./.test(l.hin), l.hin);
      await wahl(p, 'fglz-12');
      ok('festgeld_neue_laufzeit_gilt', (await lies(p, 'inf-fg')).kopf.startsWith('Nach 1 Jahr,'), (await lies(p, 'inf-fg')).kopf);
      // In einer aufgeklappten Zeile, mit dem Zins dieser Bank
      const li = await zeileAuf(p, '#fgl > li:nth-child(3)'), id = await p.evaluate(li => document.querySelector(`#${li} .inf`)?.id || '', li), d = await zeilen(p, `#${li} .bsd`);
      ok('festgeld_zeile_kasten', id && await davor(p, id) === id.replace(/^inf-/, 'stx-'), kurz([li, id]));
      if (id) { await klapp(p, id); await stimmt(p, 'festgeld_zeile', id, {kopf: 'Nach 1 Jahr', name: 'Festgeld', konto: zahl(d['Guthaben am Ende']), jahre: 1}); }
      await betrag(p, 'fgbetrag', 100);
      ok('festgeld_ohne_angebot_kein_kasten', !(await lies(p, 'inf-fg')).da || /Prüf|\d/.test((await lies(p, 'inf-fg')).anlage.konto), 'steht noch da');
    }
    await s.zu('festgeld');
  },

  async anleihen() {
    const s = await seite({hash: '#anleihen', w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
    if (await oeffnen(p, 'anleihen', 'inf-an', 'stx-an')) {
      const lage = async () => { const L = Object.entries(await stats(p, '#anstats')), kauf = zahl(L.find(([k]) => k.startsWith('Du zahlst'))[1]), ertrag = zahl(L.find(([k]) => k.startsWith('Ertrag'))[1]);
        const z = /^Nach (.*), in heutiger/.exec((await lies(p, 'inf-an')).kopf)?.[1] || '', T = await p.evaluate(() => Number(/(\d+(?:,\d+)?) (Jahr|Monat)/.exec(document.getElementById('aninfo').innerText.replace(/\u00a0/g, ' '))?.[1].replace(',', '.'))); return {kauf, ertrag, z, T}; };
      const a = await lage(), x = await lies(p, 'inf-an');
      ok('anleihe_ende', x.anlage.konto === 'Im Depot: ' + ganz(a.kauf + a.ertrag) && x.anlage.name === 'Anleihe' && /^Mit der Anleihe hast du/.test(x.satz) && !SCHLIMM.test(x.alles), kurz([a, x.anlage, x.satz]));
      ok('anleihe_feste_laufzeit', !(await p.evaluate(() => document.getElementById('inf-an-ij').offsetParent)) && /Jahr|Monat/.test(a.z), kurz(a));
      await betrag(p, 'anbetrag', 250000); await steuern(p, true);
      const b = await lage(), y = await lies(p, 'inf-an');
      ok('anleihe_nach_steuern', y.anlage.konto === 'Im Depot: ' + ganz(b.kauf + b.ertrag) && /nach Steuern/.test(y.hin), kurz([b, y.anlage]));
      await steuern(p, false);
      const li = await zeileAuf(p, 'li[id^=anr-]:nth-child(2)'), id = await p.evaluate(li => document.querySelector(`#${li} .inf`)?.id || '', li), d = await zeilen(p, `#${li} .bsd`);
      ok('anleihe_zeile_kasten', id && await davor(p, id) === id.replace(/^inf-/, 'stx-'), kurz([li, id]));
      if (id) { await klapp(p, id); const z = await lies(p, id); ok('anleihe_zeile', z.offen && z.anlage.konto === 'Im Depot: ' + ganz(zahl(d['Du zahlst']) + zahl(d['Ertrag vor Steuern'])), kurz([z.anlage, d['Du zahlst'], d['Ertrag vor Steuern']])); }
    }
    await s.zu('anleihen');
  },

  async aktienanleihen() {
    const s = await seite({hash: '#aktienanleihen', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const li = await zeileAuf(p, 'li[id^=aar-]'), id = await p.evaluate(li => document.querySelector(`#${li} .inf`)?.id || '', li);
    if (id && await oeffnen(p, 'aktienanleihe', id, id.replace(/^inf-/, 'stx-'))) {
      const t = await text(p, `#${li} .aaerg`), m = /Mit ([\d.]+) € bekommst du im besten Fall ([\d.,]+) €/.exec(t), A = zahl(m[1]), e = zahl(m[2]), x = await lies(p, id);
      ok('aktienanleihe_ende', x.anlage.konto === 'Im Depot: ' + ganz(A + e) && x.anlage.name === 'Aktienanleihe', kurz([t, x.anlage]));
      ok('aktienanleihe_bester_fall', /besten Fall/.test(x.hin) && !SCHLIMM.test(x.alles) && !(await p.evaluate(id => document.getElementById(id + '-ij').offsetParent, id)), x.hin);
      await betrag(p, 'aabetrag', 50000); await steuern(p, true); await zeileAuf(p, '#' + li);
      const y = await lies(p, id), satz = 1 / 4.09 * 1.145, e2 = e * 5;
      ok('aktienanleihe_nach_steuern', nah(zahl(y.anlage.konto.slice(10)), 5e4 + e2 - Math.max(0, e2 - 1000) * satz, 1.5), kurz([y.anlage, e2]));
    } else if (!id) ok('aktienanleihe_kasten_da', false, 'kein Kasten in ' + li);
    await s.zu('aktienanleihen');
  },

  async bausparen() {
    const s = await seite({hash: '#bausparen', w: 1280, h: 900, warte: 1900}, RUHIG), p = s.page;
    const li = await zeileAuf(p, '#v-bauspar li[id^=bsr-]'), id = await p.evaluate(li => document.querySelector(`#${li} .inf`)?.id || '', li);
    if (id && await oeffnen(p, 'bausparen', id, id.replace(/^inf-/, 'stx-'))) {
      const d = await zeilen(p, `#${li} .bsd`), x = await lies(p, id), ein = zahl(d['Eingezahlt bis dahin']), bis = /nach (.*)$/.exec(d['Zuteilung'])[1];
      ok('bausparen_ende', x.anlage.konto === 'Auf dem Bausparkonto: ' + d['Guthaben bei Zuteilung'] && x.anlage.name === 'Bausparvertrag', kurz([d['Guthaben bei Zuteilung'], x.anlage]));
      ok('bausparen_dauer', x.kopf === `Nach ${bis}, in heutiger Kaufkraft`, kurz([d['Zuteilung'], x.kopf]));
      ok('bausparen_gleiche_raten', x.satz.includes(`Eingezahlt hast du bis dahin ${eur(ein)}`) && zahl(x.spar.konto.slice(15)) > ein && zahl(x.spar.konto.slice(15)) < ein * 1.03, kurz([x.satz, x.spar]));
      ok('bausparen_hinweis', /Abschlussgebühr/.test(x.hin) && /Darlehen/.test(x.hin) && !SCHLIMM.test(x.alles), x.hin);
      const g = await grafik(p, id);
      ok('bausparen_grafik', g?.linien.length === 3, kurz(g));
    } else if (!id) ok('bausparen_kasten_da', false, 'kein Kasten in ' + li);
    // jeder Tarif: Der Verlauf endet beim Guthaben, das in der Zeile steht (auch mit Bonus, Riester, langer Sparzeit)
    const alle = await p.evaluate(async () => {
      const g = s => String(s ?? '').replace(/[\u00a0\s]+/g, ' ').trim(), n = s => Number((/([\d.]+)/.exec(s) || [])[1]?.replace(/\./g, '')), falsch = [];
      let da = 0;
      for (const li of document.querySelectorAll('#v-bauspar li[id^=bsr-]')) {
        const b = li.querySelector('button.bsk'); if (b.getAttribute('aria-expanded') !== 'true') b.click();
        await new Promise(r => setTimeout(r, 60));
        const d = Object.fromEntries([...li.querySelectorAll('.bsd dt')].map(x => [g(x.textContent), g(x.nextElementSibling?.textContent)])), k = li.querySelector('.inf'), v = d['Guthaben bei Zuteilung'];
        if (!v) { if (k) falsch.push(li.id + ' Kasten ohne Zuteilung'); continue; }
        da++;
        if (k && !k.classList.contains('auf')) { k.querySelector('.infk').click(); await new Promise(r => setTimeout(r, 30)); }
        const x = g(k?.querySelector('.infs[data-s=anlage] small')?.textContent), extra = n(d['Bonus dazu'] || d['Bonus'] || '') || 0;
        const w = n(x.replace(/^.*: /, ''));
        if (!(Math.abs(w - n(v)) <= 1.01 || Math.abs(w - n(v) - extra) <= 1.01)) falsch.push(`${li.id}: ${x} statt ${v} ${JSON.stringify(d).slice(0, 200)}`);
        if (/undefined|NaN|null/.test(k?.innerText || '')) falsch.push(li.id + ' Text');
        b.click();
      }
      return {da, falsch};
    });
    ok('bausparen_alle_tarife', alle.da >= 5 && !alle.falsch.length, kurz(alle));
    await s.zu('bausparen');
  },

  async edelmetalle() {
    const s = await seite({hash: '#edelmetalle', w: 1280, h: 900, warte: 2300}, RUHIG), p = s.page;
    if (await oeffnen(p, 'edelmetalle', 'inf-em', 'stx-em')) {
      const gewaehlt = () => p.evaluate(() => { const b = document.querySelector('#emres .an'); return [b.querySelector('span b').textContent.trim(), b.querySelector(':scope > b').textContent.replace(/\u00a0/g, ' ')]; });
      const pruef = async (was, dauer, jahre) => { const [n, e] = await gewaehlt(), x = await lies(p, 'inf-em'); ok(was, x.anlage.name === n && x.anlage.konto === 'Wert in Euro: ' + e && x.kopf === `Nach ${dauer}, in heutiger Kaufkraft` && nah(zahl(x.anlage.wert), zahl(e) / 1.02 ** jahre, 1.01) && x.satz.startsWith(`Mit ${n} hast du`) && !SCHLIMM.test(x.alles), kurz([n, e, x.kopf, x.anlage, x.satz])); };
      await pruef('metall_1_jahr', '1 Jahr und 1 Tag', 1 + 1 / 365);
      await wahl(p, 'emd-j10');
      await pruef('metall_10_jahre', '10 Jahren', 10);
      await p.evaluate(() => [...document.querySelectorAll('#emres button')].pop().click()); await p.waitForTimeout(300);
      await pruef('metall_anderer_weg', '10 Jahren', 10);
      await betrag(p, 'embetrag', 100000); await steuern(p, true);
      await pruef('metall_nach_steuern', '10 Jahren', 10);
      await steuern(p, false);
      await schieb(p, 'inf-em-ij', 20);
      const l = await lies(p, 'inf-em');
      ok('metall_laenger', l.kopf.startsWith('Nach 20 Jahren') && /Preis/.test(l.hin), kurz([l.kopf, l.hin]));
    }
    await s.zu('edelmetalle');
  },

  async krypto() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2300}, RUHIG), p = s.page;
    if (await oeffnen(p, 'krypto', 'inf-kr', 'stx-kr')) {
      const pruef = async (was, name, dauer, jahre) => { const e = await text(p, '#krerg .krerg2'), x = await lies(p, 'inf-kr'); ok(was, x.anlage.name === name && x.anlage.konto === 'Wert in Euro: ' + e && x.kopf === `Nach ${dauer}, in heutiger Kaufkraft` && nah(zahl(x.anlage.wert), zahl(e) / 1.02 ** jahre, 1.01) && x.satz.startsWith(`Mit ${name} hast du`) && !SCHLIMM.test(x.alles), kurz([e, x.kopf, x.anlage, x.satz, x.hin])); };
      await betrag(p, 'krbetrag', 10000);
      await pruef('krypto_ohne_rendite', 'Bitcoin', '1 Jahr und 1 Tag', 1 + 1 / 365);
      await schieb(p, 'krrendite', 150); await wahl(p, 'krd-j3');
      await pruef('krypto_3_jahre', 'Bitcoin', '3 Jahren', 3);
      await steuern(p, true); await wahl(p, 'krd-m6');
      await pruef('krypto_nach_steuern', 'Bitcoin', '6 Monaten', .5);
      await steuern(p, false); await schieb(p, 'krrendite', -100);
      await pruef('krypto_alles_weg', 'Bitcoin', '6 Monaten', .5);
      const b = await reglerBreit(p, 'inf-kr');
      ok('krypto_regler_breit', breitGenug(b) && b.reihe === 2, kurz(b));
      ok('krypto_feste_dauer', !(await p.evaluate(() => document.getElementById('inf-kr-ij').offsetParent)), 'Regler für die Dauer ist da');
    }
    await s.zu('krypto');
  },

  async fonds() {
    const isin = process.env.FONDS || 'IE00B4L5Y983';
    const s = await seite({hash: '#fonds-' + isin.toLowerCase(), w: 1280, h: 900, warte: 3000}, RUHIG), p = s.page;
    if (await oeffnen(p, 'fonds', 'inf-fd', 'stx-fd')) {
      const kost = async () => zahl(/mit Kosten ([\d.]+ €)/.exec(await text(p, '#rerg'))[1]), kpi = () => p.evaluate(() => [...document.querySelectorAll('#sperg .kpi')].map(k => [...k.children].map(c => c.textContent.replace(/\u00a0/g, ' ').trim())));
      await stimmt(p, 'fonds_10_jahre', 'inf-fd', {kopf: 'Nach 10 Jahren', name: 'Fonds', satz: 'dem Fonds', konto: await kost(), jahre: 10, spar: 1e4 * 1.005 ** 10});
      // Sparplan: gleiche Raten auf dem Sparbuch, Kaufkraft wie im Rechner darüber
      const sp = async (was, jahre, rate = 2) => { const k = await kpi(), x = await stimmt(p, was, 'inf-sp', {kopf: `Nach ${jahre} Jahren`, name: 'Sparplan', satz: 'dem Sparplan', konto: zahl(k[1][1]), jahre, rate}); ok(was + '_wie_darueber', nah(zahl(x.anlage.wert), zahl(k[2][1]), 1.01) && x.satz.includes(`Eingezahlt hast du bis dahin ${k[0][1]}`), kurz([k, x.anlage, x.satz])); return k; };
      ok('sparplan_kasten_erst_zu', (await lies(p, 'inf-sp'))?.offen === false && await davor(p, 'inf-sp') === 'stx-sp', kurz(await davor(p, 'inf-sp')));
      await klapp(p, 'inf-sp');
      await sp('sparplan_20_jahre', 20);
      await wahl(p, 'sj40'); await sp('sparplan_40_jahre', 40);
      // Eine Inflation für alles: Auswahl im Sparplan und Regler im Kasten gehören zusammen
      await p.selectOption('#sinfl', '3'); await p.waitForTimeout(300);
      ok('auswahl_gilt_ueberall', (await p.evaluate(() => window.anlageInflation.zustand().rate)) === 3 && (await lies(p, 'inf-fd')).regler[0][3] === '3', kurz((await lies(p, 'inf-fd')).regler));
      await sp('sparplan_3_prozent', 40, 3);
      await schieb(p, 'inf-sp-ir', 2.6); await p.waitForTimeout(200);
      const w = await p.evaluate(() => { const e = document.getElementById('sinfl'); return [e.value, e.selectedOptions[0].text.replace(/\u00a0/g, ' ')]; }), k = await sp('sparplan_2_6_prozent', 40, 2.6);
      ok('regler_stellt_auswahl', w.join('|') === '2.6|2,6 % pro Jahr' && k[2][2] === 'bei 2,6 % Inflation pro Jahr', kurz([w, k[2]]));
      await schieb(p, 'inf-sp-ir', 0); await p.waitForTimeout(200);
      ok('ohne_inflation', (await p.evaluate(() => document.getElementById('sinfl').selectedOptions[0].text)) === 'nicht einrechnen' && (await kpi())[2][2] === 'ohne Inflation gerechnet', kurz(await kpi()));
      await schieb(p, 'inf-sp-ir', 2);
      // Steuern mit der gewählten Teilfreistellung
      await betrag(p, 'rbetrag', 200000); await steuern(p, true);
      const mit = await kost(), netto = tf => p.evaluate(([e, tf]) => window.anlageSteuer.rechne({ertrag: e, teilfrei: tf}).netto, [mit - 2e5, tf]);
      const tf0 = await p.evaluate(() => +document.querySelector('#stx-fd select[data-tf]').value), a = await lies(p, 'inf-fd');
      ok('fonds_nach_steuern', tf0 === 30 && nah(zahl(a.anlage.konto.slice(9)), 2e5 + await netto(.3), 1.6), kurz([tf0, a.anlage, 2e5 + await netto(.3)]));
      await p.selectOption('#stx-fd select[data-tf]', '0'); await p.waitForTimeout(350);
      const b = await lies(p, 'inf-fd');
      ok('teilfreistellung_gilt_auch_im_sparplan', await p.evaluate(() => document.querySelector('#stx-sp select[data-tf]').value) === '0', await p.evaluate(() => document.querySelector('#stx-sp select[data-tf]').value));
      ok('teilfreistellung_geht_mit', nah(zahl(b.anlage.konto.slice(9)), 2e5 + await netto(0), 1.6) && zahl(b.anlage.konto.slice(9)) < zahl(a.anlage.konto.slice(9)) - 100, kurz([a.anlage.konto, b.anlage.konto, 2e5 + await netto(0)]));
      await steuern(p, false);
      await schieb(p, 'inf-fd-ij', 30);
      const l = await lies(p, 'inf-fd');
      ok('fonds_laenger', l.kopf.startsWith('Nach 30 Jahren') && /gleich/.test(l.hin), kurz([l.kopf, l.hin]));
    }
    await s.zu('fonds');
  },

  async vorsorge() {
    const s = await seite({hash: '#altersvorsorge', w: 1280, h: 900, warte: 2300}, RUHIG), p = s.page;
    const zu = await lies(p, 'inf-av');
    ok('vorsorge_kasten_da', zu?.da && zu.gebaut && !zu.offen, kurz(zu));
    if (zu?.da) {
      ok('vorsorge_im_rechner', await p.evaluate(() => { const a = document.getElementById('averg3').getBoundingClientRect(), b = document.getElementById('inf-av').getBoundingClientRect(), n = document.querySelector('#av-rechner > .cnote, #av-rechner .cnote').getBoundingClientRect(); return b.top > a.top && document.getElementById('inf-av').closest('#av-rechner') !== null && n.top > b.top; }), 'steht nicht unter dem Rechner');
      await klapp(p, 'inf-av');
      const zweites = async () => { const t = await text(p, '#averg2'); return {wert: zahl(await text(p, '#averg2 .avg2')), kauf: zahl(/In heutiger Kaufkraft sind das ([\d.]+ €)/.exec(t)?.[1]), t}; };
      const pruef = async (was, jahre, rate = 2, eigen = 150 * 12 * jahre, ihr = false) => { const z = await zweites(), x = await stimmt(p, was, 'inf-av', {kopf: 'Mit 67', name: 'Vorsorgedepot', satz: 'dem Altersvorsorgedepot', konto: z.wert, jahre, rate, rund: 100, ihr}); ok(was + '_wie_darueber', nah(zahl(x.anlage.wert), z.kauf, 100.5) && x.satz.includes(`Eingezahlt ${ihr ? 'habt ihr' : 'hast du'} bis dahin ${eur(eigen)}`), kurz([z.wert, z.kauf, x.anlage, x.satz])); return x; };
      const x = await pruef('vorsorge_start', 32);
      ok('vorsorge_sparbuch', nah(zahl(x.spar.konto.slice(15)), 62438.2, 50.5) && nah(zahl(x.spar.wert), 33131.8, 50.5) && x.anlage.konto.startsWith('Im Depot: '), kurz(x.spar));
      ok('vorsorge_hinweise', /eigenes Geld|eigenen Beiträge/.test(x.hin) && /Steuern/.test(x.hin), x.hin);
      const vor = await text(p, '#averg3');
      await schieb(p, 'inf-av-ir', 3); await p.waitForTimeout(250);
      await pruef('vorsorge_3_prozent', 32, 3);
      const nach = await text(p, '#averg3'), h = t => zahl(/In heutiger Kaufkraft sind es ([\d.]+ €)/.exec(t)?.[1]);
      ok('vorsorge_rente_geht_mit', nah(h(nach) / h(vor), (1.02 / 1.03) ** 32, .006), kurz([h(vor), h(nach)]));
      await schieb(p, 'inf-av-ir', 2);
      for (const a of ['standard', 'g80', 'g100']) { await wahl(p, 'ava-' + a); await pruef('vorsorge_' + a, 32); }
      await wahl(p, 'ava-frei'); await wahl(p, 'avk-2'); await wahl(p, 'avf-paar'); await wahl(p, 'avp-mittelbar'); await pruef('vorsorge_familie', 32, 2, (150 + 10) * 12 * 32, true);
      await p.evaluate(() => [...document.querySelectorAll('#av-rechner button')].find(b => /zurücksetzen/i.test(b.textContent))?.click()); await p.waitForTimeout(700);
      await pruef('vorsorge_zurueckgesetzt', 32);
    }
    await s.zu('vorsorge');
  },

  async aktien() {
    const s = await seite({hash: '#aktien', w: 1280, h: 900, warte: 2300}, RUHIG), p = s.page;
    if (await oeffnen(p, 'aktien', 'inf-ak', 'stx-ak')) {
      const e = async () => zahl(await text(p, '#akerg .krerg2'));
      await stimmt(p, 'aktien_start', 'inf-ak', {kopf: 'Nach 10 Jahren', name: 'Aktien', satz: 'Aktien', konto: 1e4 * 1.06 ** 10, jahre: 10, spar: 1e4 * 1.005 ** 10});
      ok('aktien_ergebnis', nah(await e(), 1e4 * 1.06 ** 10, 1), String(await e()));
      await betrag(p, 'akbetrag', 200000); await schieb(p, 'akrendite', 4); await schieb(p, 'akjahre', 15);
      await stimmt(p, 'aktien_eigene_werte', 'inf-ak', {kopf: 'Nach 15 Jahren', name: 'Aktien', konto: 2e5 * 1.04 ** 15, jahre: 15});
      await steuern(p, true);
      const g = 2e5 * 1.04 ** 15 - 2e5, n = 2e5 + g - (g - 1000) * (1 / 4.09 * 1.145), x = await lies(p, 'inf-ak');
      ok('aktien_nach_steuern', nah(await e(), n, 1.5) && nah(zahl(x.anlage.konto.slice(9)), n, 1.5), kurz([await e(), n, x.anlage]));
      await steuern(p, false); await schieb(p, 'akrendite', -5);
      await stimmt(p, 'aktien_verlust', 'inf-ak', {kopf: 'Nach 15 Jahren', name: 'Aktien', konto: 2e5 * .95 ** 15, jahre: 15});
      ok('aktien_verlust_genannt', /Verlust/.test(await text(p, '#akerg')) && /Aktiengewinnen/.test(await p.evaluate(() => document.getElementById('stx-ak-hin').textContent)), await text(p, '#akerg'));
      await p.reload(); await p.waitForTimeout(2300);
      ok('aktien_gemerkt', await p.evaluate(() => [document.getElementById('akbetrag').value, document.getElementById('akrendite').value, document.getElementById('akjahre').value].join('|')) === '200.000|-5|15', await p.evaluate(() => [document.getElementById('akbetrag').value, document.getElementById('akrendite').value, document.getElementById('akjahre').value].join('|')));
    }
    await s.zu('aktien');
  },

  // Die Suche in der Seitenleiste führt zum Inflationsrechner und klappt ihn auf
  async suche() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 1900}, RUHIG), p = s.page;
    for (const w of ['Inflation', 'Kaufkraft', 'Sparbuch', 'Inflationsrechner']) {
      await p.evaluate(() => { location.hash = 'start'; }); await p.waitForTimeout(500);
      ok('suche_vorher_zu_' + w, !(await lies(p)).offen, 'noch offen');
      await p.fill('#gsuche', w); await p.waitForTimeout(350);
      const L = await p.evaluate(() => [...document.querySelectorAll('[role=option]')].filter(o => o.checkVisibility()).slice(0, 3).map(o => o.innerText.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim()));
      ok('suche_' + w, /Inflationsrechner/.test(L[0] || ''), kurz(L));
      if (!/Inflationsrechner/.test(L[0] || '')) continue;
      await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(1300);
      const x = await lies(p), y = await p.evaluate(() => { const r = document.getElementById('inf-tg').getBoundingClientRect(); return [location.hash, Math.round(r.top), innerHeight]; });
      ok('suche_oeffnet_' + w, y[0] === '#tagesgeld' && x.offen && y[1] >= 0 && y[1] < y[2] * .6, kurz([y, x.offen]));
    }
    await s.zu('suche');
  },

  async kasten() {
    const s = await auf(), p = s.page;
    await bank(p);
    const zu = await lies(p);
    ok('kasten_da_und_zu', zu?.da && zu.gebaut && !zu.offen && zu.exp === 'false', kurz(zu));
    if (!zu) { await s.zu('kasten'); return; }
    ok('knopf_wie_steuerrechner', zu.knopf === 'Inflationsrechner Was ist dein Geld später noch wert?', zu.knopf);
    const lage = await p.evaluate(() => { const a = document.getElementById('stx-tg').getBoundingClientRect(), b = document.getElementById('inf-tg').getBoundingClientRect(), k = document.getElementById('inf-tg-k').getBoundingClientRect(), t = document.getElementById('stx-tg-k').getBoundingClientRect(); return [b.top - a.bottom, b.left - a.left, b.width - a.width, k.height - t.height]; });
    ok('direkt_unter_dem_steuerrechner', lage[0] >= 8 && lage[0] <= 20 && Math.abs(lage[1]) < 1 && Math.abs(lage[2]) < 1 && Math.abs(lage[3]) < 1, kurz(lage));
    await klapp(p);
    const a = await lies(p);
    ok('geht_auf', a.offen && a.exp === 'true' && / Ausblenden$/.test(a.knopf), kurz([a.offen, a.exp, a.knopf]));
    // 10.000 € für 1 Jahr zu 2 %, Inflation 2 %, Sparbuch 0,5 %
    ok('kopf', a.kopf === 'Nach 1 Jahr, in heutiger Kaufkraft', a.kopf);
    ok('sparbuch', a.spar.name === 'Sparbuch, 0,5 %' && a.spar.wert === '9.853 €' && a.spar.diff === '147 € Kaufkraft verloren' && a.spar.art === 'minus' && a.spar.konto === 'Auf dem Konto: 10.050 €', kurz(a.spar));
    ok('anlage', a.anlage.name === 'Tagesgeld' && a.anlage.wert === '10.000 €' && a.anlage.diff === 'Kaufkraft gehalten' && a.anlage.art === '' && a.anlage.konto === 'Auf dem Konto: 10.200 €', kurz(a.anlage));
    ok('unterschied', a.satz === 'Mit dem Tagesgeld hast du am Ende 147 € mehr Kaufkraft als mit dem Sparbuch.', a.satz);
    ok('preise', a.preis.startsWith('Was heute 100 € kostet, kostet in 1 Jahr 102 €.') && a.preis.includes('10.000 € aus dem Jahr 2024 hatten 2025 nur noch die Kaufkraft von 9.787 €'), a.preis);
    ok('hinweis_vor_steuern', a.hin.includes('vor Steuern') && a.quellen.length >= 3 && a.quellen.every(q => q[1].startsWith('https://') && /noopener/.test(q[2]) && q[3] === '_blank'), kurz([a.hin, a.quellen]));
    ok('texte_sauber', !SCHLIMM.test(a.alles), a.alles.slice(0, 600));
    await klapp(p);
    const z = await lies(p);
    ok('geht_zu', !z.offen && z.exp === 'false' && /noch wert\?$/.test(z.knopf), kurz([z.offen, z.knopf]));
    // Der Betrag oben ändert auch hier alles; bei kleinen Beträgen zählen die Cent
    await klapp(p);
    await p.fill('#betrag', '100'); await p.waitForTimeout(400);
    const k = await lies(p);
    ok('kleine_betraege_mit_cent', k.spar.wert === '98,53 €' && k.spar.diff === '1,47 € Kaufkraft verloren' && k.anlage.wert === '100,00 €', kurz([k.spar, k.anlage]));
    await p.fill('#betrag', ''); await p.waitForTimeout(400);
    ok('ohne_betrag_weg', await p.evaluate(() => document.getElementById('inf-tg').hidden), 'noch da');
    await s.zu('kasten');
  },

  async regler() {
    const s = await auf(), p = s.page;
    await bank(p); await klapp(p);
    const a = await lies(p);
    if (!a) { ok('regler_da', false, 'kein Kasten'); await s.zu('regler'); return; }
    ok('regler_bereiche', kurz(a.regler) === kurz([['0', '8', '0.1', '2', '2 %'], ['0.1', '1', '0.1', '0.5', '0,5 %'], ['1', '40', '1', '1', '1 Jahr']]), kurz(a.regler));
    await schieb(p, 'inf-tg-ij', 10);
    const j = await lies(p);
    // 10.200 € nach einem Jahr, danach weiter zu 2 %; Sparbuch 0,5 % mit Zinseszins
    ok('zehn_jahre', j.kopf === 'Nach 10 Jahren, in heutiger Kaufkraft' && j.spar.wert === '8.623 €' && j.spar.diff === '1.377 € Kaufkraft verloren' && j.spar.konto === 'Auf dem Konto: 10.511 €'
      && j.anlage.wert === '10.000 €' && j.anlage.konto === 'Auf dem Konto: 12.190 €' && j.regler[2][4] === '10 Jahre', kurz([j.kopf, j.spar, j.anlage, j.regler[2]]));
    ok('verlaengert_gesagt', /gleiche[rn]? Zins/.test(j.hin), j.hin);
    ok('rueckblick_zehn', j.preis.startsWith('Was heute 100 € kostet, kostet in 10 Jahren 122 €.') && j.preis.includes('10.000 € aus dem Jahr 2015 hatten 2025 nur noch die Kaufkraft von 7.752 €'), j.preis);
    await schieb(p, 'inf-tg-ir', 4);
    const r = await lies(p), S = 1e4 * 1.005 ** 10 / 1.04 ** 10, T = 1e4 * 1.02 ** 10 / 1.04 ** 10;
    ok('inflation_vier', r.spar.wert === eur(S) && r.anlage.wert === eur(T) && r.anlage.diff === `${eur(1e4 - T)} Kaufkraft verloren` && r.anlage.art === 'minus' && r.satz.includes(eur(T - S) + ' mehr'), kurz([r.spar, r.anlage, r.satz, eur(S), eur(T)]));
    await schieb(p, 'inf-tg-is', 1);
    const z = await lies(p);
    ok('sparbuch_ein_prozent', z.spar.name === 'Sparbuch, 1 %' && z.spar.wert === eur(1e4 * 1.01 ** 10 / 1.04 ** 10), kurz(z.spar));
    await schieb(p, 'inf-tg-ir', 0);
    const n = await lies(p);
    ok('ohne_inflation', n.spar.diff === `${eur(1e4 * 1.01 ** 10 - 1e4)} Kaufkraft gewonnen` && n.spar.art === 'plus' && n.anlage.konto === `Auf dem Konto: ${n.anlage.wert}`, kurz([n.spar, n.anlage]));
    // Knöpfe unter dem Regler: Ziel der EZB, letzter Monat, das Jahr mit der höchsten Rate
    const kn = await p.evaluate(() => [...document.querySelectorAll('#inf-tg .infc button')].map(b => [b.innerText.replace(/[\u00a0\s]+/g, ' ').trim(), b.getAttribute('aria-pressed')]));
    ok('knoepfe', kn.length === 3 && /^EZB-Ziel: 2 %$/.test(kn[0][0]) && /^Nov. 2026: 2,6 %$/.test(kn[1][0]) && /^2022: 6,9 %$/.test(kn[2][0]) && kn.every(k => k[1] === 'false'), kurz(kn));
    await p.locator('#inf-tg .infc button').nth(2).click(); await p.waitForTimeout(100);
    const k = await lies(p);
    ok('knopf_stellt_regler', k.regler[0][3] === '6.9' && k.regler[0][4] === '6,9 %' && await p.evaluate(() => document.querySelectorAll('#inf-tg .infc button')[2].getAttribute('aria-pressed')) === 'true', kurz(k.regler));
    // Zurück zur Dauer von oben; ändert sie sich oben, geht der Rechner wieder mit
    const wieOben = await p.evaluate(() => { const b = document.getElementById('inf-tg-zu'); return b && !b.hidden ? b.innerText.replace(/\u00a0/g, ' ').trim() : ''; });
    ok('wie_oben_da', wieOben === 'Wie oben: 1 Jahr', wieOben);
    await p.click('#inf-tg-zu'); await p.waitForTimeout(100);
    const w = await lies(p);
    ok('wie_oben', w.kopf.startsWith('Nach 1 Jahr,') && w.regler[2][3] === '1' && await p.evaluate(() => document.getElementById('inf-tg-zu').hidden), kurz([w.kopf, w.regler[2]]));
    await p.evaluate(() => document.querySelector('label[for=dx]').click()); await p.fill('#monate', '18'); await p.waitForTimeout(400);
    const m = await lies(p);
    ok('monate', m.kopf.startsWith('Nach 18 Monaten,') && m.regler[2][4] === '18 Monate' && m.anlage.konto === 'Auf dem Konto: 10.300 €' && m.preis.includes('kostet in 18 Monaten'), kurz([m.kopf, m.regler[2], m.anlage, m.preis]));
    await s.zu('regler');
  },

  async grafik() {
    const s = await auf(), p = s.page;
    await bank(p); await klapp(p); await schieb(p, 'inf-tg-ij', 10);
    const g = await grafik(p);
    ok('drei_linien', kurz(g?.linien) === kurz(['grau', 's2', 's1']) && g.band === 1, kurz(g && [g.linien, g.band]));
    if (!g) { await s.zu('grafik'); return; }
    ok('achse_ab_heute', g.achse.includes('heute') && g.achse.includes('10 Jahre') && g.achse.some(t => /€$/.test(t)), kurz(g.achse));
    ok('legende', kurz((await lies(p)).leg) === kurz(['Tagesgeld', 'Sparbuch', 'Eingezahlt', 'Verlorene Kaufkraft']), kurz((await lies(p)).leg));
    ok('grafik_beschrieben', /Tagesgeld/.test(g.label) && /Sparbuch/.test(g.label) && !SCHLIMM.test(g.label), g.label);
    // Zeigen mit der Maus: Fadenkreuz und alle drei Werte an dieser Stelle
    await p.evaluate(() => document.getElementById('inf-tg-c').scrollIntoView({block: 'center', behavior: 'instant'}));
    const b = await p.locator('#inf-tg-c svg').boundingBox();
    await p.mouse.move(b.x + b.width * .45, b.y + b.height * .5); await p.waitForTimeout(80);
    const t1 = (await grafik(p)).tip;
    ok('zeigen', /^Nach \d+ (Jahr|Monat)/.test(t1) && /Tagesgeld/.test(t1) && /Sparbuch/.test(t1) && /Eingezahlt/.test(t1) && (t1.match(/€/g) || []).length === 3, t1);
    await p.mouse.move(5, 5);
    // Mit der Tastatur: Ende und Anfang
    await p.evaluate(() => document.getElementById('inf-tg-c').focus());
    await p.keyboard.press('End'); const te = (await grafik(p)).tip;
    await p.keyboard.press('Home'); const ta = (await grafik(p)).tip;
    ok('tasten', /^Nach 10 Jahren/.test(te) && te.includes('8.623') && /^Heute/.test(ta) && (ta.match(/10\.000/g) || []).length === 3, kurz([te, ta]));
    // Der Regler bewegt die Linien sofort, auch viele Schritte hintereinander
    const v = g.d.join();
    for (const x of [2.5, 3, 3.5, 4, 5]) await schieb(p, 'inf-tg-ir', x);
    const n = await grafik(p);
    ok('grafik_folgt_dem_regler', n.d.join() !== v && n.linien.length === 3, 'unverändert');
    await schieb(p, 'inf-tg-ir', 0);
    const o = await grafik(p), leg = (await lies(p)).leg;
    ok('ohne_verlust_kein_band', o.band === 0 && !leg.includes('Verlorene Kaufkraft'), kurz([o.band, leg]));
    // Beim Aufklappen auf einem anderen Fenster passt die Grafik wieder in den Kasten
    await p.setViewportSize({width: 760, height: 900}); await p.waitForTimeout(350);
    const w = await p.evaluate(() => { const c = document.getElementById('inf-tg-c'), s = c.querySelector('svg'); return [c.clientWidth, s.viewBox.baseVal.width]; });
    ok('breite_folgt_dem_fenster', Math.abs(w[0] - w[1]) <= 2, kurz(w));
    await s.zu('grafik');
  },

  async steuer() {
    const s = await auf(), p = s.page;
    await bank(p); await p.fill('#betrag', '200.000'); await p.waitForTimeout(300); await klapp(p); await schieb(p, 'inf-tg-ij', 5);
    const v = await lies(p);
    await p.click('#stx-tg-k'); await p.waitForTimeout(250);
    const n = await lies(p);
    // 26,375 % Abgeltungsteuer und Soli ohne Kirche; mit 9 % Kirchensteuer ist der Satz auf den steuerpflichtigen Teil 27,99 %
    const satz = 1 / 4.09 * (1 + .055 + .09), g = 2e5 * 1.02 ** 5 - 2e5, sp = 2e5 * 1.005 ** 5 - 2e5, st = x => x - Math.max(0, x - 5000) * satz;
    ok('nach_steuern', nah(zahl(n.anlage.konto), 2e5 + st(g), 1.01) && nah(zahl(n.spar.konto), 2e5 + st(sp), 1.01) && nah(zahl(n.anlage.wert), (2e5 + st(g)) / 1.02 ** 5, 1.01), kurz([n.anlage, n.spar, 2e5 + st(g), 2e5 + st(sp)]));
    ok('steuern_senken_den_wert', zahl(n.anlage.wert) < zahl(v.anlage.wert) && /nach Steuern/.test(n.hin) && !/vor Steuern/.test(n.hin), kurz([v.anlage.wert, n.anlage.wert, n.hin]));
    await p.click('#stx-tg-k'); await p.waitForTimeout(250);
    ok('steuer_wieder_aus', kurz((await lies(p)).anlage) === kurz(v.anlage), kurz((await lies(p)).anlage));
    await s.zu('steuer');
  },

  async merken() {
    const s = await auf(), p = s.page;
    await bank(p); await klapp(p); await schieb(p, 'inf-tg-ir', 3.5); await schieb(p, 'inf-tg-is', .2); await p.waitForTimeout(300);
    const l = await p.evaluate(() => JSON.parse(localStorage.getItem('anlageEinst')).infl);
    ok('gespeichert', kurz(l) === kurz({rate: 3.5, spar: .2}), kurz(l));
    await p.reload(); await p.waitForTimeout(1900);
    const z0 = await lies(p); await klapp(p); const n = await lies(p);
    ok('nach_neuladen_mit_den_werten', !z0.offen && n.offen && n.regler[0][3] === '3.5' && n.regler[1][3] === '0.2', kurz([z0.offen, n.offen, n.regler]));
    // Die Werte gelten überall, offen ist nur, was man hier aufklappt
    await p.evaluate(() => { location.hash = 'festgeld'; }); await p.waitForTimeout(700);
    const f0 = await lies(p, 'inf-fg'); await klapp(p, 'inf-fg'); const f = await lies(p, 'inf-fg');
    ok('werte_gelten_in_allen_bereichen', f0?.da && !f0.offen && f.offen && f.regler[0][3] === '3.5' && f.spar.name.includes('0,2 %'), kurz(f && [f0.offen, f.offen, f.regler, f.spar]));
    // „Alles zurücksetzen“ in den Einstellungen stellt auch den Inflationsrechner auf Anfang
    await p.evaluate(() => window.anlageRahmen?.einstellungen?.() ?? document.getElementById('nset')?.click()); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('ereset').click()); await p.waitForTimeout(400);
    const z = await p.evaluate(() => [window.anlageInflation.zustand(), JSON.parse(localStorage.getItem('anlageEinst')).infl]);
    ok('zurueckgesetzt', z.every(x => kurz(x) === kurz({rate: 2, spar: .5})), kurz(z));
    await s.zu('merken');
  },

  async bewegung() {
    const s = await auf({}, {lokal: {v: 2, modus: 'dunkel', t: 5}}), p = s.page;
    await bank(p);
    await p.click('#inf-tg-k');
    const h = []; for (let i = 0; i < 12; i++) { h.push(await p.evaluate(() => Math.round(document.getElementById('inf-tg-b').getBoundingClientRect().height))); await p.waitForTimeout(45); }
    await p.waitForTimeout(700);
    const e = await p.evaluate(() => { const b = document.getElementById('inf-tg-b'); return [Math.round(b.getBoundingClientRect().height), b.hidden, b.style.overflow]; });
    ok('klappt_weich_auf', h.some(x => x > 5 && x < e[0] - 20) && e[0] > 300 && !e[1] && e[2] === '', kurz([h, e]));
    // Schnell hintereinander tippen: am Ende stimmt der Zustand
    for (let i = 0; i < 5; i++) { await p.click('#inf-tg-k'); await p.waitForTimeout(60); }
    await p.waitForTimeout(800);
    const z = await lies(p);
    ok('schnell_getippt', !z.offen && z.exp === 'false', kurz([z.offen, z.exp]));
    await s.zu('bewegung');
  },

  // Wer etwas antippt oder schiebt, hat es unter dem Finger: Es bleibt an seinem Platz, auch wenn sich darüber etwas ändert (auf der Fondsseite
  // rechnet ein offener Kasten weiter oben mit). Chrome gleicht das von selbst aus, Safari nicht. Hier läuft deshalb alles wie in Safari
  async ruhig() {
    const wieSafari = async p => { await p.addStyleTag({content: '*{overflow-anchor:none !important}'}); await p.evaluate(() => { const f = CSS.supports.bind(CSS); CSS.supports = (...a) => !/overflow-anchor/.test(a.join()) && f(...a); }); };
    let bewegt = 0;
    for (const [hash, id, w] of [['#altersvorsorge', 'inf-av', 390], ['#altersvorsorge', 'inf-av', 344], ['#fonds-ie00b4l5y983', 'inf-sp', 390], ['#fonds-ie00b4l5y983', 'stx-sp', 1280]]) {
      const s = await seite({hash, w, h: 844, warte: 3000}, RUHIG), p = s.page, was = `${id}_${w}`;
      await wieSafari(p);
      // Lage im Bild und auf der ganzen Seite: Nur wenn sich die zweite ändert, war über dem Kasten überhaupt etwas los
      const lage = i => p.evaluate(i => { const y = document.getElementById(i)?.getBoundingClientRect().top; return [Math.round(y), Math.round(y + scrollY)]; }, i), gleich = L => L.every(x => Math.abs(x[0] - L[0][0]) <= 1);
      const mitte = i => p.evaluate(i => document.getElementById(i)?.scrollIntoView({block: 'center', behavior: 'instant'}), i);
      if (!await p.evaluate(id => !!document.getElementById(id + '-k'), id)) { ok(was, false, 'kein Kasten'); await s.zu(was); continue; }
      await mitte(id + '-k');
      const K = [await lage(id + '-k')];
      for (let i = 0; i < 3; i++) { await klapp(p, id); K.push(await lage(id + '-k')); }
      ok(was + '_auf_und_zu', gleich(K), kurz(K));
      const L = [];
      if (id.startsWith('inf')) {
        await mitte(id + '-ir');
        for (const r of [2, 0, 1, 2.1, 4, 6, 8]) { await schieb(p, id + '-ir', r); L.push(await lage(id + '-ir')); }
        ok(was + '_regler', gleich(L), kurz(L));
        await mitte(id + '-ch');
        const C = [];
        for (const i of [0, 1, 2]) { await p.evaluate(([id, i]) => document.querySelectorAll(`#${id}-ch button`)[i].click(), [id, i]); await p.waitForTimeout(80); C.push(await lage(id + '-ch')); }
        ok(was + '_knoepfe', gleich(C), kurz(C));
      }
      for (const X of [K, L]) if (X.some(x => Math.abs(x[1] - X[0][1]) > 3)) bewegt++;
      await s.zu(was);
    }
    ok('ruhig_probe_taugt', bewegt >= 2, String(bewegt));
  },

  // Neuere Zahlen aus dem Datenlauf (inflation/zahlen) ersetzen die fest eingetragenen, auch in einem Kasten, der schon offen ist
  async zahlen() {
    const vpi = {2024: 119.3, 2025: 121.9, 2026: 125.3}, neu = {vpi, monat: {wert: 2.4, monat: '2026-12'}, sparbuch: {wert: .81, monat: '2026-11'}, aktualisiert: '2027-01-20T02:41:00+01:00'};
    const was = p => p.evaluate(() => { const t = s => document.getElementById('inf-tg' + s)?.innerText.replace(/[\u00a0\s]+/g, ' ').trim() || ''; return {knoepfe: [...document.querySelectorAll('#inf-tg-ch button')].map(b => b.innerText.replace(/\u00a0/g, ' ')), sparbuch: t('-sh'), preis: t('-p')}; });
    for (const [name, doc, monat, schnitt, von, bis, wert, rate] of [
      ['zahlen_neu', neu, 'Dez. 2026: 2,4 %', 'Im Schnitt 0,81 % (November 2026)', 2016, 2026, 1e4 * 95 / 125.3, '2,8 %'],
      ['zahlen_unsinn', {vpi: {2026: 9}, monat: {wert: 'viel', monat: '2026-12'}, sparbuch: null}, 'Nov. 2026: 2,6 %', 'Im Schnitt 0,78 % (Oktober 2026)', 2015, 2025, 1e4 * 94.5 / 121.9, '2,6 %'],
      ['zahlen_fehlen', null, 'Nov. 2026: 2,6 %', 'Im Schnitt 0,78 % (Oktober 2026)', 2015, 2025, 1e4 * 94.5 / 121.9, '2,6 %']]) {
      const s = await auf(doc ? {dazu: {angebote: {pruef: PRUEF}, inflation: {zahlen: doc}}} : {}, RUHIG), p = s.page;
      await bank(p); await klapp(p); await p.fill('#betrag', '10.000'); await schieb(p, 'inf-tg-ij', 10);
      const x = await was(p);
      ok(name, x.knoepfe[1] === monat && x.sparbuch === schnitt && x.preis.includes(`10.000 € aus dem Jahr ${von} hatten ${bis} nur noch die Kaufkraft von ${ganz(wert)} (${rate} Inflation im Jahr)`), kurz(x));
      await s.zu(name);
    }
  },

  async handy() {
    for (const [w, h] of [[320, 640], [390, 844], [700, 900], [1024, 768]]) {
      const s = await auf({w, h}), p = s.page;
      await bank(p); await p.fill('#betrag', '1.250.000'); await p.waitForTimeout(300); await klapp(p); await schieb(p, 'inf-tg-ij', 12);
      const m = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, raus = [], klein = [], schrift = new Set(), el = document.getElementById('inf-tg'), box = el.getBoundingClientRect();
        for (const e of el.querySelectorAll('*')) {
          const r = e.getBoundingClientRect(), c = getComputedStyle(e);
          if (!r.width || c.visibility === 'hidden' || e.closest('svg')) continue;
          if (r.right > box.right + 1 || r.left < box.left - 1) raus.push(`${e.tagName}.${e.className} ${Math.round(r.left)}–${Math.round(r.right)}`);
          if (e.matches('button,input') && r.height < 43.5) klein.push(`${e.tagName}.${e.className} ${Math.round(r.height)}`);
          if (e.matches('b,button,.infn') && e.scrollWidth > e.clientWidth + 1 && c.display !== 'inline') raus.push('Text zu breit: ' + e.textContent.slice(0, 40));
          if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(c.fontSize) < 13) schrift.add(`${e.className} ${c.fontSize}`);
        }
        return {quer: document.documentElement.scrollWidth - W, raus: raus.slice(0, 5), klein: klein.slice(0, 5), schrift: [...schrift]};
      });
      ok(`passt_${w}`, m.quer <= 0 && !m.raus.length, kurz(m));
      ok(`knoepfe_${w}`, !m.klein.length, kurz(m.klein));
      const b = await reglerBreit(p, 'inf-tg');
      ok(`regler_breit_${w}`, breitGenug(b) && b.reihe === (w < 1000 ? 1 : 3), kurz(b));
      ok(`schrift_${w}`, !m.schrift.length, kurz(m.schrift));
      // Wer an einem Regler dreht, sieht die Grafik dabei
      const y = await p.evaluate(() => { document.getElementById('inf-tg-ir').scrollIntoView({block: 'center', behavior: 'instant'}); const c = document.getElementById('inf-tg-c').getBoundingClientRect(); return [Math.round(c.top), Math.round(c.bottom), innerHeight]; });
      ok(`grafik_beim_regler_${w}`, y[1] > 80 && Math.min(y[1], y[2]) - Math.max(y[0], 52) >= Math.min(120, (y[1] - y[0]) * .5), kurz(y));
      await s.zu('handy' + w);
    }
  },
};

(async () => {
  const L = (process.env.NUR || Object.keys(LAEUFE).join()).split(',');
  for (const n of L) await LAEUFE[n]();
  ende();
})().catch(e => { console.log('FAIL absturz: ' + (e.stack || e.message).slice(0, 500)); process.exit(1); });
