// Steuer- und Inflationsrechner sind immer erst eingeklappt: nach dem Laden, in jedem Bereich, bei jedem Fonds und in jeder Zeile. Wer einen aufklappt,
// öffnet nur diesen einen. Gespeichert wird das nicht, die Werte darin (Kirchensteuer, Inflation …) schon.  NUR=laden,wechsel,… führt einzelne Durchgänge aus.
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const {seite, ok, ende} = require('./hilfe');
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
// So hat es die Seite früher gespeichert: beide Rechner für alle Bereiche auf
const ALT = {lokal: {...RUHIG.lokal, steuer: {an: true, kirche: true, satz: 8, frei: 500, est: 35}, infl: {auf: true, rate: 3.5, spar: .2}}};
const kurz = x => JSON.stringify(x).slice(0, 900);
// Welche Kästen sind zu sehen, welche davon offen (Knopf, Klasse und Inhalt müssen sich einig sein)
const kaesten = p => p.evaluate(() => {
  const L = [...document.querySelectorAll('.stx.gebaut, .inf.gebaut')].filter(e => !e.hidden && e.checkVisibility());
  const auf = e => [e.classList.contains('auf'), !document.getElementById(e.id + '-b').hidden, document.getElementById(e.id + '-k').getAttribute('aria-expanded') === 'true'];
  return {da: L.map(e => e.id), offen: L.filter(e => auf(e).every(Boolean)).map(e => e.id), uneins: L.filter(e => new Set(auf(e)).size > 1).map(e => e.id)};
});
const klick = async (p, id) => { await p.evaluate(id => { const k = document.getElementById(id + '-k'); k.scrollIntoView({block: 'center', behavior: 'instant'}); k.click(); }, id); await p.waitForTimeout(220); };
const geh = async (p, hash, warte = 900) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(warte); };
const text = (p, sel) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/[\u00a0\s]+/g, ' ').trim(), sel);
const gleich = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
// Die Bereiche mit eigenem Ergebnis: Hash, Kürzel der Kästen und woran man „vor“ oder „nach Steuern“ sieht
const BEREICHE = [
  ['tagesgeld', 'tg', async p => /Zinsen nach Steuern/.test(await text(p, '#count')) && /nach Steuern/.test(await text(p, '#stats')), async p => /Zinsen vor Steuern/.test(await text(p, '#count')) && /vor Steuern/.test(await text(p, '#stats'))],
  ['festgeld', 'fg', async p => /nach Steuern/.test(await text(p, '#fgstats')), async p => /vor Steuern/.test(await text(p, '#fgstats'))],
  ['anleihen', 'an', async p => /nach Steuern/.test(await text(p, '#anstats')), async p => /vor Steuern/.test(await text(p, '#anstats'))],
  ['edelmetalle', 'em', p => p.evaluate(() => document.getElementById('emaus').hidden), async p => /^Vor Steuern gerechnet\. Klapp unten den Steuerrechner auf/.test(await text(p, '#emaus'))],
  ['krypto', 'kr', p => p.evaluate(() => document.getElementById('kraus').hidden), async p => /^Vor Steuern gerechnet\. Klapp unten den Steuerrechner auf/.test(await text(p, '#kraus'))],
  ['aktien', 'ak', p => p.evaluate(() => document.getElementById('akaus').hidden), async p => /^Vor Steuern gerechnet\. Klapp unten den Steuerrechner auf/.test(await text(p, '#akaus'))],
  ['bausparen', 'bs', async () => true, async () => true],  // rechnet oben immer vor Steuern
];

const LAEUFE = {
  // Früher gespeichertes „auf“ zählt nicht mehr, die Werte in den Rechnern bleiben
  async laden() {
    const s = await seite({hash: '#tagesgeld', warte: 2000}, ALT), p = s.page;
    const a = await kaesten(p), w = await p.evaluate(() => [window.anlageSteuer.zustand(), window.anlageInflation.zustand()]);
    ok('nach_dem_laden_zu', gleich(a.da, ['stx-tg', 'inf-tg']) && !a.offen.length && !a.uneins.length, kurz(a));
    ok('werte_bleiben', w[0].satz === 8 && w[0].frei === 500 && w[0].est === 35 && w[1].rate === 3.5 && w[1].spar === .2, kurz(w));
    ok('rechnet_vor_steuern', await BEREICHE[0][3](p), await text(p, '#count'));
    // Aufklappen, neu laden: wieder zu
    await klick(p, 'stx-tg'); await klick(p, 'inf-tg');
    ok('beide_gehen_auf', gleich((await kaesten(p)).offen, ['stx-tg', 'inf-tg']), kurz(await kaesten(p)));
    await p.click('label[for="stx-tg-s9"]'); await p.waitForTimeout(250);
    await p.reload(); await p.waitForTimeout(2000);
    const b = await kaesten(p), l = await p.evaluate(() => JSON.parse(localStorage.getItem('anlageEinst')));
    ok('nach_neuladen_wieder_zu', b.da.length === 2 && !b.offen.length, kurz(b));
    ok('gespeichert_nur_werte', !('an' in l.steuer) && !('auf' in l.infl) && l.steuer.satz === 9 && l.infl.rate === 3.5, kurz([l.steuer, l.infl]));
    await s.zu('laden');
  },

  // Jeder Bereich fängt zu an, zeigt „nach Steuern“ nur mit seinem eigenen offenen Rechner und ist beim Wiederkommen wieder zu
  async wechsel() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 2600}, ALT), p = s.page;
    for (const [hash, k, nach, vor] of BEREICHE) {
      await geh(p, hash);
      const x = await kaesten(p), S = 'stx-' + k, I = 'inf-' + k;
      ok(k + '_erst_zu', x.da.includes(S) && x.da.includes(I) && !x.offen.length && await vor(p), kurz([x, await vor(p)]));
      await klick(p, I);
      ok(k + '_inflation_allein', gleich((await kaesten(p)).offen, [I]) && await vor(p) && /vor Steuern/.test(await text(p, `#${I}-hin`)), kurz([await kaesten(p), await text(p, `#${I}-hin`)]));
      await klick(p, S);
      ok(k + '_nach_steuern', gleich((await kaesten(p)).offen, [S, I]) && await nach(p) && /nach Steuern/.test(await text(p, `#${I}-hin`)), kurz([await kaesten(p), await nach(p), await text(p, `#${I}-hin`)]));
      await klick(p, S);
      ok(k + '_wieder_vor_steuern', gleich((await kaesten(p)).offen, [I]) && await vor(p), kurz([await kaesten(p), await vor(p)]));
      await klick(p, S);
      await geh(p, 'start', 500); await geh(p, hash);
      const y = await kaesten(p);
      ok(k + '_beim_wiederkommen_zu', y.da.includes(S) && !y.offen.length && !y.uneins.length && await vor(p), kurz([y, await vor(p)]));
      await klick(p, S); await klick(p, I);  // offen lassen: Der nächste Bereich darf davon nichts wissen
    }
    await s.zu('wechsel');
  },

  // Fondsseite: zwei Rechner untereinander, jeder für sich; beim nächsten Fonds ist alles zu
  async fonds() {
    const s = await seite({hash: '#fonds-ie00b4l5y983', w: 1280, h: 900, warte: 3200}, RUHIG), p = s.page;
    ok('fonds_erst_zu', gleich((await kaesten(p)).da, ['stx-fd', 'inf-fd', 'stx-sp', 'inf-sp']) && !(await kaesten(p)).offen.length, kurz(await kaesten(p)));
    await klick(p, 'stx-fd');
    ok('nur_dieser_eine', gleich((await kaesten(p)).offen, ['stx-fd']), kurz(await kaesten(p)));
    await klick(p, 'inf-sp');
    // Der Sparplan rechnet nur dann nach Steuern, wenn sein eigener Steuerrechner offen ist
    ok('sparplan_fuer_sich', gleich((await kaesten(p)).offen, ['stx-fd', 'inf-sp']) && /vor Steuern/.test(await text(p, '#inf-sp-hin')), kurz([await kaesten(p), await text(p, '#inf-sp-hin')]));
    const zweiter = await p.evaluate(() => [...window.anlage.fonds.values()].find(f => f.isin !== 'IE00B4L5Y983' && f.typ === 'ETF').isin);
    await geh(p, 'fonds-' + zweiter.toLowerCase(), 1800);
    const x = await kaesten(p);
    ok('anderer_fonds_zu', x.da.includes('stx-fd') && !x.offen.length, kurz([zweiter, x]));
    await s.zu('fonds');
  },

  // Sprünge innerhalb eines Bereichs lassen offen, was offen ist
  async springen() {
    const s = await seite({hash: '#altersvorsorge', w: 1280, h: 900, warte: 2600}, ALT), p = s.page;
    ok('vorsorge_erst_zu', (await kaesten(p)).da.includes('inf-av') && !(await kaesten(p)).offen.length, kurz(await kaesten(p)));
    await klick(p, 'inf-av');
    await geh(p, 'altersvorsorge-angebote', 700); await geh(p, 'altersvorsorge-rechner', 700);
    ok('sprung_laesst_offen', gleich((await kaesten(p)).offen, ['inf-av']), kurz(await kaesten(p)));
    await s.zu('springen');
  },

  // Der Schalter „Nach Steuern“ beim Vergleich gehört nur dem Vergleich: Er klappt nichts auf und wird gemerkt wie Betrag und Dauer
  async vergleich() {
    const s = await seite({hash: '#tagesgeld', w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
    await p.evaluate(() => { const o = window.anlage.tgAngebote()[0]; window.anlageVergleich.setzen({key: 'tg:' + o.id, name: o.bank}, true); });
    await klick(p, 'stx-tg');
    await geh(p, 'vergleich');
    const lage = () => p.evaluate(() => ({an: document.getElementById('vnetto').checked, kopf: document.getElementById('vbkopf').innerText}));
    const a = await lage();
    ok('vergleich_erst_vor_steuern', a.an === false && /vor Steuern/.test(a.kopf), kurz(a));
    await p.click('label[for="vnetto"]'); await p.waitForTimeout(400);
    const b = await lage();
    ok('vergleich_schalter', b.an === true && /nach Steuern/.test(b.kopf), kurz(b));
    await geh(p, 'tagesgeld');
    ok('vergleich_klappt_nichts_auf', !(await kaesten(p)).offen.length && await BEREICHE[0][3](p), kurz(await kaesten(p)));
    await p.evaluate(() => { location.hash = 'vergleich'; }); await p.waitForTimeout(300);
    await p.reload(); await p.waitForTimeout(2600);
    const c = await lage();
    ok('vergleich_gemerkt', c.an === true && /nach Steuern/.test(c.kopf), kurz(c));
    await s.zu('vergleich');
  },

  // Im Einstellungen-Fenster stehen nur noch die Werte
  async einstellungen() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 1800}, ALT), p = s.page;
    await p.evaluate(() => window.anlageRahmen.einstellungen('esteuer')); await p.waitForTimeout(300);
    const t = await text(p, '#esteuer');
    ok('einstellungen_nur_werte', !/Steuerrechner zeigen/.test(t) && /Kirchensteuer/.test(t) && /Freibetrag pro Jahr/.test(t) && /Persönlicher Steuersatz/.test(t), t);
    await p.evaluate(() => document.getElementById('ereset').click()); await p.waitForTimeout(300);
    const w = await p.evaluate(() => [window.anlageSteuer.zustand(), window.anlageInflation.zustand()]);
    ok('einstellungen_zurueckgesetzt', kurz(w) === kurz([{kirche: true, satz: 9, frei: 1000, est: 30}, {rate: 2, spar: .5}]), kurz(w));
    await s.zu('einstellungen');
  },

  // Mit Bewegung: klappt weich auf und beim Bereichswechsel ist nichts mehr offen, auch mitten im Aufklappen
  async bewegung() {
    const s = await seite({hash: '#tagesgeld', w: 1280, h: 900, warte: 2200}, {lokal: {v: 2, modus: 'dunkel', t: 5}}), p = s.page;
    await p.evaluate(() => { document.getElementById('stx-tg-k').scrollIntoView({block: 'center', behavior: 'instant'}); document.getElementById('stx-tg-k').click(); });
    const h = []; for (let i = 0; i < 8; i++) { h.push(await p.evaluate(() => Math.round(document.getElementById('stx-tg-b').getBoundingClientRect().height))); await p.waitForTimeout(40); }
    ok('klappt_weich_auf', new Set(h).size > 3 && h.every((x, i) => !i || x >= h[i - 1] - 2), kurz(h));
    await p.evaluate(() => { document.getElementById('inf-tg-k').click(); location.hash = 'festgeld'; }); await p.waitForTimeout(1200);
    const a = await kaesten(p);
    await geh(p, 'tagesgeld', 1200);
    const b = await kaesten(p);
    ok('mitten_drin_gewechselt', !a.offen.length && !a.uneins.length && !b.offen.length && !b.uneins.length && b.da.length === 2, kurz([a, b]));
    await s.zu('bewegung');
  },
};

// In den Zeilen der Listen (Anleihen, Festgeld und Bausparen haben die Rechner nur oben): bleibt beim Sortieren offen, nach dem Zuklappen der Zeile ist der Rechner wieder zu
async function zeilen(hash, liste, k, sort) {
  const s = await seite({hash: '#' + hash, w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
  // die erste Zeile mit beiden Rechnern
  const id = await p.evaluate(async liste => {
    for (const b of [...document.querySelectorAll(liste + ' button.bsk')].slice(0, 12)) {
      const li = b.closest('li'); b.click(); await new Promise(r => setTimeout(r, 120));
      if (li.querySelector('.stx.gebaut') && li.querySelector('.inf.gebaut')) return li.id;
      b.click();
    }
    return '';
  }, liste);
  ok(k + '_zeile_gefunden', !!id, 'keine Zeile mit Rechnern');
  if (!id) { await s.zu(k); return; }
  const da = await p.evaluate(id => ['.stx', '.inf'].map(c => document.querySelector(`#${CSS.escape(id)} ${c}`).id), id);
  const zeile = () => p.evaluate(id => document.querySelector(`#${CSS.escape(id)} button.bsk`).click(), id), offen = async () => (await kaesten(p)).offen;
  const sortiere = async v => { const w = await p.evaluate(([i, v]) => { const e = document.getElementById(i), alt = e.value; e.value = v ?? [...e.options].find(o => o.value !== alt).value; e.dispatchEvent(new Event('change', {bubbles: true})); return [alt, e.value]; }, [sort, v]); await p.waitForTimeout(500); return w; };
  ok(k + '_zeile_erst_zu', !(await offen()).length, kurz(await kaesten(p)));
  // Der Kasten bleibt derselbe: Er klappt auf, statt neu gebaut zu werden
  await p.evaluate(i => { window.__kasten = document.getElementById(i); }, da[0]);
  await klick(p, da[0]);
  ok(k + '_zeile_nur_steuer', gleich(await offen(), [da[0]]) && await p.evaluate(i => window.__kasten === document.getElementById(i), da[0]), kurz([await offen(), 'derselbe Kasten?']));
  await klick(p, da[1]);
  ok(k + '_zeile_beide', gleich(await offen(), da), kurz(await offen()));
  const [alt, neu] = await sortiere();
  if (await p.evaluate(id => !!document.getElementById(id), id)) ok(k + '_beim_sortieren_offen', gleich(await offen(), da), kurz([neu, await offen()]));
  else {
    // nicht mehr unter den gezeigten: wieder zu, auch wenn die Zeile später zurückkommt
    await sortiere(alt);
    ok(k + '_zeile_war_weg', !(await offen()).length && (await kaesten(p)).da.includes(da[0]), kurz([neu, await kaesten(p)]));
    await klick(p, da[0]); await klick(p, da[1]);
  }
  await zeile(); await p.waitForTimeout(250); await zeile(); await p.waitForTimeout(350);
  const z = await kaesten(p);
  ok(k + '_zeile_neu_auf_zu', z.da.includes(da[0]) && !z.offen.length && !z.uneins.length, kurz([da, z]));
  await s.zu(k);
}
for (const [hash, liste, k, sort] of [['aktienanleihen', '#aal', 'aa', 'aasort']])
  LAEUFE['zeilen_' + k] = () => zeilen(hash, liste, k, sort);

(async () => {
  const L = (process.env.NUR || Object.keys(LAEUFE).join()).split(',');
  for (const n of L) await LAEUFE[n]();
  ende();
})().catch(e => { console.log('FAIL Abbruch: ' + (e.stack || e)); process.exit(1); });
