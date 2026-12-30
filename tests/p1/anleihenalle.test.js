// Anleihen: „Alle“ als erste Wahl beim Herausgeber und alle Filter an einer Stelle, oben in der Karte.
// Danach kommt gleich die Liste. Das Ergebnis oben folgt der gewählten Reihenfolge.
// Daten: Export mit allen Gruppen (EXPORT_ANL, sonst live-export-anl).
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const fs = require('fs');
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const docs = Object.fromEntries(fs.readFileSync('/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/maerkte.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(x => [x.id, x.data]));
const G = {bund: docs.anleihen.bund, staat: docs.staaten.staaten, land: docs.laender.laender, foerder: docs.foerder.foerder, bank: docs.banken.banken, firma: docs.anleihen.firmen};
const jahre = x => (Date.parse(x.faellig) - Date.now()) / (365.25 * 864e5);
const A = new Map();
for (const [g, L] of Object.entries(G)) for (const x of L) if (!A.has(x.isin) && x.kurs >= 1 && typeof x.rendite === 'number' && jahre(x) > 0) A.set(x.isin, {...x, g});
const stueck = x => x.stk > 0 ? x.stk : x.g === 'bund' ? .01 : 1000;
const kosten = x => Math.max(x.min || 0, stueck(x)) * (x.kurs + (x.stz || 0)) / 100;
const glatt = s => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const kurz = o => JSON.stringify(o).slice(0, 700), nf = n => n.toLocaleString('de-DE');
const zahl = t => Number((/([\d.]+)/.exec(String(t)) || [, 'NaN'])[1].replace(/\./g, ''));

const lage = p => p.evaluate(() => ({
  gr: document.querySelector('#anform input[name=angr]:checked')?.id, titel: document.getElementById('anlh')?.textContent, zahl: document.getElementById('ancount').textContent,
  badge: document.getElementById('anbadge').textContent, name: document.getElementById('anname').textContent, held: document.querySelector('#aninfo [data-zeige]')?.dataset.zeige, info: document.getElementById('aninfo').textContent,
  note: document.getElementById('annote').textContent, zeilen: [...document.querySelectorAll('#anl li.bsr')].map(li => li.id.slice(4)), mehr: document.getElementById('analle').hidden ? '' : document.getElementById('analle').textContent}));
const waehle = async (p, name, w) => { await p.click(`label[for="${name}-${w || 'alle'}"]`); await p.waitForTimeout(450); };
const betrag = async (p, v) => { await p.fill('#anbetrag', String(v)); await p.waitForTimeout(500); };

async function computer() {
  const s = await seite({hash: '#anleihen', warte: 2600});
  const p = s.page;
  const bau = await p.evaluate(() => {
    const f = document.getElementById('anform'), S = [...document.querySelectorAll('#an-inhalt > section')];
    return {gr: [...document.querySelectorAll('#anform .angr label')].map(l => l.textContent.trim()), drin: ['anbetrag', 'anlz-alle', 'anfx', 'anem', 'ansort'].filter(i => !f.contains(document.getElementById(i))),
      kaesten: document.querySelectorAll('#an-inhalt .filter').length, folge: S.map(x => x.getAttribute('aria-labelledby') || x.getAttribute('aria-label'))};
  });
  ok('alle_steht_vorn', kurz(bau.gr) === kurz(['Alle', 'Bund', 'Staaten', 'Bundesländer', 'EU & Förderbanken', 'Banken', 'Unternehmen']), kurz(bau.gr));
  ok('filter_an_einer_stelle', !bau.drin.length && !bau.kaesten, kurz(bau));
  ok('liste_gleich_danach', bau.folge[1] === 'anlh' && bau.folge.indexOf('ankh') === 2, kurz(bau.folge));

  // wirklich alle Anleihen aller Gruppen
  await waehle(p, 'angr', ''); await waehle(p, 'anlz', ''); await betrag(p, 1000000);
  const a = await lage(p), soll = [...A.values()].filter(x => kosten(x) <= 1e6).length;
  ok('alle_zeigt_alles', a.gr === 'angr-alle' && zahl(a.zahl) === soll && soll > 2200 && /Alle Anleihen/.test(a.titel), kurz([a.zahl, soll, a.titel]));
  const chips = await p.$$eval('#anfx label', L => L.map(l => l.textContent.replace(/\s+/g, ' ').trim()));
  const Z = Object.fromEntries(chips.map(c => [c.replace(/ [\d.]+$/, ''), zahl(c.match(/[\d.]+$/)?.[0])]));
  ok('rating_bei_alle', chips.length === 6 && Z['Mit Rating'] > 80 && Z['Mit Rating'] + Z['Ohne Rating'] === Z.Alle && Z['AAA und AA'] + Z.A + Z.BBB === Z['Mit Rating'], kurz(chips));

  // Liste in Schritten, damit ein langsames Handy nicht hängt; am Ende stehen alle da
  let n = 0; const t0 = Date.now();
  while (n < 20 && await p.$eval('#analle', b => !b.hidden)) { await p.click('#analle'); await p.waitForTimeout(120); n++; }
  const alle = await lage(p), gruppen = new Set(alle.zeilen.map(i => A.get(i)?.g));
  ok('liste_in_schritten', n >= 3 && n < 20 && alle.zeilen.length === soll && new Set(alle.zeilen).size === soll && gruppen.size === 6 && a.zeilen.length === 15, kurz([n, alle.zeilen.length, soll, [...gruppen], Date.now() - t0]));
  const spalte = await p.evaluate(() => [...document.querySelectorAll('#anl li.bsr')].map(li => [li.id.slice(4), li.querySelector('.k4 span').textContent, li.querySelector('.k4 b').textContent, li.querySelector('.bsm small').textContent]));
  const falsch = spalte.filter(([i, t, w]) => A.get(i).g === 'bund' ? t !== 'Rating' || w !== 'AAA' : t !== 'Aufschlag zum Bund' || !/%-Pkt\./.test(w));
  ok('spalte_aufschlag', !falsch.length && spalte.some(([i, , , sub]) => A.get(i).ek === 'telekom' && /Rating A-/.test(sub)) && !spalte.some(([, , , sub]) => /Aufschlag/.test(sub)), kurz(falsch.slice(0, 4)));

  // Rating und Emittent wirken über alle Gruppen
  await waehle(p, 'anra', 'aa');
  const aa = await lage(p);
  ok('rating_filter', aa.zeilen.length === 15 && aa.zeilen.every(i => ['bund', 'kfw', 'rentenbank', 'db'].includes(A.get(i).ek || 'bund')) && zahl(aa.zahl) === Z['AAA und AA'], kurz([aa.zahl, aa.zeilen.slice(0, 5)]));
  await waehle(p, 'anra', '');
  const em = await p.$$eval('#anem > *', L => L.map(o => o.tagName === 'OPTGROUP' ? [o.label, o.children.length] : o.textContent));
  ok('emittenten_nach_gruppen', em[0] === 'Alle Emittenten' && kurz(em.slice(1).map(x => x[0])) === kurz(['Bund', 'Staaten', 'Bundesländer und Städte', 'EU und Förderbanken', 'Banken', 'Unternehmen']) && em.slice(1).every(x => x[1] > 0), kurz(em));
  await p.selectOption('#anem', 'telekom'); await p.waitForTimeout(300);
  const tk = await lage(p);
  await p.selectOption('#anem', 'staatfr'); await p.waitForTimeout(300);
  const fr = await lage(p);
  ok('emittent_filter', tk.zeilen.length > 3 && tk.zeilen.every(i => A.get(i).ek === 'telekom') && fr.zeilen.length > 3 && fr.zeilen.every(i => A.get(i).land === 'FR'), kurz([tk.zeilen.slice(0, 3), fr.zeilen.slice(0, 3)]));
  // ein anderer Herausgeber: der Emittent von vorher gilt nicht mehr, die Überschrift geht mit
  await waehle(p, 'angr', 'bank');
  const bk = await lage(p);
  ok('gruppe_wechselt', bk.titel === 'Anleihen von Banken' && bk.zeilen.every(i => A.get(i).g === 'bank') && bk.zeilen.length === 15, kurz([bk.titel, bk.zeilen.length]));
  await waehle(p, 'angr', '');

  // Das Ergebnis oben folgt der Reihenfolge; dort steht nichts, was kaum gehandelt wird, bald endet oder als sehr riskant gilt
  await betrag(p, 10000); await waehle(p, 'anlz', '10');
  const REIHE = {rendite: [/^Höchste Rendite von [\d.]+ Anleihen$/, (x, y) => y.rendite - x.rendite], faellig: [/^Früheste Rückzahlung von [\d.]+ Anleihen$/, (x, y) => Date.parse(x.faellig) - Date.parse(y.faellig)],
    kupon: [/^Höchster Kupon von [\d.]+ Anleihen$/, (x, y) => (y.kupon ?? -1) - (x.kupon ?? -1)], kurs: [/^Niedrigster Kurs von [\d.]+ Anleihen$/, (x, y) => x.kurs - y.kurs]};
  const schlecht = [];
  for (const [k, [re, f]] of Object.entries(REIHE)) {
    await p.selectOption('#ansort', k); await p.waitForTimeout(350);
    const x = await lage(p);
    const auf = await p.evaluate(() => window.anlage.anBund && [...document.querySelectorAll('#anl li.bsr')].map(li => [li.id.slice(4), li.querySelector('.k4 b').textContent]));
    const h = A.get(x.held), erste = x.zeilen.map(i => A.get(i));
    const sortiert = erste.every((y, i) => !i || f(erste[i - 1], y) <= 0);
    const bund = await p.evaluate(j => window.anlage.anBund(j), jahre(h)), riskant = y => y.g !== 'bund' && y.rendite - bund >= 3.6;
    const besser = [...A.values()].filter(y => jahre(y) > 5 && jahre(y) <= 10 && kosten(y) <= 1e4 && !y.alt && !(y.g !== 'bund' && y.v30 === 0) && y.rendite - bund < 3.3 && f(y, h) < 0);
    if (!re.test(glatt(x.badge)) || !sortiert || riskant(h) || h.alt || (h.g !== 'bund' && h.v30 === 0) || besser.length) schlecht.push([k, x.badge, x.held, h.rendite, bund, sortiert, besser.slice(0, 2).map(y => [y.isin, y.rendite]), auf?.length]);
  }
  ok('ergebnis_folgt_reihenfolge', !schlecht.length, kurz(schlecht));
  await p.selectOption('#ansort', 'rendite'); await p.waitForTimeout(350);
  const r = await lage(p), oben = A.get(r.zeilen[0]), h = A.get(r.held);
  ok('sehr_riskante_nur_in_der_liste', oben.rendite > h.rendite + 1 && /sehr hohen Risikoaufschlag/.test(r.note) && /Ergebnis oben lässt solche Anleihen aus/.test(r.note), kurz([oben.rendite, h.rendite, r.note]));
  await p.selectOption('#ansort', 'aufschlag'); await p.waitForTimeout(350);
  const auf = await lage(p);
  ok('aufschlag_bund_vorn', /^Geringster Risikoaufschlag von/.test(auf.badge) && !auf.zeilen.slice(-1).some(i => A.get(i).rendite > 5), kurz([auf.badge, auf.zeilen.slice(0, 4)]));
  await p.selectOption('#ansort', 'rendite'); await p.waitForTimeout(300);

  // von den Filtern zur Liste und zurück
  const wo = id => p.evaluate(i => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
  await p.evaluate(() => scrollTo({top: 0, behavior: 'instant'}));
  await p.click('#anzur'); await p.waitForTimeout(1100);
  const w1 = await wo('anlh');
  await p.click('#anhoch'); await p.waitForTimeout(1100);
  const w2 = await wo('anform');
  ok('zur_liste_und_zurueck', w1 >= 0 && w1 < 200 && w2 >= 0 && w2 < 260, kurz([w1, w2]));
  ok('auswahl_steht_bei_der_liste', /5 bis 10 Jahre/.test(r.zahl) && /höchste Rendite zuerst/i.test(r.zahl) && /vor Steuern und Gebühren/.test(r.zahl), r.zahl);

  // Zinskurve: bei „Alle“ sind alle Punkte farbig, in vier Reihen, und ein Klick lässt „Alle“ stehen
  await waehle(p, 'anlz', '');
  const k = await p.evaluate(() => ({leg: [...document.querySelectorAll('#anleg li')].map(l => l.textContent.trim()), n: ['s1', 's2', 's3', 'grau', 'dim'].map(c => document.querySelectorAll('#ankurve circle.dot.' + c).length), alle: document.querySelectorAll('#ankurve circle.dot').length}));
  ok('kurve_bei_alle', k.leg.length === 4 && /^Bundeswertpapiere \d/.test(k.leg[0]) && /^Staaten, Länder und Förderbanken [\d.]+$/.test(k.leg[1]) && /^Banken \d/.test(k.leg[2]) && /^Unternehmen \d/.test(k.leg[3])
    && k.n[4] === 0 && k.n[0] + k.n[1] + k.n[2] + k.n[3] === k.alle && k.n.slice(0, 4).every(v => v > 50) && k.leg.reduce((q, t) => q + zahl(t.match(/[\d.]+$/)[0]), 0) === k.alle, kurz(k));
  // bleiben nur Unternehmen übrig, sind sie farbig statt grau: Sonst wären sie von den übrigen Punkten nicht zu unterscheiden
  await waehle(p, 'anra', 'a');
  const kf = await p.evaluate(() => ({leg: [...document.querySelectorAll('#anleg li')].map(l => l.className.split(' ')[0] + ' ' + l.textContent.trim()), dim: document.querySelectorAll('#ankurve circle.dot.dim').length, s3: document.querySelectorAll('#ankurve circle.dot.s3').length, grau: document.querySelectorAll('#ankurve circle.dot.grau').length}));
  ok('kurve_unternehmen_farbig', kf.dim > 1000 && kf.s3 > 3 && kf.grau === 0 && kf.leg.length === 3 && kf.leg[1] === `s3 Unternehmen ${kf.s3}` && /^anandere Übrige Anleihen/.test(kf.leg[2]), kurz(kf));
  await waehle(p, 'anra', '');
  const isin = [...A.values()].filter(x => x.g === 'bank' && !x.alt && kosten(x) <= 1e4).sort((x, y) => x.rendite - y.rendite)[5].isin;
  await p.evaluate(i => window.anlage.anZeige({isin: i}), isin); await p.waitForTimeout(1600);
  const z = await p.evaluate(i => { const li = document.getElementById('anr-' + i), b = li?.getBoundingClientRect(); return {auf: li?.classList.contains('auf'), oben: b && Math.round(b.top), h: innerHeight, gr: document.querySelector('#anform input[name=angr]:checked').id}; }, isin);
  ok('anleihe_oeffnen_laesst_alle', z.auf && z.gr === 'angr-alle' && z.oben >= -4 && z.oben < z.h - 60, kurz(z));

  // gemerkt beim nächsten Besuch
  await waehle(p, 'anra', 'mit'); await p.selectOption('#ansort', 'kupon'); await p.waitForTimeout(200);
  await p.reload(); await p.waitForTimeout(2600);
  const g = await p.evaluate(() => [document.querySelector('#anform input[name=angr]:checked').id, document.querySelector('#anfx input:checked')?.id, document.getElementById('ansort').value, document.querySelector('#anform input[name=anlz]:checked').id]);
  const gz = await lage(p);
  ok('gemerkt', kurz(g) === kurz(['angr-alle', 'anra-mit', 'kupon', 'anlz-alle']) && gz.zeilen.length === 15, kurz([g, gz.zeilen.length]));
  // „Unternehmen“ behält seinen eigenen Rating-Filter
  await waehle(p, 'angr', 'firma');
  const fi = await p.evaluate(() => document.querySelector('#anfx input:checked')?.id);
  ok('eigener_filter_je_gruppe', fi === 'anrt-mit', String(fi));

  // Suche: „Alle Anleihen“ öffnet auch wirklich alle
  const su = await p.evaluate(async () => { const L = window.anlage.anSuche(['anleihen']) || [], m = L.find(x => /Alle Anleihen/.test(x.html || '')); m?.go(); await new Promise(f => setTimeout(f, 700)); return [!!m, document.querySelector('#anform input[name=angr]:checked').id, document.querySelector('#anform input[name=anlz]:checked').id]; });
  ok('suche_alle_anleihen', kurz(su) === kurz([true, 'angr-alle', 'anlz-alle']), kurz(su));
  ok('texte_sauber', !SCHLIMM.test([a, alle, tk, r, auf].map(x => [x.titel, x.zahl, x.badge, x.name, x.info, x.note, x.mehr].join(' ')).join(' ')), 'Programmreste im Text');
  await s.zu('computer');
}
// Handy: nichts ragt heraus, „Alle“ über die ganze Breite, Finger-Größe, lange Listen bleiben schnell
async function handy(w) {
  const s = await seite({w, h: 800, hash: '#anleihen', warte: 2600});
  const p = s.page;
  await waehle(p, 'angr', ''); await waehle(p, 'anlz', '');
  const m = await p.evaluate(() => {
    const f = document.getElementById('anform'), k = f.closest('.card').getBoundingClientRect(), seg = f.querySelector('.angr').getBoundingClientRect(), L = [...f.querySelectorAll('.angr label')], r = L.map(l => l.getBoundingClientRect());
    const chips = [...document.querySelectorAll('#anfx label')].map(l => l.getBoundingClientRect());
    return {quer: document.documentElement.scrollWidth - innerWidth, raus: [...f.querySelectorAll('select,input[type=text],.seg')].some(e => { const b = e.getBoundingClientRect(); return b.width > 2 && (b.right > k.right - 8 || b.left < k.left + 8); }),
      alleBreit: r[0].width > seg.width * .9, klein: Math.min(...r.map(x => x.height), ...chips.map(x => x.height)), cut: L.filter(l => l.scrollWidth > l.clientWidth + 1).map(l => l.textContent),
      ueber: Math.round(Math.max(...[...f.querySelectorAll('.chips')].map(e => e.getBoundingClientRect().right)) - k.right), zeile: new Set(chips.map(x => Math.round(x.top))).size, hoehe: Math.round(f.getBoundingClientRect().height)};
  });
  ok('handy_' + w, m.quer <= 0 && !m.raus && m.ueber <= 0 && m.alleBreit && m.klein >= 44 && !m.cut.length && m.zeile === 1 && m.hoehe < 900, kurz(m));
  await s.zu('handy_' + w);
}
// die übrigen Gruppen laden nach oder fehlen: „Alle“ zeigt, was da ist
async function spaeter() {
  const s = await seite({hash: '#anleihen', warte: 600});
  await s.ctx.addInitScript(() => {
    if (!sessionStorage.getItem('gesetzt')) { localStorage.setItem('anleihenRechner', JSON.stringify({gr: '', lz: '', ra: 'quatsch', betrag: 10000})); sessionStorage.setItem('gesetzt', '1'); }
    const use0 = window.claude.use;
    window.claude.use = async n => {
      const x = await use0(n);
      if (n !== 'db' || !x) return x;
      return {...x, doc: pf => {
        const d = x.doc(pf);
        if (pf === 'maerkte/banken') return {...d, onSnapshot: (cb, err) => { setTimeout(() => err?.(new Error('weg')), 200); return () => {}; }};
        if (pf === 'maerkte/staaten') return {...d, onSnapshot: (cb, err) => { let ab; setTimeout(() => { ab = d.onSnapshot(cb, err); }, 2500); return () => ab?.(); }};
        return d;
      }};
    };
  });
  await s.page.reload(); await s.page.waitForTimeout(1700);
  const v = await lage(s.page), gr = await s.page.evaluate(() => [document.querySelector('#anform input[name=angr]:checked').id, document.querySelector('#anfx input:checked')?.id]);
  await s.page.waitForTimeout(2400);
  const n = await lage(s.page);
  ok('laedt_nach', kurz(gr) === kurz(['angr-alle', 'anra-alle']) && v.zeilen.length === 15 && zahl(n.zahl) > zahl(v.zahl) + 100 && n.gr === 'angr-alle', kurz([gr, v.zahl, n.zahl]));
  await s.zu('spaeter');
}
// Beim ersten Besuch steht alles auf „Alle“. Wer schon da war, hat die alte Vorgabe (Bund, 1 bis 3 Jahre) gespeichert: Sie zählt nicht mehr, der Betrag schon.
async function start() {
  const wahl = p => p.evaluate(() => [document.querySelector('#anform input[name=angr]:checked')?.id, document.querySelector('#anform input[name=anlz]:checked')?.id, document.getElementById('anbetrag').value]);
  const s = await seite({hash: '#anleihen', warte: 2400}), p = s.page;
  const a = await wahl(p), l = await lage(p);
  ok('start_mit_alle', kurz(a) === kurz(['angr-alle', 'anlz-alle', '10.000']) && l.titel === 'Alle Anleihen' && zahl(l.zahl) > 1500, kurz([a, l.titel, l.zahl]));
  await p.evaluate(() => localStorage.setItem('anleihenRechner', JSON.stringify({gr: 'bund', lz: '3', art: '', rt: 'mit', ra: '', fb: '', pf: '', bl: '', em: '', land: '', sort: 'rendite', betrag: 25000})));
  await p.reload(); await p.waitForTimeout(2400);
  ok('alte_vorgabe_zaehlt_nicht', kurz(await wahl(p)) === kurz(['angr-alle', 'anlz-alle', '25.000']), kurz(await wahl(p)));
  // selbst gewählt bleibt gemerkt
  await waehle(p, 'angr', 'bund'); await waehle(p, 'anlz', '5');
  await p.reload(); await p.waitForTimeout(2400);
  ok('eigene_wahl_bleibt', kurz(await wahl(p)) === kurz(['angr-bund', 'anlz-5', '25.000']), kurz(await wahl(p)));
  await s.zu('start');
}
Promise.all([computer(), handy(390), handy(320), spaeter(), start()]).then(ende, e => { console.log('FAIL abbruch: ' + e.message.slice(0, 400)); process.exit(1); });
