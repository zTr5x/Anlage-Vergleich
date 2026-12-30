// Vergleich über alle Anlagearten, Teil 2: die Seite „Vergleich“. Karten, „Was bringt es?“ in Euro (hier unabhängig aus den
// Rohdaten nachgerechnet), Fragen und Antworten zu jedem Produkt aller Bereiche, Suche, Beispiel, Steuern, Fondsteil, Handy.
// Die gemeinsame Liste und den Knopf prüft vergleich.test.js.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende, faktenPruefen, SCHLIMM} = require('./hilfe');
const fs = require('fs');

/* ---------- Rohdaten, damit die Erwartungen nicht aus dem Code der Seite kommen ---------- */
const ROH = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const roh = n => fs.readFileSync(ROH + n + '.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)).map(x => ({id: x.id, d: x.data}));
const doc = (n, id) => roh(n).find(x => x.id === id).d;
const TG = roh('angebote').map(x => ({...x.d, id: x.id})).filter(o => o.aktiv !== false);
const FG = doc('festgeld', 'liste').angebote;
const BS = roh('bauspar').map(x => x.d);
const FD = roh('fonds').map(x => x.d);
const AA = doc('aktienanleihen', 'liste').items;
const {produkte: EM, metalle: {gold: GOLD}} = doc('edelmetalle', 'liste');
const KR = doc('krypto', 'liste');
const MK = Object.fromEntries(roh('maerkte').map(x => [x.id, x.d]));
const AN = [...MK.anleihen.bund.map(a => ({...a, gr: 'bund'})), ...MK.anleihen.firmen, ...MK.staaten.staaten, ...MK.laender.laender, ...MK.foerder.foerder, ...MK.banken.banken];
const AK = [...new Set(MK.movers.indizes.flatMap(i => [...i.gewinner, ...i.verlierer]).map(r => r.isin).filter(Boolean))];
const zahlOk = v => typeof v === 'number' && isFinite(v);
const TAG = 864e5, HEUTE = Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
const tag = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const WELT = 'IE00B4L5Y983', SP500 = 'IE00B5BMR087', XGOLD = 'DE000A0S9GB0', EUWAX = 'DE000EWG2LD7';
const fonds = isin => FD.find(f => f.isin === isin), metall = isin => EM.find(p => p.isin === isin);

/* ---------- Seite lesen ---------- */
// „+1.234,50 €“ oder „−12 €“ → Zahl
const zahl = s => { const m = /([+−-]?)\s*([\d.]+(?:,\d+)?)/.exec(String(s).replace(/\u00a0/g, ' ')); return m ? (m[1] === '−' || m[1] === '-' ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN; };
const nah = (a, b, tol = 1) => Math.abs(a - b) <= tol;
const geh = async (p, h, ms = 600) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
const lies = p => p.evaluate(() => {
  const t = e => (e?.innerText || '').replace(/\u00a0/g, ' ').trim();
  const sichtbar = e => !!e && !e.closest('[hidden]') && e.getClientRects().length > 0;
  return {
    karten: [...document.querySelectorAll('#vkarten li[data-key]')].map(li => ({key: li.dataset.key, name: t(li.querySelector('.vkn')), sub: t(li.querySelector('.vks')), zahl: t(li.querySelector('.vkp')), text: t(li), logo: !!li.querySelector('.vkk .logo'), weg: !!li.querySelector('button.vweg')})),
    balken: [...document.querySelectorAll('#vbringt li[data-key]')].map(li => { const i = li.querySelector('.vdt i[data-art]'); return {key: li.dataset.key, pa: t(li.querySelector('.vdv b')), summe: t(li.querySelector('.vdv small')), art: i?.dataset.art || '', text: t(li), breite: i ? i.getBoundingClientRect().width : 0, links: i ? i.getBoundingClientRect().left : 0}; }),
    fragen: Object.fromEntries([...document.querySelectorAll('#vfragen [data-frage]')].filter(sichtbar).map(s => [s.dataset.frage, [...s.querySelectorAll('li[data-key]')].map(li => ({key: li.dataset.key, kurz: t(li.querySelector('b')), text: t(li.querySelector('p'))}))])),
    legende: t(document.querySelector('#vleg')), hinweis: t(document.querySelector('#vbnote')), hin: t(document.querySelector('#vhin')), alles: t(document.querySelector('#v-vergleich')),
    suche: sichtbar(document.getElementById('vsuche')), beispiel: sichtbar(document.getElementById('vbeispiel')), bringt: sichtbar(document.getElementById('vbringt')),
    ueber: [...document.querySelectorAll('#v-vergleich h1,#v-vergleich h2')].filter(sichtbar).map(h => h.tagName + ' ' + t(h)), ansicht: document.body.dataset.view,
  };
});
// Auswahl, Betrag, Dauer, nach Steuern und die Steuerwerte vorbelegen und die Seite neu laden; wartet, bis alle Karten ihre Fakten haben
async function mit(p, keys, {A = 10000, J = 5, netto = false, steuer = null, hash = 'vergleich'} = {}) {
  await p.evaluate(([L, e, st, hash]) => {
    localStorage.setItem('anlageVergleich', JSON.stringify(L));
    localStorage.setItem('anlageVergleichRechnung', JSON.stringify(e));
    const x = JSON.parse(localStorage.getItem('anlageEinst') || '{}');
    x.steuer = {kirche: true, satz: 9, frei: 1000, est: 30, ...st};
    localStorage.setItem('anlageEinst', JSON.stringify(x));
    history.replaceState(null, '', '#' + hash);
  }, [keys.map((k, i) => Array.isArray(k) ? {key: k[0], name: k[1], f: i} : {key: k, name: 'Gespeicherter Name ' + (i + 1), f: i}), {A, J, netto}, steuer, hash]);
  await p.reload();
  await p.waitForFunction(n => document.querySelectorAll('#vkarten li[data-key]').length === n && !document.querySelector('#vkarten li.laedt'), keys.length, {timeout: 9000}).catch(() => {});
  await p.waitForTimeout(250);
  return lies(p);
}
// Wörter in Namen und Zahlen, die auf zwei Zeilen zerfallen („Bundesobligatio/n“)
const zerschnitten = p => p.evaluate(() => {
  const r = document.createRange(), weg = [];
  for (const e of document.querySelectorAll('#vkarten .vkn, #vkarten .vkp, #vbl .vdn, #vbl .vdv b, #vfragen .vfn')) {
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) for (const m of n.data.matchAll(/[^\s-]+/g)) {
      r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      if (new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size > 1) weg.push(m[0]);
    }
  }
  const zeile = (n, a, b) => { r.setStart(n, a); r.setEnd(n, b); return r.getClientRects()[0]; };
  // der Pfeil hinter dem Namen steht nie allein in einer Zeile, die Summe ragt nicht über den Rand
  for (const e of document.querySelectorAll('#vkarten .vkz')) { const n = e.previousElementSibling.firstChild, z = e.firstChild; if (Math.abs(zeile(n, n.length - 1, n.length).top - zeile(z, z.length - 1, z.length).top) > 4) weg.push('Pfeil: ' + n.data); }
  for (const e of document.querySelectorAll('#vbl .vdv small')) { r.selectNodeContents(e); if ([...r.getClientRects()].some(x => x.right > e.closest('li').getBoundingClientRect().right + .6)) weg.push('Rand: ' + e.textContent); }
  return weg;
});
const zu = (v, key) => v.balken.find(b => b.key === key) || {pa: '', summe: '', text: '(fehlt)', art: ''};
const kurz = o => JSON.stringify(o).slice(0, 700);

/* ---------- Erwartete Werte, eigener Rechenweg ---------- */
// Tagesgeld ohne Zinseszins: ein Angebot mit einem einzigen dauerhaften Zins, eins mit Aktionszins für einige Monate
const nurEinZins = o => Array.isArray(o.stufen) && o.stufen.length === 1 && o.stufen[0][0] == null && !(o.min > 1000) && !o.max && o.steuer === true;
const tgEinfach = TG.filter(o => nurEinZins(o) && !o.aktion).sort((a, b) => b.stufen[0][1] - a.stufen[0][1])[0];
const tgAktion = TG.filter(o => nurEinZins(o) && o.aktion && o.aktion.fuer === 'Neukunden' && o.aktion.monate >= 3 && o.aktion.monate <= 12 && !o.aktion.folge && !o.aktion.min && !o.aktion.start && !o.aktion.bis && !o.aktion.frist
  && !(o.aktion.max && o.aktion.max < 60000)).sort((a, b) => b.aktion.zins - a.aktion.zins)[0];
const tgSoll = (o, A, J) => { const m = o.aktion ? o.aktion.monate : 0; return A * (o.aktion ? o.aktion.zins : 0) / 100 * m / 12 + A * o.stufen[0][1] / 100 * (J * 12 - m) / 12; };
const fgWahl = FG.filter(a => a.z?.['24'] && a.abzug === true && !(a.min > 5000) && !(a.max && a.max < 100000)).sort((a, b) => b.z['24'][0] - a.z['24'][0])[0];
const fgSoll = (a, A, m) => A * (zahlOk(a.z[m][1]) ? a.z[m][1] : a.z[m][0] / 100 * m / 12);
const bund = MK.anleihen.bund.filter(a => a.kupon > 0 && a.zins === 'Jahr' && !a.gruen).map(a => ({...a, j: (tag(a.faellig) - HEUTE) / TAG / 365.25})).sort((a, b) => Math.abs(a.j - 5) - Math.abs(b.j - 5))[0];
function anSoll(a, A) {
  let n = 0;
  for (let k = 0; k < 60; k++) { const d = new Date(tag(a.faellig)); d.setUTCFullYear(d.getUTCFullYear() - k); if (d.getTime() <= Date.now()) break; n++; }
  const stk = a.stk || 0.01, stz = a.stz || 0, N = Math.floor(A / ((a.kurs + stz) / 100) / stk + 1e-9) * stk;
  return N * a.kupon / 100 * n + N - N * a.kurs / 100 - N * stz / 100;
}
const aaWahl = AA.filter(a => a.barr && a.puffer > 10 && a.rend == null && (tag(a.fael) - HEUTE) / TAG > 200).sort((a, b) => b.kup - a.kup)[0];
const aaTage = Math.round((tag(aaWahl.fael) - HEUTE) / TAG);
const abgelt = v => v / (4 + .09) * (1 + .055 + .09);  // Abgeltungsteuer, Soli und 9 % Kirchensteuer auf den steuerpflichtigen Teil

(async () => {
  {
    /* ---------- Noch nichts ausgewählt, Beispiel ---------- */
    const s = await seite({hash: '#vergleich', warte: 2600});
    const p = s.page;
    const v = await lies(p);
    ok('leer', !v.karten.length && v.suche && v.beispiel && !v.bringt && !Object.keys(v.fragen).length && /bis zu fünf/.test(v.alles) && !SCHLIMM.test(v.alles), kurz({k: v.karten, s: v.suche, b: v.beispiel, br: v.bringt, t: v.alles.slice(0, 400)}));
    await p.click('#vbeispiel');
    await p.waitForTimeout(700);
    const b = await lies(p), art = b.karten.map(k => k.key.split(':')[0]);
    ok('beispiel_je_eine_art', b.karten.length === 5 && ['tg', 'fg', 'an', 'fd', 'em'].every(a => art.includes(a)) && b.karten.some(k => k.key === 'em:phys-gold') && b.balken.length === 5 && b.balken.every(x => isFinite(zahl(x.pa))), kurz(b.karten.map(k => [k.key, k.name])) + kurz(b.balken.map(x => x.pa)));
    ok('beispiel_ist_keine_empfehlung', /Beispiel/.test(b.hin) && /keine Empfehlung/.test(b.hin), b.hin);
    const fgk = b.karten.find(k => k.key.startsWith('fg:')).key, ank = b.karten.find(k => k.key.startsWith('an:')).key.slice(3), fdk = fonds(b.karten.find(k => k.key.startsWith('fd:')).key.slice(3));
    const anj = AN.find(a => a.isin === ank), welt = FD.filter(f => f.typ === 'ETF' && f.klasse === 'aktien' && f.region === 'welt' && f.vol >= 1e9);
    ok('beispiel_passt_zur_dauer', fgk.endsWith(':60') && anj?.gr === 'bund' && Math.abs((tag(anj.faellig) - HEUTE) / TAG / 365.25 - 5) < .8 && welt.includes(fdk) && fdk.ter <= Math.min(...welt.map(f => f.ter)) + .05, `${fgk} ${ank} ${anj?.faellig} ${fdk?.name} ${fdk?.ter}`);
    await p.reload(); await p.waitForTimeout(2600);
    const r = await lies(p);
    ok('beispiel_bleibt_nach_neuladen', r.karten.length === 5 && !r.karten.some(k => /geladen/.test(k.text)), kurz(r.karten.map(k => k.text)));

    /* ---------- Jedes Produkt aller Bereiche liefert vollständige Fakten ---------- */
    const alle = {tg: TG.map(o => o.id), fg: FG.flatMap(a => Object.keys(a.z).map(m => `${a.id}:${m}`)), bs: BS.map(t => t.id), fd: FD.map(f => f.isin), aa: AA.map(a => a.isin), em: EM.map(m => m.isin).concat('phys-gold', 'phys-silber', 'phys-platin', 'phys-palladium'), an: AN.map(a => a.isin), ak: AK, kr: Object.keys(KR.coins).filter(c => c !== 'link').map(c => 'coin-' + c)};
    await p.evaluate(() => window.anlage.anSuche?.(['bund']));  // lädt die übrigen Gruppen der Anleihen
    await p.waitForTimeout(1200);
    const F = await faktenPruefen(p, alle);
    for (const [a, o] of Object.entries(F)) ok('fakten_' + a, !o.fehler.length && !o.laedt && o.da >= o.n * .95, kurz(o));

    /* ---------- Einzelne Aussagen, die leicht falsch werden ---------- */
    const f = async (name, id, o = {A: 10000, J: 5}) => JSON.parse(JSON.stringify(await p.evaluate(([n, id, o]) => { const x = window.anlage[n]?.(id, o); return x ? {fragen: x.fragen, warn: x.warn, ertrag: x.ertrag, warum: x.warum || '', art: x.art, zahl: x.zahl} : {fragen: {zusage: ['', ''], sicher: ['', ''], frei: ['', ''], kosten: ['', ''], steuer: ['', '']}, warn: [], ertrag: null, warum: String(x)}; }, [name, id, o])).replace(/\u00a0/g, ' '));
    const cosmos = await f('tgVgl', 'cosmosdirekt');
    ok('text_ohne_einlagensicherung', /Keine Einlagensicherung/i.test(cosmos.fragen.sicher[0]) && /Protektor/.test(cosmos.fragen.sicher[1]) && !/gesetzlich geschützt/i.test(cosmos.fragen.sicher.join()) && /keine Einlagensicherung/.test(cosmos.warn.join()), kurz([cosmos.fragen.sicher, cosmos.warn]));
    const schwed = await f('tgVgl', 'nordax');
    ok('text_schwedische_grenze', /1\.150\.000 Schwedische Kronen/.test(schwed.fragen.sicher[1]) && !/bis 100\.000/.test(schwed.fragen.sicher[0]), kurz(schwed.fragen.sicher));
    const viel = await f('tgVgl', tgEinfach.id, {A: 250000, J: 5}), wenig = await f('tgVgl', tgEinfach.id);
    ok('text_ueber_100000', /über 100\.000 €/.test(viel.warn.join() + viel.fragen.sicher[1]) && !/über 100\.000 €/.test(wenig.warn.join() + wenig.fragen.sicher[1]), kurz([viel.warn, viel.fragen.sicher, wenig.fragen.sicher]));
    const einmal = await f('tgVgl', 'banca-progetto');
    ok('text_eingeschraenkt_verfuegbar', /Mit Einschränkung/.test(einmal.fragen.frei[0]) && /nur komplett/.test(einmal.fragen.frei[1]) && /^Jederzeit$/.test(wenig.fragen.frei[0]), kurz([einmal.fragen.frei, wenig.fragen.frei]));
    const selbst = await f('fgVgl', '189:12');
    ok('text_selbsthilfefonds', /Keine gesetzliche/.test(selbst.fragen.sicher[0]) && /Selbsthilfefonds/.test(selbst.fragen.sicher[1]) && /keine gesetzliche Einlagensicherung/.test(selbst.warn.join()), kurz([selbst.fragen.sicher, selbst.warn]));
    const immo = FD.find(x => x.klasse === 'immobilien' && x.typ !== 'ETF' && /UniImmo|hausInvest|grundbesitz|Deka-Immobilien/.test(x.name)), im = await f('fdVgl', immo.isin), we = await f('fdVgl', WELT);
    ok('text_offener_immobilienfonds', /24 Monate/.test(im.fragen.frei[1]) && /12 Monate/.test(im.fragen.frei[1]) && !/24 Monate/.test(we.fragen.frei[1]), immo.name + kurz([im.fragen.frei, we.fragen.frei]));
    const mitAa = FD.find(x => x.aa === 5 && zahlOk(x.perf?.y5) && x.klasse === 'aktien' && x.stand > '2026-12-01'), wa = await f('fdVgl', mitAa.isin);
    ok('text_ausgabeaufschlag', /5 % beim Kauf/.test(wa.fragen.kosten[0]) && /Ausgabeaufschlag/.test(wa.ertrag.wie) && !/Kauf/.test(we.fragen.kosten[0]) && !/Ausgabeaufschlag/.test(we.ertrag.wie), mitAa.name + kurz([wa.fragen.kosten, wa.ertrag, we.fragen.kosten]));
    const bp = MK.banken.banken.find(a => !a.pfand && !a.nachrang), bf = MK.banken.banken.find(a => a.pfand), b1 = await f('anVgl', bp.isin), b2 = await f('anVgl', bf.isin), b3 = await f('anVgl', bund.isin);
    ok('text_bankanleihe', /Bail-in/.test(b1.fragen.sicher[1]) && /Pfandbrief/.test(b2.fragen.sicher[1]) && /Bund/.test(b3.fragen.sicher[1]) && !/Bail-in/.test(b3.fragen.sicher[1]), kurz([b1.fragen.sicher, b2.fragen.sicher, b3.fragen.sicher]));
    const g1 = await f('emVgl', 'phys-gold', {A: 10000, J: 1}), g5 = await f('emVgl', 'phys-gold'), si = await f('emVgl', 'phys-silber');
    ok('text_gold_steuer', /mehr als einem Jahr/.test(g1.fragen.steuer[1]) && g5.ertrag.steuer.steuerfrei && /Umsatzsteuer/.test(si.fragen.kosten[1]) && /19 %/.test(si.fragen.kosten[1]), kurz([g1.fragen.steuer, g5.ertrag, si.fragen.kosten]));
    // Die Zeile unter dem Balken erklärt die Zahl: Aktion ohne Ende, Zinseszins, nur ein Teil des Betrags angelegt
    const offen = TG.filter(o => o.aktion && !o.aktion.monate && !o.aktion.bis && o.stufen?.length && !(o.min > 10000)), ow = [];
    for (const o of offen) ow.push((await f('tgVgl', o.id)).ertrag?.wie);
    ok('text_aktion_ohne_ende', offen.length > 0 && ow.every(t => t === undefined || (/Ende ist nicht genannt/.test(t) && !/danach/.test(t))), kurz(ow));
    const f5 = FG.filter(a => zahlOk(a.z?.['60']?.[1]) && !(a.min > 10000)), einfach = a => a.z['60'][0] / 20;
    const zz = f5.find(a => a.z['60'][1] > einfach(a) + .01), oz = f5.find(a => Math.abs(a.z['60'][1] - einfach(a)) < 1e-4);
    const w1 = await f('fgVgl', zz.id + ':60'), w2 = oz ? await f('fgVgl', oz.id + ':60') : null;
    ok('text_zinseszins', /mit Zinseszins/.test(w1.ertrag.wie) && (!w2 || !/Zinseszins/.test(w2.ertrag.wie)), kurz([w1.ertrag, w2?.ertrag]));
    const preis = a => (a.kurs + (a.stz || 0)) / 100, teilA = MK.banken.banken.find(a => a.stk === 1000 && !(a.min > 1000) && preis(a) > 1.01 && preis(a) < 1.08), w3 = await f('anVgl', teilA.isin), w4 = await f('anVgl', bund.isin);
    ok('text_teilbetrag', w3.ertrag.wie.includes(`nur ${new Intl.NumberFormat('de-DE').format(Math.round(9000 * preis(teilA)))} €`) && /1\.000 €/.test(w3.ertrag.wie) && !/nur/.test(w4.ertrag.wie), kurz([teilA.isin, preis(teilA), w3.ertrag, w4.ertrag]));
    const aa1 = await f('aaVgl', aaWahl.isin);
    ok('text_aktienanleihe', /Zins/.test(aa1.fragen.zusage[0]) && /Einlagensicherung/.test(aa1.fragen.sicher[1]) && aa1.ertrag.art === 'max', kurz([aa1.fragen.zusage, aa1.fragen.sicher, aa1.ertrag]));
    const ohne = [await f('akVgl', AK[0]), await f('bsvVgl', BS.find(t => t.art === 'darlehen').id)];
    ok('ohne_euro_mit_grund', ohne.every(x => x.ertrag === null && x.warum.length > 30), kurz(ohne.map(x => [x.ertrag, x.warum])));
    // Verluste mit Aktien: Die alte Regel gilt nach dem Beschluss 2 BvL 3/21 noch bis zu einer neuen, längstens bis Ende 2027. Auch im Steuerrechner der Aktienanleihen
    await p.evaluate(isin => window.anlage.aaZeige(isin), aaWahl.isin); await p.waitForTimeout(900);
    const hinAa = await p.evaluate(isin => document.getElementById('aad-' + isin)?.textContent || '', aaWahl.isin);
    ok('text_aktienverluste', [ohne[0].fragen.steuer[1], aa1.fragen.steuer[1], hinAa].every(t => /nur mit Aktiengewinnen/.test(t) && /Ende 2027/.test(t)), kurz([ohne[0].fragen.steuer, aa1.fragen.steuer, hinAa.slice(-500)]));
    await s.zu('leer');
  }

  {
    /* ---------- Rechnung: Was bringt es? ---------- */
    const s = await seite({warte: 1500});
    const p = s.page;
    const K = {tg: 'tg:' + tgEinfach.id, ta: 'tg:' + tgAktion.id, fg: `fg:${fgWahl.id}:24`, an: 'an:' + bund.isin, aa: 'aa:' + aaWahl.isin, fd: 'fd:' + WELT, xg: 'em:' + XGOLD, pg: 'em:phys-gold'};
    const soll = {[K.tg]: [tgSoll(tgEinfach, 10000, 5), 5, 'offen'], [K.ta]: [tgSoll(tgAktion, 10000, 5), 5, 'offen'], [K.fg]: [fgSoll(fgWahl, 10000, '24'), 2, 'fest'], [K.an]: [anSoll(bund, 10000), bund.j, 'fest'],
      [K.aa]: [10000 * aaWahl.kup / 100 * aaTage / 365, aaTage / 365, 'max'], [K.fd]: [10000 * fonds(WELT).perf.y5 / 100, 5, 'rueck'], [K.xg]: [10000 * metall(XGOLD).perf.y5 / 100, 5, 'rueck'], [K.pg]: [10000 * GOLD.perf.y5 / 100, 5, 'rueck']};
    const pruefe = (v, key) => { const b = zu(v, key), [sum, j, art] = soll[key], dez = /,/.test(b.pa) ? .02 : 1; return isFinite(zahl(b.pa)) && nah(zahl(b.pa), sum / j, dez + sum / j * .002) && nah(zahl(/zusammen\s+([+−]?[\d.,]+)/.exec(b.summe)?.[1]), sum, 1 + sum * .001) && b.art === art; };
    const v1 = await mit(p, [K.tg, K.fg, K.an, K.fd, K.xg]);
    for (const k of [K.tg, K.fg, K.an, K.fd, K.xg]) ok('rechnung_' + k.split(':')[0] + (k === K.xg ? '_wertpapier' : ''), pruefe(v1, k), `${kurz(zu(v1, k))} erwartet ${soll[k].map(x => typeof x === 'number' ? x.toFixed(2) : x)}`);
    const linie = await p.evaluate(() => ['.vkn', '.vks', '.vkp', '.vkf dt'].map(q => [...document.querySelectorAll('#vkarten li')].map(li => { const r = document.createRange(); r.selectNodeContents(li.querySelector(q)); return Math.round(r.getClientRects()[0].top); })));
    ok('karten_auf_einer_linie', linie.every(z => z.length === 5 && new Set(z).size === 1), kurz(linie));
    ok('balken_laengen', (() => { const B = v1.balken.map(b => [zahl(b.pa), b.breite]).filter(([, w]) => w > 12), m = Math.max(...B.map(b => b[0])), w = Math.max(...B.map(b => b[1])); return B.length >= 4 && B.every(([z, x]) => Math.abs(z / m - x / w) < .03); })(), kurz(v1.balken.map(b => [b.pa, b.breite])));
    ok('reihenfolge_wie_ausgewaehlt', v1.balken.map(b => b.key).join() === [K.tg, K.fg, K.an, K.fd, K.xg].join() && v1.karten.map(k => k.key).join() === v1.balken.map(b => b.key).join(), kurz(v1.balken.map(b => b.key)));
    ok('karten_vollstaendig', v1.karten.every(k => k.logo && k.weg && k.name && !/Gespeicherter Name/.test(k.name) && k.sub && k.zahl && /Zusage/i.test(k.text)) && !SCHLIMM.test(v1.alles), kurz(v1.karten));
    ok('legende_nur_was_vorkommt', /fest zugesagt/i.test(v1.legende) && /ändern/i.test(v1.legende) && /Rückblick/i.test(v1.legende) && !/höchstens/i.test(v1.legende), v1.legende);
    ok('rueckblick_nie_ohne_hinweis', /Vergangene/.test(v1.hinweis) && /Zukunft/.test(v1.hinweis) && [K.fd, K.xg].every(k => /Rückblick/.test(zu(v1, k).text)), v1.hinweis + kurz(zu(v1, K.fd).text));
    ok('fragen_je_anlage_eine_antwort', ['zusage', 'sicher', 'frei', 'kosten', 'steuer'].every(q => v1.fragen[q]?.length === 5 && v1.fragen[q].every(a => a.kurz && a.text.length > 15)), kurz(v1.fragen));
    ok('ueberschriften', v1.ueber[0] === 'H1 Vergleich' && v1.ueber.some(u => /H2 Was bringt es\?/.test(u)), kurz(v1.ueber));
    // vor- und nachher gleich lang laufende Angebote: Hinweis auf das Ende der Laufzeit
    ok('laufzeit_kuerzer', /neu anlegen/.test(zu(v1, K.fg).text + v1.karten.find(k => k.key === K.fg).text), kurz(zu(v1, K.fg).text));

    // Betrag tippen: alles rechnet mit, das Feld behält den Cursor
    await p.click('#vbetrag'); await p.fill('#vbetrag', '50000'); await p.waitForTimeout(500);
    const v2 = await lies(p), feld = await p.evaluate(() => document.activeElement?.id);
    ok('betrag_aendern', nah(zahl(zu(v2, K.fd).pa), soll[K.fd][0] / 5 * 5, 2) && nah(zahl(zu(v2, K.tg).pa), soll[K.tg][0], 2) && feld === 'vbetrag', `${zu(v2, K.fd).pa} ${zu(v2, K.tg).pa} Feld=${feld}`);
    await p.fill('#vbetrag', ''); await p.waitForTimeout(400);
    const v3 = await lies(p);
    ok('betrag_leer', /Bitte gib einen Betrag ein/.test(v3.alles) && !SCHLIMM.test(v3.alles) && v3.karten.length === 5, v3.hin + kurz(v3.balken.map(b => b.pa)));
    await p.fill('#vbetrag', '10000');
    // Dauer ein Jahr
    await p.click('label[for="vj-1"]'); await p.waitForTimeout(500);
    const v4 = await lies(p);
    ok('dauer_aendern', nah(zahl(zu(v4, K.fd).pa), 10000 * fonds(WELT).perf.y1 / 100, 1.1) && nah(zahl(zu(v4, K.xg).pa), 10000 * metall(XGOLD).perf.y1 / 100, 1.1) && nah(zahl(zu(v4, K.fg).pa), soll[K.fg][0] / 2, 1.1), kurz(v4.balken.map(b => [b.key, b.pa])));
    // Verlust im Rückblick: Minuszeichen, Balken links der Nulllinie
    const plus = v4.balken.find(b => zahl(b.pa) > 0 && b.breite > 0), minus = zu(v4, K.xg);
    ok('verlust_nach_links', metall(XGOLD).perf.y1 < 0 && /^−/.test(minus.pa) && minus.breite > 0 && minus.links + minus.breite <= plus.links + 3, kurz([minus, plus]));
    await p.reload(); await p.waitForTimeout(2600);
    const v5 = await p.evaluate(() => ({A: document.getElementById('vbetrag')?.value, J: document.querySelector('input[name="vjahre"]:checked')?.value}));
    ok('betrag_und_dauer_gemerkt', v5.A === '10.000' && v5.J === '1', kurz(v5));

    // zweite Runde: Aktion, Aktienanleihe, physisches Gold, dazu die zwei ohne Euro-Zahl
    const v6 = await mit(p, [K.ta, K.aa, K.pg, 'ak:' + AK[0], 'bs:' + BS.find(t => t.art === 'darlehen').id]);
    for (const [k, n] of [[K.ta, 'tg_aktion'], [K.aa, 'aa'], [K.pg, 'gold_barren']]) ok('rechnung_' + n, pruefe(v6, k), `${kurz(zu(v6, k))} erwartet ${soll[k].map(x => typeof x === 'number' ? x.toFixed(2) : x)}`);
    ok('ohne_euro_steht_da', v6.balken.length === 5 && v6.balken.slice(3).every(b => !b.pa && !b.art && b.text.length > 60) && /höchstens/i.test(v6.legende), kurz(v6.balken.slice(3)));
    const qu = await p.$$eval('#vfragen a[href]', L => L.map(a => [a.closest('[data-frage]').dataset.frage, a.closest('li').dataset.key, a.href, a.rel, a.innerText.trim()]));
    ok('quelle_steht_dabei', qu.some(([f, k, h, r, t]) => f === 'steuer' && k === 'ak:' + AK[0] && h.startsWith('https://www.test.de/') && /noopener/.test(r) && t), kurz(qu));

    /* ---------- Nach Steuern ---------- */
    const v7 = await mit(p, [K.fd, K.pg, K.tg, K.fg], {A: 50000, netto: true});
    const gf = 50000 * fonds(WELT).perf.y5 / 100, gt = tgSoll(tgEinfach, 50000, 5), gz = fgSoll(fgWahl, 50000, '24');
    const nf = gf - abgelt(Math.max(0, gf * .7 - 1000)), nt = gt - abgelt(Math.max(0, gt - 5000));
    ok('steuer_etf', nah(zahl(zu(v7, K.fd).pa), nf / 5, 2), `${zu(v7, K.fd).pa} erwartet ${(nf / 5).toFixed(2)} (vor Steuern ${(gf / 5).toFixed(2)})`);
    ok('steuer_gold_frei', nah(zahl(zu(v7, K.pg).pa), 50000 * GOLD.perf.y5 / 100 / 5, 1.5), zu(v7, K.pg).pa);
    ok('steuer_tagesgeld', nah(zahl(zu(v7, K.tg).pa), nt / 5, 2), `${zu(v7, K.tg).pa} erwartet ${(nt / 5).toFixed(2)}`);
    ok('steuer_festgeld', [1, 2].some(j => nah(zahl(zu(v7, K.fg).pa), (gz - abgelt(Math.max(0, gz - 1000 * j))) / 2, 2)), `${zu(v7, K.fg).pa} aus ${gz.toFixed(2)}`);
    const lage = () => p.evaluate(() => ({schalter: document.getElementById('vnetto')?.checked, gemerkt: JSON.parse(localStorage.getItem('anlageVergleichRechnung')).netto})), an1 = await lage();
    await p.click('label[for="vnetto"]'); await p.waitForTimeout(500);
    const v8 = await lies(p), an2 = await lage();
    ok('steuer_schalter', an1.schalter === true && an1.gemerkt === true && an2.schalter === false && an2.gemerkt === false && nah(zahl(zu(v8, K.fd).pa), gf / 5, 1.5), kurz([an1, an2, zu(v8, K.fd).pa]));
    await s.zu('rechnung');
  }

  {
    /* ---------- Suche auf der Seite, Entfernen, Verschwundenes, Links ---------- */
    const s = await seite({hash: '#vergleich', warte: 2600});
    const p = s.page;
    const optionen = () => p.$$eval('#vsliste .gso', L => L.map(o => o.innerText.replace(/\s+/g, ' ').trim()));
    const suche = async q => { await p.click('#vsuche'); await p.fill('#vsuche', q); await p.waitForTimeout(350); return optionen(); };
    const o1 = await suche('msci world');
    await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const v1 = await lies(p), n1 = await p.evaluate(() => ({hash: location.hash, feld: document.activeElement?.id, wert: document.getElementById('vsuche')?.value}));
    ok('suche_fuegt_hinzu', o1.length >= 2 && v1.karten.length === 1 && v1.karten[0].key.startsWith('fd:') && n1.hash === '#vergleich' && n1.feld === 'vsuche' && n1.wert === '', kurz([o1.slice(0, 3), v1.karten.map(k => k.key), n1]));
    const o2 = await suche('bundesanleihe'), auf = await p.evaluate(() => document.querySelectorAll('#vsliste .gso.mehr').length);
    await p.click('#vsliste .gso'); await p.waitForTimeout(500);
    const v2 = await lies(p);
    ok('suche_einzelne_anleihe', o2.length >= 3 && !auf && v2.karten[1]?.key.startsWith('an:DE'), kurz([o2.slice(0, 4), v2.karten.map(k => k.key)]));
    await suche('gold'); await p.click('#vsliste .gso'); await p.waitForTimeout(500);
    const v3 = await lies(p);
    ok('suche_gold_zum_anfassen', v3.karten[2]?.key === 'em:phys-gold', kurz(v3.karten.map(k => k.key)));
    const o4 = await suche('ratenkredit');
    ok('suche_ohne_kredite', !o4.length && /Nichts gefunden/.test(await p.$eval('#vsnote', e => e.textContent)), kurz(o4));
    await p.keyboard.press('Escape');
    for (const q of ['volkswagen', 'festgeld']) { await suche(q); await p.click('#vsliste .gso'); await p.waitForTimeout(400); }
    const v5 = await lies(p);
    ok('fuenf_dann_keine_suche', v5.karten.length === 5 && !v5.suche && v5.karten[4]?.key.startsWith('fg:') && v5.karten[4].key.endsWith(':60'), kurz(v5.karten.map(k => k.key)));

    // Entfernen: Karte, Balken, Antworten und Zahl links gehen mit; der Cursor landet nicht im Nichts
    const k0 = v5.karten.map(k => k.key);
    await p.click(`#vkarten li[data-key="${k0[1]}"] button.vweg`); await p.waitForTimeout(500);
    const v6 = await lies(p), n6 = await p.evaluate(() => ({zahl: document.querySelector('.sbnav a[data-nav="vergleich"] .sbz').textContent, feld: document.activeElement?.className + ' ' + (document.activeElement?.closest('li')?.dataset.key || ''), body: document.activeElement === document.body}));
    ok('entfernen', v6.karten.length === 4 && !v6.balken.some(b => b.key === k0[1]) && v6.fragen.sicher.length === 4 && n6.zahl === '4' && !n6.body && v6.suche, kurz([v6.karten.map(k => k.key), n6]));

    // Name in der Karte führt zum Angebot in seinem Bereich
    const bs0 = BS.find(t => t.art === 'darlehen').id;
    const ziele = [['tg:' + tgEinfach.id, 'tagesgeld'], [`fg:${fgWahl.id}:24`, 'festgeld'], ['bs:' + bs0, 'bauspar'], ['fd:' + WELT, 'detail'], ['an:' + bund.isin, 'anleihen'], ['aa:' + aaWahl.isin, 'aa'], ['em:' + XGOLD, 'edelmetalle'], ['em:phys-gold', 'edelmetalle'], ['ak:' + AK[0], 'aktien'], ['kr:coin-eth', 'krypto']];
    for (const [key, ansicht] of ziele) {
      await mit(p, [key, 'fd:' + SP500]);
      await p.click(`#vkarten li[data-key="${key}"] .vkn`); await p.waitForTimeout(1100);
      const z = await p.evaluate(k => ({v: document.body.dataset.view, knopf: [...document.querySelectorAll('button[data-vgl]')].some(b => b.dataset.vgl === k && b.offsetParent && b.getAttribute('aria-pressed') === 'true')}), key);
      ok('link_' + key.split(':')[0] + (key === 'em:phys-gold' ? '_barren' : ''), z.v === ansicht && z.knopf, kurz([key, z]));
    }

    // Ein Angebot, das es nicht mehr gibt
    const v7 = await mit(p, [['tg:gibt-es-nicht', 'Alte Bank'], ['ak:US0000000001', 'Alte Aktie'], 'fd:' + WELT, `fg:${fgWahl.id}:7`]);
    const weg = v7.karten[0], akt = v7.karten[1];
    ok('verschwunden', v7.karten.length === 4 && weg.name === 'Alte Bank' && /nicht mehr/.test(weg.text) && weg.weg && akt.name === 'Alte Aktie' && /Top Movers/.test(akt.text) && v7.balken.length === 1 && v7.fragen.sicher.length === 1 && !SCHLIMM.test(v7.alles), kurz(v7.karten.map(k => k.text)) + kurz(v7.balken.map(b => b.key)));

    // Betrag unter dem Mindestbetrag und über dem Höchstbetrag
    const mi = TG.find(o => o.min >= 5000 && !o.aktion?.start), ma = FG.find(a => a.max && a.max <= 100000 && a.z?.['12']), mf = FG.find(a => a.min >= 5000 && a.z?.['12']);
    const v8 = await mit(p, ['tg:' + mi.id, `fg:${mf.id}:12`, 'fd:' + WELT], {A: 1000}), v9 = await mit(p, [`fg:${ma.id}:12`, 'fd:' + WELT], {A: 500000});
    ok('betrag_zu_klein', !zu(v8, 'tg:' + mi.id).pa && /ab [\d.]+ €/.test(zu(v8, 'tg:' + mi.id).text) && !zu(v8, `fg:${mf.id}:12`).pa && /ab [\d.]+ €/.test(zu(v8, `fg:${mf.id}:12`).text) && !!zu(v8, 'fd:' + WELT).pa, kurz(v8.balken.map(b => b.text)));
    ok('betrag_zu_gross', !zu(v9, `fg:${ma.id}:12`).pa && /höchstens [\d.]+ €/.test(zu(v9, `fg:${ma.id}:12`).text), kurz(v9.balken.map(b => b.text)));
    const v10 = await mit(p, ['em:' + EUWAX, 'fd:' + WELT], {J: 10});
    ok('noch_nicht_so_lange_am_markt', !zahlOk(metall(EUWAX).perf.y10) && !zu(v10, 'em:' + EUWAX).pa && /noch nicht|keine .*10 Jahre/i.test(zu(v10, 'em:' + EUWAX).text), kurz(zu(v10, 'em:' + EUWAX)));

    /* ---------- Ab zwei Fonds: der Fondsvergleich darunter ---------- */
    const teil = () => p.evaluate(() => ({h: document.querySelector('#vfonds h2')?.textContent || '', erg: (document.getElementById('vderg')?.innerText || '').replace(/\u00a0/g, ' '), zeilen: document.querySelectorAll('#vtab tbody tr').length, spalten: document.querySelectorAll('#vtab thead th').length, linien: document.querySelectorAll('#vchart svg path').length}));
    await mit(p, ['fd:' + WELT, 'tg:' + tgEinfach.id]);
    const t1 = await teil();
    await mit(p, ['fd:' + WELT, 'tg:' + tgEinfach.id, 'fd:' + SP500]); await p.waitForTimeout(900);
    const t2 = await teil();
    await p.fill('#vbetrag', '20000'); await p.waitForTimeout(500);
    const t3 = await teil();
    ok('fondsteil_ab_zwei_fonds', !t1.h && /Fonds/.test(t2.h) && t2.zeilen > 8 && t2.spalten === 3 && t2.linien >= 2 && t2.erg.length > 40 && t3.erg !== t2.erg && /20\.000/.test(t3.erg), kurz([t1, {...t2, erg: t2.erg.slice(0, 160)}, t3.erg.slice(0, 160)]));

    // Die Fonds im Detail stehen über „Worin unterscheiden sie sich?“
    const folge = await p.evaluate(() => [...document.querySelectorAll('#v-vergleich h2')].filter(h => h.getClientRects().length).map(h => [h.textContent.trim(), Math.round(h.getBoundingClientRect().top)]).sort((a, b) => a[1] - b[1]).map(x => x[0]));
    ok('fonds_im_detail_vor_den_unterschieden', folge.indexOf('Was bringt es?') === 0 && folge.indexOf('Die Fonds im Detail') > 0 && folge.indexOf('Worin unterscheiden sie sich?') === folge.indexOf('Die Fonds im Detail') + 1, JSON.stringify(folge));

    // Übersetzt in einen anderen Bereich und zurück: Neues ist da
    await geh(p, 'gold', 700);
    await p.evaluate(() => { const b = document.querySelector('#eml-phys button.bsk'); if (b.getAttribute('aria-expanded') !== 'true') b.click(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('button[data-vgl="em:phys-gold"]').click());
    await geh(p, 'vergleich', 700);
    ok('neues_aus_anderem_bereich', (await lies(p)).karten.some(k => k.key === 'em:phys-gold'), '');
    await s.zu('seite');
  }

  {
    /* ---------- Handy ---------- */
    const s = await seite({hash: '#vergleich', device: 'iPhone 13', warte: 1800});
    const p = s.page;
    const v = await mit(p, ['tg:' + tgAktion.id, `fg:${fgWahl.id}:24`, 'aa:' + aaWahl.isin, 'fd:' + WELT, 'fd:' + SP500]);
    const m = await p.evaluate(() => {
      const zuBreit = [...document.querySelectorAll('#v-vergleich *')].filter(e => e.getClientRects().length && !e.closest('.sr,.tabw,.vtabw,table') && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(e => e.tagName + '.' + e.className);
      const kleine = [...document.querySelectorAll('#v-vergleich .vweg, #v-vergleich .vfm, #v-vergleich .vctl .seg label, #v-vergleich .vctl label.sw')].map(e => e.getBoundingClientRect()).filter(r => r.height && r.height < 32).length;
      const li = [...document.querySelectorAll('#vfragen [data-frage="sicher"] li')].map(e => e.getBoundingClientRect());
      return {breit: innerWidth, seite: document.documentElement.scrollWidth, zuBreit, kleine, unter: li.every((r, i) => !i || r.top >= li[i - 1].bottom - 1)};
    });
    const ganz = [await zerschnitten(p)];
    await mit(p, ['em:phys-silber', 'an:' + bund.isin, 'em:phys-gold', 'ak:' + AK[0], 'tg:openbank']); ganz.push(await zerschnitten(p));
    await p.setViewportSize({width: 1280, height: 900}); await p.waitForTimeout(400); ganz.push(await zerschnitten(p));
    ok('namen_nicht_zerschnitten', !ganz.flat().length, kurz(ganz));
    ok('handy', v.karten.length === 5 && m.seite <= m.breit && !m.zuBreit.length && !m.kleine && m.unter, kurz([v.karten.length, m]));
    await s.zu('handy');
  }
  ende();
})();
