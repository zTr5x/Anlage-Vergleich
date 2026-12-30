// Bausparen: „Welcher Bausparvertrag passt zu dir?“ mit genau einem besten Vertrag, danach der Rechner (Ansparen, Zurückzahlen, alles zusammen)
// mit Grafiken, zuletzt alle Verträge. Das Rechenwerk selbst prüft tests/web/bauspar.test.mjs; hier zählt, dass die Seite es richtig zeigt.
// NUR=finder,antworten,rechner,wahl,tilgen,grenzen,liste,merken,schmal,breit,unsinn prüft einzelne Teile.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const kurz = x => JSON.stringify(x).slice(0, 900);
const glatt = s => String(s ?? '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim();
const eur = v => Math.round(v).toLocaleString('de-DE') + ' €';
const pz = v => v.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' %';
const euro = s => { const m = /(-|−)?([\d.]+) €/.exec(glatt(s)); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '')) : null; };
const dauer = m => { const j = Math.floor(m / 12), r = m % 12; return !j ? `${r} ${r === 1 ? 'Monat' : 'Monate'}` : j + ' J.' + (r ? ` ${r} Mon.` : ''); };
const nah = (a, b, d) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= d;

const auf = async (o = {}, einst) => { const s = await seite({hash: '#bausparen', w: 1716, h: 1000, warte: 1900, ...o}, einst); s.page.setDefaultTimeout(6000); return s; };
const druecke = async (p, id) => { await p.evaluate(id => document.querySelector(`label[for="${id}"]`).click(), id); await p.waitForTimeout(260); };
const schieb = async (p, id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, {bubbles: true})); }, [id, v]); await p.waitForTimeout(260); };
const tippe = async (p, id, v) => { await p.fill('#' + id, String(v)); await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(330); };
const nimm = async (p, tipp, id) => {
  await p.click('#bsangq'); await p.fill('#bsangq', tipp); await p.waitForTimeout(220);
  await p.evaluate(id => { const li = [...document.querySelectorAll('#bsanglist [role=option]')].find(o => o.dataset.v === id); (li || document.querySelector('#bsanglist')).dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); li?.click(); }, id);
  await p.waitForTimeout(330);
};
// Was gerade auf der Seite steht
const lies = p => p.evaluate(() => {
  const g = i => document.getElementById(i), t = e => e ? e.innerText.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim() : null, da = e => !!e?.checkVisibility();
  const paare = e => Object.fromEntries([...(e?.querySelectorAll('dt') || [])].map(d => [t(d), t(d.nextElementSibling)]));
  const kasten = i => { const e = g(i); return e && {kopf: t(e.querySelector('.avg1')), zahl: t(e.querySelector('.avg2')), satz: t(e.querySelector('.avg3')), dl: paare(e), da: da(e), alles: t(e)}; };
  const modus = n => document.querySelector(`input[name=${n}]:checked`)?.value;
  return {
    best: kasten('bsbest'), bestId: g('bsbest')?.dataset.id || '', fragen: {bs: g('bfsum')?.value, modus: modus('bfmodus'), rate: g('bfrate')?.value, ein: g('bfein')?.value, land: g('bfland')?.value, zweck: modus('bfzweck'), wichtig: modus('bfwichtig'),
      sieht: Object.fromEntries(['bfratebox', 'bfhoechstbox', 'bfwichtigbox'].map(i => [i, da(g(i))])), jahre: t(g('bfjahre-w')), hoechst: t(g('bfhoechst-w'))},
    wahl: {id: g('bsang')?.value, name: g('bsangq')?.value, logo: !!document.querySelector('#bsangLogo .logo'), auto: da(g('bsauto')), zahlen: [...(g('bsangz')?.querySelectorAll('.fk') || [])].map(t), hin: t(g('bswahlh'))},
    ein: {bs: g('bsum')?.value, modus: modus('bsmodus'), rate: t(g('brate-w')), regler: [g('brate')?.min, g('brate')?.max, g('brate')?.value].map(Number), ein: g('bein')?.value, hin: t(g('bsratehin'))},
    sparen: kasten('bserg2'), tilgen: kasten('bserg3'), blick: t(g('bs-blick')), blickDa: da(g('bs-blick')), tilgenDa: da(g('bs-tilgen')),
    wann: [...(g('bswann')?.querySelectorAll('[data-b]') || [])].map(e => ({b: e.dataset.b, t: t(e), breite: Math.round(e.querySelector('i')?.getBoundingClientRect().width || 0), an: e.classList.contains('an')})),
    count: t(g('bscount')), n: document.querySelectorAll('#bsl > li.bsr').length, quer: document.documentElement.scrollWidth - document.documentElement.clientWidth};
});
const grafik = (p, id) => p.evaluate(id => {
  const c = document.getElementById(id), svg = c?.querySelector('svg');
  if (!svg || !c.checkVisibility()) return null;
  return {linien: [...svg.querySelectorAll('path.ln')].map(x => (x.getAttribute('d').match(/[ML]/g) || []).length), ref: svg.querySelectorAll('.rl').length, achse: [...svg.querySelectorAll('.ax')].map(x => x.textContent.replace(/\u00a0/g, ' ')), label: c.getAttribute('aria-label').replace(/\u00a0/g, ' '),
    breite: Math.round(svg.getBoundingClientRect().width), kasten: Math.round(c.getBoundingClientRect().width)};
}, id);
// dieselbe Frage direkt an das Rechenwerk: bester Vertrag und seine Zahlen
const soll = (p, f = {}, was = '') => p.evaluate(([f, was]) => {
  const M = window.anlageBauspar, T = [...window.anlage.bsv.values()], q = {zweck: 'kauf', bs: 50000, ein: 0, modus: 'tarif', rate: null, jahre: null, hoechst: null, land: '', alter: 30, wichtig: 'kosten', ...f};
  const e = M.waehle(T, q), r = was ? M.rechne(window.anlage.bsv.get(was), q.bs, M.rateFuer(window.anlage.bsv.get(was), q), q.ein, {annahme: 50}) : e.liste[0];
  const x = {...r, t: undefined, pfad: r.pfad?.length, bzPfad: r.bzPfad?.length, id: r.t.id, kasse: r.t.kasse, tarif: r.t.tarif, eff: r.t.eff, sz: r.t.sz, kosten: r.zut ? M.kosten(r) : null, rendite: r.zut ? M.rendite(r) : null};
  return {...x, passend: e.liste.length, zuSpaet: e.zuSpaet, zuTeuer: e.zuTeuer, noetig: e.noetig, minKosten: Math.min(...e.liste.map(M.kosten)), minEff: Math.min(...e.liste.map(r => r.t.eff?.[0] ?? 99)), minRate: Math.min(...e.liste.map(r => r.rateD ?? 1e9)), minZut: Math.min(...e.liste.map(r => r.zut))};
}, [f, was]);

const LAEUFE = {
  // Aufbau in der gewünschten Reihenfolge, genau eine Empfehlung mit Begründung
  async finder() {
    const s = await auf(), p = s.page;
    const R = await p.evaluate(() => ['bs-finder', 'bsbest', 'bs-rechner', 'bs-sparen', 'bs-tilgen', 'bs-blick', 'bsl'].map(i => { const e = document.getElementById(i); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }));
    ok('reihenfolge', R.every(y => y !== null) && R[0] <= R[1] && R[1] < R[2] && R[2] < R[3] && R[3] < R[4] && R[4] < R[5] && R[5] < R[6], kurz(R));
    if (R.includes(null)) { await s.zu('finder'); return; }
    const letzte = await p.evaluate(() => { const L = [...document.querySelectorAll('#bs-inhalt > section')]; return L[L.length - 1].contains(document.getElementById('bsl')) && /^Alle Bausparverträge$/.test(document.getElementById('bslh').innerText); });
    ok('zuletzt_alle_vertraege', letzte, '');
    const x = await lies(p), w = await soll(p);
    ok('ein_bester_vertrag', x.bestId === w.id && x.best.alles.includes(glatt(w.kasse)) && x.best.alles.includes(glatt(w.tarif)) && x.best.zahl === pz(w.eff[0]) && await p.evaluate(() => document.querySelectorAll('#bsbest .logo').length === 1), kurz([w.id, w.eff, x.best]));
    ok('bester_ist_der_guenstigste', nah(w.kosten, w.minKosten, .01) && euro(x.best.dl['Kosten unterm Strich']) === Math.round(w.kosten) && x.best.alles.includes(`Von ${w.passend} passenden Verträgen`), kurz([w.kosten, w.minKosten, x.best]));
    ok('beste_zahlen', x.best.dl['Zuteilung'].includes(dauerLang(w.zut)) && x.best.dl['Du sparst im Monat'] === eur(w.rate) && x.best.dl['Bauspardarlehen'] === eur(w.darlehen) && x.best.dl['Rate danach'].startsWith(eur(w.rateD)), kurz([w, x.best.dl]));
    ok('bhw_erklaert', /BHW/.test(x.best.alles) && /nicht (ausrechnen|berechnen)/.test(x.best.alles), x.best.alles);
    // was am wichtigsten ist, entscheidet
    const weg = {};
    for (const [k, m, d] of [['zins', 'minEff', r => r.eff[0]], ['rate', 'minRate', r => r.rateD], ['schnell', 'minZut', r => r.zut], ['kosten', 'minKosten', r => r.kosten]]) {
      await druecke(p, 'bfw-' + k);
      const a = await lies(p), b = await soll(p, {wichtig: k});
      if (a.bestId !== b.id || Math.abs(d(b) - b[m]) > .01 || !/Von \d+ passenden/.test(a.best.alles)) weg[k] = [a.bestId, b.id, d(b), b[m], a.best.satz];
    }
    ok('wichtig_entscheidet', !Object.keys(weg).length, kurz(weg));
    // Knöpfe: in den Rechner, vergleichen
    const vgl = await p.evaluate(() => document.querySelector('#bsbest [data-vgl]')?.dataset.vgl);
    ok('beste_vergleichen', vgl === 'bs:' + w.id, vgl);
    await p.evaluate(() => scrollTo({top: 0, behavior: 'instant'}));
    await p.click('#bszurechner'); await p.waitForTimeout(900);
    const y = await p.evaluate(() => Math.round(document.getElementById('bs-rechner').querySelector('h2').getBoundingClientRect().top));
    ok('zum_rechner', y >= 0 && y < 140, String(y));
    await s.zu('finder');
  },
  // jede Antwort wirkt, Felder ohne Bedeutung verschwinden
  async antworten() {
    const s = await auf(), p = s.page;
    const a = await lies(p);
    if (!a.best) { ok('finder_da', false, 'kein #bsbest'); await s.zu('antworten'); return; }
    ok('start_antworten', a.fragen.zweck === 'kauf' && a.fragen.bs === '50.000' && a.fragen.modus === 'tarif' && a.fragen.jahre === 'egal' && a.fragen.hoechst === 'egal' && a.fragen.wichtig === 'kosten' && !a.fragen.sieht.bfratebox && a.fragen.sieht.bfhoechstbox && a.fragen.sieht.bfwichtigbox, kurz(a.fragen));
    // Bundesland: gilt für Finder und Liste, in beide Richtungen
    await p.selectOption('#bfland', 'Bayern'); await p.waitForTimeout(300);
    const l1 = await p.evaluate(() => [document.getElementById('bsland').value, [...document.querySelectorAll('#bsl > li.bsr')].filter(e => /^bsr-lbs/.test(e.id)).every(e => /^bsr-lbs-sued/.test(e.id))]);
    await druecke(p, 'bfw-rate');
    const b = await lies(p), wb = await soll(p, {land: 'Bayern', wichtig: 'rate'});
    ok('land_gilt_ueberall', l1[0] === 'Bayern' && l1[1] && b.bestId === wb.id && wb.passend > (await soll(p, {wichtig: 'rate'})).passend, kurz([l1, b.bestId, wb.id]));
    await p.selectOption('#bsland', ''); await p.waitForTimeout(300);
    ok('land_zurueck', (await lies(p)).fragen.land === '', '');
    await druecke(p, 'bfw-kosten');
    // schnellstmöglich und selbst
    await druecke(p, 'bfm-schnell');
    const c = await lies(p), wc = await soll(p, {modus: 'schnell'});
    ok('schnellstmoeglich', c.bestId === wc.id && c.best.dl['Du sparst im Monat'] === eur(wc.rate) && c.best.dl['Zuteilung'].includes(dauerLang(wc.zut)), kurz([wc.id, wc.rate, c.best.dl]));
    await druecke(p, 'bfm-selbst');
    const d0 = await lies(p);
    ok('selbst_zeigt_betrag', d0.fragen.sieht.bfratebox && euro(d0.fragen.rate + ' €') > 0, kurz(d0.fragen));
    await tippe(p, 'bfrate', 200);
    const d = await lies(p), wd = await soll(p, {modus: 'selbst', rate: 200});
    ok('selbst_gilt', d.bestId === wd.id && d.best.dl['Du sparst im Monat'] === '200 €' && d.best.dl['Zuteilung'].includes(dauerLang(wd.zut)), kurz([wd.id, d.best.dl]));
    // Termin nicht zu schaffen: sagen, wie viel es bräuchte, und mit einem Klick übernehmen
    await schieb(p, 'bfjahre', 5);
    const e = await lies(p), we = await soll(p, {modus: 'selbst', rate: 200, jahre: 5});
    ok('zu_spaet_gesagt', we.zuSpaet && we.noetig > 200 && e.best.alles.includes(eur(we.noetig)) && /5 Jahre/.test(e.best.alles), kurz([we.noetig, e.best.alles]));
    await p.click('#bsnoetig'); await p.waitForTimeout(400);
    const f = await lies(p);
    ok('noetige_rate_uebernommen', f.fragen.rate === String(we.noetig) && f.fragen.modus === 'selbst' && !await p.evaluate(() => !!document.getElementById('bsnoetig')) && (await soll(p, {modus: 'selbst', rate: we.noetig, jahre: 5})).zut <= 60, kurz([f.fragen, f.best.alles]));
    await schieb(p, 'bfjahre', 21);
    // höchste Rate später
    await druecke(p, 'bfm-tarif');
    await schieb(p, 'bfhoechst', 250);
    const g = await lies(p), wg = await soll(p, {hoechst: 250});
    ok('hoechste_rate', g.bestId === wg.id && wg.rateD <= 250.5 && euro(g.best.dl['Rate danach']) <= 251, kurz([wg.id, wg.rateD, g.best.dl]));
    await schieb(p, 'bfhoechst', await p.evaluate(() => document.getElementById('bfhoechst').min));
    const h = await lies(p), mini = await p.evaluate(() => +document.getElementById('bfhoechst').min), wh = await soll(p, {hoechst: mini});
    ok('zu_teuer_gesagt', !wh.zuTeuer || (h.best.alles.includes(eur(wh.rateD)) && /kleinste/i.test(h.best.alles)), kurz([mini, wh.zuTeuer, h.best.alles]));
    await schieb(p, 'bfhoechst', await p.evaluate(() => document.getElementById('bfhoechst').max));
    ok('rate_wieder_egal', (await lies(p)).fragen.hoechst === 'egal', '');
    // nur sparen: Rendite nach Gebühren statt Darlehen, Hinweis auf Festgeld
    await druecke(p, 'bfz-sparen');
    const i = await lies(p), wi = await soll(p, {zweck: 'sparen'});
    ok('einfach_sparen', i.bestId === wi.id && i.best.zahl === pz(wi.rendite) && !i.fragen.sieht.bfhoechstbox && !i.fragen.sieht.bfwichtigbox && !('Rate danach' in i.best.dl) && await p.evaluate(() => !!document.querySelector('#bsbest a[href="#festgeld"]')), kurz([wi.id, wi.rendite, i.best, i.fragen.sieht]));
    // unter 30 zählt der Jugendtarif mit; der Bonus für junge Leute steht dabei
    await p.selectOption('#bfland', 'Berlin'); await tippe(p, 'bfsum', 20000); await druecke(p, 'bfa-24');
    const j = await lies(p), wj = await soll(p, {zweck: 'sparen', land: 'Berlin', bs: 20000, alter: 24});
    ok('jugendtarif', j.bestId === wj.id && wj.id === 'lbs-nw-young', kurz([j.bestId, wj.id]));
    await druecke(p, 'bfa-30');
    ok('jugendtarif_nur_jung', (await lies(p)).bestId !== 'lbs-nw-young', '');
    // zu kleine Summe: klarer Satz statt leerem Kasten
    await tippe(p, 'bfsum', 2000);
    const k = await lies(p);
    ok('summe_zu_klein', /ab 5\.000 €/.test(k.best.alles) && !SCHLIMM.test(k.best.alles), k.best.alles);
    await s.zu('antworten');
  },
  // Rechner: Zeit bis zur Zuteilung, drei Bedingungen, Grafiken, eigene Rate
  async rechner() {
    const s = await auf(), p = s.page, w = await soll(p), a = await lies(p);
    if (!a.sparen) { ok('rechner_da', false, 'kein #bserg2'); await s.zu('rechner'); return; }
    ok('bester_vorausgewaehlt', a.wahl.id === '' && /automatisch/.test(a.wahl.name) && a.wahl.logo && !a.wahl.auto && a.wahl.zahlen.length === 4 && a.wahl.hin.includes(glatt(w.kasse + ' ' + w.tarif)), kurz(a.wahl));
    ok('zeit_bis_zuteilung', a.sparen.zahl === dauer(w.zut) && a.ein.modus === 'tarif' && a.ein.rate === eur(w.rate) && a.sparen.satz.includes(monatAb(w.zut)), kurz([w.zut, a.sparen, a.ein]));
    const d = a.sparen.dl;
    ok('zinsen_und_gebuehren', euro(d['Du zahlst ein']) === Math.round(w.eingezahlt) && euro(d['Zinsen']) === Math.round(w.zinsen) && nah(-euro(d['Gebühren']), w.gebuehr + w.entgelt * w.zut / 12, 1) && euro(d['Dein Guthaben']) === Math.round(w.guthaben) && euro(d['Bauspardarlehen']) === Math.round(w.darlehen), kurz([w, d]));
    // drei Bedingungen auf einer Zeitachse; die letzte entscheidet
    const M = {msz: w.tMsz, mg: w.tMg, bz: w.tBz}, z = Object.fromEntries(a.wann.map(x => [x.b, x])), max = Math.max(...Object.values(M));
    ok('drei_bedingungen', a.wann.length === 3 && Object.keys(M).every(k => z[k].t.includes(M[k] ? dauer(M[k]) : 'keine') && z[k].an === (M[k] === max)) && nah(z.mg.breite / z.bz.breite, M.mg / M.bz, .03), kurz([M, a.wann]));
    const g1 = await grafik(p, 'bschart1'), g2 = await grafik(p, 'bschart2');
    ok('grafik_guthaben', g1?.linien.join() === String(w.zut + 1) && g1.ref === 1 && g1.achse.includes('Zuteilung') && g1.label.includes(eur(w.guthaben)) && nah(g1.breite, g1.kasten, 2), kurz(g1));
    ok('grafik_bewertungszahl', g2?.linien.join() === String(w.zut + 1) && g2.ref === 1 && g2.achse.includes('100 %') && /Bewertungszahl/.test(g2.label), kurz(g2));
    // Fadenkreuz: Wert zu jedem Monat
    const b = await p.locator('#bschart1 svg').boundingBox();
    await p.locator('#bschart1').scrollIntoViewIfNeeded(); await p.locator('#bschart1 svg').hover({position: {x: b.width / 2, y: 80}});
    const tip = glatt(await p.evaluate(() => document.querySelector('#bschart1 .tip:not([hidden])')?.innerText));
    ok('grafik_antwortet', /Nach \d+ Jahr/.test(tip) && euro(tip) > 0 && euro(tip) < w.guthaben, tip);
    // schnellstmöglich: höhere Rate, früher fertig, mindestens 40 % bleiben Darlehen
    await druecke(p, 'bsm-schnell');
    const c = await lies(p), wc = await soll(p, {modus: 'schnell'}, w.id);
    ok('schnellstmoeglich', c.ein.rate === eur(wc.rate) && wc.rate > w.rate && c.sparen.zahl === dauer(wc.zut) && wc.zut < w.zut && euro(c.sparen.dl['Bauspardarlehen']) >= 19990 && /Sonderzahlung|zustimmen|ablehnen/.test(c.ein.hin), kurz([wc.rate, wc.zut, c.ein, c.sparen.zahl]));
    // selbst: Der Regler übernimmt, mehr einzahlen heißt früher zugeteilt
    const vorher = c.ein.rate;
    await druecke(p, 'bsm-selbst');
    ok('selbst_ohne_sprung', (await lies(p)).ein.rate === vorher, kurz((await lies(p)).ein));
    const zeiten = [];
    for (const v of [150, 300, 450]) { await schieb(p, 'brate', v); const x = await lies(p), y = await soll(p, {modus: 'selbst', rate: v}, w.id); zeiten.push([v, x.ein.rate, x.sparen.zahl, dauer(y.zut), y.zut, x.ein.modus]); }
    ok('eigene_rate', zeiten.every(z => z[1] === eur(z[0]) && z[2] === z[3] && z[5] === 'selbst') && zeiten[0][4] > zeiten[1][4] && zeiten[1][4] > zeiten[2][4], kurz(zeiten));
    // am Regler ziehen schaltet von selbst auf „Selbst“
    await druecke(p, 'bsm-tarif'); await schieb(p, 'brate', 350);
    const e = await lies(p);
    ok('regler_schaltet_um', e.ein.modus === 'selbst' && e.ein.rate === '350 €', kurz(e.ein));
    // Einmalzahlung und Summe wirken
    await tippe(p, 'bein', 5000);
    const f = await lies(p), wf = await soll(p, {modus: 'selbst', rate: 350, ein: 5000}, w.id);
    ok('einmalzahlung', f.sparen.zahl === dauer(wf.zut) && euro(f.sparen.dl['Du zahlst ein']) === Math.round(wf.eingezahlt), kurz([wf.zut, f.sparen]));
    await tippe(p, 'bsum', 100000);
    const g = await lies(p), wg = await soll(p, {modus: 'selbst', rate: 350, ein: 5000, bs: 100000}, w.id);
    ok('bausparsumme', g.sparen.zahl === dauer(wg.zut) && g.count.includes('100.000 €'), kurz([wg.zut, g.sparen.zahl, g.count]));
    // der Rechner ändert die Empfehlung nicht
    ok('empfehlung_bleibt', g.bestId === w.id && g.fragen.bs === '50.000' && g.fragen.modus === 'tarif', kurz([g.bestId, g.fragen]));
    // Rate zu niedrig: ein Satz statt Grafiken
    await tippe(p, 'bein', 0); await tippe(p, 'bsum', 500000); await schieb(p, 'brate', 5);
    const h = await lies(p);
    ok('rate_zu_niedrig', /zu niedrig|50 Jahre/.test(h.sparen.alles) && !h.tilgenDa && !h.blickDa && !SCHLIMM.test(h.sparen.alles), h.sparen.alles);
    await s.zu('rechner');
  },
  // anderen Vertrag wählen: suchen, übernehmen, zurück zum besten
  async wahl() {
    const s = await auf(), p = s.page;
    if (!await p.evaluate(() => !!document.getElementById('bsangq'))) { ok('wahl_da', false, 'kein #bsangq'); await s.zu('wahl'); return; }
    ok('wahl_name', await p.evaluate(() => document.querySelector('label[for=bsangq]').innerText.trim()) === 'Welchen Bausparvertrag möchtest du?', '');
    await p.click('#bsangq'); await p.waitForTimeout(250);
    const L = await p.evaluate(() => [...document.querySelectorAll('#bsanglist [role=option]')].map(o => ({t: o.innerText.replace(/[\u00a0\s]+/g, ' '), logo: !!o.querySelector('.logo')})));
    ok('wahl_alle', L.length === 80 && /automatisch/.test(L[0].t) && L.every(x => x.logo) && L.slice(1).every(x => /\d,\d\d %|variabel/.test(x.t)), kurz([L.length, L.slice(0, 3)]));
    const such = async t => { await p.fill('#bsangq', t); await p.waitForTimeout(220); return p.evaluate(() => [...document.querySelectorAll('#bsanglist [role=option]')].map(o => o.dataset.v)); };
    const a = await such('hall fuchs'), b = await such('lbs bayern'), c = await such('xqxq');
    ok('wahl_suche', a.length > 2 && a.slice(0, -1).every(i => i.startsWith('sh-')) && b.filter(Boolean).length === 6 && b.filter(Boolean).every(i => i.startsWith('lbs-sued')) && c.length === 1, kurz([a, b, c]));
    await p.keyboard.press('Escape');
    // Beispiel der LBS NordWest: 20.000 €, 60 € im Monat, 143 Monate, 840 € Bonus
    await nimm(p, 'nordwest young', 'lbs-nw-young');
    await tippe(p, 'bsum', 20000); await schieb(p, 'brate', 60);
    const x = await lies(p);
    ok('nordwest_beispiel', x.wahl.id === 'lbs-nw-young' && x.wahl.auto && x.sparen.zahl === '11 J. 11 Mon.' && euro(x.sparen.dl['Bonus']) === 840 && nah(euro(x.sparen.dl['Zinsen']), 496, 3), kurz([x.wahl, x.sparen]));
    await p.click('#bsauto'); await p.waitForTimeout(300);
    const y = await lies(p);
    ok('zurueck_zum_besten', y.wahl.id === '' && !y.wahl.auto && y.ein.bs === '20.000', kurz(y.wahl));
    // Finder ändern: Der Rechner übernimmt Vertrag und Beträge
    await nimm(p, 'nordwest young', 'lbs-nw-young');
    await tippe(p, 'bfsum', 80000); await druecke(p, 'bfm-schnell');
    const z = await lies(p), wz = await soll(p, {bs: 80000, modus: 'schnell'});
    ok('finder_fuellt_rechner', z.wahl.id === '' && z.ein.bs === '80.000' && z.ein.modus === 'schnell' && z.sparen.zahl === dauer(wz.zut) && z.ein.rate === eur(wz.rate), kurz([wz.id, wz.zut, z.ein, z.sparen.zahl]));
    await s.zu('wahl');
  },
  // Zurückzahlen: eigene Rate, Grafik mit Vergleich, alles zusammen
  async tilgen() {
    const s = await auf(), p = s.page, w = await soll(p), a = await lies(p);
    if (!a.tilgen) { ok('tilgen_da', false, 'kein #bserg3'); await s.zu('tilgen'); return; }
    const til = mehr => p.evaluate(([id, mehr]) => { const M = window.anlageBauspar, r = M.rechne(window.anlage.bsv.get(id), 50000, null, 0), x = M.tilge(r, r.rateD + mehr); return {n: x.monate, z: x.zinsen, rate: x.rate, k: M.kosten({...r, zinsD: x.zinsen}), zut: r.zut}; }, [w.id, mehr]);
    const n0 = await til(0);
    ok('laut_anbieter', a.tilgen.zahl === dauer(n0.n) && glatt(await p.textContent('#bstr-w')) === eur(n0.rate) && euro(a.tilgen.dl['Zinsen fürs Darlehen']) === Math.round(n0.z) && euro(a.tilgen.dl['Bauspardarlehen']) === Math.round(w.darlehen), kurz([n0, a.tilgen]));
    const g0 = await grafik(p, 'bschart3');
    ok('grafik_restschuld', g0?.linien.join() === String(n0.n + 1) && /Restschuld/.test(g0.label), kurz(g0));
    await schieb(p, 'bstr', 150);
    const b = await lies(p), n1 = await til(150), g1 = await grafik(p, 'bschart3');
    ok('eigene_tilgung', n1.n < n0.n && b.tilgen.zahl === dauer(n1.n) && glatt(await p.textContent('#bstr-w')) === eur(n1.rate) && b.tilgen.alles.includes(eur(n0.z - n1.z)) && b.tilgen.alles.includes(dauer(n0.n - n1.n)), kurz([n0, n1, b.tilgen]));
    ok('grafik_vergleicht', g1?.linien.length === 2 && g1.linien.includes(n0.n + 1) && g1.linien.includes(n1.n + 1) && /laut Anbieter/i.test(glatt(await p.textContent('#bslegende3'))), kurz(g1));
    ok('sondertilgung_erklaert', await p.evaluate(() => /jederzeit/.test(document.getElementById('bs-tilgen').innerText) && !!document.querySelector('#bs-tilgen a[href*="bausparkassen.de"]')), '');
    // alles zusammen: Zeitachse und Kosten
    ok('alles_zusammen', b.blickDa && b.blick.includes(dauer(n1.zut)) && b.blick.includes(dauer(n1.n)) && b.blick.includes(eur(n1.k)) && b.blick.includes(monatAb(n1.zut + n1.n)), kurz([n1, b.blick]));
    // Steuer- und Inflationsrechner stehen einmal im Rechner, zugeklappt
    const k = await p.evaluate(() => ['stx-bs', 'inf-bs'].map(i => { const e = document.getElementById(i); return e && [e.checkVisibility(), e.classList.contains('auf'), document.getElementById('bs-rechner').contains(e)]; }));
    ok('steuer_und_inflation', k.every(x => x && x[0] && !x[1] && x[2]), kurz(k));
    // anderer Vertrag: Die eigene Rate fängt wieder beim Anbieter an
    await nimm(p, 'fuchsimmo xs', 'sh-xs');
    const c = await lies(p), wc = await soll(p, {}, 'sh-xs');
    ok('neuer_vertrag_neue_rate', c.wahl.id === 'sh-xs' && c.tilgen.zahl === dauer(wc.tilg) && glatt(await p.textContent('#bstr-w')) === eur(wc.rateD), kurz([wc.tilg, wc.rateD, c.tilgen]));
    await s.zu('tilgen');
  },
  // Sonderfälle: BHW ohne Mindestguthaben, Grenzen der Bausparsumme, unbekannte Bewertungszahl, Riester
  async grenzen() {
    const s = await auf(), p = s.page;
    if (!await p.evaluate(() => !!document.getElementById('bsangq'))) { ok('grenzen_da', false, 'kein Rechner'); await s.zu('grenzen'); return; }
    await nimm(p, 'bhw fi1', 'bhw-fi1');
    const a = await lies(p), wa = await soll(p, {}, 'bhw-fi1');
    ok('bhw_annahme', a.sparen.zahl === dauer(wa.zut) && /Annahme/.test(a.sparen.alles) && /50 %/.test(a.sparen.alles) && !await grafik(p, 'bschart2') && a.wann.length === 3 && /nicht bekannt/.test(a.wann.find(x => x.b === 'bz').t), kurz([wa.zut, a.sparen, a.wann]));
    await druecke(p, 'bsm-schnell');
    const a2 = await lies(p);
    ok('bhw_schnell', a2.ein.rate === a.ein.rate && /nicht (berechnen|ausrechnen)/.test(a2.ein.hin), kurz(a2.ein));
    await druecke(p, 'bsm-tarif');
    // höchstens 25.000 €: Die Summe passt sich an und sagt es
    await nimm(p, 'thüringen future', 'lbs-ht-future');
    const b = await lies(p), max = await p.evaluate(() => window.anlage.bsv.get('lbs-ht-future').maxBS);
    ok('summe_angepasst', max > 0 && b.ein.bs === max.toLocaleString('de-DE') && b.wahl.hin.includes(eur(max)) && b.sparen.zahl && !SCHLIMM.test(b.sparen.alles), kurz([max, b.ein, b.wahl]));
    await tippe(p, 'bsum', 40000);
    const c = await lies(p);
    ok('summe_ausserhalb', c.sparen.alles.includes(eur(max)) && !c.tilgenDa && !c.blickDa && !await grafik(p, 'bschart1'), kurz([c.sparen, c.tilgenDa]));
    await p.click('#bsgrenze'); await p.waitForTimeout(300);
    ok('grenze_uebernehmen', (await lies(p)).ein.bs === max.toLocaleString('de-DE') && (await lies(p)).tilgenDa, kurz((await lies(p)).ein));
    // Signal Iduna: Bewertungszahl unbekannt, also frühestens
    await nimm(p, 'signal', 'si-f40');
    const d = await lies(p);
    ok('fruehestens', /frühestens/i.test(d.sparen.alles) && !await grafik(p, 'bschart2') && !!await grafik(p, 'bschart1') && d.wann.some(x => x.b === 'bz' && /nicht/.test(x.t)), kurz([d.sparen, d.wann]));
    // Riester: kein Kasten für die Abgeltungsteuer
    await nimm(p, 'riester', 'bhw-wr1');
    const e = await p.evaluate(() => [document.getElementById('stx-bs').checkVisibility(), document.getElementById('inf-bs').checkVisibility()]);
    ok('riester_ohne_steuerkasten', !e[0] && e[1], kurz(e));
    // viel Einmalzahlung: kein Darlehen nötig
    await nimm(p, 'fuchsspar', 'sh-xr'); await tippe(p, 'bsum', 50000); await tippe(p, 'bein', 60000);
    const g = await lies(p);
    ok('einmalzahlung_zu_hoch', /kleiner sein als die Bausparsumme/.test(g.sparen.alles) && !g.tilgenDa && !g.blickDa && !await grafik(p, 'bschart1'), kurz([g.sparen, g.blick]));
    await tippe(p, 'bein', 49000);
    const f = await lies(p);
    ok('ohne_darlehen', !f.tilgenDa && /kein Darlehen/i.test(f.sparen.alles) && !SCHLIMM.test(f.sparen.alles + f.blick), kurz([f.sparen, f.blick]));
    await s.zu('grenzen');
  },
  // Alle Verträge: rechnet mit den Angaben aus dem Rechner
  async liste() {
    const s = await auf(), p = s.page;
    if (!await p.evaluate(() => !!document.getElementById('bsm-schnell'))) { ok('liste_da', false, 'kein Rechner'); await s.zu('liste'); return; }
    const zeile = id => p.evaluate(id => [...document.querySelectorAll(`#bsr-${id} .bsz .fk`)].map(e => e.innerText.replace(/[\u00a0\s]+/g, ' ')), id);
    const a = await zeile('sh-xs'), wa = await soll(p, {}, 'sh-xs');
    ok('liste_laut_anbieter', a.some(t => t.startsWith(dauer(wa.zut))) && /laut Anbieter/.test((await lies(p)).count), kurz([a, wa.zut]));
    await druecke(p, 'bsm-schnell'); await p.waitForTimeout(300);
    const b = await zeile('sh-xs'), wb = await soll(p, {modus: 'schnell'}, 'sh-xs');
    ok('liste_schnell', b.some(t => t.startsWith(dauer(wb.zut))) && wb.zut < wa.zut && /schnellstmöglich/.test((await lies(p)).count), kurz([b, wb.zut]));
    await schieb(p, 'brate', 300); await p.waitForTimeout(300);
    const c = await zeile('sh-xs'), wc = await soll(p, {modus: 'selbst', rate: 300}, 'sh-xs');
    ok('liste_selbst', c.some(t => t.startsWith(dauer(wc.zut))) && /300 € im Monat/.test((await lies(p)).count), kurz([c, wc.zut]));
    // Einzelheiten kommen erst beim Aufklappen, ohne die beiden Rechner; von dort geht es nach oben
    const n0 = await p.evaluate(() => document.querySelectorAll('#bsl .bsb').length);
    await p.click('#bsr-sh-xs button.bsk'); await p.waitForTimeout(250);
    const d = await p.evaluate(() => { const e = document.getElementById('bsd-sh-xs'); return {n: e.querySelectorAll('.bsb').length, boxen: e.querySelectorAll('.stx, .inf').length, knopf: e.querySelector('[data-rechner]')?.innerText.trim()}; });
    ok('zeile_auf', n0 === 0 && d.n === 2 && d.boxen === 0 && d.knopf === 'Oben im Rechner zeigen', kurz([n0, d]));
    await p.click('#bsd-sh-xs [data-rechner]'); await p.waitForTimeout(900);
    const e = await lies(p), y = await p.evaluate(() => Math.round(document.querySelector('#bs-rechner h2').getBoundingClientRect().top));
    ok('zeile_in_den_rechner', e.wahl.id === 'sh-xs' && e.sparen.zahl === dauer(wc.zut) && y >= 0 && y < 140, kurz([e.wahl, y]));
    // aus dem Anlage-Finder: Vertrag und Beträge stehen im Rechner
    await p.evaluate(() => { location.hash = 'start'; }); await p.waitForTimeout(900);
    await p.evaluate(() => window.anlage.bsvZeige('badenia-nz', {bs: 40000, rate: 123, ein: 1000})); await p.waitForTimeout(1300);
    const f = await lies(p), y2 = await p.evaluate(() => Math.round(document.querySelector('#bs-rechner h2').getBoundingClientRect().top));
    ok('aus_dem_anlagefinder', f.wahl.id === 'badenia-nz' && f.ein.bs === '40.000' && f.ein.rate === '123 €' && f.ein.ein === '1.000' && f.ein.modus === 'selbst' && y2 >= 0 && y2 < 140, kurz([f.wahl, f.ein, y2]));
    // Suche nach dem Rechner
    const S = await p.evaluate(() => window.anlage.bsvSuche(['bausparrechner']).map(x => { const d = document.createElement('div'); d.innerHTML = x.html; return d.innerText.trim(); }));
    ok('suche_rechner', S.length >= 1 && /Bausparrechner/.test(S[0]), kurz(S));
    await s.zu('liste');
  },
  // Angaben bleiben, alte Angaben werden übernommen, das Rädchen setzt zurück
  async merken() {
    const s = await auf(), p = s.page;
    if (!await p.evaluate(() => !!document.getElementById('bfsum'))) { ok('merken_da', false, 'kein Finder'); await s.zu('merken'); return; }
    await tippe(p, 'bfsum', 80000); await druecke(p, 'bfw-zins'); await schieb(p, 'bfjahre', 12); await p.selectOption('#bfland', 'Hessen'); await druecke(p, 'bfa-29');
    await nimm(p, 'debeka', 'debeka-fi1'); await schieb(p, 'brate', 260); await schieb(p, 'bstr', 40); await tippe(p, 'bein', 700);
    const a = await lies(p);
    await p.reload(); await p.waitForTimeout(1900);
    const b = await lies(p);
    const nur = x => ({f: x.fragen, id: x.bestId, w: x.wahl, e: x.ein, s: x.sparen, t: x.tilgen});
    ok('bleibt_gemerkt', JSON.stringify(nur(a)) === JSON.stringify(nur(b)) && b.ein.rate === '260 €' && b.fragen.jahre === '12 Jahre', kurz([nur(a), nur(b)]));
    // Speicher von vorher (ohne Finder): eigene Rate heißt „Selbst“, leere Rate heißt „Laut Anbieter“
    const alt = async o => { await p.evaluate(o => localStorage.setItem('bausparRechner', JSON.stringify(o)), o); await p.reload(); await p.waitForTimeout(1900); return lies(p); };
    const c = await alt({bs: 30000, rate: 180, ein: 500, ziel: 'darlehen', land: 'Bayern', kasse: '', sort: 'eff'}), d = await alt({bs: 70000, rate: null, ein: 0, ziel: '', land: '', kasse: '', sort: 'sz'});
    ok('alter_speicher', c.ein.modus === 'selbst' && c.ein.rate === '180 €' && c.ein.bs === '30.000' && c.fragen.bs === '30.000' && c.fragen.modus === 'selbst' && c.fragen.land === 'Bayern' && d.ein.modus === 'tarif' && d.fragen.modus === 'tarif' && d.fragen.bs === '70.000', kurz([c.ein, c.fragen, d.ein, d.fragen]));
    const e = await alt({v: 2, bs: 'x', modus: 'quatsch', rate: {}, f: {zweck: 'nix', bs: -4, jahre: 'a', wichtig: 7}, wahl: 'gibtsnicht'});
    ok('kaputter_speicher', e.fragen.bs === '50.000' && e.ein.modus === 'tarif' && e.wahl.id === '' && !SCHLIMM.test(JSON.stringify([e.best, e.sparen, e.tilgen]).replace(/null/g, '')), kurz([e.fragen, e.ein, e.wahl]));
    await s.zu('merken');
  },
  // Handy und Tablet: nichts ragt heraus, das Ergebnis bleibt oben stehen
  async schmal() {
    await Promise.all([[320, 640], [390, 844], [700, 900], [1024, 800]].map(async ([w, h]) => {
      const s = await auf({w, h}, {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}}), p = s.page;
      if (!await p.evaluate(() => !!document.getElementById('bfsum'))) { ok('schmal_' + w, false, 'kein Finder'); await s.zu('schmal_' + w); return; }
      await druecke(p, 'bfm-selbst'); await schieb(p, 'bfjahre', 5); await schieb(p, 'bstr', 100);
      await p.evaluate(() => document.querySelector('#bsr-sh-xs button.bsk').click()); await p.waitForTimeout(200);
      const r = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, raus = [], klein = [], eng = [];
        for (const e of document.querySelectorAll('#bs-inhalt *')) {
          if (!e.checkVisibility() || e.closest('svg, .sr, [role=listbox]')) continue;
          const b = e.getBoundingClientRect();
          if (b.width && (b.right > W + 1 || b.left < -1)) raus.push((e.id || e.className || e.tagName) + ' ' + Math.round(b.right));
          if (e.matches('button, select, input:not([type=radio]):not([type=hidden]):not([type=checkbox]), .pill') && b.height < 43.5) klein.push((e.id || e.className) + ' ' + Math.round(b.height));
          if (e.childElementCount === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.matches('input')) eng.push((e.id || e.className || e.tagName) + ' ' + e.textContent.slice(0, 30));
        }
        return {quer: document.documentElement.scrollWidth - W, raus: raus.slice(0, 6), klein: klein.slice(0, 6), eng: eng.slice(0, 6)};
      });
      ok('schmal_' + w, r.quer <= 0 && !r.raus.length && !r.klein.length && !r.eng.length, kurz(r));
      if (w < 860) {
        const o = await p.evaluate(async () => { const e = document.querySelector('#bsbest .avgross'), f = document.getElementById('bfein'); window.scrollTo({top: f.getBoundingClientRect().top + scrollY - 260, behavior: 'instant'}); await new Promise(r => setTimeout(r, 120)); const b = e.getBoundingClientRect(); return {top: Math.round(b.top), h: Math.round(b.height), t: e.innerText.replace(/\s+/g, ' ')}; });
        ok('ergebnis_bleibt_oben_' + w, o.top >= 50 && o.top <= 70 && o.h < 130 && /\d,\d\d %/.test(o.t), kurz(o));
      }
      await s.zu('schmal_' + w);
    }));
  },
  // Computer: Ergebnis neben den Fragen, Grafiken nebeneinander
  async breit() {
    const s = await auf(), p = s.page;
    if (!await p.evaluate(() => !!document.getElementById('bfsum'))) { ok('breit_da', false, 'kein Finder'); await s.zu('breit'); return; }
    const r = await p.evaluate(() => { const b = i => { const r = document.getElementById(i).getBoundingClientRect(); return {x: r.left, y: r.top, r: r.right, u: r.bottom, w: r.width}; }; return {f: b('bfsum'), best: b('bsbest'), c1: b('bschart1'), c2: b('bschart2'), sum: b('bsum'), e2: b('bserg2')}; });
    ok('nebeneinander', r.best.x > r.f.r && r.e2.x > r.sum.r && r.c2.x > r.c1.r && Math.abs(r.c1.y - r.c2.y) < 3 && Math.abs(r.c1.w - r.c2.w) < 3, kurz(r));
    // Sagt der Regler etwas anderes als das Feld, wäre das verwirrend: alle Knöpfe einmal durch, nichts bleibt hängen
    const hell = await auf({theme: 'light'}, {lokal: {v: 2, modus: 'hell', t: 5}});
    const k = await hell.page.evaluate(() => { const c = e => getComputedStyle(e); return [c(document.querySelector('#bsbest')).backgroundColor, c(document.querySelector('#bs-finder .avh i')).backgroundColor]; });
    ok('eigene_farbe', new Set(k).size === 2 && !k.includes('rgba(0, 0, 0, 0)'), kurz(k));
    await hell.zu('hell');
    await s.zu('breit');
  },
  // Jeder Tarif in jeder Sparweise: nie Programmreste oder leere Zahlen
  async unsinn() {
    const s = await auf(), p = s.page;
    const r = await p.evaluate(async schlimm => {
      if (!document.getElementById('bsang')) return {n: 0, weg: ['kein Rechner']};
      const S = new RegExp(schlimm), weg = [], h = document.getElementById('bsang');
      let n = 0;
      for (const id of window.anlage.bsv.keys()) for (const m of ['tarif', 'schnell', 'selbst']) {
        h.value = id; h.dispatchEvent(new Event('change', {bubbles: true}));
        document.getElementById('bsm-' + m).click();
        const t = document.getElementById('bs-rechner').innerText; n++;
        const e = S.exec(t) || / {2,}[.,]|\.\.|: *\n|, ,/.exec(t.replace(/\n+/g, '\n').replace(/\.\.\./g, ''));
        if (e && weg.length < 6) weg.push([id, m, t.slice(Math.max(0, e.index - 60), e.index + 40)]);
        if (n % 40 === 0) await new Promise(r => setTimeout(r));
      }
      return {n, weg};
    }, SCHLIMM.source);
    ok('kein_unsinn', r.n === 79 * 3 && !r.weg.length, kurz(r));
    await s.zu('unsinn');
  },
};
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monatAb = m => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + m); return MONATE[d.getMonth()] + ' ' + d.getFullYear(); };
const dauerLang = m => { const j = Math.floor(m / 12), r = m % 12, J = `${j} ${j === 1 ? 'Jahr' : 'Jahren'}`, M = `${r} ${r === 1 ? 'Monat' : 'Monaten'}`; return j && r ? J + ' und ' + M : j ? J : M; };

(async () => {
  for (const n of (process.env.NUR || Object.keys(LAEUFE).join()).split(',')) await LAEUFE[n]().catch(e => ok(n + '_abbruch', false, String(e?.stack || e).slice(0, 700)));
  ende();
})();
