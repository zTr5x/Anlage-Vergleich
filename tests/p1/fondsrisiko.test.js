// Fonds nach Risikoklasse filtern: Skala mit „Alle“, jede Klasse wählbar, in der es Fonds gibt (leere Klassen erscheinen nicht), mehrere zugleich, Anzahl je Klasse,
// mit den übrigen Filtern zusammen, gemerkt beim nächsten Besuch, bedienbar mit Finger und Tastatur.
// Daten: Export mit allen Fonds (EXPORT_FONDS, sonst live-export-voll).
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const fs = require('fs');
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const FD = fs.readFileSync('/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/fonds.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l).data);
const glatt = s => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const kurz = o => JSON.stringify(o).slice(0, 600);
const nf = n => n.toLocaleString('de-DE');
const zahl = (L, k) => L.filter(f => f.sri === k).length;
const K = [1, 2, 3, 4, 5, 6, 7].filter(k => zahl(FD, k)); // Klassen, in denen es Fonds gibt

const lage = p => p.evaluate(() => ({
  an: [...document.querySelectorAll('#fsri input:checked')].map(i => +i.value), alle: document.getElementById('fr-alle')?.getAttribute('aria-pressed'),
  zu: [...document.querySelectorAll('#fsri input')].filter(i => i.disabled).map(i => +i.value),
  n: [...document.querySelectorAll('#fsri .cnt')].filter(c => c.getClientRects().length).map(c => c.textContent),
  da: [...document.querySelectorAll('#fsri label')].filter(l => l.getClientRects().length).map(l => +l.querySelector('b').textContent), text: document.getElementById('fcount').textContent, hin: document.getElementById('frisn')?.hidden === false ? document.getElementById('frisn').textContent : '',
  sri: [...document.querySelectorAll('#fliste .frow .sri')].map(b => b.textContent), leer: document.querySelector('#fliste .leer')?.textContent || '', knopf: !!document.querySelector('#fliste [data-reset]')}));
const tippe = async (p, k) => { await p.click(k ? `label[for="fr-${k}"]` : '#fr-alle'); await p.waitForTimeout(160); };

async function computer() {
  const s = await seite({hash: '#fonds', warte: 2600});
  const p = s.page;
  const a = await lage(p);
  ok('skala_am_anfang', kurz(a.da) === kurz(K) && !a.an.length && a.alle === 'true' && !a.zu.length && !a.hin, kurz(a));
  ok('jede_klasse_hat_fonds', K.length === 7 && a.n.every(x => x !== '0'), kurz([K, a.n]));
  ok('anzahl_je_klasse', kurz(a.n) === kurz(K.map(k => nf(zahl(FD, k)))), kurz([a.n, K.map(k => zahl(FD, k))]));
  const worte = await p.evaluate(() => [document.querySelector('#fsri').closest('.fris').innerText, [...document.querySelectorAll('#fsri label')].filter(l => l.getClientRects().length).map(l => l.textContent)]);
  ok('skala_beschriftet', /Risikoklasse/.test(worte[0]) && /niedrig/.test(worte[0]) && /hoch|hohes|höher/.test(worte[0]) && worte[1].every((t, i) => glatt(t).includes(`Risikoklasse ${i + 1}, `) && /Fonds$/.test(glatt(t))), kurz(worte));

  // jede Klasse einzeln
  const schlecht = [];
  for (const k of K) {
    await tippe(p, k);
    const x = await lage(p), n = zahl(FD, k);
    const gut = kurz(x.an) === kurz([k]) && x.alle === 'false' && x.sri.length === Math.min(30, n) && x.sri.every(t => t === String(k)) && !x.zu.length
      && glatt(x.text).startsWith(`${nf(n)} von ${nf(FD.length)} Fonds · Risikoklasse ${k} · `) && (n ? !x.leer : x.leer.includes(`Risikoklasse ${k}`) && x.knopf);
    if (!gut) schlecht.push([k, x]);
    await tippe(p, k);
  }
  ok('jede_klasse_einzeln', !schlecht.length, kurz(schlecht));
  const b = await lage(p);
  ok('abwaehlen_zeigt_alle', !b.an.length && b.alle === 'true' && glatt(b.text).startsWith(`${nf(FD.length)} Fonds und ETFs`), kurz(b));

  // mehrere zugleich und in Worten
  await tippe(p, 3); await tippe(p, 2);
  const c = await lage(p), n23 = zahl(FD, 2) + zahl(FD, 3);
  ok('mehrere', kurz(c.an) === '[2,3]' && c.sri.every(t => '23'.includes(t)) && glatt(c.text).startsWith(`${nf(n23)} von ${nf(FD.length)} Fonds · Risikoklasse 2 und 3 · `), kurz(c));
  await tippe(p, 1);
  const d = await lage(p);
  ok('von_bis', glatt(d.text).includes('· Risikoklasse 1 bis 3 ·'), d.text);
  await tippe(p, 2); await tippe(p, 6);
  const e = await lage(p);
  ok('aufzaehlung', glatt(e.text).includes('· Risikoklasse 1, 3 und 6 ·'), e.text);
  const ohne = FD.filter(f => f.sri == null).length;
  ok('ohne_angabe_genannt', ohne > 0 && glatt(e.hin).includes(`${ohne} Fonds ohne Angabe`), kurz([ohne, e.hin]));

  // zusammen mit den übrigen Filtern: Anzahl je Klasse gilt für die Auswahl, Anzahl je Fondsart für die Risikoklassen
  await tippe(p, 0); await p.click('label[for="fk-misch"]'); await p.waitForTimeout(200);
  const M = FD.filter(f => f.klasse === 'misch'), f1 = await lage(p);
  ok('mit_fondsart', kurz(f1.n) === kurz(K.map(k => nf(zahl(M, k)))) && f1.alle === 'true', kurz([f1.n, K.map(k => zahl(M, k))]));
  await tippe(p, 3);
  const f2 = await lage(p), chips = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('input[name=fklasse]')].map(i => [i.value, i.nextElementSibling.querySelector('.cnt').textContent])));
  ok('fondsart_zaehlt_mit_risiko', glatt(f2.text).startsWith(`${nf(zahl(M, 3))} von `) && chips.aktien === nf(zahl(FD.filter(f => f.klasse === 'aktien'), 3)) && chips[''] === nf(zahl(FD, 3)), kurz([f2.text, chips]));

  // gemerkt beim nächsten Besuch
  await p.reload(); await p.waitForTimeout(2400);
  const g = await lage(p);
  ok('gemerkt', kurz(g.an) === '[3]' && g.alle === 'false' && g.sri.length > 0 && g.sri.every(t => t === '3'), kurz(g));
  // eine Klasse ohne Treffer: Klartext und ein Knopf, der alles zurücksetzt
  await tippe(p, 3); await p.click('label[for="fk-geldmarkt"]'); await tippe(p, 6);
  const h = await lage(p);
  await p.click('#fliste [data-reset]'); await p.waitForTimeout(250);
  const h2 = await lage(p);
  ok('zuruecksetzen', /Keine Fonds mit Risikoklasse 6/.test(glatt(h.leer)) && !h2.an.length && h2.alle === 'true' && glatt(h2.text).startsWith(`${nf(FD.length)} Fonds`), kurz([h.leer, h2]));

  // Aufruf von anderen Bereichen: ohne Risiko-Filter, oder mit den gewünschten Klassen
  await tippe(p, 5);
  await p.evaluate(() => window.anlage.fondsKlasse('geldmarkt')); await p.waitForTimeout(250);
  const i1 = await lage(p);
  await p.evaluate(() => window.anlage.fondsKlasse('misch', [2, 3])); await p.waitForTimeout(250);
  const i2 = await lage(p);
  await p.evaluate(() => window.anlage.fondsSuchen('MSCI World')); await p.waitForTimeout(250);
  const i3 = await lage(p);
  ok('von_aussen', !i1.an.length && i1.sri.length > 0 && kurz(i2.an) === '[2,3]' && glatt(i2.text).startsWith(nf(zahl(M, 2) + zahl(M, 3)) + ' von ') && !i3.an.length && i3.sri.length > 0, kurz([i1.text, i2.text, i3.text]));

  // Tastatur: mit Tab hinein, Leertaste wählt
  await p.evaluate(() => { window.anlage.fondsSuchen(''); document.getElementById('fr-alle').focus(); });
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Space'); await p.waitForTimeout(200);
  const j = await lage(p), ring = await p.evaluate(() => getComputedStyle(document.activeElement.nextElementSibling).outlineStyle);
  ok('tastatur', kurz(j.an) === '[2]' && ring !== 'none', kurz([j.an, ring]));
  ok('texte_sauber', !SCHLIMM.test([a, c, e, h, i2].map(x => x.text + x.hin + x.leer + x.n.join(' ')).join(' ')), 'Programmreste im Text');

  // Eine Klasse, in der es keinen Fonds mehr gibt, verschwindet samt Auswahl und die übrigen füllen die Reihe; mit dem ersten Fonds ist sie wieder da
  await p.evaluate(() => window.anlage.fondsKlasse('', [7])); await p.waitForTimeout(250);
  const s0 = await lage(p), breite = () => p.evaluate(() => { const r = [...document.querySelectorAll('#fsri label')].map(l => l.getBoundingClientRect()).filter(x => x.width), k = document.querySelector('#fsri').getBoundingClientRect(); return Math.round(k.right - r[r.length - 1].right); });
  const setze = async (von, nach) => { await p.evaluate(([von, nach]) => { for (const f of window.anlage.fonds.values()) if (f.sri === von) { f.sri = nach; f.test = true; } document.getElementById('fq').dispatchEvent(new Event('input', {bubbles: true})); }, [von, nach]); await p.waitForTimeout(300); };
  await setze(7, 6);
  const s1 = await lage(p), b1 = await breite();
  await p.evaluate(() => { for (const f of window.anlage.fonds.values()) if (f.test) f.sri = 7; window.anlage.fondsKlasse(''); }); await p.waitForTimeout(250);
  const s2 = await lage(p), b2 = await breite();
  ok('leere_klasse_verschwindet', kurz(s0.an) === '[7]' && kurz(s1.da) === '[1,2,3,4,5,6]' && !s1.an.length && s1.alle === 'true' && s1.sri.length === 30 && !s1.leer && Math.abs(b1) <= 1, kurz([s0.an, s1.da, s1.an, s1.alle, s1.sri.length, s1.leer, b1]));
  ok('klasse_kommt_wieder', kurz(s2.da) === kurz(K) && s2.n[6] === nf(zahl(FD, 7)) && Math.abs(b2) <= 1, kurz([s2.da, s2.n, b2]));

  // „Alle“ steht in einer Reihe mit der Skala und ist nicht breiter als nötig
  await p.evaluate(() => scrollTo(0, 0));
  const reihe = await p.evaluate(() => { const a = document.getElementById('fr-alle').getBoundingClientRect(), r = [...document.querySelectorAll('#fsri label')].map(l => l.getBoundingClientRect()).filter(x => x.width), k = document.querySelector('.fctl .seg').getBoundingClientRect();
    return {alle: Math.round(a.width), hoehe: Math.round(a.top - r[0].top), links: r[0].left - a.right, rechts: Math.round(k.right - r[r.length - 1].right)}; });
  ok('reihe_am_computer', reihe.alle <= 110 && Math.abs(reihe.hoehe) <= 1 && reihe.links >= 6 && Math.abs(reihe.rechts) <= 1, kurz(reihe));
  await s.zu('computer');
}

// kaputter Speicher: Seite bleibt benutzbar
async function speicher() {
  const s = await seite({hash: '#fonds', warte: 1500});
  const p = s.page;
  const kaputt = [];
  for (const [w, soll] of [['"x"', []], ['[9,"a",null,3.5]', []], ['{"0":3}', []], ['null', []], ['[7]', [7]], ['[3,3,2]', [2, 3]]]) {
    await p.evaluate(w => localStorage.setItem('fondsFilter', `{"q":"","typ":"","klasse":"","kvg":"","region":"","sort":"vol","per":"y1","sri":${w}}`), w);
    await p.reload(); await p.waitForTimeout(1900);
    const x = await lage(p);
    if (kurz(x.an) !== kurz(soll) || !x.sri.length) kaputt.push([w, x.an, x.sri.length, x.leer]);
  }
  ok('kaputter_speicher', !kaputt.length, kurz(kaputt));
  await s.zu('speicher');
}
// Handy: alles in einer Reihe, groß genug für den Finger, nichts ragt heraus
async function handy(w) {
  const t = await seite({w, h: 800, hash: '#fonds', warte: 2400});
  const m = await t.page.evaluate(() => {
    const r = [...document.querySelectorAll('#fsri label')].map(l => l.getBoundingClientRect()).filter(x => x.width), a = document.getElementById('fr-alle').getBoundingClientRect(), k = document.querySelector('#fsri').closest('.filter').getBoundingClientRect();
    return {b: Math.min(...r.map(x => x.width)), h: Math.min(...r.map(x => x.height)), zeilen: new Set(r.map(x => Math.round(x.top))).size, raus: r.some(x => x.right > k.right - 8 || x.left < k.left + 8) || a.right > k.right, ah: a.height, verdeckt: r.some(x => x.left < a.right && x.right > a.left && x.top < a.bottom + 2 && x.bottom > a.top), quer: document.documentElement.scrollWidth - innerWidth,
      abst: Math.min(...r.slice(1).map((x, i) => x.left - r[i].right)), text: [...document.querySelectorAll('#fsri label')].some(l => l.scrollWidth > l.clientWidth + 1)};
  });
  ok('handy_' + w, m.b >= (w > 360 ? 36 : 28) && m.h >= 44 && m.zeilen === 1 && !m.raus && !m.verdeckt && m.ah >= 40 && m.quer <= 0 && m.abst >= 3 && !m.text, kurz(m));
  const feld = await t.page.evaluate(() => { const q = document.getElementById('fq'), leer = getComputedStyle(q).textOverflow; q.value = 'uniglobal vorsorge'; const voll = getComputedStyle(q).textOverflow; q.value = ''; return [leer, voll]; });
  ok('beispieltext_' + w, kurz(feld) === '["ellipsis","clip"]', 'zu lange Beispieltexte enden mit drei Punkten: ' + kurz(feld));
  await t.page.click('label[for="fr-4"]'); await t.page.waitForTimeout(200);
  const x = await lage(t.page);
  ok('handy_waehlt_' + w, kurz(x.an) === '[4]' && x.sri.every(v => v === '4'), kurz(x));
  await t.zu('handy_' + w);
}
Promise.all([computer(), speicher(), handy(390), handy(320)]).then(ende);
