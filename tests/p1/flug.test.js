// Bilder in den Kacheln, Flug von der Kachel in den Vergleich, kurze Version für alle anderen Wege.
// (Das Bild als Hintergrund der Vergleiche prüft hintergrund.test.js.)
// TEIL=1|2|3 führt nur einen Teil aus (1 Bilder, 2 Flug, 3 kurze Version), ohne TEIL alles.
const {seite, ok, ende} = require('./hilfe');
const SEK = [
  {sek: 'fonds', kachel: '.t-fonds', view: 'fonds', hash: '#fonds'},
  {sek: 'aktien', kachel: '.t-ak', view: 'aktien', hash: '#aktien'},
  {sek: 'tagesgeld', kachel: '.t-tg', view: 'tagesgeld', hash: '#tagesgeld'},
  {sek: 'festgeld', kachel: '.t-fg', view: 'festgeld', hash: '#festgeld'},
  {sek: 'anleihen', kachel: '.t-an', view: 'anleihen', hash: '#anleihen'},
  {sek: 'edelmetalle', kachel: '.t-em', view: 'edelmetalle', hash: '#edelmetalle'},
  {sek: 'krypto', kachel: '.t-kr', view: 'krypto', hash: '#krypto'},
  {sek: 'aa', kachel: '.t-aa', view: 'aa', hash: '#aktienanleihen'},
  {sek: 'bauspar', kachel: '.t-bsv', view: 'bauspar', hash: '#bausparen'},
  {sek: 'darlehen', kachel: '.t-dl', view: 'darlehen', hash: '#darlehen'},
  {sek: 'vorsorge', kachel: '.t-av', view: 'vorsorge', hash: '#altersvorsorge'},
  {sek: 'rente', kachel: '.t-rt', view: 'rente', hash: '#rente'},
  {sek: 'versicherungen', kachel: '.t-vs', view: 'versicherungen', hash: '#versicherungen'},
];
const TEIL = process.env.TEIL || '';
const teil = n => !TEIL || TEIL === String(n);
const AUS = {lokal: {v: 2, bewegung: false, t: 5}};

// Zeichnet auf: wann die Flug-Ebene kommt und geht, wie viele es höchstens gleichzeitig gibt, wann der Hash wechselt.
// t0 ist der erste Klick (oder Tastendruck) nach dem Aufruf.
const aufnahme = p => p.evaluate(() => {
  const f = window.__f = {t0: 0, flugDa: null, hash: null, weg: null, max: 0, flugBis: 0};
  const zeit = () => f.t0 ? performance.now() - f.t0 : 0;
  new MutationObserver(() => {
    const n = document.querySelectorAll('.flug').length;
    f.max = Math.max(f.max, n);
    if (n && f.flugDa == null) f.flugDa = zeit();
    if (!n && f.flugDa != null && f.weg == null) f.weg = zeit();
  }).observe(document.documentElement, {childList: true, subtree: true});
  addEventListener('hashchange', () => { if (f.hash == null) f.hash = zeit(); });
  const start = () => { if (!f.t0) f.t0 = performance.now(); };
  document.addEventListener('click', start, true);
  document.addEventListener('keydown', start, true);
});
const werte = p => p.evaluate(() => ({...window.__f, flugJetzt: document.querySelectorAll('.flug').length, h: location.hash,
  sichtbar: [...document.querySelectorAll('.view')].filter(v => !v.hidden).map(v => v.id), fokus: document.activeElement?.closest('.view')?.id + ' ' + document.activeElement?.tagName}));
async function warteBis(p, f, ms) { const t0 = Date.now(); let w; while (Date.now() - t0 < ms) { w = await werte(p); if (f(w)) return w; await p.waitForTimeout(25); } return w; }
const zurStart = async p => { await p.evaluate(() => { location.hash = '#start'; }); await p.waitForTimeout(900); };

(async () => {
  if (teil(1)) {
    const s = await seite();
    const p = s.page;
    const k = await p.evaluate(SEK => SEK.map(({sek, kachel}) => {
      const t = document.querySelector(kachel);
      const b = t ? t.querySelectorAll('svg.bild') : [];
      const svg = b[0];
      const r = svg?.getBoundingClientRect();
      return {sek, n: b.length, klasse: !!svg?.classList.contains('b-' + sek), ebenen: ['zb', 'zl', 'zm', 'zf'].every(e => svg?.querySelector('g.' + e)?.children.length),
        still: svg?.getAttribute('aria-hidden') === 'true', fx: +svg?.dataset.fx, fy: +svg?.dataset.fy, gross: r ? r.width > 80 && r.height > 40 : false};
    }), SEK);
    const schlecht = k.filter(x => x.n !== 1 || !x.klasse || !x.ebenen || !x.still || !(x.fx > 0) || !(x.fy > 0) || !x.gross);
    ok('bilder_kacheln', schlecht.length === 0, JSON.stringify(schlecht));
    ok('keine_alte_deko', await p.evaluate(() => document.querySelectorAll('svg.tdeko').length) === 0, 'svg.tdeko noch da');
    const ids = await p.evaluate(() => {
      const c = {};
      for (const el of document.querySelectorAll('[id]')) c[el.id] = (c[el.id] || 0) + 1;
      return Object.entries(c).filter(([, n]) => n > 1).map(([id]) => id);
    });
    ok('ids_eindeutig', ids.length === 0, ids.join(', '));
    await s.zu('teil1');
    // kein waagerechter Überlauf der Übersicht
    for (const w of [320, 375, 1280]) {
      const s2 = await seite({w, h: 800}, AUS);
      const ms = await s2.page.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth}));
      ok('kacheln_ohne_ueberlauf_' + w, ms.sw <= ms.iw, JSON.stringify(ms));
      await s2.zu('masse_' + w);
    }
  }

  if (teil(2)) {
    {
      const s = await seite();
      const p = s.page;
      await aufnahme(p);
      await p.click('.t-fonds a.tcl');
      const w = await warteBis(p, w => w.weg != null && w.h === '#fonds', 2500);
      ok('flug_fonds_kommt', w.flugDa != null && w.flugDa <= 150, JSON.stringify(w));
      ok('flug_fonds_hash', w.hash != null && w.hash <= 900, JSON.stringify(w));
      ok('flug_fonds_weg', w.weg != null && w.weg <= 1600 && w.flugJetzt === 0, JSON.stringify(w));
      ok('flug_fonds_landet', w.sichtbar.length === 1 && w.sichtbar[0] === 'v-fonds' && w.fokus === 'v-fonds H1', JSON.stringify(w));
      ok('flug_fonds_einmal', w.max === 1, JSON.stringify(w));
      // Zwischenbilder: in der Mitte des Flugs bedeckt die Ebene den ganzen Bildschirm
      await zurStart(p);
      await aufnahme(p);
      await p.click('.t-ak a.tcl');
      await p.waitForTimeout(330);
      const mitte = await p.evaluate(() => {
        const f = document.querySelector('.flug');
        const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        return {da: !!f, oben: !!(f && f.contains(e)), z: f ? getComputedStyle(f).zIndex : ''};
      });
      ok('flug_bedeckt', mitte.da && mitte.oben, JSON.stringify(mitte));
      await warteBis(p, w => w.weg != null, 2500);
      // alle Kacheln: jede landet auf ihrem Vergleich
      const fehl = [];
      for (const x of SEK) {
        await zurStart(p);
        await aufnahme(p);
        await p.click(x.kachel + ' a.tcl');
        const w2 = await warteBis(p, w => w.weg != null && w.h === x.hash, 2500);
        if (!(w2.hash != null && w2.hash <= 900 && w2.weg != null && w2.weg <= 1600 && w2.flugJetzt === 0 && w2.max === 1 &&
          w2.sichtbar.join() === 'v-' + x.view)) fehl.push(x.sek + ' ' + JSON.stringify(w2));
      }
      ok('flug_alle', fehl.length === 0, fehl.join(' | '));
      // Überspringen: Tippen während des Flugs landet sofort, und der Tipp erreicht die Seite darunter nicht
      await zurStart(p);
      await aufnahme(p);
      await p.click('.t-fonds a.tcl');
      await p.waitForTimeout(150);
      const vorher = await p.evaluate(() => { window.__durch = 0; addEventListener('click', e => { if (!e.target.closest?.('.flug')) window.__durch++; }, true); return performance.now(); });
      await p.mouse.click(640, 450);
      const nach = await p.evaluate(v => ({ms: performance.now() - v, n: document.querySelectorAll('.flug').length, h: location.hash, durch: window.__durch}), vorher);
      await p.waitForTimeout(200);
      const w3 = await werte(p);
      ok('flug_ueberspringen', nach.n === 0 && nach.ms <= 120 && w3.h === '#fonds' && w3.sichtbar.join() === 'v-fonds', JSON.stringify({nach, w3}));
      ok('flug_ueberspringen_ohne_durchklick', nach.durch === 0, JSON.stringify(nach));
      // Doppelklick: nie zwei Ebenen, Ziel erreicht
      await zurStart(p);
      await aufnahme(p);
      await p.dblclick('.t-fg a.tcl');
      const w4 = await warteBis(p, w => w.h === '#festgeld' && w.flugJetzt === 0, 2500);
      ok('flug_doppelt', w4.max <= 1 && w4.h === '#festgeld' && w4.flugJetzt === 0 && w4.sichtbar.join() === 'v-festgeld', JSON.stringify(w4));
      // Tastatur: Fokus auf den Kachel-Link, Enter
      await zurStart(p);
      await aufnahme(p);
      await p.focus('.t-an a.tcl');
      await p.keyboard.press('Enter');
      const w5 = await warteBis(p, w => w.h === '#anleihen' && w.flugJetzt === 0 && w.flugDa != null, 2500);
      ok('flug_tastatur', w5.h === '#anleihen' && w5.flugJetzt === 0 && w5.sichtbar.join() === 'v-anleihen', JSON.stringify(w5));
      // Zurück während des Flugs: Ebene weg, keine spätere Landung
      await p.evaluate(() => { location.hash = '#tagesgeld'; });
      await p.waitForTimeout(700);
      await zurStart(p);
      await aufnahme(p);
      await p.click('.t-fonds a.tcl');
      await p.waitForTimeout(200);
      await p.evaluate(() => history.back());
      await p.waitForTimeout(350);
      const w6a = await werte(p);
      await p.waitForTimeout(1200);
      const w6 = await werte(p);
      ok('flug_zurueck', w6a.flugJetzt === 0 && w6.h === '#tagesgeld' && w6.sichtbar.join() === 'v-tagesgeld' && w6.flugJetzt === 0, JSON.stringify({w6a, w6}));
      // Strg-Klick öffnet wie gewohnt einen neuen Tab, ohne Flug auf dieser Seite
      await zurStart(p);
      await aufnahme(p);
      const neuerTab = s.ctx.waitForEvent('page', {timeout: 2000}).catch(() => null);
      await p.click('.t-fonds a.tcl', {modifiers: ['Control']});
      const tab = await neuerTab;
      await p.waitForTimeout(500);
      const w7 = await werte(p);
      ok('flug_strg', w7.max === 0 && w7.h === '#start', JSON.stringify(w7));
      if (tab) await tab.close();
      await s.zu('teil2');
    }
    // Bewegung aus (Einstellung) und „Bewegung reduzieren“ am Gerät: kein Flug, sofort da
    for (const [name, opts, extra] of [['flug_aus', {}, AUS], ['flug_reduziert', {motion: false}, {}]]) {
      const s = await seite(opts, extra);
      const p = s.page;
      await aufnahme(p);
      await p.click('.t-fonds a.tcl');
      await p.waitForTimeout(150);
      const w = await werte(p);
      ok(name, w.max === 0 && w.h === '#fonds' && w.hash != null && w.hash <= 100 && w.sichtbar.join() === 'v-fonds', JSON.stringify(w));
      await s.zu(name);
    }
    // Handy: Antippen
    {
      const s = await seite({device: 'iPhone 13'});
      const p = s.page;
      await aufnahme(p);
      await p.locator('.t-bsv a.tcl').scrollIntoViewIfNeeded();
      await p.waitForTimeout(500);
      await p.tap('.t-bsv a.tcl');
      const w = await warteBis(p, w => w.weg != null && w.h === '#bausparen', 2500);
      ok('flug_handy', w.max === 1 && w.h === '#bausparen' && w.flugJetzt === 0 && w.sichtbar.join() === 'v-bauspar' && w.weg <= 1600, JSON.stringify(w));
      const ueber = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth}));
      ok('flug_handy_ohne_ueberlauf', ueber.sw <= ueber.iw, JSON.stringify(ueber));
      await s.zu('handy');
    }
  }

  if (teil(3)) {
    // Seitenleiste: kein Flug, aber die Seite kommt aus der Tiefe und das Bild setzt sich in den Hintergrund
    const anim = p => p.evaluate(v => {
      const el = document.getElementById('v-' + v);
      const L = document.getAnimations().filter(a => a.constructor.name === 'Animation' && a.effect?.target);
      return {seite: L.some(a => a.effect.target === el && a.playState === 'running'),
        bild: L.some(a => a.effect.target.closest('#hg') && a.playState === 'running'),
        laufen: L.filter(a => a.playState === 'running' && (a.effect.target === el || el.contains(a.effect.target) || a.effect.target.closest('#hg'))).length};
    }, 'anleihen');
    {
      const s = await seite();
      const p = s.page;
      await aufnahme(p);
      await p.click('#sb a[data-nav=anleihen]');
      await p.waitForTimeout(80);
      const a = await anim(p);
      await p.waitForTimeout(1200);
      const b = await anim(p);
      const w = await werte(p);
      ok('kurz_seitenleiste', w.max === 0 && a.seite && a.bild && b.laufen === 0 && w.sichtbar.join() === 'v-anleihen', JSON.stringify({a, b, w}));
      await s.zu('kurz');
    }
    {
      const s = await seite({}, AUS);
      const p = s.page;
      await p.click('#sb a[data-nav=anleihen]');
      await p.waitForTimeout(80);
      const a = await anim(p);
      ok('kurz_aus', !a.seite && !a.bild && a.laufen === 0, JSON.stringify(a));
      await s.zu('kurz_aus');
    }
    // Zeichnet der Browser nicht weiter (anderer Tab gleich nach dem Tippen), kommt man trotzdem ans Ziel, und die Ebene bleibt nicht stehen:
    // einmal wird die Kachel nie fertig, einmal kommt nach dem Wechsel kein neues Bild mehr
    await Promise.all(['kachel', 'bild'].map(async art => {
      const s = await seite();
      const p = s.page;
      await p.locator('.t-em a.tcl').scrollIntoViewIfNeeded();
      await p.waitForTimeout(400);
      await p.evaluate(art => {
        if (art === 'bild') { addEventListener('hashchange', () => { window.requestAnimationFrame = () => 0; }, {once: true, capture: true}); return; }
        Object.defineProperty(Animation.prototype, 'playState', {get: () => 'running'});
        Object.defineProperty(Animation.prototype, 'finished', {get: () => new Promise(() => {})});
      }, art);
      await p.click('.t-em a.tcl');
      await p.waitForTimeout(3700);
      const w = await p.evaluate(() => ({h: location.hash, flug: document.querySelectorAll('.flug').length, sichtbar: [...document.querySelectorAll('.view')].filter(v => !v.hidden).map(v => v.id).join()}));
      ok('ziel_auch_ohne_' + art, w.h === '#edelmetalle' && !w.flug && w.sichtbar === 'v-edelmetalle', JSON.stringify(w));
      await s.zu('ohne_' + art);
    }));
  }
  ende();
})();
