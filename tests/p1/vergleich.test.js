// Vergleich über alle Anlagearten, Teil 1: die gemeinsame Liste. Knopf „Vergleichen“ in jeder Detailansicht, Eintrag links
// mit der Anzahl, Balken unten, höchstens fünf, alte Fondsauswahl und alte Links. Die Seite selbst prüft vergleichseite.test.js.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende} = require('./hilfe');

const WELT = 'IE00B4L5Y983', SP500 = 'IE00B5BMR087', DAX = 'DE0005933931';
const gespeichert = p => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('anlageVergleich')); } catch { return 'kaputt'; } });
const keys = async p => ((await gespeichert(p)) || []).map(x => x.key);
const zahl = p => p.evaluate(() => document.querySelector('.sbnav a[data-nav="vergleich"] .sbz')?.textContent ?? null);
const balken = p => p.evaluate(() => { const b = document.getElementById('cmpbar'); return {da: !!b && !b.hidden && getComputedStyle(b).display !== 'none', text: document.getElementById('cmpn')?.textContent || '', ziel: document.getElementById('cmpgo')?.getAttribute('href') || ''}; });
const geh = async (p, h, ms = 500) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
// der sichtbare Knopf zu einer Kennung (Anfang), mit Beschriftung und Zustand
const knopf = (p, anfang) => p.evaluate(a => {
  const L = [...document.querySelectorAll(`button[data-vgl^="${a}"]`)].filter(b => b.offsetParent);
  const b = L[0];
  return {n: L.length, key: b?.dataset.vgl || '', text: b?.textContent.trim() || '', an: b?.getAttribute('aria-pressed') || ''};
}, anfang);
const druecke = async (p, key) => {
  await p.evaluate(k => { const b = [...document.querySelectorAll(`button[data-vgl="${CSS.escape(k)}"]`)].find(b => b.offsetParent); b?.scrollIntoView({block: 'center'}); b?.click(); }, key);
  await p.waitForTimeout(120);
};
const setze = (p, k, v) => p.evaluate(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, [k, v]);

(async () => {
  {
    const s = await seite({warte: 2600});
    const p = s.page;

    /* ---------- Eintrag links ---------- */
    const nav = await p.$$eval('.sbnav a', L => L.map(a => [a.dataset.nav, a.getAttribute('href'), a.childNodes[1]?.textContent?.trim() || '']));
    const i = nav.findIndex(x => x[0] === 'vergleich');
    ok('eintrag_unter_uebersicht', i > 0 && nav[i - 1][0] === 'start' && nav[i][1] === '#vergleich' && nav[i][2] === 'Vergleich' && await zahl(p) === '', JSON.stringify(nav.slice(0, 4)) + ' Zahl=' + await zahl(p));
    await p.evaluate(() => document.querySelector('.sbnav a[data-nav="vergleich"]')?.click());
    await p.waitForTimeout(700);
    const v = await p.evaluate(() => ({sicht: [...document.querySelectorAll('.view')].filter(v => !v.hidden).map(v => v.id).join(), h1: document.querySelector('#v-vergleich h1')?.textContent, nav: [...document.querySelectorAll('.sbnav a[aria-current]')].map(a => a.dataset.nav).join()}));
    ok('eintrag_oeffnet_seite', v.sicht === 'v-vergleich' && v.h1 === 'Vergleich' && v.nav === 'vergleich', JSON.stringify(v));

    /* ---------- Knopf in allen Bereichen ---------- */
    const auf = (sel) => p.evaluate(sel => { const b = document.querySelector(sel); b?.scrollIntoView({block: 'center'}); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); return !!b; }, sel);
    const WEGE = [
      ['Tagesgeld', 'tagesgeld', null, 'tg:'], ['Festgeld', 'festgeld', '#fgl button.bsk', 'fg:'], ['Bausparen', 'bausparen', '#bsl button.bsk', 'bs:'],
      ['Fonds', 'fonds-' + WELT.toLowerCase(), null, 'fd:'], ['Aktien', 'aktien', '#ak-inhalt button.akk', 'ak:'], ['Anleihen', 'bundesanleihen', '#anl button.bsk', 'an:'],
      ['Aktienanleihen', 'aktienanleihen', '#aal button.bsk', 'aa:'], ['Edelmetalle', 'gold', '#eml-phys button.bsk', 'em:'],
      ['Kryptowährungen', 'bitcoin', null, 'kr:coin-btc'], ['Krypto-Wertpapiere', 'ethereum', '#krwp button.bsk', 'kr:GB']];
    const MA = 'Meine Anlagen|meinen Anlagen|data-merk', spuren = [];  // den Bereich „Meine Anlagen“ gibt es nicht mehr
    const maSpur = async wo => { if (await p.evaluate(m => new RegExp(m, 'i').test(document.querySelector('.app').outerHTML), MA)) spuren.push(wo); };
    for (const [name, hash, oeffne, pre] of WEGE) {
      await geh(p, hash, 900);
      if (oeffne) { await auf(oeffne); await p.waitForTimeout(300); }
      const k0 = await knopf(p, pre);
      await druecke(p, k0.key);
      const k1 = await knopf(p, k0.key), L1 = await gespeichert(p), z1 = await zahl(p);
      await druecke(p, k0.key);
      const k2 = await knopf(p, k0.key), L2 = await gespeichert(p), z2 = await zahl(p);
      const e = (L1 || [])[0] || {};
      ok('knopf_' + name.toLowerCase(), k0.n >= 1 && k0.text === 'Vergleichen' && k0.an === 'false' && k1.text === 'Im Vergleich' && k1.an === 'true' && L1?.length === 1 && e.key === k0.key && !!e.name && z1 === '1'
        && k2.text === 'Vergleichen' && k2.an === 'false' && L2?.length === 0 && z2 === '', `${JSON.stringify(k0)} → ${JSON.stringify(k1)} ${JSON.stringify(L1)} Zahl=${z1} → ${JSON.stringify(k2)} ${JSON.stringify(L2)}`);
      // dieselbe Anlage kann oben als bestes Angebot und in der Liste stehen: je Stelle ein Knopf, alle im selben Zustand
      await druecke(p, k0.key);
      const stellen = await p.evaluate(k => { const B = [...document.querySelectorAll('button[data-vgl]')].filter(b => b.dataset.vgl === k); return {n: B.length, orte: new Set(B.map(b => b.parentElement)).size, an: B.filter(b => b.getAttribute('aria-pressed') === 'true' && b.textContent.trim() === 'Im Vergleich').length}; }, k0.key);
      await druecke(p, k0.key);
      await maSpur(name);
      ok('knopf_' + name.toLowerCase() + '_gleichstand', stellen.n >= 1 && stellen.orte === stellen.n && stellen.an === stellen.n, JSON.stringify(stellen));
    }
    // Kredite sind keine Anlage: Sie lassen sich hier nicht vergleichen
    await geh(p, 'ratenkredit', 900);
    await p.evaluate(() => { const b = [...document.querySelectorAll('#v-darlehen button.bsk')].find(b => b.offsetParent); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); });
    await p.waitForTimeout(300);
    const kr = await p.evaluate(() => ({offen: !![...document.querySelectorAll('#v-darlehen button.bsk[aria-expanded=true]')].find(b => b.offsetParent), vgl: document.querySelectorAll('#v-darlehen [data-vgl]').length}));
    await maSpur('Kredite');
    ok('kein_kredit', kr.offen && kr.vgl === 0, JSON.stringify(kr));
    // alte Adressen von „Meine Anlagen“ führen auf die Übersicht
    const alt = {};
    for (const h of ['meine-anlagen', 'meine', 'anlagen']) { await geh(p, 'gold', 400); await geh(p, h, 700); alt[h] = await p.evaluate(() => [...document.querySelectorAll('.view')].filter(v => !v.hidden).map(v => v.id).join()); }
    ok('kein_meine_anlagen', !spuren.length && Object.values(alt).every(v => v === 'v-start') && await p.evaluate(() => !window.anlageMeine && !document.querySelector('script[src*="meine"]')), JSON.stringify({spuren, alt}));
    await s.zu('knoepfe');
  }

  {
    /* ---------- Balken unten, höchstens fünf, Leeren, Neuladen ---------- */
    const s = await seite({hash: '#fonds', warte: 2600});
    const p = s.page;
    const haken = isin => p.evaluate(i => { const c = document.querySelector(`input[data-cmp="${i}"]`); c?.click(); return c ? c.checked : null; }, isin);
    const isins = await p.$$eval('#fliste input[data-cmp]', L => L.map(c => c.dataset.cmp));
    const b0 = await balken(p);
    const h1 = await haken(isins[0]), h2 = await haken(isins[1]);
    const b2 = await balken(p);
    ok('balken_erst_mit_auswahl', !b0.da && b2.da && b2.text === '2 Anlagen ausgewählt' && b2.ziel === '#vergleich' && h1 === true && h2 === true && await zahl(p) === '2', JSON.stringify({b0, b2, h1, h2}) + ' Zahl=' + await zahl(p));
    await geh(p, 'fonds-' + isins[0].toLowerCase(), 700);
    const kd = await knopf(p, 'fd:' + isins[0]);
    ok('haekchen_und_knopf_eine_liste', kd.n === 1 && kd.text === 'Im Vergleich' && kd.an === 'true', JSON.stringify(kd));
    // der Balken begleitet durch alle Bereiche, nur nicht auf der Übersicht und dem Vergleich selbst
    const wo = {};
    for (const h of ['aktienanleihen', 'gold', 'festgeld', 'start', 'vergleich']) { await geh(p, h, 450); wo[h] = (await balken(p)).da; }
    ok('balken_wo', wo.aktienanleihen && wo.gold && wo.festgeld && !wo.start && !wo.vergleich, JSON.stringify(wo));
    // fünf gehen, die sechste nicht
    await geh(p, 'fonds', 500);
    for (const x of isins.slice(2, 5)) await haken(x);
    const n5 = (await keys(p)).length, h6 = await haken(isins[5]);
    const tipp = await p.evaluate(() => [...document.querySelectorAll('.toast')].filter(t => !t.hidden && t.offsetParent !== null || getComputedStyle(t).position === 'fixed' && !t.hidden).map(t => t.textContent).join(' | '));
    ok('hoechstens_fuenf', n5 === 5 && h6 === false && (await keys(p)).length === 5 && /fünf/.test(tipp) && await zahl(p) === '5', `n5=${n5} h6=${h6} Hinweis=${tipp} Zahl=${await zahl(p)}`);
    // Neu geladen: Auswahl und Anzahl sind da; in Bereichen ohne Häkchen drängt sich der Balken nicht auf
    await p.reload(); await p.waitForTimeout(2600);
    const nach = {keys: await keys(p), zahl: await zahl(p), haken: await p.$$eval('#fliste input[data-cmp]:checked', L => L.length), fonds: (await balken(p)).da};
    await geh(p, 'gold', 500);
    nach.gold = (await balken(p)).da;
    ok('neu_geladen', nach.keys.length === 5 && nach.zahl === '5' && nach.haken === 5 && nach.fonds && !nach.gold, JSON.stringify(nach));
    await geh(p, 'fonds', 500);
    await p.click('#cmpclear');
    await p.waitForTimeout(200);
    const leer = {keys: await keys(p), zahl: await zahl(p), haken: await p.$$eval('#fliste input[data-cmp]:checked', L => L.length), balken: (await balken(p)).da};
    ok('leeren', !leer.keys.length && leer.zahl === '' && !leer.haken && !leer.balken, JSON.stringify(leer));
    await s.zu('balken');
  }

  {
    /* ---------- Alte Fondsauswahl, alte Links, kaputter Speicher ---------- */
    const s = await seite({warte: 1500});
    const p = s.page;
    await setze(p, 'anlageVergleich', null);
    await setze(p, 'fondsVergleich', [WELT, SP500]);
    await p.reload(); await p.waitForTimeout(2200);
    const a = {keys: await keys(p), zahl: await zahl(p)};
    ok('alte_auswahl', a.keys.join() === `fd:${WELT},fd:${SP500}` && a.zahl === '2', JSON.stringify(a));
    // alter Link: seine Fonds stehen vorn, was schon da war, bleibt, solange Platz ist; Neuladen holt nichts Entferntes zurück
    await setze(p, 'anlageVergleich', [{key: 'em:phys-gold', name: 'Barren und Münzen', f: 0}, {key: 'fd:' + SP500, name: 'S&P 500', f: 1}]);
    await p.reload(); await p.waitForTimeout(1500);
    await geh(p, `vergleich-${WELT.toLowerCase()}-${DAX.toLowerCase()}`, 900);
    const l = {keys: await keys(p), hash: await p.evaluate(() => location.hash), sicht: await p.evaluate(() => [...document.querySelectorAll('.view')].filter(v => !v.hidden).map(v => v.id).join())};
    ok('alter_link', l.keys.join() === `fd:${WELT},fd:${DAX},em:phys-gold,fd:${SP500}` && l.hash === '#vergleich' && l.sicht === 'v-vergleich', JSON.stringify(l));
    await setze(p, 'anlageVergleich', '{"nicht":"eine Liste"}');
    await p.reload(); await p.waitForTimeout(1500);
    const k1 = await zahl(p);
    await setze(p, 'anlageVergleich', [null, 7, {key: 'zz:1'}, {key: 'fd:' + WELT, name: '<b>x</b>', f: 99}, {key: 'fd:' + WELT, name: 'doppelt', f: 1}, {key: 'tg:' + 'x'.repeat(400), name: 'lang'}]);
    await p.reload(); await p.waitForTimeout(1500);
    const k2 = await zahl(p);
    await geh(p, 'vergleich', 600);
    const fett = await p.evaluate(() => document.querySelectorAll('#v-vergleich b x, #v-vergleich .vkn b').length);
    ok('kaputter_speicher', k1 === '' && k2 === '1' && fett === 0, `erst=${k1} dann=${k2} fett=${fett}`);
    await s.zu('alt');
  }

  {
    /* ---------- Handy: Knopf und Balken passen in die Breite ---------- */
    const s = await seite({hash: '#aktienanleihen', device: 'iPhone 13', warte: 2600});
    const p = s.page;
    await p.evaluate(() => document.querySelector('#aal button.bsk')?.click());
    await p.waitForTimeout(300);
    const k = await knopf(p, 'aa:');
    await druecke(p, k.key);
    const m = await p.evaluate(() => { const b = document.getElementById('cmpbar').getBoundingClientRect(); return {links: Math.round(b.left), rechts: Math.round(b.right), breit: innerWidth, seite: document.documentElement.scrollWidth}; });
    ok('handy_breite', (await balken(p)).da && m.links >= 0 && m.rechts <= m.breit && m.seite <= m.breit, JSON.stringify(m));
    await s.zu('handy');
  }
  ende();
})();
