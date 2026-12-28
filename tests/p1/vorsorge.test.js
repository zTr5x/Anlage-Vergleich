// Altersvorsorgedepot (#altersvorsorge): Erklärung, Rechner in drei Schritten, Garantie und Versicherung, Angebote, Fonds, Vorschlag, Wissen, alle Wege dorthin.
// Das Rechenwerk (vorsorge-rechnen.js) prüft tests/web/vorsorge.test.mjs an den Beispielen aus den Quellen. Hier geht es darum, dass die Seite die Angaben
// richtig hineingibt und die Ergebnisse richtig zeigt. Angebote und Fonds kommen aus den Rohdaten und werden hier unabhängig vom Code der Seite ausgewertet.
// NUR=foerderung,vermoegen,… führt einzelne Durchgänge aus.
const fs = require('fs'), path = require('path'), vm = require('vm');
const {seite, ok, ende, kaputt, faktenPruefen, SCHLIMM} = require('./hilfe');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const roh = n => fs.readFileSync(EXP + n + '.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const DOC = roh('vorsorge').find(x => x.id === 'liste').data, ALLE = DOC.angebote, A = Object.fromEntries(ALLE.map(a => [a.id, a]));
const FONDS = roh('fonds').map(x => x.data), F = Object.fromEntries(FONDS.map(f => [f.isin, f]));
const W = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', '..', 'vorsorge-rechnen.js'), 'utf8'), {window: W});
const R = W.anlageVorsorge;
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => String(JSON.stringify(x)).slice(0, 1100);
const nf = (v, d = 0) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d}).format(v);
const eur = v => nf(Math.round(v)) + ' €';
const zahl = s => { const m = /([−-]?)\s*([\d.]+(?:,\d+)?)/.exec(String(s ?? '')); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN; };
const nah = (a, b, d) => Number.isFinite(a) && Math.abs(a - b) <= d;
const rund = v => Math.abs(v) < 1e4 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;  // so rundet die Seite Beträge, die erst in vielen Jahren da sind

/* ---------- Annahmen, die auf der Seite stehen ---------- */
const ETF = 0.15, KOSTEN = {frei: 0.15, standard: 0.2, vers: 0.88, g80: 0.97, g100: 0.99};
const START = {eigen: 150, alter: 35, rente: 67, kinder: [], kgBis: 18, paar: false, partner: null, zve: 45000, anlegen: false, rendite: 6};
const kern = a => a === 'vers' ? 'frei' : a;
const spar = (art, kosten, mehr = {}) => R.sparen({...START, ...mehr, art: kern(art), kosten});
const kost = a => typeof a.kosten === 'number' ? a.kosten + (a.plus ? ETF : 0) : null;
const artVon = a => a.art === 'garantie' ? 'g' + a.garantie : a.art === 'standard' ? 'standard' : a.vers ? 'vers' : 'frei';

/* ---------- Seite bedienen und lesen ---------- */
const REG = {eigen: 'aveigen', alter: 'avalter', peigen: 'avpeigen', rendite: 'avrendite', kosten: 'avkosten', bis: 'avbis', qr: 'avqr', faktor: 'avfaktor', einmal: 'aveinmal', satz: 'avsatz'};
const WAHL = {familie: 'avf-', partner: 'avp-', kinder: 'avk-', rente: 'avr-', art: 'ava-', form: 'avo-', szenario: 'avsz-'};
const stell = async (p, o, ms = 260) => {
  await p.evaluate(([o, REG, WAHL]) => {
    const $ = i => { const e = document.getElementById(i); if (!e) throw Error('fehlt: ' + i); return e; }, ev = (e, t) => e.dispatchEvent(new Event(t, {bubbles: true}));
    for (const [k, v] of Object.entries(o)) {
      if (REG[k]) { const e = $(REG[k]); e.value = v; ev(e, 'input'); ev(e, 'change'); }
      else if (WAHL[k]) { const l = document.querySelector(`label[for="${WAHL[k]}${v}"]`); if (!l) throw Error('fehlt: ' + WAHL[k] + v); l.click(); }
      else if (k === 'zve') { const e = $('avzve'); e.value = String(v); ev(e, 'input'); ev(e, 'change'); }
      else if (k === 'alterKinder') v.forEach((a, i) => { const e = $('avka-' + i); e.value = String(a); ev(e, 'input'); ev(e, 'change'); });
      else if (k === 'kg25' || k === 'anlegen') { const e = $(k === 'kg25' ? 'avkg25' : 'avanlegen'); if (e.checked !== v) e.click(); }
    }
  }, [o, REG, WAHL]);
  await p.waitForTimeout(ms);
};
const lies = p => p.evaluate(() => {
  const g = s => String(s ?? '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), T = (e, s) => g(e?.querySelector(s)?.textContent);
  const aus = n => { const e = document.getElementById('averg' + n); return {kopf: T(e, '.avg1'), zahl: T(e, '.avg2'), unter: T(e, '.avg3'),
    zeilen: Object.fromEntries([...(e?.querySelectorAll('.avt dt') || [])].map(d => [g(d.textContent), g(d.nextElementSibling.textContent)])),
    balken: [...(e?.querySelectorAll('.avt .segbar i') || [])].map(i => parseFloat(i.style.flexGrow || i.style.width)), hin: [...(e?.querySelectorAll('.avhin') || [])].map(x => g(x.textContent)),
    weg: g(document.getElementById('avweg' + n)?.textContent), vgl: [...(e?.querySelectorAll('.cr') || [])].map(c => [g(c.querySelector('span b').textContent), g(c.querySelector(':scope > b').textContent)])}; };
  return [null, aus(1), aus(2), aus(3)];
});
const geh = async (p, h, ms = 900) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
const auf = async (opts = {}, zusatz) => {
  const s = await seite({hash: '#altersvorsorge', warte: 1500, ...opts}, {...RUHIG, ...zusatz});
  if (!await s.page.$('#averg1')) { ok('bereich_da', false, 'Den Bereich gibt es noch nicht'); await s.zu('bereich'); ende(); }
  return s;
};
const zeilen = p => p.evaluate(() => [...document.querySelectorAll('#avl > li.bsr')].map(li => ({id: li.querySelector('.bsk').dataset.id, name: li.querySelector('.bsm b').textContent.trim(),
  sub: li.querySelector('.bsm small').textContent.replace(/\u00a0/g, ' ').trim(), logo: !!li.querySelector('.bsk > .logo'),
  werte: Object.fromEntries([...li.querySelectorAll('.bsz .fk')].map(f => [f.querySelector(':scope > span').textContent.replace(/\u00a0/g, ' ').trim(), f.querySelector(':scope > b').textContent.replace(/\u00a0/g, ' ').trim()]))})));
const filter = async (p, id, wert) => {
  await p.evaluate(([id, wert]) => { const e = document.getElementById(id); if (!e) throw Error('fehlt: ' + id);
    if (e.tagName === 'SELECT') { e.value = wert; e.dispatchEvent(new Event('change', {bubbles: true})); } else if (e.type === 'checkbox') { if (e.checked !== wert) e.click(); } else document.querySelector(`label[for="${id}"]`).click(); }, [id, wert]);
  await p.waitForTimeout(160);
};
const alleZeigen = async p => { await p.evaluate(() => { const b = document.getElementById('avmehr'); if (b && !b.hidden) b.click(); }); await p.waitForTimeout(160); };
const details = async (p, id) => {
  await p.evaluate(id => { const b = document.querySelector(`#avl .bsk[data-id="${id}"]`); if (b.getAttribute('aria-expanded') !== 'true') b.click(); }, id);
  await p.waitForTimeout(140);
  return p.evaluate(id => { const d = document.getElementById('avd-' + id), g = s => s.replace(/[\u00a0\s]+/g, ' ').trim(), o = {};
    for (const x of d.querySelectorAll('dt')) o[g(x.textContent)] = g(x.nextElementSibling.textContent);
    return {offen: !d.hidden, werte: o, text: g(d.textContent), hin: [...d.querySelectorAll('.bsn li')].map(x => g(x.textContent)), links: [...d.querySelectorAll('a[href]')].map(a => [g(a.textContent), a.getAttribute('href'), a.rel, a.target]),
      rechne: !!d.querySelector('button[data-rechne]'), vgl: !!d.querySelector('button[data-vgl]')}; }, id);
};

const LAEUFE = {
  /* ---------- Schritt 1: Was legt der Staat drauf? ---------- */
  async foerderung() {
    const s = await auf(), p = s.page;
    // 1.800 € geben 540 € Zulage. Bei 45.000 € Einkommen sinkt die Steuer 2026 von 8.835 auf 8.063 €, also um 772 €: 232 € mehr als die Zulage (von Hand nach § 32a EStG).
    // 360 € geben 180 € Zulage und 180 € weniger Steuern, also nichts extra. (biallo rechnet überschlägig mit 37 % und kommt auf 326 und 20 €.)
    let [, a] = await lies(p);
    ok('voreinstellung', a.kopf === 'Vom Staat im Jahr' && a.zahl === '772 €' && a.zeilen['Du zahlst ein'] === '1.800 €' && a.zeilen.Grundzulage === '540 €' && a.zeilen['Steuervorteil extra'] === '232 €' && !Object.keys(a.zeilen).some(k => /Kinder|Partner|Ehegatten|Bonus/.test(k)), kurz(a));
    ok('je_hundert_euro', /43 € auf 100 €/.test(a.unter), a.unter);
    ok('balken_im_verhaeltnis', a.balken.length === 3 && nah(a.balken[1] / a.balken[0], 540 / 1800, .01) && nah(a.balken[2] / a.balken[0], 232 / 1800, .01), kurz(a.balken));
    ok('rechenweg_steuer', /2\.340 €/.test(a.weg) && /772 €/.test(a.weg) && /232 €/.test(a.weg) && /Günstigerprüfung/.test(a.weg) && /Sonderausgaben/.test(a.weg), a.weg);
    await stell(p, {eigen: 30});
    [, a] = await lies(p);
    ok('bis_360_euro_die_haelfte', a.zeilen.Grundzulage === '180 €' && a.zeilen['Steuervorteil extra'] === '0 €' && a.zahl === '180 €', kurz(a));
    ok('hinweis_volle_foerderung', a.hin.some(h => /150 € im Monat/.test(h) && /540 €/.test(h)), kurz(a.hin));
    await stell(p, {eigen: 300});
    [, a] = await lies(p);
    ok('mehr_wird_nicht_gefoerdert', a.zeilen.Grundzulage === '540 €' && a.zeilen['Du zahlst ein'] === '3.600 €' && a.hin.some(h => /höchstens 1\.800 €/.test(h) && /1\.800 € sparst du/.test(h)), kurz(a));
    // Paar mit zwei Kindern: 1.200 € im Jahr, der andere ohne eigenen Anspruch mit 120 €. Zulagen 390 + 175 + 600 € (Finanztip, biallo)
    await stell(p, {eigen: 100, kinder: 2, familie: 'paar'});
    [, a] = await lies(p);
    ok('kinderzulage', a.zeilen['Kinderzulage für 2 Kinder'] === '600 €' && a.zeilen.Grundzulage === '390 €', kurz(a.zeilen));
    ok('hinweis_ehegatten', a.hin.some(h => /175 €/.test(h) && /10 € im Monat/.test(h)), kurz(a.hin));
    await stell(p, {partner: 'mittelbar'});
    [, a] = await lies(p);
    ok('ehegattenfoerderung', a.zeilen['Ehegattenförderung'] === '175 €' && a.zeilen.Grundzulage === '390 €' && a.zeilen['Kinderzulage für 2 Kinder'] === '600 €' && a.zeilen['Ihr zahlt ein'] === '1.320 €', kurz(a.zeilen));
    ok('summe_stimmt', nah(zahl(a.zahl), 390 + 175 + 600 + zahl(a.zeilen['Steuervorteil extra']), 1), kurz(a));
    await stell(p, {partner: 'selbst'});
    [, a] = await lies(p);
    ok('partner_selbst_voll', a.zeilen['Grundzulage Partner'] === '540 €' && a.zeilen['Ihr zahlt ein'] === '3.000 €' && !('Ehegattenförderung' in a.zeilen), kurz(a.zeilen));
    const erw = R.foerderung({eigen: 1200, kinder: 2, zve: 45000, paar: true, partner: {art: 'selbst', eigen: 1800}});
    ok('partner_selbst_summe', a.zahl === eur(erw.summe), kurz([a.zahl, erw]));
    await stell(p, {zve: 90000});
    [, a] = await lies(p);
    ok('einkommen_zusammen', a.zahl === eur(R.foerderung({eigen: 1200, kinder: 2, zve: 90000, paar: true, partner: {art: 'selbst', eigen: 1800}}).summe), a.zahl);
    // Allein: Die Angaben zum Partner zählen nicht mehr mit
    await stell(p, {familie: 'allein', kinder: 0, eigen: 150, zve: 45000, alter: 24});
    [, a] = await lies(p);
    ok('allein_wieder_wie_vorher', a.zahl === '772 €' && !await p.evaluate(() => document.getElementById('avpartner').offsetParent), a.zahl);
    ok('bonus_unter_25', /200 €/.test(a.zeilen['Einmal: Bonus unter 25'] || ''), kurz(a.zeilen));
    await stell(p, {alter: 25});
    [, a] = await lies(p);
    ok('kein_bonus_ab_25', !Object.keys(a.zeilen).some(k => /Bonus/.test(k)), kurz(a.zeilen));
    // Kindergeld bis 25: erst mit dem Schalter gibt es ältere Kinder zur Auswahl
    await stell(p, {kinder: 1});
    const alt = await p.evaluate(() => [...document.querySelectorAll('#avka-0 option')].map(o => o.value));
    await stell(p, {kg25: true, alterKinder: [20]});
    [, a] = await lies(p);
    const neu = await p.evaluate(() => [...document.querySelectorAll('#avka-0 option')].map(o => o.value));
    ok('kinder_bis_25', alt.at(-1) === '17' && neu.at(-1) === '24' && a.zeilen['Kinderzulage für 1 Kind'] === '300 €', kurz([alt.length, neu.length, a.zeilen]));
    await stell(p, {kg25: false});
    ok('kind_wieder_bis_17', await p.evaluate(() => document.getElementById('avka-0').value) === '17', '');
    // leeres Einkommen heißt: kein Steuervorteil
    await stell(p, {zve: ''});
    [, a] = await lies(p);
    ok('ohne_einkommen', a.zeilen['Steuervorteil extra'] === '0 €' && a.zahl === '840 €', kurz(a));
    await s.zu('foerderung');
  },

  /* ---------- Schritt 2: Was wird daraus? ---------- */
  async vermoegen() {
    const s = await auf(), p = s.page;
    let [, , b] = await lies(p);
    const x = spar('frei', ETF);
    ok('vermoegen_voreinstellung', /^Mit 67 hast du/.test(b.kopf) && b.zahl === eur(rund(x.wert)) && b.zeilen['Selbst eingezahlt'] === '57.600 €' && b.zeilen.Zulagen === eur(32 * 540), kurz([b, x.wert]));
    ok('teile_ergeben_das_ganze', zahl(b.zeilen['Selbst eingezahlt']) + zahl(b.zeilen.Zulagen) + zahl(b.zeilen['Ertrag nach Kosten']) === zahl(b.zahl), kurz(b.zeilen));
    ok('kosten_in_euro', b.zeilen['Kosten bis zur Rente'] === eur(rund(spar('frei', 0).wert - x.wert)), kurz([b.zeilen, spar('frei', 0).wert - x.wert]));
    ok('steuer_aufs_konto', b.hin.some(h => h.includes(eur(rund(x.steuer))) && /Konto/.test(h)), kurz([b.hin, x.steuer]));
    await stell(p, {anlegen: true});
    [, , b] = await lies(p);
    ok('steuer_mit_angelegt', b.zahl === eur(rund(spar('frei', ETF, {anlegen: true}).wert)) && b.zeilen['Steuervorteil, angelegt'] === eur(rund(x.steuer)) && !b.hin.some(h => /Konto/.test(h)), kurz(b));
    ok('teile_mit_steuer', zahl(b.zeilen['Selbst eingezahlt']) + zahl(b.zeilen.Zulagen) + zahl(b.zeilen['Steuervorteil, angelegt']) + zahl(b.zeilen['Ertrag nach Kosten']) === zahl(b.zahl), kurz(b.zeilen));
    await stell(p, {anlegen: false});
    // jede Art bringt ihre üblichen Kosten mit
    for (const k of ['standard', 'vers', 'g80', 'g100']) {
      await stell(p, {art: k});
      [, , b] = await lies(p);
      const y = spar(k, KOSTEN[k]), regler = await p.evaluate(() => [document.getElementById('avkosten').value, document.getElementById('avkosten-w').textContent.replace(/\u00a0/g, ' ')]);
      ok('art_' + k, b.zahl === eur(rund(y.wert)) && +regler[0] === KOSTEN[k] && regler[1] === nf(KOSTEN[k], 2) + ' %', kurz([b.zahl, y.wert, regler]));
      ok('gegen_freies_depot_' + k, b.hin.some(h => h.includes(eur(rund(x.wert))) && h.includes(eur(rund(x.wert) - rund(y.wert)))), kurz([b.hin, x.wert - y.wert]));
      if (k[0] === 'g') ok('garantiert_' + k, b.zeilen.Garantiert === eur(rund(y.garantiert)) && nah(y.garantiert, (57600 + 32 * 540) * (k === 'g80' ? .8 : 1), 1), kurz([b.zeilen, y.garantiert]));
      else ok('nichts_garantiert_' + k, !('Garantiert' in b.zeilen), kurz(b.zeilen));
    }
    await stell(p, {art: 'frei', kosten: 1.2, rendite: 4.5, rente: 70, alter: 50});
    [, , b] = await lies(p);
    ok('eigene_werte', /^Mit 70 hast du/.test(b.kopf) && b.zahl === eur(rund(spar('frei', 1.2, {rendite: 4.5, rente: 70, alter: 50}).wert)), kurz(b));
    await stell(p, {rendite: 0});
    [, , b] = await lies(p);
    ok('ohne_rendite_kein_plus', zahl(b.zeilen['Ertrag nach Kosten']) < 0 && !SCHLIMM.test(JSON.stringify(b)), kurz(b));
    // Kinder werden älter: Die Zulage gibt es nur, solange es Kindergeld gibt
    await stell(p, {rendite: 6, kosten: ETF, rente: 67, alter: 35, kinder: 1, alterKinder: [16]});
    [, , b] = await lies(p);
    ok('kinderzulage_endet', b.zeilen.Zulagen === eur(32 * 540 + 2 * 300), kurz(b.zeilen));
    await s.zu('vermoegen');
  },

  /* ---------- Schritt 3: Was bekommst du im Monat? ---------- */
  async rente() {
    const s = await auf(), p = s.page, x = spar('frei', ETF);
    const o = {rente: 67, form: 'plan', bis: 85, rendite: 3, faktor: 25, einmal: 0, satz: 20, jahre: 32};
    let [, , , c] = await lies(p);
    const z = R.rente(x, o);
    ok('plan', /nach Steuern/.test(c.kopf) && c.zahl === eur(z.monatNetto) && c.unter.includes(eur(z.monat) + ' vor Steuern') && c.unter.includes(eur(z.monatNetto / 1.02 ** 32)) && /heutiger Kaufkraft/.test(c.unter), kurz([c, z]));
    ok('plan_laeuft_bis_85', /85/.test(c.zeilen['Läuft bis'] || ''), kurz(c.zeilen));
    // normales Depot: gleiche Einzahlung, Abgeltungsteuer mit Kirchensteuer 9 % und 1.000 € Freibetrag wie im Steuerrechner der Seite
    const dep = R.depotRente(R.depot({...START}), {...o, abgelt: 100 * 1.145 / 4.09, frei: 1000});
    ok('gegen_normales_depot', c.vgl.length === 2 && c.vgl[0][1] === eur(z.monatNetto) && /Depot ohne Förderung/.test(c.vgl[1][0]) && c.vgl[1][1] === eur(dep.monatNetto), kurz([c.vgl, dep]));
    await stell(p, {bis: 95, qr: 2, satz: 30, einmal: 30});
    [, , , c] = await lies(p);
    const z2 = R.rente(x, {...o, bis: 95, rendite: 2, satz: 30, einmal: 30});
    ok('plan_andere_werte', c.zahl === eur(z2.monatNetto) && c.zeilen['Auf einmal zum Start'].includes(eur(rund(z2.einmal))) && c.zeilen['Auf einmal zum Start'].includes(eur(rund(z2.einmalNetto))), kurz([c, z2]));
    await stell(p, {form: 'leib', einmal: 0, satz: 20});
    [, , , c] = await lies(p);
    const z3 = R.rente(x, {...o, form: 'leib'});
    ok('leibrente', c.zahl === eur(z3.monatNetto) && c.unter.includes(eur(x.wert / 10000 * 25) + ' vor Steuern'), kurz([c, z3]));
    ok('leibrente_geld_zurueck', /33/.test(c.zeilen['Dein Geld ist zurück nach'] || '') && /100/.test(c.zeilen['Dein Geld ist zurück nach'] || '') && /lebenslang/i.test(c.zeilen['Läuft bis'] || ''), kurz(c.zeilen));
    const sicht = () => p.evaluate(() => ['avbis', 'avqr', 'avfaktor'].map(i => !!document.getElementById(i).offsetParent));
    const leib = await sicht();
    await stell(p, {form: 'plan'});
    const plan = await sicht();
    ok('nur_passende_regler', kurz(leib) === '[false,false,true]' && kurz(plan) === '[true,true,false]', kurz([leib, plan]));
    await stell(p, {form: 'leib', faktor: 32});
    [, , , c] = await lies(p);
    ok('rentenfaktor', c.unter.includes(eur(x.wert / 10000 * 32) + ' vor Steuern'), c.unter);
    // Kirchensteuer aus: Das normale Depot zahlt weniger Steuern
    await stell(p, {form: 'plan', bis: 85, qr: 3});
    await p.evaluate(() => window.anlageSteuer.setzen({kirche: false}));
    await p.waitForTimeout(250);
    [, , , c] = await lies(p);
    ok('kirchensteuer_wirkt', c.vgl[1][1] === eur(R.depotRente(R.depot({...START}), {...o, abgelt: 26.375, frei: 1000}).monatNetto), kurz(c.vgl));
    await s.zu('rente');
  },

  /* ---------- Garantie und Versicherung ---------- */
  async varianten() {
    const s = await auf(), p = s.page;
    const V = () => p.evaluate(() => ({zeilen: [...document.querySelectorAll('#avv > li')].map(li => ({art: li.dataset.art, text: li.textContent.replace(/[\u00a0\s]+/g, ' '), wert: li.querySelector('.avvw b').textContent.replace(/\u00a0/g, ' '), breit: parseFloat(li.querySelector('.avvb i').style.width)})), satz: document.getElementById('avvsatz').textContent.replace(/[\u00a0\s]+/g, ' ')}));
    let v = await V();
    const erw = r => Object.fromEntries(Object.keys(KOSTEN).map(k => [k, spar(k, KOSTEN[k], {rendite: r})]));
    const passt = (v, E) => v.zeilen.length === 5 && v.zeilen.every(z => z.wert === eur(rund(E[z.art].wert)));
    ok('fuenf_arten', passt(v, erw(6)), kurz([v, Object.entries(erw(6)).map(([k, x]) => [k, x.wert])]));
    ok('kosten_stehen_dabei', v.zeilen.every(z => z.text.includes(nf(KOSTEN[z.art], 2) + ' %')), kurz(v.zeilen));
    ok('garantie_steht_dabei', v.zeilen.filter(z => /garantiert [\d.]+ €/.test(z.text)).map(z => z.art).join() === 'g80,g100', kurz(v.zeilen));
    ok('balken_passen', v.zeilen.every(z => nah(z.breit, erw(6)[z.art].wert / Math.max(...Object.values(erw(6)).map(x => x.wert)) * 100, 1)), kurz(v.zeilen.map(z => z.breit)));
    const E6 = erw(6);
    ok('satz_garantie_kostet', v.satz.includes(eur(rund(E6.frei.wert) - rund(E6.g100.wert))), v.satz);
    for (const [k, r] of [['3', 3], ['0', 0], ['m3', -3]]) {
      await stell(p, {szenario: k});
      v = await V();
      ok('szenario_' + k, passt(v, erw(r)), kurz(v));
    }
    ok('satz_nennt_versicherung', v.satz.includes(eur(rund(erw(-3).frei.wert) - rund(erw(-3).vers.wert))), v.satz);
    ok('garantie_lohnt_bei_verlust', /lohnt|gelohnt/.test(v.satz) && erw(-3).g100.wert > erw(-3).frei.wert, v.satz);
    // folgt dem Rechner oben
    await stell(p, {szenario: 'eigen', rendite: 8, eigen: 100});
    v = await V();
    ok('folgt_dem_rechner', v.zeilen.every(z => z.wert === eur(rund(spar(z.art, KOSTEN[z.art], {rendite: 8, eigen: 100}).wert))), kurz(v));
    await s.zu('varianten');
  },

  /* ---------- Angebote ---------- */
  async angebote() {
    const s = await auf(), p = s.page;
    const anbieter = new Set(ALLE.map(a => a.anbieter)).size, kopf = await p.evaluate(() => document.getElementById('avstand').textContent.replace(/\u00a0/g, ' '));
    ok('stand_im_kopf', kopf.startsWith(`${ALLE.length} Angebote von ${anbieter} Anbietern`) && /28\. Dezember 2026/.test(kopf), kopf);
    const nur = await zeilen(p);
    await alleZeigen(p);
    let z = await zeilen(p);
    ok('erst_zwoelf_dann_alle', nur.length === 12 && z.length === ALLE.length && new Set(z.map(x => x.id)).size === ALLE.length, kurz([nur.length, z.length]));
    const K = z.map(x => kost(A[x.id])), da = K.filter(k => k !== null);
    ok('guenstigste_zuerst', da.every((k, i) => !i || k >= da[i - 1] - 1e-9) && K.slice(da.length).every(k => k === null), kurz(K));
    ok('zeile_kosten', z.every(x => kost(A[x.id]) === null ? /offen/.test(x.werte['Kosten im Jahr'] || '') : (x.werte['Kosten im Jahr'] || x.werte['Kosten mit Welt-ETF'] || '').includes(nf(kost(A[x.id]), 2) + ' %')), kurz(z.slice(0, 4)));
    ok('zeile_versicherung', z.every(x => x.werte.Versicherung === (A[x.id].vers ? 'Ja' : 'Nein')), kurz(z.find(x => x.werte.Versicherung !== (A[x.id].vers ? 'Ja' : 'Nein'))));
    const frisst = a => rund(spar(artVon(a), 0).wert - R.sparen({...START, art: kern(artVon(a)), kosten: kost(a), fix: a.fix || 0}).wert);
    const falsch = z.filter(x => kost(A[x.id]) !== null && x.werte['Kosten bis zur Rente'] !== eur(frisst(A[x.id])));
    ok('zeile_kosten_bis_zur_rente', !falsch.length, kurz(falsch.slice(0, 3).map(x => [x, frisst(A[x.id])])));
    ok('name_logo_art', z.every(x => x.logo && x.name === A[x.id].anbieter && x.sub.startsWith(A[x.id].name)), kurz(z.find(x => !(x.logo && x.name === A[x.id].anbieter && x.sub.startsWith(A[x.id].name)))));
    // Was die Versicherung kostet: Mittel der Standarddepots mit und ohne
    const med = v => { const L = ALLE.filter(a => a.art === 'standard' && !!a.vers === v && kost(a) !== null).map(kost).sort((a, b) => a - b), m = L.length >> 1; return L.length % 2 ? L[m] : (L[m - 1] + L[m]) / 2; };
    const mitte = await p.evaluate(() => document.getElementById('avmittel').textContent.replace(/[\u00a0\s]+/g, ' '));
    const dv = v => rund(spar('standard', 0).wert - spar('standard', med(v)).wert);
    ok('versicherung_im_mittel', mitte.includes(nf(med(false), 2) + ' %') && mitte.includes(nf(med(true), 2) + ' %') && mitte.includes(eur(dv(false))) && mitte.includes(eur(dv(true))) && mitte.includes(eur(dv(true) - dv(false))), kurz([mitte, med(false), med(true), dv(false), dv(true)]));
    ok('was_von_der_rendite_bleibt', mitte.includes(`Von 6 % Rendite im Jahr bleiben ${nf(6 - med(true), 2)} % statt ${nf(6 - med(false), 2)} %.`), mitte);
    // Filter
    const pruefe = async (name, erw) => { await alleZeigen(p); const L = (await zeilen(p)).map(x => x.id), E = ALLE.filter(erw).map(a => a.id); ok(name, L.length === E.length && E.every(i => L.includes(i)) && L.length > 0, kurz([L, E])); };
    await filter(p, 'avz-garantie'); await pruefe('filter_garantie', a => a.art === 'garantie');
    await filter(p, 'avz-standard'); await pruefe('filter_standard', a => a.art === 'standard');
    await filter(p, 'avx-mit'); await pruefe('filter_standard_mit_versicherung', a => a.art === 'standard' && a.vers);
    const n = await p.evaluate(() => document.getElementById('avcount').textContent.replace(/\u00a0/g, ' '));
    ok('zaehler', n.startsWith(`${ALLE.filter(a => a.art === 'standard' && a.vers).length} von ${ALLE.length} Angeboten`), n);
    await filter(p, 'avx-ohne'); await pruefe('filter_ohne_versicherung', a => a.art === 'standard' && !a.vers);
    await filter(p, 'avz-alle'); await filter(p, 'avx-egal');
    await filter(p, 'avanb', 'Union Investment'); await pruefe('filter_anbieter', a => a.anbieter === 'Union Investment');
    await filter(p, 'avanb', '');
    for (const [id, f] of [['avc-ort', 'filiale'], ['avc-rente', 'rente'], ['avc-haus', 'eigenheim'], ['avc-riester', 'riester']]) { await filter(p, id, true); await pruefe('filter_' + f, a => a[f] === true); await filter(p, id, false); }
    await filter(p, 'avz-gemanagt'); await filter(p, 'avx-mit');
    const leer = await p.evaluate(() => document.getElementById('avl').textContent.trim());
    ok('nichts_gefunden', /Kein Angebot/.test(leer) && await p.evaluate(() => !!document.querySelector('#avl button[data-reset]')), leer);
    await p.evaluate(() => document.querySelector('#avl button[data-reset]').click()); await p.waitForTimeout(150);
    ok('zuruecksetzen', (await zeilen(p)).length === 12, '');
    await filter(p, 'avsort', 'name'); await alleZeigen(p);
    z = await zeilen(p);
    ok('nach_anbieter', z.every((x, i) => !i || A[z[i - 1].id].anbieter.localeCompare(A[x.id].anbieter, 'de') <= 0), kurz(z.slice(0, 5).map(x => x.sub)));
    // Einzelheiten
    let d = await details(p, 's48');
    ok('details_versicherung', d.offen && /Allianz Lebensversicherungs-AG/.test(d.werte.Versicherung) && /1,75 %/.test(d.text) && d.werte['Kosten auf Dauer'].startsWith('0,46 %') && d.rechne && d.vgl, kurz(d));
    const mehr = frisst(A.s48) - rund(spar('standard', 0).wert - spar('standard', med(false)).wert);
    ok('details_mehrkosten', (d.werte['Mehr als im Mittel ohne Versicherung'] || '') === eur(mehr), kurz([d.werte, mehr]));
    ok('details_quelle', d.links.some(l => /etf-foerderrente\.de/.test(l[1]) && l[2] === 'noopener' && l[3] === '_blank') && d.links.some(l => l[1] === A.s48.url), kurz(d.links));
    d = await details(p, 's7');
    ok('details_erstattung', /^0,00 %|^0 %/.test(d.werte.Zurzeit) && /ohne festes Enddatum/.test(d.werte.Zurzeit), kurz(d.werte));
    ok('details_fonds', d.werte.Aktien.includes('FTSE All-World') && /Bond/.test(d.werte.Anleihen), kurz(d.werte));
    ok('details_eigenes_depot', /Nein/.test(d.werte.Versicherung) && /Depot/.test(d.werte.Versicherung), kurz(d.werte));
    d = await details(p, 'x-union-garantie');
    ok('details_garantie', /100 %/.test(d.werte.Garantie) && d.werte['Kosten auf Dauer'].startsWith('1,50 %'), kurz(d.werte));
    d = await details(p, 'x-ergo-80');
    ok('details_kosten_offen', /noch nicht veröffentlicht/.test(d.werte['Kosten auf Dauer']) && !SCHLIMM.test(d.text), kurz(d));
    d = await details(p, 's43');
    ok('details_standard_obergrenze', /höchstens 1 %/.test(d.werte['Kosten auf Dauer']), kurz(d.werte));
    d = await details(p, 'f6');
    ok('details_feste_gebuehr', /59,88 €/.test(d.werte['Feste Gebühr'] || '') && /2\.000 ETFs/.test(d.text), kurz(d.werte));
    // jedes Angebot aufklappen: keine Programmreste
    const alles = await p.evaluate(() => { for (const b of document.querySelectorAll('#avl .bsk[aria-expanded=false]')) b.click(); return document.getElementById('avl').innerText; });
    ok('alle_details_sauber', !SCHLIMM.test(alles) && !/ {2}|\.\./.test(alles.replace(/[\n\t]+ */g, '\n').replace(/\u00a0/g, '_')), (SCHLIMM.exec(alles) || / {2}|\.\./.exec(alles) || [''])[0]);
    const k = await kaputt(p, '#avl');
    ok('logos_laden', !k.length, kurz(k));
    // Mit diesem Angebot rechnen
    await p.evaluate(() => document.querySelector('#avl button[data-rechne="s48"]').click()); await p.waitForTimeout(500);
    const [, , b] = await lies(p), st = await p.evaluate(() => [document.querySelector('input[name=avart]:checked').value, document.getElementById('avkosten').value, document.getElementById('avgew').textContent.replace(/\u00a0/g, ' ')]);
    ok('mit_angebot_rechnen', st[0] === 'standard' && +st[1] === 0.46 && /Allianz/.test(st[2]) && b.zahl === eur(rund(spar('standard', 0.46).wert)), kurz([st, b.zahl]));
    await stell(p, {kosten: 0.5});
    ok('eigene_kosten_loesen_angebot', await p.evaluate(() => document.getElementById('avgew').hidden), '');
    await s.zu('angebote');
  },

  /* ---------- Fonds ---------- */
  async fonds() {
    const s = await auf({hash: '#altersvorsorge-fonds'}), p = s.page;
    const L = () => p.evaluate(() => ({zeilen: [...document.querySelectorAll('#avfl > li')].map(li => ({isin: (li.querySelector('a')?.getAttribute('href') || '').replace('#fonds-', '').toUpperCase(), text: li.innerText.replace(/[\u00a0\s]+/g, ' ')})), knopf: document.getElementById('avfalle').textContent.replace(/\u00a0/g, ' '), oben: Math.round(document.getElementById('av-fonds').getBoundingClientRect().top)}));
    let l = await L();
    ok('sprung_zu_den_fonds', Math.abs(l.oben) < 140, l.oben);
    const guenstig = (a, b) => a.ter - b.ter;
    const passt = (l, erw) => l.zeilen.length === Math.min(8, erw.length) && l.zeilen.every(z => erw.some(f => f.isin === z.isin)) && l.zeilen.every((z, i) => !i || F[z.isin].ter >= F[l.zeilen[i - 1].isin].ter);
    const BREIT = /^(MSCI World|MSCI ACWI|MSCI ACWI IMI|FTSE All-World|FTSE Developed( Net Tax NR USD)?)$/;
    const darf = FONDS.filter(f => f.avd === true);
    ok('welt_etfs', passt(l, darf.filter(f => f.typ === 'ETF' && f.klasse === 'aktien' && BREIT.test(f.index || '')).sort(guenstig)), kurz(l));
    for (const [k, f] of [['aktiv', f => f.typ !== 'ETF' && f.klasse === 'aktien'], ['misch', f => f.klasse === 'misch'], ['sicher', f => ['anleihen', 'geldmarkt'].includes(f.klasse) && f.sri <= 2]]) {
      await filter(p, 'avfa-' + k);
      l = await L();
      ok('fonds_' + k, l.zeilen.length === 8 && passt(l, darf.filter(f)), kurz(l));
    }
    const IN = new Set(ALLE.flatMap(a => [a.aktien?.isin, a.anleihen?.isin]).filter(Boolean));
    await filter(p, 'avfa-std');
    l = await L();
    ok('fonds_standarddepots', l.zeilen.length > 0 && l.zeilen.every(z => IN.has(z.isin)) && l.zeilen.every(z => /im Standarddepot von/.test(z.text)), kurz(l));
    await filter(p, 'avfa-aktiv');
    await filter(p, 'avfkvg', 'Union Investment');
    l = await L();
    ok('fonds_union', l.zeilen.length > 2 && l.zeilen.every(z => F[z.isin].kvg === 'Union Investment'), kurz(l));
    ok('knopf_alle_erlaubten', l.knopf.includes(nf(darf.length)), l.knopf);
    // Alle erlaubten Fonds: die große Liste mit dem passenden Filter
    await p.evaluate(() => document.getElementById('avfalle').click()); await p.waitForTimeout(900);
    const g = await p.evaluate(() => ({hash: location.hash, an: document.getElementById('favd').checked, zahl: document.getElementById('fcount').textContent.replace(/\u00a0/g, ' ')}));
    ok('grosse_liste_gefiltert', g.hash === '#fonds' && g.an && g.zahl.startsWith(`${nf(darf.length)} von ${nf(FONDS.length)} Fonds`), kurz(g));
    await p.evaluate(() => document.getElementById('favd').click()); await p.waitForTimeout(300);
    ok('filter_wieder_aus', await p.evaluate(() => document.getElementById('fcount').textContent.replace(/\u00a0/g, ' ')).then(t => t.startsWith(`${nf(FONDS.length)} Fonds`)), '');
    await s.zu('fonds');
  },

  /* ---------- Dein Angebot: genau ein Vorschlag ---------- */
  async finder() {
    const s = await auf(), p = s.page;
    const erg = () => p.evaluate(() => { const e = document.getElementById('avferg'), g = s => s.replace(/[\u00a0\s]+/g, ' ').trim(); return {ids: [...e.querySelectorAll('[data-angebot]')].map(x => x.dataset.angebot), text: g(e.innerText), warum: [...e.querySelectorAll('.avfw li')].map(x => g(x.textContent))}; });
    const frag = async o => { for (const [k, v] of Object.entries(o)) await filter(p, k === 'haus' ? 'avqh' : 'avq' + k + (typeof v === 'boolean' ? '' : '-' + v), v); await p.waitForTimeout(120); return erg(); };
    // unabhängig nachgerechnet: günstigstes Angebot mit bekannten Kosten und bekanntem Start, das zu allen Antworten passt
    const beste = f => ALLE.filter(a => kost(a) !== null && a.start && f(a)).sort((a, b) => kost(a) - kost(b))[0];
    let e = await erg();
    ok('ohne_antworten_noch_kein_vorschlag', !e.ids.length && /antwort/i.test(e.text), kurz(e));
    e = await frag({g: '0', w: 'standard', o: 'online', z: 'egal'});
    ok('fertig_online', e.ids.length === 1 && kost(A[e.ids[0]]) === kost(beste(a => a.art === 'standard' && !a.filiale)) && A[e.ids[0]].start && e.warum.length >= 3, kurz(e));
    ok('nennt_kosten_und_euro', e.text.includes(nf(kost(A[e.ids[0]]), 2) + ' %') && /[\d.]+ €/.test(e.text), e.text);
    e = await frag({w: 'frei'});
    ok('selbst_waehlen', e.ids.length === 1 && A[e.ids[0]].art === 'frei' && kost(A[e.ids[0]]) === kost(beste(a => a.art === 'frei' && !a.filiale)), kurz(e));
    e = await frag({w: 'standard', o: 'ort'});
    ok('vor_ort', e.ids.length === 1 && A[e.ids[0]].filiale && A[e.ids[0]].art === 'standard' && kost(A[e.ids[0]]) === kost(beste(a => a.art === 'standard' && a.filiale)), kurz(e));
    e = await frag({haus: 'vb'});
    ok('volksbank', e.ids[0] === 's21' && /UniVorsorge Basis/.test(e.text), kurz(e));
    e = await frag({haus: 'spk'});
    ok('sparkasse', e.ids[0] === 's22', kurz(e));
    e = await frag({haus: 'vb', g: '100'});
    ok('volksbank_garantie', e.ids[0] === 'x-union-garantie', kurz(e));
    ok('garantie_braucht_keine_fondsfrage', !await p.evaluate(() => document.getElementById('avqwbox').offsetParent), '');
    e = await frag({haus: 'vb', g: '80'});
    ok('volksbank_garantie_80', e.ids[0] === 'x-rv-garantie', kurz(e));
    e = await frag({g: '0', o: 'online', w: 'standard', z: 'leib'});
    ok('lebenslang_online', e.ids.length === 1 && A[e.ids[0]].rente === true && kost(A[e.ids[0]]) === kost(beste(a => a.art === 'standard' && !a.filiale && a.rente)), kurz(e));
    e = await frag({z: 'egal', riester: true, eigenheim: true});
    ok('riester_und_eigenheim', e.ids.length === 1 && A[e.ids[0]].riester && A[e.ids[0]].eigenheim, kurz(e));
    // nichts passt ganz: trotzdem genau einer, mit dem Grund dazu
    e = await frag({g: '100', o: 'online', riester: false, eigenheim: false});
    ok('nichts_passt_ganz', e.ids.length === 1 && /passt nicht|gibt es (dafür )?noch/.test(e.text), kurz(e));
    ok('texte_sauber', !SCHLIMM.test(e.text), e.text);
    // Knopf: damit rechnen
    e = await frag({g: '0', o: 'online'});
    await p.evaluate(() => document.querySelector('#avferg button[data-rechne]').click()); await p.waitForTimeout(500);
    ok('vorschlag_rechnen', await p.evaluate(() => +document.getElementById('avkosten').value) === kost(A[e.ids[0]]), kurz(e.ids));
    await s.zu('finder');
  },

  /* ---------- Wissen, Quellen, Texte ---------- */
  async wissen() {
    const s = await auf(), p = s.page;
    const w = await p.evaluate(() => [...document.querySelectorAll('#av-wissen details')].map(d => { d.open = true; return {titel: d.querySelector('summary').innerText.trim(), text: d.innerText, links: [...d.querySelectorAll('a[href^=http]')].map(a => [a.href, a.rel, a.target])}; }));
    ok('themen', w.length >= 9 && ['Riester', 'Zuhause', 'früher', 'Steuern', 'Kranken', 'Todesfall', 'wechseln', 'Kinder', 'rechnen'].every(t => w.some(x => x.titel.includes(t))), kurz(w.map(x => x.titel)));
    ok('jedes_thema_mit_quelle', w.every(x => x.links.length && x.links.every(l => /^https:/.test(l[0]) && l[1] === 'noopener' && l[2] === '_blank')), kurz(w.filter(x => !x.links.length).map(x => x.titel)));
    const t = await p.evaluate(() => document.getElementById('v-vorsorge').innerText);
    ok('erklaerung', ['540', '300', '1.800', '65', '85', '30 %'].every(x => t.includes(x) || t.includes(x.replace(' ', '\u00a0'))), '');
    ok('text_sauber', !SCHLIMM.test(t), (SCHLIMM.exec(t) || [''])[0]);
    ok('keine_werbung', !/Testsieger|Top-Angebot|beste Wahl|garantiert mehr/i.test(t), '');
    const fuss = await p.evaluate(() => [...document.querySelectorAll('.foot [data-fuer]')].filter(e => e.offsetParent).map(e => e.innerText).join('\n'));
    ok('fusszeile', /So wird gerechnet/.test(fuss) && /keine Anlageberatung/.test(fuss) && /Quellen/.test(fuss), fuss.slice(0, 300));
    await s.zu('wissen');
  },

  /* ---------- Alle Wege dorthin ---------- */
  async wege() {
    const s = await seite({hash: '#start', warte: 1500}, RUHIG), p = s.page;
    const wo = () => p.evaluate(() => ({view: document.body.dataset.view, nav: document.querySelector('.sbnav [aria-current=page]')?.textContent.trim(), y: Math.round(scrollY), an: document.activeElement?.tagName}));
    await p.evaluate(() => document.querySelector('.sbnav a[href="#altersvorsorge"]').click()); await p.waitForTimeout(900);
    let w = await wo();
    ok('seitenleiste', w.view === 'vorsorge' && w.nav === 'Altersvorsorge' && w.y === 0 && w.an === 'H1', kurz(w));
    for (const h of ['altersvorsorgedepot', 'av-depot', 'avdepot', 'vorsorge', 'Altersvorsorge']) { await geh(p, '#start', 300); await geh(p, '#' + h, 400); w = await wo(); ok('adresse_' + h, w.view === 'vorsorge', kurz(w)); }
    const oben = id => p.evaluate(id => Math.round(document.getElementById(id).getBoundingClientRect().top), id);
    for (const t of ['rechner', 'varianten', 'angebote', 'fonds', 'finder', 'wissen']) {
      await geh(p, '#start', 300); await geh(p, '#altersvorsorge-' + t, 900);
      const y = await oben('av-' + t), ende = await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4);
      ok('teil_' + t, (y > -30 && y < 140) || ende, String(y));
    }
    // Sprungleiste im Bereich: bleibt im Bereich und landet am Teil
    await geh(p, '#altersvorsorge', 700);
    await p.evaluate(() => { scrollTo({top: 0, behavior: 'instant'}); document.querySelector('.avsprung a[href="#altersvorsorge-angebote"]').click(); }); await p.waitForTimeout(1200);
    const y = await oben('av-angebote');
    ok('sprungleiste', y > -30 && y < 140, String(y));
    // noch einmal derselbe Link, nachdem man weggescrollt hat
    await p.evaluate(() => { scrollTo({top: 0, behavior: 'instant'}); document.querySelector('.avsprung a[href="#altersvorsorge-angebote"]').click(); }); await p.waitForTimeout(1200);
    const y2 = await oben('av-angebote');
    ok('sprungleiste_zweimal', y2 > -30 && y2 < 140, String(y2));
    await geh(p, '#gibtsnicht', 400);
    ok('unbekannt_zur_startseite', (await wo()).view === 'start', '');
    await geh(p, '#altersvorsorge-quatsch', 400);
    ok('unbekannter_teil_zur_startseite', (await wo()).view === 'start', '');
    await s.zu('wege');
  },

  /* ---------- Startseite: Kachel, Bild, Weg vom Finder ---------- */
  async kachel() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const k = await p.evaluate(() => { const g = x => (x?.textContent || '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), t = document.querySelector('.tiles .t-av'); return t && {name: g(t.querySelector('h3')), gross: g(t.querySelector('.tbig')), klein: g(t.querySelector('.tlive')), href: t.querySelector('a.tcl').getAttribute('href'), bild: !!t.querySelector(':scope > svg.bild'), n: document.querySelectorAll('.tiles > li').length}; });
    ok('kachel', !!k && k.name === 'Altersvorsorge' && k.gross === 'bis 540 €' && k.klein === 'Zulage im Jahr' && k.href === '#altersvorsorge' && k.bild && k.n === 12, kurz(k));
    ok('kachel_zulage_stimmt', R.grundzulage(R.REGEL.max) === 540, String(R.grundzulage(R.REGEL.max)));
    const meta = await p.evaluate(() => document.querySelector('meta[name="claude:search"]')?.content || '');
    ok('beschreibung', /Altersvorsorgedepot/.test(meta) && meta.length < 600, String(meta.length));
    // Der Finder empfiehlt weiter genau eine Anlage. Beim Ziel Altersvorsorge steht der Weg zum geförderten Depot dabei, sonst nicht
    const stelle = (ziel, dauer, risiko, o) => p.evaluate(async ([ziel, dauer, risiko, o]) => {
      for (const [n, v] of [['fziel', ziel], ['fdauer', dauer], ['frisiko', risiko]]) document.querySelector(`input[name="${n}"][value="${v}"]`).click();
      for (const [id, v] of [['fbetrag', o.betrag || ''], ['frate', o.rate || '']]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }
      await new Promise(r => setTimeout(r, 250));
      const g = x => (x?.textContent || '').replace(/[\u00a0\s]+/g, ' ').trim(), el = document.getElementById('fierg'), a = el.querySelector('a[href^="#altersvorsorge"]');
      return {titel: g(el.querySelector('.fib h4')), zeilen: el.querySelectorAll('.fib .fip > li').length, a: a && [g(a), a.getAttribute('href')], satz: g(a?.closest('p')), text: g(el)};
    }, [ziel, dauer, risiko, o]);
    const r = await stelle('rente', '5', '4', {rate: '150'});
    ok('finder_rente', r.zeilen === 1 && !!r.a && /Altersvorsorgedepot/.test(r.satz) && /540 €/.test(r.satz) && /bis 65/.test(r.satz) && !SCHLIMM.test(r.text), kurz(r));
    const ein = await stelle('rente', '5', '4', {betrag: '10000'});
    ok('finder_rente_einmal', ein.zeilen === 1 && !!ein.a, kurz(ein));
    for (const z of ['aufbau', 'notgroschen', 'wohnen', 'anschaffung', 'ertrag']) { const x = await stelle(z, '5', '4', {rate: '150'}); ok('finder_ohne_' + z, !x.a && x.zeilen === 1, kurz(x)); }
    await stelle('rente', '5', '4', {rate: '150'});
    await p.evaluate(() => document.querySelector('#fierg a[href^="#altersvorsorge"]').click()); await p.waitForTimeout(900);
    ok('finder_weg', await p.evaluate(() => document.body.dataset.view) === 'vorsorge', '');
    // Hintergrundbild im Bereich
    const h = await p.evaluate(() => ({sek: document.querySelector('#hg .hg-satz, #hg [data-sek]')?.dataset.sek || '', svg: document.querySelectorAll('#hg svg').length}));
    ok('hintergrund', h.svg >= 5, kurz(h));
    await s.zu('kachel');
  },

  /* ---------- Suche über alle Produkte ---------- */
  async suche() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const f = (...t) => p.evaluate(t => (window.anlage.avSuche?.(t, t.join(' ')) || []).map(x => ({key: x.p?.key || '', name: x.p?.name || '', text: x.html.replace(/<[^>]+>/g, ' ').replace(/[\u00a0\s]+/g, ' ').trim(), logo: /class="logo/.test(x.html), mehr: !!x.mehr})), t);
    const guenstig = L => [...L].sort((a, b) => (kost(a) ?? 99) - (kost(b) ?? 99) || (a.fix || 0) - (b.fix || 0) || a.anbieter.localeCompare(b.anbieter, 'de'));
    const fl = await f('flatex'), soll = guenstig(ALLE.filter(a => a.anbieter === 'flatex'));
    ok('suche_anbieter', fl.length === soll.length && fl[0]?.key === 'av:' + soll[0].id && fl.every(x => x.logo && /^av:/.test(x.key)) && fl[0].text.includes(nf(kost(soll[0]), 2) + ' %') && /Kosten im Jahr/.test(fl[0].text), kurz(fl));
    for (const [t, id] of [[['union', 'garantie'], 'x-union-garantie'], [['univorsorge', 'pro'], 'x-union-pro'], [['allianz', '80'], 'x-allianz-80']]) { const L = await f(...t); ok('suche_' + t.join('_'), L[0]?.key === 'av:' + id, kurz(L)); }
    // Allgemeine Wörter: zuerst der Weg zu Erklärung und Rechner, dann die günstigsten
    for (const t of ['altersvorsorge', 'altersvorsorgedepot', 'riester', 'rente', 'zulage', 'kinderzulage', 'standarddepot']) {
      const L = await f(t);
      ok('suche_' + t, L[0]?.mehr && /Rechner/.test(L[0].text) && L.length === 6 && L.slice(1, 5).every(x => x.logo && /^av:/.test(x.key)) && L[5].mehr && L[5].text.includes(String(ALLE.length)), kurz(L));
    }
    const nix = {};
    for (const t of ['sparbuch', 'bitcoin', 'gold', 'rentenbank', 'rentenfonds']) { const L = await f(t); if (L.length) nix[t] = L; }
    ok('suche_ohne_treffer', !Object.keys(nix).length, kurz(nix));
    // Auf der Startseite: Gruppe zuerst, Enter führt in den Bereich
    await p.click('#gsuche'); await p.keyboard.type('Altersvorsorge'); await p.waitForTimeout(500);
    const g = await p.evaluate(() => [...document.querySelectorAll('#gsliste .gsh')].map(e => e.innerText.trim()));
    ok('suche_startseite', /^Altersvorsorge/i.test(g[0] || ''), kurz(g));
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000);
    ok('suche_oeffnet', await p.evaluate(() => [location.hash, document.body.dataset.view].join()) === '#altersvorsorge,vorsorge', '');
    // Ein Angebot aus der Suche ist aufgeklappt und im Bild, auch wenn ein Filter es verdeckt hat
    await filter(p, 'avz-garantie', true);
    await geh(p, '#start', 500);
    await p.evaluate(() => window.anlage.avSuche(['flatex'], 'flatex')[0].go()); await p.waitForTimeout(1100);
    const z = await p.evaluate(id => { const b = document.querySelector(`#avl .bsk[data-id="${id}"]`), r = b?.getBoundingClientRect(); return [b?.getAttribute('aria-expanded'), document.activeElement === b, !!r && r.top >= 0 && r.top < innerHeight * .5, document.body.dataset.view].join(); }, soll[0].id);
    ok('suche_zeigt_angebot', z === 'true,true,true,vorsorge', z);
    await s.zu('suche');
  },

  /* ---------- Vergleich über alle Anlagearten ---------- */
  async vergleich() {
    const s = await seite({w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const x = await faktenPruefen(p, {av: ALLE.map(a => a.id)});
    ok('fakten_alle', x.av.da === ALLE.length && !x.av.fehler.length && !x.av.laedt && !x.av.fehlt, kurz(x));
    const f = (id, o = {A: 10000, J: 5}) => p.evaluate(([id, o]) => { const x = window.anlage.avVgl(id, o); return x && JSON.parse(JSON.stringify(x)); }, [id, o]);
    const falsch = [];
    for (const a of ALLE) {
      const v = await f(a.id), k = kost(a), t = kurz(v).replace(/\u00a0/g, ' ');
      if (v.ertrag !== null || !/hängt/.test(v.warum)) falsch.push(a.id + ' Ertrag');
      if (k === null ? !/noch|offen/i.test(v.zahl.v) : !v.zahl.v.replace(/\u00a0/g, ' ').includes(nf(k, 2) + ' %')) falsch.push(a.id + ' Zahl ' + v.zahl.v);
      if ((a.vers === true) !== /Versicher(er|ung)/.test(v.fragen.sicher[0]) && a.vers !== undefined) falsch.push(a.id + ' Versicherung ' + v.fragen.sicher[0]);
      if (a.garantie ? !v.fragen.zusage[0].includes(String(a.garantie)) : !/Zulage/.test(v.fragen.zusage[0])) falsch.push(a.id + ' Zusage ' + v.fragen.zusage[0]);
      if (!/65/.test(v.fragen.frei[0]) || !/Rente/.test(v.fragen.steuer[0])) falsch.push(a.id + ' frei/Steuer');
      if (a.plus && !/Welt-ETF/.test(t)) falsch.push(a.id + ' ohne Hinweis auf den ETF');
    }
    ok('fakten_stimmen', !falsch.length, kurz(falsch));
    ok('fakten_unbekannt', await f('gibtsnicht') === null, '');
    // Knopf beim Angebot, Karte im Vergleich, zurück zum Angebot
    await geh(p, '#altersvorsorge', 900); await alleZeigen(p);
    const id = 'x-tr-garantie', d = await details(p, id);
    ok('knopf_beim_angebot', d.vgl, kurz(d));
    await p.evaluate(id => document.querySelector(`#avl button[data-vgl="av:${id}"]`).click(), id); await p.waitForTimeout(200);
    await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('anlageVergleich')); localStorage.setItem('anlageVergleich', JSON.stringify([...L, {key: 'em:phys-gold', name: 'Gold', f: 2}, {key: 'av:gibtsnicht', name: 'Altes Angebot', f: 3}])); location.hash = 'vergleich'; });
    await p.reload(); await p.waitForTimeout(3000);
    const v = await p.evaluate(() => ({k: [...document.querySelectorAll('#vkarten li[data-key]')].map(l => [l.dataset.key, l.innerText.replace(/[\u00a0\s]+/g, ' ')]), b: [...document.querySelectorAll('#vbringt li[data-key]')].map(l => l.dataset.key), t: document.getElementById('v-vergleich').innerText}));
    ok('vergleich_karten', v.k.length === 3 && v.k[0][0] === 'av:' + id && /Trade Republic/.test(v.k[0][1]) && /nicht mehr/.test(v.k[2][1]) && !SCHLIMM.test(v.t), kurz(v));
    await p.click(`#vkarten li[data-key="av:${id}"] .vkn`); await p.waitForTimeout(1100);
    const z = await p.evaluate(id => [document.body.dataset.view, document.querySelector(`#avl .bsk[data-id="${id}"]`)?.getAttribute('aria-expanded'), document.querySelector(`#avl button[data-vgl="av:${id}"]`)?.getAttribute('aria-pressed')].join(), id);
    ok('vergleich_zurueck', z === 'vorsorge,true,true', z);
    // Das Suchfeld im Vergleich findet Angebote und bietet keine Sammelzeile an
    const L = await p.evaluate(() => window.anlage.avSuche(['altersvorsorge'], 'altersvorsorge', {J: 5}).filter(x => x.p).map(x => x.p.key));
    ok('vergleich_suche', L.length === 4 && L.every(k => /^av:/.test(k)), kurz(L));
    await s.zu('vergleich');
  },

  /* ---------- Fehlende und kaputte Daten ---------- */
  async leer() {
    const verdreht = async wie => {
      const s = await seite({hash: '#altersvorsorge', warte: 300}, RUHIG);
      await s.ctx.addInitScript(wie => {
        const V = eval(wie), use0 = window.claude.use;
        window.claude.use = async n => { const x = await use0(n); if (n !== 'db' || !x) return x;
          return {...x, collection: c => { const q = x.collection(c); if (c !== 'vorsorge') return q;
            return {...q, onSnapshot: (cb, err) => q.onSnapshot(snap => cb({...snap, docs: snap.docs.map(d => ({...d, v: V(d.data())})).filter(d => d.v !== undefined).map(d => ({...d, data: () => d.v}))}), err)}; }}; };
      }, wie);
      await s.page.reload(); await s.page.waitForTimeout(1600);
      return s;
    };
    let s = await verdreht('d => undefined'), p = s.page;
    let t = await p.evaluate(() => ({l: document.getElementById('avl')?.textContent.trim(), stand: document.getElementById('avstand')?.textContent.trim(), alles: document.getElementById('v-vorsorge')?.innerText || ''}));
    const [, a, b, c] = await lies(p);
    ok('ohne_daten_rechnet_trotzdem', a.zahl === '772 €' && zahl(b.zahl) > 1e5 && zahl(c.zahl) > 500, kurz([a.zahl, b.zahl, c.zahl]));
    ok('ohne_daten_sagt_es', /keine Angebote/.test(t.l) && !/geladen …/.test(t.stand) && !SCHLIMM.test(t.alles), kurz([t.l, t.stand]));
    await s.zu('leer');
    // halbe und falsche Einträge fliegen heraus oder zeigen nur, was sicher ist
    s = await verdreht(`d => ({...d, angebote: [null, 7, {}, {id: 'x'}, {id: 'a1', art: 'standard', anbieter: 'Testbank <b>', name: 'Nur Name'}, {id: 'a2', art: 'quatsch', anbieter: 'B', name: 'C'}, {id: 'a3', art: 'frei', anbieter: 'Neu', name: 'Depot', kosten: '0,2', url: 'javascript:alert(1)', aktien: {name: 'Ohne ISIN'}, vers: false},
      {id: 'a4', art: 'garantie', garantie: 80, anbieter: 'Garant', name: 'G', kosten: 1, vers: true, start: '2027-01-01'}, {id: 'a4', art: 'frei', anbieter: 'Doppelt', name: 'H'}, {id: 'a"5', art: 'frei', anbieter: 'K', name: 'I'}]})`);
    p = s.page;
    const z = await zeilen(p);
    ok('nur_gueltige', z.map(x => x.id).sort().join() === 'a1,a3,a4', kurz(z));
    const d = await details(p, 'a3');
    t = await p.evaluate(() => document.getElementById('v-vorsorge').innerText);
    ok('falsches_bleibt_weg', !d.links.some(l => /javascript/.test(l[1])) && !SCHLIMM.test(t) && t.includes('Testbank <b>'), kurz([d, (SCHLIMM.exec(t) || [''])[0]]));
    // Ist offen, ob eine Versicherung dahintersteckt, behauptet der Vergleich weder das eine noch das andere
    const u = await p.evaluate(() => window.anlage.avVgl('a1', {A: 10000, J: 5}));
    ok('versicherung_offen', /nicht geprüft/.test(u.fragen.sicher.join(' ')) && !/bleiben deine|gehören dem/.test(u.fragen.sicher.join(' ')) && !u.warn.length && !u.daten.some(d => d[0] === 'Versicherung'), kurz(u));
    await s.zu('kaputt');
  },

  /* ---------- Angaben merken ---------- */
  async merken() {
    const s = await auf(), p = s.page;
    await stell(p, {eigen: 200, alter: 41, kinder: 2, alterKinder: [4, 9], familie: 'paar', partner: 'mittelbar', art: 'g80', rendite: 5, form: 'leib', faktor: 28});
    const vorher = await lies(p);
    await p.reload(); await p.waitForTimeout(1500);
    const nachher = await lies(p);
    ok('angaben_bleiben', kurz(vorher) === kurz(nachher), kurz([vorher, nachher]));
    await p.evaluate(() => localStorage.setItem('vorsorgeRechner', JSON.stringify({eigen: 'viel', alter: 900, rente: 12, kinder: ['a', 99, -1, 3, 4, 5, 6], partner: 'x', zve: null, art: '<b>', rendite: 1e9, kosten: NaN, faktor: {}, satz: '20', f: 5, angebot: 'gibtsnicht'})));
    await p.reload(); await p.waitForTimeout(1500);
    const L = await lies(p), t = await p.evaluate(() => document.getElementById('v-vorsorge').innerText);
    ok('kaputter_speicher', zahl(L[1].zahl) > 0 && zahl(L[2].zahl) > 0 && zahl(L[3].zahl) > 0 && !SCHLIMM.test(t), kurz(L));
    await p.evaluate(() => localStorage.setItem('vorsorgeRechner', '[1,2'));
    await p.reload(); await p.waitForTimeout(1500);
    ok('unlesbarer_speicher', (await lies(p))[1].zahl === '772 €', '');
    await s.zu('merken');
  },

  /* ---------- Handy, Tablet, schmal: nichts ragt hinaus, Knöpfe groß genug, Ergebnis bleibt sichtbar ---------- */
  async handy() {
    for (const [w, h] of [[320, 640], [390, 844], [700, 900], [1024, 768]]) {
      const s = await auf({w, h}), p = s.page;
      await stell(p, {kinder: 4, familie: 'paar', partner: 'selbst', eigen: 570});
      await p.evaluate(() => { for (const b of [...document.querySelectorAll('#avl .bsk')].slice(0, 3)) b.click(); for (const d of document.querySelectorAll('#v-vorsorge details')) d.open = true; });
      await p.waitForTimeout(200);
      const m = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, raus = [], klein = [], schrift = new Set();
        for (const e of document.querySelectorAll('#v-vorsorge *')) {
          const r = e.getBoundingClientRect(), c = getComputedStyle(e);
          if (!r.width || c.visibility === 'hidden' || e.closest('.sr') || (e.tagName === 'INPUT' && c.opacity === '0')) continue;
          if (r.right > W + 1 || r.left < -1) raus.push(`${e.tagName}.${e.className} ${Math.round(r.left)}–${Math.round(r.right)}`);
          if (e.matches('button,select,label[for],a.pill,summary') && !e.closest('.bsk') && (r.height < 43.5) && !e.matches('.ctl>label,.rglk label,.avka label')) klein.push(`${e.tagName}.${e.className} ${e.textContent.trim().slice(0, 20)} ${Math.round(r.height)}`);
          if (e.matches('label,button,b,summary,h2,h3') && !e.closest('.logo') && e.scrollWidth > e.clientWidth + 1 && c.display !== 'inline') raus.push(`Text zu breit: ${e.className} ${e.textContent.trim().slice(0, 30)}`);
          if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(c.fontSize) < 13 && !e.closest('.logo')) schrift.add(`${e.className} ${c.fontSize}`);
        }
        return {quer: document.documentElement.scrollWidth - W, raus: raus.slice(0, 5), klein: klein.slice(0, 6), schrift: [...schrift]};
      });
      ok(`passt_${w}`, m.quer <= 0 && !m.raus.length, kurz(m));
      ok(`knoepfe_${w}`, !m.klein.length, kurz(m.klein));
      ok(`schrift_${w}`, !m.schrift.length, kurz(m.schrift));
      // Das Ergebnis bleibt im Bild, solange man an den Reglern dieses Schritts dreht
      for (const n of [1, 2]) {
        const y = await p.evaluate(n => { const L = [...document.querySelectorAll(`#avs${n} .avin .ctl`)].filter(e => e.offsetParent), e = L[L.length - 1]; scrollTo({top: scrollY + e.getBoundingClientRect().bottom - innerHeight * .7, behavior: 'instant'}); const r = document.querySelector(`#averg${n} .avg2`).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; }, n);
        await p.waitForTimeout(60);
        ok(`ergebnis_im_bild_${w}_${n}`, y[0] >= 0 && y[1] <= y[2], kurz(y));
      }
      await s.zu('handy' + w);
    }
  },
};

(async () => {
  const L = (process.env.NUR || Object.keys(LAEUFE).join()).split(',');
  for (const n of L) await LAEUFE[n]();
  ende();
})();
