// Rente (#rente): Rentenrechner in vier Schritten (gesetzliche Rente, ganze Rente, Ausgaben im Alter, Rentenlücke), Wissen, alle Wege dorthin.
// Das Rechenwerk (rente-rechnen.js) prüft tests/web/rente.test.mjs an Beispielen aus den Quellen. Hier geht es darum, dass die Seite die Angaben richtig
// hineingibt und die Ergebnisse richtig zeigt.
// NUR=gesetzlich,gesamt,… führt einzelne Durchgänge aus.
const fs = require('fs'), path = require('path'), vm = require('vm');
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const W = {}, welt = vm.createContext({window: W});
for (const f of ['vorsorge-rechnen.js', 'rente-rechnen.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'), welt);
const R = W.anlageRente, V = W.anlageVorsorge;
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => String(JSON.stringify(x)).slice(0, 1200);
const nf = (v, d = 0) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d}).format(v);
const eur = v => nf(Math.round(v)) + ' €';
const zahl = s => { const m = /([−-]?)\s*([\d.]+(?:,\d+)?)/.exec(String(s ?? '')); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN; };
const nah = (a, b, d) => Number.isFinite(a) && Math.abs(a - b) <= d;
const rund = v => Math.abs(v) < 1e4 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;  // Beträge, die erst in vielen Jahren da sind
const summe = o => Object.values(o).reduce((s, v) => s + v, 0);

/* ---------- Startwerte, die auf der Seite stehen ---------- */
let HEUTE = '', JAHR = 0;
const START = () => ({heute: HEUTE, geb: JAHR - 35, start: 0, art: 'schaetzen', brutto: 45000, beginn: 20, luecken: 3, kinder: 0, erzogen: true, info: 0, lange: false, steigt: 1.7, infl: 2,
  kv: 'pflicht', pkv: 0, paar: false, partner: 0, teile: [], bis: 95, zins: 2.5});
const rechne = x => R.rechne({...START(), ...x});
const ABGELT = 100 * (1.055 + .09) / (4 + .09);  // mit Soli und 9 % Kirchensteuer, wie im Steuerrechner am Anfang
// Durchschnitt aller Alleinlebenden und Paare ohne Kinder (Statistisches Bundesamt, EVS 2023), auf fünf Euro gerundet
const ALLEIN = {miete: 815, essen: 255, restaurant: 65, gesund: 60, mobil: 195, hobby: 60, kleidung: 60, moebel: 75, telefon: 110, sonst: 85, urlaub: 1640 / 12};
const PAAR = {miete: 1280, essen: 495, restaurant: 155, gesund: 155, mobil: 425, hobby: 160, kleidung: 115, moebel: 170, telefon: 150, sonst: 145, urlaub: 3270 / 12};

/* ---------- Seite bedienen und lesen ---------- */
const REG = {geb: 'rtgeb', start: 'rtstart', infl: 'rtinfl', steigt: 'rtsteigt', beginn: 'rtbeginn', luecken: 'rtluecken', anteil: 'rtanteil', bis: 'rtbis', rendite: 'rtrendite',
  brutto: 'rtbrutto', info: 'rtinfo', partner: 'rtpartner', pkv: 'rtpkv', netto: 'rtnetto'};
const WAHL = {familie: 'rtf-', kinder: 'rtk-', art: 'rta-', kv: 'rtv-', modus: 'rtm-', wohnen: 'rtw-'}, SCHALTER = {erzogen: 'rterz', lange: 'rtlang'};
const stell = async (p, o, ms = 160) => {
  await p.evaluate(([o, REG, WAHL, SCHALTER]) => {
    const $ = i => { const e = document.getElementById(i); if (!e) throw Error('fehlt: ' + i); return e; }, ev = (e, t) => e.dispatchEvent(new Event(t, {bubbles: true}));
    const setz = (id, v) => { const e = $(id); e.value = String(v); ev(e, 'input'); ev(e, 'change'); }, tipp = id => { const l = document.querySelector(`label[for="${id}"]`); if (!l) throw Error('fehlt: ' + id); l.click(); };
    for (const [k, v] of Object.entries(o)) {
      if (REG[k]) setz(REG[k], v);
      else if (WAHL[k]) tipp(WAHL[k] + v);
      else if (SCHALTER[k]) { const e = $(SCHALTER[k]); if (e.checked !== v) e.click(); }
      else if (k.startsWith('p_')) setz('rtp-' + k.slice(2), v);
      else throw Error('unbekannt: ' + k);
    }
  }, [o, REG, WAHL, SCHALTER]);
  await p.waitForTimeout(ms);
};
// Eine weitere Rente anlegen und ihre Felder füllen; liefert ihre Kennung
const dazu = async (p, art, felder = {}) => {
  const id = await p.evaluate(art => { document.querySelector(`.rtplus[data-art="${art}"]`).click(); return [...document.querySelectorAll('#rtteile > li')].pop().dataset.id; }, art);
  await felderSetzen(p, id, felder);
  return id;
};
const felderSetzen = async (p, id, felder, ms = 160) => {
  await p.evaluate(([id, felder]) => {
    const ev = (e, t) => e.dispatchEvent(new Event(t, {bubbles: true}));
    for (const [k, v] of Object.entries(felder)) {
      if (k === 'basis' || k === 'quelle') { const l = document.querySelector(`label[for="rtt-${id}-${k}-${v}"]`); if (!l) throw Error(`fehlt: ${id} ${k} ${v}`); l.click(); }
      else { const e = document.getElementById(`rtt-${id}-${k}`); if (!e) throw Error(`fehlt: ${id} ${k}`); e.value = String(v); ev(e, 'input'); ev(e, 'change'); }
    }
  }, [id, felder]);
  await p.waitForTimeout(ms);
};
const lies = p => p.evaluate(() => {
  const g = s => String(s ?? '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), T = (e, s) => g(e?.querySelector(s)?.textContent);
  const zu = e => !e || !e.getClientRects().length;
  return [null, ...[1, 2, 3, 4].map(n => { const e = document.getElementById('rterg' + n); return {kopf: T(e, '.avg1'), zahl: T(e, '.avg2'), unter: T(e, '.avg3'),
    zeilen: Object.fromEntries([...(e?.querySelectorAll('dt') || [])].map(d => [g(d.textContent), g(d.nextElementSibling.textContent)])),
    balken: [...(e?.querySelectorAll('.segbar i') || [])].map(i => parseFloat(i.style.flexGrow)), hin: [...(e?.querySelectorAll('.avhin') || [])].map(x => g(x.textContent)),
    vgl: [...(e?.querySelectorAll('.cr') || [])].map(c => [g(c.querySelector('span b').textContent), g(c.querySelector(':scope > b').textContent), parseFloat(c.querySelector('i').style.width)]), zu: zu(e?.querySelector('.avg2'))}; })];
});
const hat = (e, re) => e.hin.some(t => re.test(t));
const wert = (p, id) => p.evaluate(id => { const e = document.getElementById(id), w = document.getElementById(id + '-w'); return {v: e.value, min: e.min, max: e.max, text: (w?.textContent || '').replace(/\u00a0/g, ' '), zu: !e.getClientRects().length}; }, id);
const sichtbar = (p, id) => p.evaluate(id => { const e = document.getElementById(id); return !!e && !!e.getClientRects().length; }, id);
const geh = async (p, h, ms = 900) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
const auf = async (opts = {}, zusatz) => {
  const s = await seite({hash: '#rente', w: 1280, h: 900, warte: 1300, ...opts}, {...RUHIG, ...zusatz});
  if (!await s.page.$('#v-rente')) { ok('bereich_da', false, 'Den Bereich gibt es noch nicht'); await s.zu('bereich'); ende(); }
  [HEUTE, JAHR] = await s.page.evaluate(() => { const d = new Date(), z = n => String(n).padStart(2, '0'); return [`${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, d.getFullYear()]; });
  return s;
};

const LAEUFE = {
  async gesetzlich() {
    const s = await auf(), p = s.page;
    const da = await p.evaluate(() => ({h1: document.querySelector('#v-rente h1').textContent, nav: [...document.querySelectorAll('#v-rente .avsprung a')].map(a => a.getAttribute('href')), stufen: [...document.querySelectorAll('#v-rente .avh')].map(h => h.textContent.trim())}));
    ok('aufbau', da.h1 === 'Deine Rente' && da.nav.join() === '#rente-gesetzlich,#rente-gesamt,#rente-ausgaben,#rente-luecke,#rente-wissen' && da.stufen.length === 4 && /^1Gesetzliche Rente/.test(da.stufen[0]), kurz(da));
    // Stimmt das Ergebnis des ersten Schritts mit dem Rechenwerk überein?
    const pruef = async (name, x, mehr = () => true) => {
      const r = rechne(x), g = r.gesetz, [, e] = await lies(p);
      ok(name, nah(zahl(e.zahl), g.real, .51) && e.unter.includes(String(r.startjahr)) && e.unter.includes(eur(g.dann)) && nah(zahl(e.zeilen['Rentenpunkte']), g.punkte, .051) && nah(zahl(e.zeilen['Rente nach heutigen Werten']), g.heute, .51) && mehr(e, r), kurz([eur(g.real), eur(g.dann), g.punkte, e]));
      return e;
    };
    let e = await pruef('start', {});
    ok('start_texte', e.kopf === 'Im Monat, vor Abzügen' && /heutigem Geld/.test(e.unter) && e.zeilen['Wert je Punkt'] === nf(r0().w.rentenwert, 2) + ' €' && !('Abschlag' in e.zeilen) && !('Zuschlag' in e.zeilen) && hat(e, /1,7 %.*2 %/), kurz(e));
    function r0() { return rechne(); }
    ok('regler_anfang', kurz(await wert(p, 'rtgeb')) === kurz({v: String(JAHR - 35), min: String(JAHR - 69), max: String(JAHR - 16), text: `${JAHR - 35} (35 Jahre)`, zu: false}) && (await wert(p, 'rtstart')).text === '67 Jahre' && (await wert(p, 'rtstart')).v === '804', kurz([await wert(p, 'rtgeb'), await wert(p, 'rtstart')]));
    await stell(p, {brutto: 80000}); await pruef('gehalt', {brutto: 80000});
    await stell(p, {brutto: 150000}); e = await pruef('ueber_der_grenze', {brutto: 150000});
    ok('grenze_erklaert', hat(e, new RegExp(eur(r0().w.bbg).replace('.', '\\.'))), kurz(e.hin));
    await stell(p, {brutto: 45000, beginn: 25, luecken: 8}); await pruef('beitragsjahre', {beginn: 25, luecken: 8});
    await stell(p, {beginn: 20, luecken: 3, start: 756}); e = await pruef('mit_63', {start: 756}, e => e.zeilen['Abschlag'] === '−14,4 %');
    ok('mit_63_erklaert', hat(e, /35 Versicherungsjahre/) && hat(e, /4 Jahre früher/) && (await wert(p, 'rtstart')).text === '63 Jahre', kurz(e.hin));
    await stell(p, {start: 790}); e = await pruef('mit_65_10', {start: 790}); ok('monate', (await wert(p, 'rtstart')).text === '65 Jahre, 10 Monate' && hat(e, /14 Monate früher/), kurz([await wert(p, 'rtstart'), e.hin]));
    await stell(p, {start: 840}); e = await pruef('mit_70', {start: 840}, e => e.zeilen['Zuschlag'] === '+18 %'); ok('mit_70_erklaert', hat(e, /3 Jahre später/), kurz(e.hin));
    await stell(p, {start: 780, beginn: 18, luecken: 0}); e = await pruef('mit_45_jahren', {start: 780, beginn: 18, luecken: 0}, e => !('Abschlag' in e.zeilen)); ok('mit_45_erklaert', hat(e, /45 Beitragsjahre/) && !hat(e, /35 Versicherungsjahre/), kurz(e.hin));
    // Regulärer Beginn: Der Regler folgt dem Jahrgang, bis man ihn selbst stellt
    await stell(p, {start: 804, beginn: 20, luecken: 3, geb: 1960}); await pruef('jahrgang_1960', {geb: 1960, start: 0});
    ok('beginn_folgt_dem_jahrgang', (await wert(p, 'rtstart')).text === '66 Jahre, 4 Monate' && (await wert(p, 'rtstart')).min === String(Math.min(69, Math.max(63, JAHR - 1960)) * 12), kurz(await wert(p, 'rtstart')));
    await stell(p, {geb: JAHR - 20}); await pruef('mit_20', {geb: JAHR - 20}); ok('beginn_wieder_67', (await wert(p, 'rtstart')).v === '804' && (await wert(p, 'rtstart')).min === '756', kurz(await wert(p, 'rtstart')));
    await stell(p, {geb: JAHR - 35});
    ok('erziehung_erst_mit_kind', !await sichtbar(p, 'rterz'), 'Schalter ohne Kind zu sehen');
    await stell(p, {kinder: 2}); e = await pruef('zwei_kinder', {kinder: 2}); ok('kinder_erklaert', hat(e, /6 Punkte/) && await sichtbar(p, 'rterz'), kurz(e.hin));
    await stell(p, {erzogen: false}); await pruef('partner_erzieht', {kinder: 2, erzogen: false});
    await stell(p, {erzogen: true, kinder: 0, beginn: 50, luecken: 14}); e = (await lies(p))[1]; ok('unter_fuenf_jahren', e.zahl === '0 €' && hat(e, /fünf Beitragsjahre/) && !SCHLIMM.test(kurz(e)), kurz(e));
    await stell(p, {beginn: 20, luecken: 3, steigt: 3, infl: 1.5}); e = await pruef('steigt_schneller', {steigt: 3, infl: 1.5}); ok('steigt_schneller_erklaert', hat(e, /schneller/), kurz(e.hin));
    await stell(p, {steigt: 2, infl: 2}); e = await pruef('gleich_schnell', {steigt: 2, infl: 2}); ok('gleich_schnell_ohne_hinweis', !hat(e, /schneller|langsamer/), kurz(e.hin));
    await stell(p, {steigt: 1.7});
    // Renteninformation: fängt mit der Schätzung an, dann zählt der eigene Betrag
    await stell(p, {art: 'info'});
    const vor = zahl((await wert(p, 'rtinfo')).v);
    ok('info_felder', vor === Math.round(r0().gesetz.heute / 10) * 10 && await sichtbar(p, 'rtinfo') && !await sichtbar(p, 'rtbrutto') && !await sichtbar(p, 'rtlang'), kurz([vor, r0().gesetz.heute]));
    await stell(p, {info: 1752}); await pruef('info_betrag', {art: 'info', info: 1752});
    await stell(p, {start: 780}); await pruef('info_frueher', {art: 'info', info: 1752, start: 780}); ok('45_jahre_schalter', await sichtbar(p, 'rtlang'), 'Schalter fehlt bei Beginn mit 65');
    await stell(p, {lange: true}); await pruef('info_45_jahre', {art: 'info', info: 1752, start: 780, lange: true});
    await stell(p, {start: 760}); ok('45_jahre_nicht_vor_65', !await sichtbar(p, 'rtlang'), 'Schalter bei Beginn mit 63 zu sehen'); await pruef('info_mit_63', {art: 'info', info: 1752, start: 760, lange: true});
    await stell(p, {info: ''}); ok('info_leer', !SCHLIMM.test(kurz((await lies(p)).slice(1))) && (await lies(p))[1].zahl === '0 €', kurz((await lies(p))[1]));
    ok('45_jahre_satz', hat((await lies(p))[1], /ab 65 ohne Abzug/), kurz((await lies(p))[1].hin));
    await s.zu('gesetzlich');
  },

  async gesamt() {
    const s = await auf(), p = s.page;
    const pruef = async (name, x) => {
      const r = rechne(x), b = r.bei(r.ab), [, , e] = await lies(p);
      const abz = zahl(e.zeilen['Kranken- und Pflegeversicherung'] ?? '0'), st = zahl(e.zeilen['Steuern'] ?? '0');
      ok(name, nah(zahl(e.zahl), b.netto, .51) && e.unter.includes(eur(12 * b.netto)) && nah(-abz, b.kv, .51) && nah(-st, b.steuer, .51) && nah(zahl(e.zeilen[`${r.startjahr} auf dem Konto`]), b.netto * r.preise ** r.bisRente, .51), kurz([b, e]));
      return e;
    };
    let e = await pruef('start', {});
    ok('start_texte', e.kopf === 'So viel bekommst du im Monat' && /nach Abzügen/i.test(e.unter) && /im Jahr/.test(e.unter) && Object.keys(e.zeilen)[0] === 'Gesetzliche Rente', kurz(e));
    ok('knoepfe', (await p.$$eval('.rtplus', L => L.map(b => b.dataset.art).join())) === 'avd,rv,betrieb,riester,ruerup,lv,depot,miete,sonst', 'Knöpfe fehlen');
    // Jede Art einzeln
    const T = [
      ['rv', {betrag: 400}, {art: 'rv', betrag: 400, basis: 'dann'}, 'Private Rente'], ['rv', {betrag: 400, basis: 'heute', dyn: 2}, {art: 'rv', betrag: 400, basis: 'heute', dyn: 2}, 'Private Rente'],
      ['betrieb', {betrag: 350}, {art: 'betrieb', betrag: 350, basis: 'dann'}, 'Betriebsrente'], ['riester', {betrag: 200}, {art: 'riester', betrag: 200, basis: 'dann'}, 'Riester-Rente'],
      ['ruerup', {betrag: 500}, {art: 'ruerup', betrag: 500, basis: 'dann'}, 'Rürup-Rente'], ['lv', {betrag: 80000}, {art: 'lv', betrag: 80000, basis: 'dann'}, 'Lebensversicherung'],
      ['miete', {betrag: 600}, {art: 'miete', betrag: 600, basis: 'heute'}, 'Mieteinnahmen'], ['sonst', {betrag: 300}, {art: 'sonst', betrag: 300, basis: 'heute'}, 'Sonstiges'],
      ['depot', {betrag: 20000, rate: 100, rendite: 5}, {art: 'depot', betrag: R.vermoegen({heute: 20000, rate: 100, jahre: 32, rendite: 5, abgelt: ABGELT}), basis: 'dann'}, 'Depot und Sparplan'],
      ['avd', {quelle: 'selbst', betrag: 700, bis: 90}, {art: 'avd', betrag: 700, basis: 'dann', bis: 90}, 'Altersvorsorgedepot']];
    for (const [art, felder, teil, zeile] of T) {
      const id = await dazu(p, art, felder), n = 'mit_' + art + (felder.dyn ? '_steigend' : '');
      e = await pruef(n, {teile: [teil]});
      const r = rechne({teile: [teil]});
      ok(n + '_zeile', nah(zahl(e.zeilen[zeile]), r.bei(67).teile[0], .51) && e.balken.length === 2, kurz([r.bei(67).teile, e.zeilen, e.balken]));
      await p.click(`#rtteile button[data-weg="${id}"]`); await p.waitForTimeout(80);
    }
    await pruef('alles_wieder_weg', {}); ok('liste_leer', !(await p.$$('#rtteile > li')).length, 'Zeilen übrig');
    // Zwei gleiche und verschiedene zusammen, mit allen Arten der Krankenversicherung
    await dazu(p, 'rv', {betrag: 400}); await dazu(p, 'rv', {betrag: 150, basis: 'heute'}); await dazu(p, 'betrieb', {betrag: 600}); await dazu(p, 'miete', {betrag: 500});
    const L = [{art: 'rv', betrag: 400, basis: 'dann'}, {art: 'rv', betrag: 150, basis: 'heute'}, {art: 'betrieb', betrag: 600, basis: 'dann'}, {art: 'miete', betrag: 500, basis: 'heute'}];
    await pruef('mehrere', {teile: L});
    await stell(p, {kv: 'freiwillig'}); await pruef('freiwillig', {teile: L, kv: 'freiwillig'});
    ok('pkv_feld_zu', !await sichtbar(p, 'rtpkv'), 'Feld für den Beitrag zu früh da');
    await stell(p, {kv: 'privat'}); e = await pruef('privat_ohne_beitrag', {teile: L, kv: 'privat'}); ok('privat_hinweis', hat(e, /Beitrag/) && await sichtbar(p, 'rtpkv'), kurz(e.hin));
    await stell(p, {pkv: 520}); await pruef('privat', {teile: L, kv: 'privat', pkv: 520});
    await stell(p, {kv: 'pflicht', kinder: 1}); await pruef('mit_kind', {teile: L, kinder: 1});
    // Zu zweit: Rente des Partners, gemeinsame Steuer
    ok('partner_erst_zu_zweit', !await sichtbar(p, 'rtpartner'), 'Feld ohne Partner zu sehen');
    await stell(p, {familie: 'paar', partner: 1200}); e = await pruef('zu_zweit', {teile: L, kinder: 1, paar: true, partner: 1200});
    ok('zu_zweit_texte', e.kopf === 'So viel bekommt ihr im Monat' && 'Rente deines Partners' in e.zeilen, kurz(e));
    // Nach dem Neuladen ist alles noch da
    const davor = await lies(p);
    await p.reload(); await p.waitForTimeout(1500);
    const danach = await lies(p);
    ok('neu_geladen', kurz(davor) === kurz(danach) && (await p.$$('#rtteile > li')).length === 4, kurz([davor[2], danach[2]]));
    await s.zu('gesamt');
  },

  // Altersvorsorgedepot: Der Betrag kommt aus dem Rechner nebenan und geht mit dessen Angaben mit
  async depotrechner() {
    const s = await auf(), p = s.page;
    const avd = (eigen, alter, ab, bis = 85) => { const x = V.sparen({eigen, alter, rente: ab, kinder: [], kgBis: 18, paar: false, partner: null, zve: 45000, anlegen: false, rendite: 6, art: 'frei', kosten: .15, fix: 0});
      const y = V.rente(x, {rente: ab, form: 'plan', bis, rendite: 3, faktor: 25, einmal: 0, satz: 100, jahre: x.jahre}); return {monat: y.monat, pflichtig: 1 - y.monatNetto / y.monat}; };
    const id = await dazu(p, 'avd');
    const pruef = async (name, x, eigen, ab = 67) => {
      const a = JAHR - (x.geb || JAHR - 35), y = avd(eigen, a, ab), t = {art: 'avd', betrag: y.monat, pflichtig: y.pflichtig, basis: 'dann', bis: 85, von: ab === 65 ? 65 : undefined}, r = rechne({...x, teile: [t]}), b = r.bei(r.ab), [, , e, , l] = await lies(p);
      ok(name, nah(zahl(e.zahl), b.netto, 1.01), kurz([b, e]));
      return [e, l, r];
    };
    let [e, l] = await pruef('aus_dem_rechner', {}, 150);
    const zeile = await p.evaluate(id => { const li = document.querySelector(`#rtteile > li[data-id="${id}"]`), a = li.querySelector('a'); return {text: li.textContent.replace(/[\u00a0\s]+/g, ' '), href: a?.getAttribute('href')}; }, id);
    ok('woher_steht_da', /150 € im Monat/.test(zeile.text) && zeile.text.includes(eur(avd(150, 35, 67).monat)) && zeile.href === '#altersvorsorge-rechner', kurz(zeile));
    ok('ende_mit_85', /85/.test(l.unter) && /Altersvorsorgedepot/.test(l.unter), kurz(l));
    // Die Förderung gibt es je Person nur einmal: allein kein zweites Depot, zu zweit eins für den Partner, unter 150 € den Rest
    const hebel = () => p.evaluate(() => document.querySelector('#rthebel > li[data-h=avd]')?.textContent.replace(/[\u00a0\s]+/g, ' ').trim() || '');
    const nebenan = async v => { await geh(p, 'altersvorsorge-rechner', 700); await p.evaluate(v => { const e = document.getElementById('aveigen'); e.value = v; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, {bubbles: true})); }, v); await geh(p, 'rente', 700); };
    ok('kein_zweites_depot', await hebel() === '', await hebel());
    await stell(p, {familie: 'paar'});
    ok('partner_kann_auch', /ins Altersvorsorgedepot deines Partners/.test(await hebel()), await hebel());
    await stell(p, {familie: 'allein'});
    await nebenan(50);
    ok('rest_bis_150', /^Mit mehr Förderung.*Monat ?100 € mehr ins Altersvorsorgedepot/.test(await hebel()), await hebel());
    await felderSetzen(p, id, {quelle: 'selbst', betrag: 500});
    ok('selbst_kein_zweites_depot', await hebel() === '', await hebel());
    await felderSetzen(p, id, {quelle: 'rechner'});
    // Im Rechner nebenan mehr sparen: Hier kommt mehr heraus
    await geh(p, 'altersvorsorge-rechner', 900);
    await p.evaluate(() => { const e = document.getElementById('aveigen'); e.value = 300; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, {bubbles: true})); });
    await geh(p, 'rente', 900);
    await pruef('nebenan_geaendert', {}, 300);
    // Eigenes Alter: Es zählt das aus dem Rentenrechner
    await stell(p, {geb: JAHR - 50}); await pruef('mit_50', {geb: JAHR - 50}, 300);
    // Mit 63 in Rente: Das Depot zahlt erst ab 65
    await stell(p, {geb: JAHR - 35, start: 756});
    let r; [e, l, r] = await pruef('mit_63_noch_nichts', {start: 756}, 300, 65);
    ok('ab_65_dazu', hat(e, /Ab 65.*Altersvorsorgedepot/) && zahl(e.zeilen['Altersvorsorgedepot'] ?? '0') === 0 && /Ab 65/.test(l.unter), kurz([e.hin, l.unter]));
    await s.zu('depotrechner');
  },

  async ausgaben() {
    const s = await auf(), p = s.page;
    const pruef = async (name, soll, r = rechne()) => {
      const [, , , e] = await lies(p);
      ok(name, nah(zahl(e.zahl), soll, .51) && e.unter.includes(eur(12 * soll)) && nah(zahl(e.zeilen['Mit 67']), rund(soll * r.preise ** r.bisRente), 1), kurz([soll, soll * r.preise ** r.bisRente, e]));
      return e;
    };
    let e = await pruef('start', summe(ALLEIN));
    ok('start_ist_der_schnitt', nah(summe(ALLEIN), 1918, 2) && nah(summe(PAAR), 3523, 1) && e.kopf === 'So viel brauchst du im Monat' && /heutigem Geld/.test(e.unter), kurz([summe(ALLEIN), summe(PAAR), e]));
    const gruppen = {Wohnen: ALLEIN.miete, Essen: ALLEIN.essen + ALLEIN.restaurant, 'Urlaub und Freizeit': ALLEIN.urlaub + ALLEIN.hobby, Gesundheit: ALLEIN.gesund, 'Auto, Bus und Bahn': ALLEIN.mobil, 'Alles andere': ALLEIN.kleidung + ALLEIN.moebel + ALLEIN.telefon + ALLEIN.sonst};
    ok('gruppen', Object.entries(gruppen).every(([k, v]) => nah(zahl(e.zeilen[k]), v, .51)) && e.balken.length === 6 && nah(summe(e.balken), summe(ALLEIN), 4), kurz([gruppen, e]));
    // Jeder Posten zählt
    const jetzt = {...ALLEIN};
    for (const [k, v] of Object.entries({miete: 1000, essen: 400, restaurant: 120, gesund: 180, mobil: 0, hobby: 90, kleidung: 40, moebel: 30, telefon: 80, sonst: 200})) { jetzt[k] = v; await stell(p, {['p_' + k]: v}, 60); await pruef('posten_' + k, summe(jetzt)); }
    await stell(p, {p_reisen: 3, p_reise: 900}); jetzt.urlaub = 3 * 900 / 12; await pruef('urlaub_dreimal', summe(jetzt));
    ok('urlaub_erklaert', /225 € im Monat/.test(await p.evaluate(() => document.getElementById('rtphin').textContent.replace(/\u00a0/g, ' '))), 'Hinweis fehlt');
    await stell(p, {p_reisen: 0}); jetzt.urlaub = 0; await pruef('kein_urlaub', summe(jetzt));
    // Eigene vier Wände: Nebenkosten und Rücklage statt Miete
    await stell(p, {wohnen: 'eigen'}); ok('eigen_felder', await sichtbar(p, 'rtp-neben') && await sichtbar(p, 'rtp-rueck') && !await sichtbar(p, 'rtp-miete'), 'falsche Felder');
    await pruef('eigen', summe({...jetzt, miete: 350 + 200}));
    await stell(p, {p_neben: 420, p_rueck: 0}); await pruef('eigen_verstellt', summe({...jetzt, miete: 420}));
    await stell(p, {wohnen: 'miete'}); await pruef('wieder_miete', summe(jetzt));
    await s.zu('ausgaben');

    const t = await auf(), q = t.page;
    // Zu zweit gelten andere Startwerte; was man selbst gestellt hat, bleibt
    const pq = async (name, soll) => { const [, , , e] = await lies(q); ok(name, nah(zahl(e.zahl), soll, .51), kurz([soll, e])); return e; };
    await stell(q, {familie: 'paar'}); e = await pq('paar', summe(PAAR)); ok('paar_texte', e.kopf === 'So viel braucht ihr im Monat' && e.vgl.length === 2 && /Paare ohne Kinder/.test(e.vgl[1][0]) && e.vgl[1][1] === '3.523 €', kurz(e));
    await stell(q, {p_essen: 700}); await stell(q, {familie: 'allein'}); await pq('eigener_wert_bleibt', summe({...ALLEIN, essen: 700}));
    e = (await lies(q))[3]; ok('vergleich_allein', /Alleinlebende/.test(e.vgl[1][0]) && e.vgl[1][1] === '1.918 €', kurz(e.vgl));
    ok('marke_am_schnitt', await q.evaluate(() => [...document.querySelectorAll('#rtp-essen')].every(i => /255/.test(i.closest('.rgl').querySelector('.rglm').textContent))), 'Marke fehlt');
    // Faustregel: 80 % vom Netto, das Netto kommt geschätzt aus dem Gehalt
    await stell(q, {modus: 'faust'});
    const netto = Math.round(R.nettoHeute(45000, {heute: HEUTE, kinder: 0}) / 10) * 10;
    e = await pq('faustregel', .8 * netto); ok('faust_felder', zahl((await wert(q, 'rtnetto')).v) === netto && !await sichtbar(q, 'rtp-essen') && e.balken.length === 0, kurz([netto, await wert(q, 'rtnetto')]));
    await stell(q, {netto: 3000, anteil: 70}); await pq('faustregel_eigen', 2100);
    await stell(q, {modus: 'liste'}); await pq('zurueck_zur_liste', summe({...ALLEIN, essen: 700}));
    // Teurer wird es mit der Inflation
    await stell(q, {infl: 3}); e = (await lies(q))[3]; const r = rechne({infl: 3});
    ok('inflation', nah(zahl(e.zeilen['Mit 67']), rund(summe({...ALLEIN, essen: 700}) * 1.03 ** 32), 1) && nah(zahl(e.zeilen['Mit 85']), rund(summe({...ALLEIN, essen: 700}) * 1.03 ** 50), 1) && r.preise === 1.03, kurz(e.zeilen));
    await t.zu('ausgaben_zu_zweit');
  },

  async luecke() {
    const s = await auf(), p = s.page;
    const bedarf = summe(ALLEIN);
    const pruef = async (name, x, need = bedarf, {bis = 95, rendite = 6} = {}) => {
      const r = rechne({...x, bis}), l = R.luecke(r, need, {bis, zins: 2.5}), [, , , , e] = await lies(p);
      const H = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#rthebel > li')].map(li => [li.dataset.h, li.textContent.replace(/[\u00a0\s]+/g, ' ').trim()])));
      ok(name, nah(zahl(e.zahl), Math.abs(l.monat), .51) && (l.monat > 0 ? /fehlen/ : /übrig/).test(e.kopf), kurz([l, e]));
      if (l.kapital > 0) {
        const etf = R.sparrate(l.kapital, r.bisRente, rendite, ABGELT);
        ok(name + '_vermoegen', nah(zahl(e.zeilen[`Nötig mit ${Math.floor(r.ab)}`]), rund(l.kapital), 1) && nah(zahl(e.zeilen['In heutigem Geld']), rund(l.heute), 1), kurz([l, e.zeilen]));
        if (etf !== null) ok(name + '_etf', H.etf && nah(zahl(/([\d.]+) € im Monat/.exec(H.etf)?.[1]), etf, .51), kurz([etf, H]));
      }
      return {e, H, r, l};
    };
    let {e, H, r, l} = await pruef('start', {});
    ok('start_texte', e.kopf === 'Dir fehlen im Monat' && e.vgl.length === 2 && e.vgl[0][0] === 'Das brauchst du' && nah(zahl(e.vgl[0][1]), bedarf, .51) && nah(zahl(e.vgl[1][1]), r.bei(67).netto, .51), kurz(e));
    // Mit Förderung: bis 150 € ins Altersvorsorgedepot, der Rest in ETFs. Zusammen weniger als nur mit ETFs
    const f = R.mitFoerderung(START(), bedarf, {bis: 95, zins: 2.5, rendite: 6, abgelt: ABGELT, zve: R.zve(45000, {heute: HEUTE, kinder: 0})}), z = re => zahl(re.exec(H.avd)?.[1]);
    ok('avd_hebel', nah(z(/([\d.]+) € im Monat/), f.eigen + f.etf, .51) && nah(z(/([\d.]+) € ins Altersvorsorgedepot/), f.eigen, .51) && nah(z(/([\d.]+) € in ETFs/), f.etf, .51) && nah(z(/([\d.]+) € vom Staat/), f.staat, .51)
      && z(/([\d.]+) € im Monat/) < zahl(/([\d.]+) € im Monat/.exec(H.etf)[1]), kurz([f, H]));
    const spaeter = R.luecke(rechne({start: 816}), bedarf, {bis: 95, zins: 2.5}).monat;
    ok('ein_jahr_spaeter', nah(zahl(/([\d.]+) € weniger/.exec(H.spaeter)?.[1]), l.monat - spaeter, 1.01), kurz([l.monat - spaeter, H]));
    // Verlauf über das Alter
    const c = await p.evaluate(() => { const b = document.getElementById('rtchart'), g = b.getBoundingClientRect(); return {linien: b.querySelectorAll('path.ln').length, flaeche: b.querySelectorAll('path.bd').length, w: g.width, label: b.getAttribute('aria-label'), achse: [...b.querySelectorAll('text.ax')].map(t => t.textContent)}; });
    ok('grafik', c.linien === 2 && c.flaeche === 1 && c.w > 500 && /67/.test(c.achse.join()) && /95/.test(c.achse.join()) && !SCHLIMM.test(kurz(c)), kurz(c));
    await stell(p, {bis: 88}); await pruef('bis_88', {}, bedarf, {bis: 88});
    await stell(p, {bis: 95, rendite: 4}); await pruef('rendite_4', {}, bedarf, {rendite: 4});
    await stell(p, {rendite: 6});
    // Lücke, die erst mit 85 aufgeht
    const id = await dazu(p, 'avd', {quelle: 'selbst', betrag: 2600, bis: 85});
    const T = [{art: 'avd', betrag: 2600, basis: 'dann', bis: 85}];
    ({e, r} = await pruef('erst_reicht_es', {teile: T}));
    const ph = R.phasen(r, bedarf, 95);
    ok('ab_85_fehlt_etwas', /übrig/.test(e.kopf) && /Ab 85/.test(e.unter) && nah(zahl(/([\d.]+) €/.exec(e.unter)?.[1]), ph[1].luecke, .51) && /Altersvorsorgedepot/.test(e.unter), kurz([ph, e]));
    // Knapp genug im ersten Jahr: Weil die Preise schneller steigen als die Rente, reicht es schon lange vor 85 nicht mehr
    await felderSetzen(p, id, {betrag: 1900});
    ({e, l} = await pruef('erst_knapp', {teile: [{art: 'avd', betrag: 1900, basis: 'dann', bis: 85}]}));
    ok('preise_steigen_schneller', l.monat < 0 && l.ab > 68 && l.ab < 84 && new RegExp(`Ab ${Math.ceil(l.ab)} reicht es nicht mehr, weil die Preise schneller steigen als deine Rente\\. Ab 85 fehlen`).test(e.unter), kurz([l, e.unter]));
    // Reicht es davor schon, bleibt mit einem weiteren Teil mehr übrig, ohne ihn weniger
    const mehr = await dazu(p, 'sonst', {betrag: 3000});
    ({e} = await pruef('immer_genug', {teile: [{art: 'avd', betrag: 1900, basis: 'dann', bis: 85}, {art: 'sonst', betrag: 3000, basis: 'heute'}]}));
    ok('bleibt_weniger_uebrig', /Ab 85 bleibt weniger übrig, weil das Altersvorsorgedepot dann endet\./.test(e.unter) && !/reicht/.test(e.unter), kurz(e.unter));
    await stell(p, {start: 756});
    ({e} = await pruef('immer_genug_63', {start: 756, teile: [{art: 'avd', betrag: 1900, basis: 'dann', bis: 85, von: 65}, {art: 'sonst', betrag: 3000, basis: 'heute'}]}));
    ok('bleibt_mehr_uebrig', /Ab 65 bleibt mehr übrig, weil das Altersvorsorgedepot dann dazukommt\./.test(e.unter) && !/reicht/.test(e.unter), kurz(e.unter));
    await stell(p, {start: 804});
    await p.click(`#rtteile button[data-weg="${mehr}"]`);
    await p.click(`#rtteile button[data-weg="${id}"]`);
    // Es reicht: kein Sparbetrag, keine Fläche
    await dazu(p, 'sonst', {betrag: 1500});
    ({e, H} = await pruef('es_reicht', {teile: [{art: 'sonst', betrag: 1500, basis: 'heute'}]}));
    ok('es_reicht_texte', e.kopf === 'Im Monat bleiben übrig' && !H.etf && !H.avd && !('In heutigem Geld' in e.zeilen) && await p.evaluate(() => !document.querySelector('#rtchart path.bd')), kurz([e, H]));
    // Kurz vor der Rente: zum Sparen keine Zeit mehr
    await p.evaluate(() => document.querySelector('#rtteile button[data-weg]').click());
    await stell(p, {geb: JAHR - 67, start: 804});
    ({e, H} = await pruef('schon_67', {geb: JAHR - 67, start: 804})); ok('schon_67_texte', !H.etf && !H.avd && !SCHLIMM.test(kurz([e, H])), kurz([e, H]));
    await s.zu('luecke');
  },

  async wissen() {
    const s = await auf(), p = s.page;
    const x = await p.evaluate(() => ({fragen: [...document.querySelectorAll('#rt-wissen details')].map(d => [d.querySelector('summary').textContent, d.querySelector('div').textContent.replace(/[\u00a0\s]+/g, ' '), [...d.querySelectorAll('a')].map(a => a.href)]),
      links: [...document.querySelectorAll('#v-rente a[href^="http"]')].map(a => [a.href, a.rel, a.target]), text: document.getElementById('v-rente').innerText}));
    ok('fragen', x.fragen.length >= 9 && x.fragen.every(([t, h, q]) => t.length > 8 && h.length > 80 && q.length > 0), kurz(x.fragen.map(f => [f[0], f[1].length, f[2].length])));
    const alles = x.fragen.map(f => f.join(' ')).join(' ');
    for (const [n, re] of [['regelaltersgrenze', /67/], ['ab_63', /63/], ['punkte', /51\.944 €|53\.452 €/], ['muetterrente', /drei Punkte/], ['steuern', /84 %/], ['krankenkasse', /8,75 %/], ['aktivrente', /2\.000 €/], ['pflegeheim', /3\.364 €/], ['rentenniveau', /48 %/], ['reform_nur_entwurf', /Entwurf/], ['so_rechnen_wir', /2,5 %/]]) ok('wissen_' + n, re.test(alles), alles.slice(0, 300));
    ok('links_sicher', x.links.length > 8 && x.links.every(([h, r, t]) => h.startsWith('https://') && /noopener/.test(r) && t === '_blank'), kurz(x.links));
    ok('text_sauber', !SCHLIMM.test(x.text) && !/veröffentlich/i.test(x.text), (SCHLIMM.exec(x.text) || [''])[0] + ' ' + x.text.slice(0, 200));
    await s.zu('wissen');
  },

  // Alle Wege dorthin: Adresse, Kachel, Seitenleiste, Suche, Finder, Sprungleiste, Altersvorsorge
  async wege() {
    const s = await auf({hash: '#start'}), p = s.page;
    for (const [h, teil] of [['rente', ''], ['rentenrechner', ''], ['rente-gesamt', 'gesamt'], ['rentenluecke', 'luecke'], ['rentenlücke', 'luecke'], ['ausgabenrechner', 'ausgaben'], ['gesetzliche-rente', 'gesetzlich'], ['rente-wissen', 'wissen']]) {
      await geh(p, 'start', 300); await geh(p, h, 900);
      const x = await p.evaluate(t => { const e = t && document.getElementById('rt-' + t), r = e && e.getBoundingClientRect(); return {v: document.body.dataset.view, oben: r ? Math.round(r.top) : null, y: Math.round(scrollY), nav: document.querySelector('.sbnav [aria-current]')?.getAttribute('href')}; }, teil);
      ok('adresse_' + h, x.v === 'rente' && x.nav === '#rente' && (teil ? x.oben > -40 && x.oben < 90 : x.y === 0), kurz(x));
    }
    await geh(p, 'start', 700);
    const k = await p.evaluate(() => { const L = [...document.querySelectorAll('.tiles > .tile')], t = L[0]; return {erste: t.className, name: t.querySelector('h3').textContent, zahl: t.querySelector('.tbig').textContent.replace(/\u00a0/g, ' '), worte: t.querySelector('.tlive').textContent, bild: !!t.querySelector('svg.bild')}; });
    ok('kachel_zuerst', /t-rt/.test(k.erste) && k.name === 'Rente' && /\d/.test(k.zahl) && k.worte.length > 3 && k.bild, kurz(k));
    await p.click('.t-rt a.tcl'); await p.waitForTimeout(1500);
    ok('kachel_fuehrt_hin', await p.evaluate(() => document.body.dataset.view) === 'rente', 'Kachel öffnet den Bereich nicht');
    for (const [t, re] of [['rentenrechner', /Rentenrechner/], ['rentenlücke', /Rentenlücke/], ['ausgaben im alter', /Ausgaben/], ['gesetzliche rente', /Gesetzliche Rente/], ['rente', /Rentenrechner/]]) {
      await geh(p, 'start', 300);
      await p.fill('#gsuche', t); await p.waitForTimeout(350);
      const erst = await p.evaluate(() => { const li = document.querySelector('#gsliste [role=option]'); return li ? li.textContent.replace(/[\u00a0\s]+/g, ' ') : ''; });
      ok('suche_' + t.replace(/ /g, '_'), re.test(erst), erst);
      if (re.test(erst)) { await p.evaluate(() => document.querySelector('#gsliste [role=option]').click()); await p.waitForTimeout(900); ok('suche_oeffnet_' + t.replace(/ /g, '_'), await p.evaluate(() => document.body.dataset.view) === 'rente', await p.evaluate(() => location.hash)); }
    }
    await geh(p, 'altersvorsorge', 900);
    ok('link_von_der_altersvorsorge', await p.evaluate(() => !!document.querySelector('#v-vorsorge a[href^="#rente"]')), 'kein Link zum Rentenrechner');
    await geh(p, 'rente', 900);
    // Sprungleiste, auch zweimal auf denselben Teil
    for (const teil of ['luecke', 'gesetzlich', 'gesetzlich', 'wissen']) {
      await p.evaluate(() => scrollTo({top: 0, behavior: 'instant'})); await p.waitForTimeout(80);
      await p.evaluate(t => document.querySelector(`#v-rente .avsprung a[href="#rente-${t}"]`).click(), teil); await p.waitForTimeout(700);
      const oben = await p.evaluate(t => Math.round(document.getElementById('rt-' + t).getBoundingClientRect().top), teil);
      ok('sprung_' + teil, (oben > -40 && oben < 90) || await p.evaluate(() => Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY) < 3), String(oben));
    }
    await s.zu('wege');
  },

  async zuruecksetzen() {
    const s = await auf(), p = s.page;
    const erst = kurz(await lies(p));
    await stell(p, {brutto: 70000, geb: JAHR - 45, kinder: 2, familie: 'paar', partner: 900, infl: 3.5, p_essen: 600, kv: 'freiwillig'}); await dazu(p, 'rv', {betrag: 400});
    const verstellt = kurz(await lies(p));
    await p.click('#rtreset'); await p.waitForTimeout(300);
    ok('alles_auf_anfang', kurz(await lies(p)) === erst && verstellt !== erst && !(await p.$$('#rtteile > li')).length && await p.evaluate(() => window.anlageInflation.zustand().rate) === 2, kurz([erst, await lies(p)]));
    await p.click('#rtstat button'); await p.waitForTimeout(300);
    ok('rueckgaengig', kurz(await lies(p)) === verstellt && (await p.$$('#rtteile > li')).length === 1, kurz(await lies(p)));
    await stell(p, {luecken: 5}); ok('hinweis_weg', !(await p.$('#rtstat button')), 'Rückgängig steht noch da');
    // auch das Rädchen in der Seitenleiste
    await p.evaluate(() => document.getElementById('sbzr').click()); await p.waitForTimeout(500);
    ok('raedchen', kurz(await lies(p)) === erst, kurz(await lies(p)));
    await p.reload(); await p.waitForTimeout(1500);
    ok('bleibt_auf_anfang', kurz(await lies(p)) === erst, kurz(await lies(p)));
    await s.zu('zuruecksetzen');
  },

  // Wilde Eingaben: nie Programmreste, nie ein Fehler; kaputter Speicher schadet nicht
  async robust() {
    const s = await auf(), p = s.page;
    const text = () => p.evaluate(() => document.getElementById('v-rente').innerText);
    for (const o of [{brutto: ''}, {brutto: 0}, {brutto: 99999999}, {geb: JAHR - 69}, {start: 840}, {geb: JAHR - 16, start: 756}, {infl: 8, steigt: 0}, {infl: 0, steigt: 4}, {familie: 'paar', partner: ''}, {modus: 'faust', netto: ''}, {modus: 'liste', bis: 100, rendite: 0}, {bis: 85, rendite: 10}, {kv: 'privat', pkv: ''}, {beginn: 50, luecken: 30}, {art: 'info', info: 0}, {info: 9999}]) {
      await stell(p, o, 90);
      const t = await text(), m = SCHLIMM.exec(t);
      ok('sauber_' + kurz(o).replace(/\W+/g, '_'), !m, m ? t.slice(Math.max(0, m.index - 80), m.index + 60) : '');
    }
    for (const art of ['avd', 'rv', 'betrieb', 'riester', 'ruerup', 'lv', 'depot', 'miete', 'sonst', 'rv', 'rv', 'rv']) await dazu(p, art);
    ok('hoechstens_zwoelf', (await p.$$('#rtteile > li')).length === 12 && await p.evaluate(() => [...document.querySelectorAll('.rtplus')].every(b => b.disabled)), String((await p.$$('#rtteile > li')).length));
    let m = SCHLIMM.exec(await text()); ok('leere_renten_sauber', !m, m ? m[0] : '');
    for (const kaputt of ['{"geb":"x","teile":[{"art":"rv"},{"art":"nix","betrag":5},7,null],"posten":{"essen":-5,"quatsch":3},"start":99999}', '[]', '"text"', '{"teile":{}}', '{']) {
      await p.evaluate(k => localStorage.setItem('rentenRechner', k), kaputt); await p.reload(); await p.waitForTimeout(1200);
      const t = await text(); m = SCHLIMM.exec(t); ok('kaputter_speicher_' + kaputt.length, !m && /Gesetzliche Rente/.test(t), m ? m[0] : t.slice(0, 120));
    }
    await s.zu('robust');
  },

  // Handy, Tablet, schmale Fenster: nichts ragt heraus, alles gut zu treffen, die Zahl bleibt beim Einstellen im Bild
  async schmal() {
    for (const [w, h, theme] of [[320, 700, 'dark'], [390, 844, 'light'], [768, 1024, 'dark'], [1100, 800, 'light']]) {
      const s = await auf({w, h, theme}, {lokal: {v: 2, modus: theme === 'dark' ? 'dunkel' : 'hell', bewegung: false, t: 5}}), p = s.page;
      await stell(p, {familie: 'paar', kv: 'privat', kinder: 2});
      for (const art of ['avd', 'rv', 'depot', 'sonst']) await dazu(p, art);
      const x = await p.evaluate(() => {
        const B = document.documentElement.clientWidth, raus = [], klein = [];
        for (const e of document.querySelectorAll('#v-rente *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > B + 1 || r.left < -1) && !e.closest('.sr,svg') && getComputedStyle(e).position !== 'absolute') raus.push(e.tagName + '.' + e.className + '#' + e.id + ' ' + Math.round(r.right)); }
        for (const e of document.querySelectorAll('#v-rente :is(button, .seg label, .chips label, summary, input[type=range], .unit input, .sw)')) { const r = e.getBoundingClientRect(); if (r.width && r.height < 43.5 && !e.closest('p')) klein.push(e.tagName + '#' + (e.id || e.textContent.trim().slice(0, 20)) + ' ' + Math.round(r.height)); }
        return {B, quer: document.documentElement.scrollWidth, raus: raus.slice(0, 6), klein: klein.slice(0, 6)};
      });
      ok(`passt_${w}`, x.quer <= x.B && !x.raus.length, kurz(x)); ok(`treffbar_${w}`, !x.klein.length, kurz(x.klein));
      await p.evaluate(() => document.getElementById('rtluecken').scrollIntoView({block: 'center', behavior: 'instant'})); await p.waitForTimeout(150);
      const z = await p.evaluate(() => { const r = document.querySelector('#rterg1 .avg2').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; });
      ok(`zahl_im_bild_${w}`, z[0] >= 0 && z[1] <= z[2], kurz(z));
      await s.zu('schmal_' + w);
    }
  },
};
(async () => {
  const nur = (process.env.NUR || '').split(',').filter(Boolean);
  for (const [n, f] of Object.entries(LAEUFE)) if (!nur.length || nur.includes(n)) await f();
  ende();
})();
