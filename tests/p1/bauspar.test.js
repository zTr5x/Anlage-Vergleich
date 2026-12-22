// Bausparen: Tarifgrenzen, Riester mit Fristen (blenden sich selbst aus), Hinweise, kleine Bildschirme.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende} = require('./hilfe');
const tag = async (s, zeit) => {  // Seite an einem festen Tag öffnen; der gespeicherte Rechner bleibt erhalten
  await s.page.clock.setFixedTime(new Date(zeit));
  await s.page.reload();
  await s.page.waitForTimeout(1800);
};
const lage = p => p.evaluate(() => ({
  ids: [...document.querySelectorAll('#bsl > li.bsr')].map(li => li.id.slice(4)), zahl: document.getElementById('bscount').textContent,
  stand: document.getElementById('bsstand').textContent, ziel: document.querySelector('input[name=bsziel]:checked')?.value,
  riester: getComputedStyle(document.querySelector('label[for=bz-riester]')).display !== 'none', quer: document.documentElement.scrollWidth - document.documentElement.clientWidth}));
const text = (p, id) => p.evaluate(id => {
  const li = document.getElementById('bsr-' + id), b = li?.querySelector('button.bsk');
  if (b && b.getAttribute('aria-expanded') !== 'true') b.click();
  const d = document.getElementById('bsd-' + id);
  return d ? {text: d.innerText, links: [...d.querySelectorAll('.bsn a')].map(a => a.href), steuer: !!d.querySelector('[id^=stx-bs-]')} : null;
}, id);
// Tarife der Landesbausparkassen mit Riester-Variante (neu nur bis 31.12.2026)
const LBS_R = ['lbs-ht-home-l', 'lbs-ht-home-m', 'lbs-ht-home-xl', 'lbs-nw-fin-10v1', 'lbs-nw-fin-10v2', 'lbs-nw-fin-15v1', 'lbs-nw-fin-15v2', 'lbs-nw-fin-spezial',
  'lbs-nw-mod-ecoflex', 'lbs-nw-mod-flex', 'lbs-saar-klimafit', 'lbs-saar-toprate', 'lbs-saar-topzins', 'lbs-sued-sprinter'];
const summe = async (p, v) => { await p.fill('#bsum', String(v)); await p.waitForTimeout(500); };
(async () => {
  {
    const s = await seite({hash: '#bausparen', warte: 1800});
    const p = s.page;
    await tag(s, '2026-12-22T10:00:00+01:00');
    const a = await lage(p);
    ok('laedt_alle_kassen', /^79 Tarife von 13 Bausparkassen/.test(a.stand) && a.ids.length > 30, JSON.stringify([a.stand, a.zahl]));
    // Wüstenrot Premium: ab genau 100.000 € gilt der niedrigere Zins
    await summe(p, 99900);
    const u = (await lage(p)).ids.filter(i => i.startsWith('wue-premium')).sort();
    await summe(p, 100000);
    const o = (await lage(p)).ids.filter(i => i.startsWith('wue-premium')).sort();
    ok('wuestenrot_grenze', u.join() === 'wue-premium-a1,wue-premium-b1' && o.join() === 'wue-premium-a2,wue-premium-b2', JSON.stringify([u, o]));
    await summe(p, 50000);
    const xp = await text(p, 'sh-xp'), wr = await text(p, 'bhw-wr1');
    ok('wahlzuteilung_sichtbar', /schon ab 25 % Guthaben/.test(xp.text) && /6,66 ‰/.test(xp.text), xp.text.slice(0, 900));
    ok('riester_variante_mit_frist', /Auch als Wohn-Riester \(WP\), neu nur noch bis 23\.12\.2026/.test(xp.text) && xp.steuer, xp.text.slice(0, 900));
    ok('riester_tarif_frist', /Neue Verträge gibt es nur noch bis 31\.12\.2026/.test(wr.text), wr.text.slice(0, 900));
    ok('riester_kontogebuehr', /Kontogebühr\s*12\s€ im Jahr/.test(wr.text), wr.text.slice(0, 900));
    // Riester wird erst im Ruhestand besteuert: kein Abgeltungsteuer-Rechner, dafür ein Satz mit Quelle
    ok('riester_steuer', !wr.steuer && /erst im Ruhestand/.test(wr.text) && wr.links.some(l => /finanztip\.de/.test(l)), JSON.stringify([wr.steuer, wr.links, wr.text.slice(-500)]));
    const f = await p.evaluate(() => { const b = document.querySelector('.bsfoerd'); return {t: b.innerText, l: [...b.querySelectorAll('a')].map(a => a.href)}; });
    ok('foerderung_reform', /31\. Dezember 2026/.test(f.t) && /Eigenheimrente/.test(f.t) && f.l.some(l => /bundesfinanzministerium\.de|deutsche-rentenversicherung\.de/.test(l)), JSON.stringify(f).slice(0, 900));
    await p.click('label[for=bz-riester]');
    await p.waitForTimeout(400);
    const r = await lage(p);
    ok('riester_filter', r.riester && r.ids.slice().sort().join() === ['bhw-wr1', ...LBS_R, 'sh-xl', 'sh-xp', 'sh-xs', 'wue-premium-a1', 'wue-premium-b1'].join(), JSON.stringify(r.ids));
    // der letzte Tag der Frist zählt noch
    await tag(s, '2026-12-23T12:00:00+01:00');
    ok('frist_letzter_tag', (await lage(p)).ids.includes('sh-xp'), JSON.stringify((await lage(p)).ids));
    // am 24.12. ist die Frist von Schwäbisch Hall vorbei, die der anderen noch nicht
    await tag(s, '2026-12-24T10:00:00+01:00');
    const w = await lage(p);
    ok('frist_schwaebisch_hall', w.ids.slice().sort().join() === ['bhw-wr1', ...LBS_R, 'wue-premium-a1', 'wue-premium-b1'].join(), JSON.stringify(w.ids));
    // im neuen Jahr: kein Riester mehr, auch der gespeicherte Filter löst sich
    await tag(s, '2027-01-01T10:00:00+01:00');  // der Testbrowser rechnet in UTC
    const n = await lage(p), x2 = await text(p, 'sh-xp');
    ok('riester_vorbei', !n.riester && n.ziel === '' && n.ids.length > 30 && !n.ids.includes('bhw-wr1') && !/Riester/.test(x2.text) && parseInt(n.stand) === parseInt(a.stand) - 1, JSON.stringify([n.riester, n.ziel, n.ids.length, n.stand, x2.text.slice(-400)]));
    await s.zu('rechner');
  }
  {
    // über die Startseite geöffnet: Die Auswahl der Bausparkassen ist trotzdem gefüllt
    const s = await seite({hash: '#start', warte: 1800});
    await s.page.evaluate(() => { location.hash = 'bausparen'; });
    await s.page.waitForTimeout(1800);
    const n = await s.page.evaluate(() => document.querySelectorAll('#bskasse option').length);
    ok('kassen_auswahl_von_start', n === 15, String(n));  // Alle, Alle LBS und 13 Bausparkassen
    await s.zu('start');
  }
  for (const [name, w] of [['iphone', 320], ['handy', 390]]) {
    const s = await seite({hash: '#bausparen', w, h: 800, warte: 1800});
    for (const id of ['sh-xp', 'wue-premium-a1', 'bhw-wr1']) await text(s.page, id);
    await s.page.waitForTimeout(300);
    const l = await lage(s.page);
    ok(name + '_passt', l.quer <= 0 && l.ids.length > 30, JSON.stringify([l.quer, l.ids.length]));
    await s.zu(name);
  }
  ende();
})();
