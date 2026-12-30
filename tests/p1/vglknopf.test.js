// Der Knopf „Vergleichen“: in jedem Bereich ein richtiger Knopf. Er steht vor den Links (PDF, Website, Bedingungen), ist als Einziger
// in seiner Zeile gefüllt, hebt sich von der Fläche ab und ist gut lesbar, in Hell, Dunkel und Pink.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende} = require('./hilfe');
const NUR = (process.env.NUR || '').split(',').filter(Boolean);
const RUHIG = (modus, thema = 'blau') => ({lokal: {v: 2, modus, thema, bewegung: false, t: 5}});
// Bereich, Adresse, was dafür aufzuklappen ist, Anfang der Kennung, Kasten mit dem Knopf
const WEGE = [
  ['Tagesgeld', 'tagesgeld', null, 'tg:', '#info'], ['Festgeld oben', 'festgeld', null, 'fg:', '#fginfo'], ['Festgeld', 'festgeld', '#fgl button.bsk', 'fg:', '#fgl'],
  ['Bausparen', 'bausparen', '#bsl button.bsk', 'bs:', '#bsl'], ['Altersvorsorge', 'altersvorsorge-angebote', '#avl button.bsk', 'av:', '#avl'], ['Rentenversicherung', 'rentenversicherung-angebote', '#rv-liste button.bsk', 'vs:', '#rv-liste'], ['Risikoleben', 'risikoleben-angebote', '#rlv-liste button.bsk', 'vs:', '#rlv-liste'], ['Fonds', 'fonds-ie00b4l5y983', null, 'fd:', '.dact'],
  ['Aktien', 'aktien', '#akg button.akk', 'ak:', '#akg'], ['Anleihen oben', 'bundesanleihen', null, 'an:', '#aninfo'], ['Anleihen', 'bundesanleihen', '#anl button.bsk', 'an:', '#anl'],
  ['Aktienanleihen', 'aktienanleihen', '#aal button.bsk', 'aa:', '#aal'], ['Barren', 'gold', '#eml-phys button.bsk', 'em:', '#eml-phys'], ['Edelmetalle', 'gold', '#eml button.bsk', 'em:', '#eml'], ['Krypto', 'bitcoin', null, 'kr:coin-btc', '#krvgl']];
const oeffne = async (p, hash, sel) => {
  await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(650);
  if (sel) { await p.evaluate(s => { const b = document.querySelector(s); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }, sel); await p.waitForTimeout(220); }
};
// Wie der Knopf wirklich aussieht: Farben über eine Zeichenfläche gelesen, Kontrast zur Schrift und zur Fläche dahinter
const lies = (p, wo, pre) => p.evaluate(([wo, pre]) => {
  const b = [...document.querySelectorAll(`${wo} button[data-vgl^="${pre}"]`)].find(b => b.offsetParent);
  if (!b) return null;
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d', {willReadFrequently: true});
  const rgba = f => { x.clearRect(0, 0, 1, 1); x.fillStyle = f; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const hell = f => { const [r, g, bl] = f.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * bl; };
  const k = (a, z) => { const [m, n] = [hell(a), hell(z)].sort((p, q) => q - p); return Math.round((m + .05) / (n + .05) * 10) / 10; };
  const hinter = e => { for (e = e.parentElement; e; e = e.parentElement) { const f = rgba(getComputedStyle(e).backgroundColor); if (f[3] > .98) return f; } return [255, 255, 255, 1]; };
  const s = getComputedStyle(b), f = rgba(s.backgroundColor), g = hinter(b), r = b.getBoundingClientRect();
  // alles Klickbare in derselben Zeile; davor darf nichts stehen, und nichts daneben darf selbst wie ein Knopf aussehen
  const nach = [...b.parentElement.querySelectorAll('a[href],button')].filter(e => e !== b && e.offsetParent);
  const wieKnopf = e => { const t = getComputedStyle(e); return rgba(t.backgroundColor)[3] > .02 || t.boxShadow !== 'none' || parseFloat(t.borderTopWidth) > 0; };
  return {text: b.textContent.trim(), an: b.getAttribute('aria-pressed'), voll: f[3] > .98, fuellung: k(f, g), schrift: k(rgba(s.color), f[3] > .98 ? f : g), rand: s.boxShadow !== 'none' || (parseFloat(s.borderTopWidth) >= 2 && rgba(s.borderTopColor)[3] > .5), hoch: Math.round(r.height), breit: Math.round(r.width),
    fett: +s.fontWeight, gross: parseFloat(s.fontSize), zeichen: Math.round(b.querySelector('svg')?.getBoundingClientRect().width || 0), rund: parseFloat(s.borderTopLeftRadius) >= r.height / 2 - 1,
    davor: nach.filter(e => e.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).map(e => e.textContent.trim()), knoepfe: nach.filter(wieKnopf).map(e => e.textContent.trim()), nachbarn: nach.length,
    links: Math.round(r.left), rechts: Math.round(r.right), seite: document.documentElement.scrollWidth, fenster: innerWidth};
}, [wo, pre]);
const druecke = (p, wo, pre) => p.evaluate(([wo, pre]) => [...document.querySelectorAll(`${wo} button[data-vgl^="${pre}"]`)].find(b => b.offsetParent)?.click(), [wo, pre]);
const aus = b => b && b.text === 'Vergleichen' && b.an === 'false' && b.voll && b.fuellung >= 7 && b.schrift >= 7 && b.hoch >= 46 && b.breit >= 140 && b.fett >= 600 && b.gross >= 16 && b.zeichen >= 18 && b.rund;
const an = b => b && b.text === 'Im Vergleich' && b.an === 'true' && !b.voll && b.rand && b.schrift >= 7 && b.hoch >= 46 && b.fett >= 600;

const pruefe = async (name, opts, mehr) => {
  const s = await seite({hash: '#tagesgeld', warte: 2300, ...opts}, mehr), p = s.page, S = {};
  for (const [wo, hash, auf, pre, kasten] of WEGE) {
    await oeffne(p, hash, auf);
    const b = await lies(p, kasten, pre);
    if (!b) { S[wo] = 'kein Knopf'; continue; }
    if (!aus(b)) (S[wo] ||= {}).aus = b;
    if (b.davor.length) (S[wo] ||= {}).davor = b.davor;
    if (b.knoepfe.length) (S[wo] ||= {}).daneben = b.knoepfe;
    if (b.links < 0 || b.rechts > b.fenster || b.seite > b.fenster) (S[wo] ||= {}).breite = [b.links, b.rechts, b.seite, b.fenster];
    await druecke(p, kasten, pre); await p.waitForTimeout(60);
    const c = await lies(p, kasten, pre);
    if (!an(c) || Math.abs(c.hoch - b.hoch) > 1) (S[wo] ||= {}).an = c;
    await druecke(p, kasten, pre); await p.waitForTimeout(40);
    const d = await lies(p, kasten, pre);
    if (!aus(d)) (S[wo] ||= {}).wieder = d;
  }
  ok('knopf_auffaellig_' + name, !Object.keys(S).length, JSON.stringify(S).slice(0, 1800));
  return s;
};
const LAEUFE = {
  async dunkel() { await (await pruefe('dunkel', {}, RUHIG('dunkel'))).zu('dunkel'); },
  async hell() { await (await pruefe('hell', {}, RUHIG('hell'))).zu('hell'); },
  async pink() { await (await pruefe('pink', {}, RUHIG('dunkel', 'pink'))).zu('pink'); },
  async handy() { await (await pruefe('handy', {w: 390, h: 844}, RUHIG('dunkel'))).zu('handy'); },
  // Auf der Fondsseite bleiben die PDFs erreichbar, sind aber nur noch Links
  async pdf() {
    const s = await seite({hash: '#fonds-ie00b4l5y983', warte: 2600}, RUHIG('dunkel')), p = s.page;
    const L = await p.evaluate(() => [...document.querySelectorAll('.dact a')].map(a => ({t: a.textContent.trim(), h: a.href, ziel: a.target, rel: a.rel, hoch: Math.round(a.getBoundingClientRect().height), pille: a.classList.contains('pill')})));
    ok('pdf_links', L.length >= 1 && L.some(a => /Basisinformationsblatt \(PDF\)/.test(a.t)) && L.every(a => /^https:/.test(a.h) && a.ziel === '_blank' && /noopener/.test(a.rel) && a.hoch >= 44 && !a.pille), JSON.stringify(L));
    // mit der Tastatur: sichtbarer Rahmen, Enter schaltet um
    await p.focus('.dact button[data-vgl]'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
    const f = await p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return {vgl: e.hasAttribute('data-vgl'), rahmen: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2}; });
    await p.keyboard.press('Enter'); await p.waitForTimeout(80);
    const t = await p.evaluate(() => [document.activeElement.textContent.trim(), document.activeElement.getAttribute('aria-pressed')]);
    ok('tastatur', f.vgl && f.rahmen && t[0] === 'Im Vergleich' && t[1] === 'true', JSON.stringify([f, t]));
    await s.zu('pdf');
  },
};
(async () => { for (const [n, f] of Object.entries(LAEUFE)) if (!NUR.length || NUR.includes(n)) await f(); ende(); })();
