// Versicherungen (#versicherungen, #rentenversicherung, #lebensversicherung, #risikoleben, #berufsunfaehigkeit): die Übersicht mit „Welche Versicherung passt zu dir?“
// und vier Bereiche mit demselben Aufbau: Dein Angebot, Rechner, Angebote, Gut zu wissen.
// Das Rechenwerk (versicherung-rechnen.js) prüft tests/web/versicherung.test.mjs an den Beispielen aus den Quellen. Hier geht es darum, dass die Seite die Angaben
// richtig hineingibt und die Ergebnisse richtig zeigt. Die Angebote kommen aus den Rohdaten und werden hier unabhängig vom Code der Seite ausgewertet.
// NUR=uebersicht,vorschlag_rv,… führt einzelne Durchgänge aus.
const fs = require('fs'), path = require('path'), vm = require('vm');
const {seite, ok, ende, kaputt, faktenPruefen, SCHLIMM} = require('./hilfe');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const roh = n => fs.readFileSync(EXP + n + '.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const DOC = roh('versicherung').find(x => x.id === 'liste').data, ALLE = DOC.angebote, A = Object.fromEntries(ALLE.map(a => [a.id, a]));
const W = {};
for (const f of ['vorsorge-rechnen.js', 'rente-rechnen.js', 'versicherung-rechnen.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'), {window: W});
const R = W.anlageRente, VS = W.anlageVers;
const BEREICHE = {rv: ['rentenversicherung', 'Rentenversicherung'], lv: ['lebensversicherung', 'Lebensversicherung'], rlv: ['risikoleben', 'Risikolebensversicherung'], bu: ['berufsunfaehigkeit', 'Berufsunfähigkeit']};
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => String(JSON.stringify(x)).slice(0, 1100);
const nf = (v, d = 0, min = d) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d}).format(v);
const eur = v => nf(Math.round(v) || 0).replace('-', '−') + ' €';
const rund = v => Math.abs(v) < 1e4 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;  // so rundet die Seite Beträge, die erst in vielen Jahren da sind
const eurR = v => eur(rund(v));
const HEUTE = new Date().toLocaleDateString('sv-SE'), ABGELT = 100 * (1.055 + .09) / 4.09, INFL = 1.02;
const n = (b, art) => ALLE.filter(a => a.b === b && (!art || a.art === art));

/* ---------- Seite bedienen und lesen ---------- */
// Regler, Auswahlen und Beträge des Rechners in Bereich k, so wie jemand sie bedient
const stell = async (p, k, o, ms = 260) => {
  await p.evaluate(([k, o]) => {
    const ev = (e, t) => e.dispatchEvent(new Event(t, {bubbles: true}));
    for (const [f, v] of Object.entries(o)) {
      const e = document.getElementById(`${k}-${f}`), l = document.querySelector(`label[for="${k}-${f}-${v}"]`);
      if (l) l.click();
      else if (!e) throw Error(`fehlt: ${k}-${f}`);
      else if (e.tagName === 'SELECT') { e.value = v; ev(e, 'change'); }
      else { e.value = String(v); ev(e, 'input'); ev(e, 'change'); }
    }
  }, [k, o]);
  await p.waitForTimeout(ms);
};
const lies = (p, k) => p.evaluate(k => {
  const g = s => String(s ?? '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), T = (e, s) => g(e?.querySelector(s)?.textContent), aus = {};
  for (let i = 1; i < 4; i++) {
    const s = document.getElementById(`${k}-s${i}`), e = document.getElementById(`${k}-erg${i}`);
    if (!s?.offsetParent) continue;
    aus[i] = {titel: T(s, '.avh').replace(/^\d/, ''), nr: T(s, '.avh i'), kopf: T(e, '.avg1'), zahl: T(e, '.avg2'), unter: T(e, '.avg3'),
      zeilen: Object.fromEntries([...(e?.querySelectorAll('dt') || [])].map(d => [g(d.textContent), g(d.nextElementSibling.textContent)])), hin: [...(e?.querySelectorAll('.avhin') || [])].map(x => g(x.textContent)),
      vgl: Object.fromEntries([...(e?.querySelectorAll('.cr') || [])].map(c => [g(c.querySelector('span b').textContent), g(c.querySelector(':scope > b').textContent)]))};
  }
  return aus;
}, k);
const hat = (e, r) => [...(e?.hin || []), e?.unter || ''].some(t => r.test(t));
const da = (p, k, ...F) => p.evaluate(([k, F]) => F.map(f => !!document.getElementById(`${k}-${f}-box`)?.offsetParent), [k, F]);
const geh = async (p, h, ms = 900) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(ms); };
const auf = async (k, opts = {}, zusatz) => {
  const s = await seite({hash: '#' + (BEREICHE[k]?.[0] || 'versicherungen'), warte: 1500, ...opts}, {...RUHIG, ...zusatz});
  if (!await s.page.$(k === 'vs' ? '#vs-ferg' : `#${k}-erg1`)) { ok('bereich_da', false, 'Den Bereich gibt es noch nicht: ' + k); await s.zu('bereich'); ende(); }
  return s;
};
// Antworten geben: {was: 'monat', ruerup: true}
const frag = async (p, k, o) => {
  await p.evaluate(([k, o]) => { for (const [q, v] of Object.entries(o)) {
    const e = document.getElementById(typeof v === 'boolean' ? `${k}-q-${q}` : `${k}-q-${q}-${v}`);
    if (!e) throw Error(`fehlt: ${k}-q-${q}-${v}`);
    if (e.type === 'checkbox' ? e.checked !== v : !e.checked) document.querySelector(`label[for="${e.id}"]`).click();
  } }, [k, o]);
  await p.waitForTimeout(140);
  return erg(p, k);
};
const erg = (p, k) => p.evaluate(k => { const e = document.getElementById(k + '-ferg'), g = s => s.replace(/[\u00a0\s]+/g, ' ').trim(), a = e.querySelector('[data-angebot]');
  return {id: a?.dataset.angebot || '', viele: e.querySelectorAll('[data-angebot]').length, kopf: g(e.querySelector('.avfh')?.textContent || ''), nicht: g(e.querySelector('.avfn')?.textContent || ''), text: g(e.innerText), warum: [...e.querySelectorAll('.avfw li')].map(x => g(x.textContent)),
    zahlen: [...e.querySelectorAll('.avangz .fk')].map(x => g(x.textContent)), knoepfe: [...e.querySelectorAll('.avfb button')].map(b => g(b.textContent)), links: [...e.querySelectorAll('a[href]')].map(a => [g(a.textContent), a.getAttribute('href')])}; }, k);
const zeilen = (p, k) => p.evaluate(k => [...document.querySelectorAll(`#${k}-liste > li.bsr`)].map(li => ({id: li.querySelector('.bsk').dataset.id, name: li.querySelector('.bsm b').textContent.replace(/\u00ad/g, '').trim(),
  sub: li.querySelector('.bsm small').textContent.replace(/\u00ad/g, '').replace(/\u00a0/g, ' ').trim(), logo: !!li.querySelector('.bsk > .logo'),
  werte: [...li.querySelectorAll('.bsz .fk')].map(f => f.querySelector('b') ? [f.querySelector(':scope > b').textContent, f.querySelector(':scope > span').textContent].map(x => x.replace(/\u00a0/g, ' ').trim()) : null)})), k);
const filter = async (p, id, wert) => {
  await p.evaluate(([id, wert]) => { const e = document.getElementById(id); if (!e) throw Error('fehlt: ' + id);
    if (e.tagName === 'SELECT') { e.value = wert; e.dispatchEvent(new Event('change', {bubbles: true})); } else if (e.type === 'checkbox') { if (e.checked !== wert) e.click(); } else document.querySelector(`label[for="${id}"]`).click(); }, [id, wert]);
  await p.waitForTimeout(160);
};
const alleZeigen = async (p, k) => { await p.evaluate(k => { const b = document.getElementById(k + '-mehr'); if (b && !b.hidden) b.click(); }, k); await p.waitForTimeout(160); };
const details = async (p, id) => {
  await p.evaluate(id => { const b = document.querySelector(`#vsr-${id} .bsk`); if (b.getAttribute('aria-expanded') !== 'true') b.click(); }, id);
  await p.waitForTimeout(120);
  return p.evaluate(id => { const d = document.getElementById('vsd-' + id), g = s => s.replace(/[\u00a0\s]+/g, ' ').trim(), o = {};
    for (const x of d.querySelectorAll('dt')) o[g(x.textContent)] = g(x.nextElementSibling.textContent);
    return {offen: !d.hidden, werte: o, text: g(d.textContent), links: [...d.querySelectorAll('a[href]')].map(a => [g(a.textContent), a.getAttribute('href'), a.rel, a.target]), rechne: !!d.querySelector('button[data-rechne]'), vgl: !!d.querySelector('button[data-vgl]')}; }, id);
};

/* ---------- Unabhängig nachgerechnet ---------- */
const START = {rate: 150, einmal: 25000, kapital: 100000, alter: 35, ab: 67, rendite: 6, kosten: 1.9, zins: 2.6, kostenk: 1.1, faktor: 27, satz: 20, zinsr: 3, etf: 6};
// Rentenversicherung: Sparen mit einer Fondspolice oder sicher verzinst, dann Rente oder alles auf einmal, daneben ein ETF-Sparplan
function rv(o = {}) {
  const x = {...START, geld: 'fonds', ...o}, t = x.ab - x.alter, fonds = x.geld === 'fonds', ein = x.wie === 'einmal' ? {einmal: x.einmal} : {rate: x.rate}, abgelt = x.abgelt || ABGELT;
  const s = VS.sparen({...ein, jahre: t, rendite: fonds ? x.rendite : x.zins, k: x.k || {eff: fonds ? x.kosten : x.kostenk}}), brutto = VS.rente(s.wert, x.faktor), netto = VS.nachSteuern(brutto, x.ab, x.satz);
  const aus = VS.auszahlung({wert: s.wert, ein: s.ein, jahre: t, alter: x.ab, fonds, satz: x.satz, abgelt}), depot = R.vermoegen({heute: ein.einmal || 0, rate: ein.rate || 0, jahre: t, rendite: fonds ? x.rendite : x.etf, abgelt});
  return {...s, t, brutto, netto, aus, depot, bis: x.ab + VS.reicht(depot, netto, x.zinsr), zurueck: VS.zurueck(s.wert, brutto, x.ab), real: v => v / INFL ** t};
}

const LAEUFE = {
  /* ---------- Übersicht ---------- */
  async uebersicht() {
    const s = await auf('vs'), p = s.page;
    const L = await p.evaluate(() => { const g = s => s.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(); return {titel: g(document.querySelector('#v-versicherungen h1').textContent), teile: [...document.querySelectorAll('#vs-inhalt > section')].map(e => e.id),
      arten: [...document.querySelectorAll('#vs-arten > li')].map(li => ({name: g(li.querySelector('b').textContent), href: li.querySelector('a').getAttribute('href'), text: g(li.innerText), bild: !!li.querySelector('svg')}))}; });
    ok('titel', L.titel === 'Versicherungen', L.titel);
    ok('aufbau', L.teile.join() === 'vs-finder,vs-alle,vs-wissen', kurz(L.teile));
    ok('vier_bereiche', L.arten.map(a => a.href).join() === '#rentenversicherung,#lebensversicherung,#risikoleben,#berufsunfaehigkeit' && L.arten.every(a => a.bild), kurz(L.arten));
    const falsch = Object.entries(BEREICHE).filter(([k, [h]]) => !new RegExp(`(^| )${n(k).length} Angebote`).test(L.arten.find(a => a.href === '#' + h)?.text || ''));
    ok('zahl_der_angebote', !falsch.length, kurz([falsch, L.arten]));
    let e = await erg(p, 'vs');
    ok('ohne_antworten_kein_vorschlag', !e.id && /beantworte/i.test(e.text) && !e.links.length, kurz(e));
    // Verbraucherschützer: zuerst die Arbeitskraft, dann wer von einem abhängt. Eine Rente fürs Leben nur, wenn man genau das will
    const soll = q => { const jung = q.arbeit !== 'nein', bu = jung && q.bu === 'nein', fam = q.haengt === 'ja';
      if (q.was === 'krank') return jung ? 'bu' : '';
      if (q.was === 'rente') return 'rv';
      if (q.was === 'erben') return 'lv';
      if (q.was === 'unklar') return bu ? 'bu' : fam ? 'rlv' : '';
      return fam ? 'rlv' : bu ? 'bu' : ''; };
    const nein = [];
    for (const was of ['krank', 'familie', 'kredit', 'rente', 'beides', 'erben', 'unklar']) for (const arbeit of ['ja', 'bald', 'nein']) for (const haengt of ['ja', 'nein']) for (const bu of ['ja', 'nein']) {
      const q = {was, arbeit, haengt, bu};
      e = await p.evaluate(q => { for (const [k, v] of Object.entries(q)) { const i = document.getElementById(`vs-q-${k}-${v}`); if (!i.checked) document.querySelector(`label[for="${i.id}"]`).click(); }
        const e = document.getElementById('vs-ferg'), g = s => s.replace(/[\u00a0\s]+/g, ' ').trim(); return {id: e.querySelector('[data-angebot]')?.dataset.angebot || '', viele: e.querySelectorAll('[data-angebot]').length, text: g(e.innerText), ziel: e.querySelector('a.pill')?.getAttribute('href') || '', kopf: g(e.querySelector('.avfh')?.textContent || '')}; }, q);
      const w = soll(q);
      if (e.id !== w || e.viele > 1 || (w ? e.ziel !== `#${BEREICHE[w][0]}-finder` : !/brauchst du (davon )?keine/i.test(e.text)) || SCHLIMM.test(e.text) || e.text.length > 620) nein.push([Object.values(q).join(), w, e]);
    }
    ok('genau_eine_passende', !nein.length, nein.length + ' falsch: ' + kurz(nein.slice(0, 3)));
    // Wer schon eine BU hat, soll nicht noch eine abschließen, sondern die alte prüfen
    e = await frag(p, 'vs', {was: 'krank', arbeit: 'ja', haengt: 'nein', bu: 'ja'});
    ok('bu_schon_da', /reicht|prüf/i.test(e.text), e.text);
    // Fehlt noch etwas Wichtigeres, steht es dabei
    e = await frag(p, 'vs', {was: 'rente', arbeit: 'ja', haengt: 'ja', bu: 'nein'});
    ok('wichtigeres_zuerst', /Berufsunfähigkeit/.test(e.text), e.text);
    await p.evaluate(() => document.querySelector('#vs-ferg a.pill').click()); await p.waitForTimeout(900);
    ok('knopf_zum_bereich', await p.evaluate(() => { const y = document.getElementById('rv-finder').getBoundingClientRect().top; return document.body.dataset.view === 'rv' && y > -40 && y < 140; }), '');
    const T = await p.evaluate(() => document.getElementById('v-versicherungen').textContent);
    ok('text_sauber', !SCHLIMM.test(T), (SCHLIMM.exec(T) || [''])[0]);
    await s.zu('uebersicht');
  },

  /* ---------- Welches Angebot passt am besten zu mir? ---------- */
  /* ---------- Logos: fast jeder Anbieter mit seinem Logo, die übrigen mit ihrem Namen in der Kachel ---------- */
  async logos() {
    const OHNE = {'Condor': 'Condor', 'Deutsche Ärzteversicherung': 'Deutsche Ärzte', 'Die Bayerische': 'die Bayerische', 'Inter': 'INTER', 'MyLife': 'myLife', 'PrismaLife': 'PrismaLife', 'Standard Life': 'Standard Life', 'uniVersa': 'uniVersa'};
    const s = await auf('rv', {w: 1280, h: 900}), p = s.page, bilder = new Set(), namen = {};
    for (const k of Object.keys(BEREICHE)) {
      if (k !== 'rv') await geh(p, '#' + BEREICHE[k][0]);
      await alleZeigen(p, k);
      const L = await p.evaluate(async k => {
        const g = s => s.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), aus = [];
        for (const li of document.querySelectorAll(`#${k}-liste > li.bsr`)) {
          const l = li.querySelector('.logo'), img = l.querySelector('img'), i = l.querySelector('i');
          if (img) { img.loading = 'eager'; await img.decode().catch(() => {}); }
          for (let n = 0; i && n < 60 && getComputedStyle(i).backgroundImage === 'none'; n++) await new Promise(r => setTimeout(r, 50));
          const R = document.createRange(); R.selectNodeContents(l);
          const a = l.getBoundingClientRect(), b = R.getBoundingClientRect();
          aus.push({anb: g(li.querySelector('.bsm b').textContent), bild: img ? img.naturalWidth > 0 : i ? getComputedStyle(i).backgroundImage !== 'none' : null, text: g(l.textContent),
            passt: b.left >= a.left && b.right <= a.right + .5 && b.top >= a.top && b.bottom <= a.bottom + .5});
        }
        return aus;
      }, k);
      ok('logos_alle_' + k, L.length === n(k).length, `${L.length} statt ${n(k).length}`);
      for (const z of L) { if (z.bild) bilder.add(z.anb); else if (z.bild === null) namen[z.anb] = [z.text, z.passt]; else ok('logo_laedt', false, z.anb); }
    }
    const fehlt = Object.keys(namen).filter(x => !OHNE[x]);
    ok('logos_fast_alle', bilder.size >= 34 && !fehlt.length, bilder.size + ' mit Logo, ohne: ' + kurz(fehlt));
    ok('logos_sonst_name', Object.entries(namen).every(([a, [t, passt]]) => t === OHNE[a] && passt), kurz(namen));
    await s.zu('logos');
  },
  async aufbau() {
    for (const [k, [h, name]] of Object.entries(BEREICHE)) {
      const s = await auf(k), p = s.page;
      const L = await p.evaluate(k => { const g = s => s.replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), v = document.getElementById('v-' + k); return {titel: g(v.querySelector('h1').textContent), teile: [...document.querySelectorAll(`#${k}-inhalt > section`)].map(e => e.id), leiste: [...v.querySelectorAll('.avsprung a')].map(a => a.getAttribute('href')),
        zurueck: v.querySelector('.back').getAttribute('href'), stand: g(document.getElementById(k + '-stand').textContent), text: v.innerText, kopf: [...document.querySelectorAll(`#${k}-inhalt > section > h2`)].map(e => g(e.textContent))}; }, k);
      ok(k + '_titel', L.titel === name, L.titel);
      ok(k + '_reihenfolge', L.teile.join() === ['finder', 'rechner', 'angebote', 'wissen'].map(t => `${k}-${t}`).join() && L.leiste.join() === ['finder', 'rechner', 'angebote', 'wissen'].map(t => `#${h}-${t}`).join(), kurz(L));
      ok(k + '_zurueck_und_stand', L.zurueck === '#versicherungen' && /^Stand: \d/.test(L.stand), kurz([L.zurueck, L.stand]));
      ok(k + '_text_sauber', !SCHLIMM.test(L.text), (SCHLIMM.exec(L.text) || [''])[0]);
      const e = await erg(p, k);
      ok(k + '_erst_fragen', !e.id && /beantworte/i.test(e.text) && !e.knoepfe.length, kurz(e));
      await s.zu(k);
    }
  },
  async vorschlag_rv() {
    const s = await auf('rv'), p = s.page, nein = [];
    // was, geld, wo, prio → Angebot, das hier am besten passt, und was daran nicht passt
    const L = [
      // günstigste Police und fast gleich teure (bis 0,05 Punkte): dann die mit der höheren garantierten Rente
      ['monat fonds egal kosten', 'rv-e10'], ['monat fonds egal rente', 'rv-e3'], ['monat fonds egal test', 'rv-europa-fonds'],
      ['monat fonds online kosten', 'rv-europa-fonds'], ['monat fonds online test', 'rv-europa-fonds'], ['monat fonds online rente', 'rv-europa-fonds', /garantierte Rente.*kein/i],
      ['monat fonds ort kosten', 'rv-allianz-investflex'], ['monat fonds vb kosten', 'rv-ruv-vorsorgekonzept', /Kosten.*kein/i],
      ['monat misch egal kosten', 'rv-ruv-ansparkombi', /Kosten.*kein/i], ['monat misch vb test', 'rv-ruv-ansparkombi', /Testnote.*kein|kein.*Testnote/i], ['monat misch online kosten', 'rv-ruv-ansparkombi', /online/],
      ['monat klassisch egal kosten', 'rv-europa-klassik'], ['monat klassisch egal test', 'rv-europa-klassik'], ['monat klassisch egal rente', 'rv-hannoversche-r4'], ['monat klassisch online rente', 'rv-hannoversche-r4'],
      ['monat klassisch ort kosten', 'rv-wuerttembergische-klassik'], ['monat klassisch ort test', 'rv-wuerttembergische-klassik'], ['monat klassisch ort rente', 'rv-allianz-perspektive'], ['monat klassisch vb kosten', 'rv-ruv-indexinvest', /Kosten.*kein/i],
      ['einmal fonds egal kosten', 'rv-ruv-vorsorgekonzept', /Kosten.*kein/i], ['einmal fonds online kosten', 'rv-ruv-vorsorgekonzept', /online/], ['einmal misch egal rente', 'rv-ruv-anlagekombi', /garantierte Rente.*kein/i], ['einmal klassisch egal kosten', 'rv-europa-klassik'],
      ['einmal klassisch ort kosten', 'rv-allianz-perspektive'], ['einmal klassisch vb test', 'rv-ruv-indexinvest', /Testnote.*kein/i],
      ['sofort - egal rente', 'rv-sofort-europa'], ['sofort - egal test', 'rv-sofort-wuerttembergische'], ['sofort - ort rente', 'rv-sofort-allianz'], ['sofort - ort test', 'rv-sofort-wuerttembergische'],
      ['sofort - online rente', 'rv-sofort-hannoversche', /Rente.*kein/i], ['sofort - online test', 'rv-sofort-hannoversche'], ['sofort - vb test', 'rv-sofort-ruv', /Testnote.*kein|kein.*Testnote/i],
    ];
    for (const [q, id, weg] of L) {
      const [was, geld, wo, prio] = q.split(' ');
      const e = await frag(p, 'rv', {was, ...(geld === '-' ? {} : {geld}), wo, prio});
      const passt = !weg || !/online/.test(weg.source) || wo !== 'online' || A[id].online;
      if (e.id !== id || e.viele !== 1 || (weg ? !weg.test(e.nicht) : e.nicht) || e.kopf !== (passt ? 'Das passt zu dir' : 'Am nächsten kommt') || e.warum.length < 2 || SCHLIMM.test(e.text)) nein.push([q, id, e]);
    }
    ok('vorschlaege', !nein.length, nein.length + ' falsch: ' + kurz(nein.map(([q, id, e]) => [q, id, e.id, e.kopf, e.nicht, e.warum.length])));
    // Rürup nur für monatliches Sparen und nur auf Wunsch
    const J = [], ru = async (geld, wo, prio) => frag(p, 'rv', {was: 'monat', ruerup: true, geld, wo, prio});
    for (const [q, id] of [['fonds egal kosten', 'rv-ruerup-europa-fonds'], ['fonds egal rente', 'rv-ruerup-condor'], ['fonds egal test', 'rv-ruerup-europa-fonds'], ['fonds online rente', 'rv-ruerup-europa-fonds'], ['klassisch egal test', 'rv-ruerup-europa-klassik'], ['klassisch egal kosten', 'rv-ruerup-europa-klassik']]) { const e = await ru(...q.split(' ')); if (e.id !== id || !/kündbar/.test(e.text)) J.push([q, id, e]); }
    ok('ruerup', !J.length, kurz(J.slice(0, 2)));
    ok('ruerup_nur_beim_sparen', (await p.evaluate(async () => { const f = w => { document.querySelector(`label[for="rv-q-was-${w}"]`).click(); return !!document.getElementById('rv-q-ruerup').offsetParent; }; return [f('monat'), f('einmal'), f('sofort'), !!document.getElementById('rv-q-geld-fonds').closest('fieldset').offsetParent, !!document.querySelector('label[for="rv-q-prio-kosten"]').offsetParent].join(); })) === 'true,false,false,false,false', '');
    // Die Zahlen im Vorschlag kommen aus den Daten und folgen dem Rechner darunter
    let e = await frag(p, 'rv', {was: 'monat', ruerup: false, geld: 'fonds', wo: 'egal', prio: 'kosten'});
    const gu = o => VS.guenstig(n('rv', 'etf'), {rate: o.rate, jahre: o.ab - o.alter, rendite: 6});
    ok('kosten_der_police', e.id === 'rv-e10' && e.text.includes(nf(gu(START).find(x => x.a.id === 'rv-e10').eff, 2) + ' %') && e.text.includes('26,41 €') && /299 €/.test(e.text) && /Honorarberat/.test(e.text), e.text);
    const F = [];
    for (const [rate, alter] of [[50, 35], [300, 47], [100, 55], [500, 35], [25, 35]]) {
      await stell(p, 'rv', {rate, alter}, 420);
      e = await erg(p, 'rv');
      const G = gu({rate, alter, ab: 67}), b = G[0].eff, soll = G.filter(x => x.eff <= b + .05 + 1e-9).sort((x, y) => y.a.rfg - x.a.rfg)[0];
      if (e.id !== soll.a.id || !e.text.includes(nf(soll.eff, 2) + ' %')) F.push([rate, alter, soll.a.id, nf(soll.eff, 2), e.id, e.text.slice(0, 260)]);
    }
    ok('folgt_dem_rechner', !F.length, kurz(F));
    await s.zu('vorschlag_rv');
  },
  async vorschlag_rest() {
    const pruef = async (k, L, vor = {}) => {
      const s = await auf(k), p = s.page, nein = [];
      for (const [q, id, text] of L) {
        const e = await frag(p, k, {...vor, ...q});
        if (e.id !== id || e.viele > 1 || (id && e.warum.length < 2) || (text && !text.test(e.text)) || SCHLIMM.test(e.text)) nein.push([q, id, e]);
      }
      ok('vorschlag_' + k, !nein.length, nein.length + ' falsch: ' + kurz(nein.slice(0, 2)));
      return s;
    };
    let s = await pruef('lv', [
      [{ziel: 'familie'}, '', /Risikolebensversicherung/], [{ziel: 'sparen', geld: 'klassisch', wo: 'egal'}, 'lv-ergo-kapital', /Risikoleben/], [{ziel: 'sparen', geld: 'fonds', wo: 'egal'}, 'lv-liechtenstein-wealth'],
      [{ziel: 'sparen', geld: 'fonds', wo: 'vb'}, 'lv-liechtenstein-wealth', /passt nicht/], [{ziel: 'erben', geld: 'fonds', wo: 'egal'}, 'lv-standardlife-weitblick', /110 %/], [{ziel: 'erben', geld: 'fonds', wo: 'ort'}, 'lv-ruv-generationenplan', /102 %/],
      [{ziel: 'erben', geld: 'fonds', wo: 'vb'}, 'lv-ruv-generationenplan'], [{ziel: 'erben', geld: 'klassisch', wo: 'egal'}, 'lv-allianz-vermoegenspolice'], [{ziel: 'erben', geld: 'klassisch', wo: 'vb'}, 'lv-allianz-vermoegenspolice', /passt nicht/],
    ]);
    const e = await frag(s.page, 'lv', {ziel: 'familie'});
    ok('familie_zur_risikoleben', e.links.some(l => l[1] === '#risikoleben-finder'), kurz(e));
    await s.zu('lv');
    s = await pruef('rlv', [
      [{wo: 'egal', prio: 'preis'}, 'rlv-wgv', /HUK24/], [{wo: 'online', prio: 'preis'}, 'rlv-wgv', /Finanztip/], [{wo: 'ort', prio: 'preis'}, 'rlv-allianz', /Beispiel/], [{wo: 'vb', prio: 'preis'}, 'rlv-ruv'],
      [{wo: 'egal', prio: 'extras'}, 'rlv-wgv', /Verlängerung/], [{wo: 'online', prio: 'extras'}, 'rlv-wgv'], [{wo: 'ort', prio: 'extras'}, 'rlv-ruv', /Bonus/], [{wo: 'vb', prio: 'extras'}, 'rlv-ruv'],
      [{wen: 'kredit', wo: 'egal', prio: 'preis'}, 'rlv-huk24', /Kredit|Restschuld/], [{wen: 'kredit', wo: 'online', prio: 'extras'}, 'rlv-huk24'], [{wen: 'kredit', wo: 'vb', prio: 'preis'}, 'rlv-ruv'], [{wen: 'kredit', wo: 'ort', prio: 'preis'}, 'rlv-allianz'],
      [{wen: 'partner', wo: 'egal', prio: 'preis'}, 'rlv-wgv', /über Kreuz/i], [{wen: 'familie', rauch: 'ja', wo: 'egal', prio: 'preis'}, 'rlv-wgv', /zwölf Monate/],
    ], {wen: 'familie', rauch: 'nein'});
    await s.zu('rlv');
    s = await pruef('bu', [
      [{wo: 'egal', prio: 'note'}, 'bu-hdi', /0,8/], [{wo: 'online', prio: 'note'}, 'bu-hannoversche', /0,8/], [{wo: 'ort', prio: 'note'}, 'bu-hdi'], [{wo: 'vb', prio: 'note'}, 'bu-ruv', /1,1/],
      [{wo: 'egal', prio: 'zahlt'}, 'bu-hdi', /FFF\+/], [{wo: 'online', prio: 'zahlt'}, 'bu-hannoversche', /FFF/], [{wo: 'vb', prio: 'zahlt'}, 'bu-ruv', /kein/],
      [{beruf: 'jung', wo: 'egal', prio: 'note'}, 'bu-ruv', /24,25 €/], [{beruf: 'jung', wo: 'online', prio: 'note'}, 'bu-hannoversche', /Schüler/],
      [{krank: 'ja', wo: 'egal', prio: 'note'}, 'bu-hdi', /Risikovoranfrage/], [{beruf: 'koerper', wo: 'egal', prio: 'note'}, 'bu-hdi', /Grundfähigkeit/], [{beruf: 'pflege', wo: 'egal', prio: 'note'}, 'bu-hdi', /Swiss Life/],
    ], {beruf: 'buero', krank: 'nein'});
    await s.zu('bu');
  },
  async knoepfe() {
    const s = await auf('rv', {w: 1280, h: 900}), p = s.page;
    let e = await frag(p, 'rv', {was: 'monat', geld: 'fonds', wo: 'egal', prio: 'kosten'});
    ok('knoepfe', e.knoepfe.join() === 'Damit rechnen,Alle Einzelheiten' && e.links.some(l => /Anbieter|Finanzfluss/.test(l[0]) && /^https:/.test(l[1])), kurz(e));
    await p.evaluate(() => { const b = document.querySelector('#rv-ferg button[data-rechne]'); b.focus(); b.click(); }); await p.waitForTimeout(500);
    const N = await p.evaluate(() => { const h = document.querySelector('#rv-rechner h2').getBoundingClientRect(), q = document.getElementById('rv-angq'); return {y: Math.round(h.top), wahl: q.value, wahlY: Math.round(q.getBoundingClientRect().bottom), h: innerHeight, fokus: document.activeElement?.dataset.rechne}; });
    ok('damit_rechnen_springt_zum_rechner', N.y >= 0 && N.y < 160 && /^Continentale/.test(N.wahl) && N.wahlY < N.h && N.fokus === 'rv-e10', kurz(N));
    await p.evaluate(() => document.querySelector('#rv-ferg button[data-zeige]').click()); await p.waitForTimeout(700);
    ok('einzelheiten_klappt_auf', await p.evaluate(() => { const b = document.querySelector('#vsr-rv-e10 .bsk'), r = b.getBoundingClientRect(); return b.getAttribute('aria-expanded') === 'true' && r.top >= 0 && r.top < innerHeight * .5; }), '');
    // Ohne Zahlen zum Rechnen gibt es den Knopf nicht
    e = await frag(p, 'rv', {was: 'monat', geld: 'fonds', wo: 'vb', prio: 'kosten'});
    ok('ohne_zahlen_kein_rechnen', e.knoepfe.join() === 'Alle Einzelheiten', kurz(e.knoepfe));
    // Sofortrente: Der Rechner stellt sich um, der Betrag aus dem Test steht drin
    await frag(p, 'rv', {was: 'sofort', wo: 'egal', prio: 'rente'});
    await p.evaluate(() => document.querySelector('#rv-ferg button[data-rechne]').click()); await p.waitForTimeout(500);
    const r = await lies(p, 'rv');
    ok('sofort_rechnen', await p.evaluate(() => document.querySelector('input[name="rv-wie"]:checked').value) === 'sofort' && r[2]?.zeilen['Vor Steuern'] === '334 €', kurz(r));
    await s.zu('knoepfe');
  },

  /* ---------- Rechner ---------- */
  async rechner_rv() {
    const s = await auf('rv'), p = s.page;
    const pruef = async (name, o = {}) => {
      const x = rv(o), r = await lies(p, 'rv'), nein = [], [a, b, c] = [r[1], r[2], r[3]], ab = o.ab || 67, soll = (was, ist, w) => { if (ist !== w) nein.push([was, ist, w]); };
      soll('Wert', a?.zahl, eurR(x.wert)); soll('eingezahlt', a?.zeilen['Selbst eingezahlt'], eur(x.ein));
      if (!hat(a, new RegExp(eurR(x.real(x.wert)).replace('.', '\\.')))) nein.push(['heutiges Geld', a, eurR(x.real(x.wert))]);
      if (!hat(a, new RegExp(eurR(x.kosten).replace('.', '\\.')))) nein.push(['Kosten', a?.hin, eurR(x.kosten)]);
      soll('Rente', b?.zahl, eur(x.netto)); soll('vor Steuern', b?.zeilen['Vor Steuern'], eur(x.brutto));
      if (!hat(b, new RegExp(`(mit|bis) ${Math.ceil(x.zurueck - 1e-6)}\\b`, 'i'))) nein.push(['zurück', b?.hin, x.zurueck]);
      if (!hat(b, new RegExp(eurR(x.aus.netto).replace('.', '\\.')))) nein.push(['auf einmal', b?.hin, eurR(x.aus.netto)]);
      const V = Object.values(c?.vgl || {}); soll('Versicherung', V[0], eurR(x.aus.netto)); soll('Sparplan', V[1], eurR(x.depot));
      soll('Unterschied', c?.zahl, eurR(Math.abs(rund(x.depot) - rund(x.aus.netto))) + (x.depot >= x.aus.netto ? ' mehr' : ' weniger'));
      if (!hat(c, x.bis > 130 ? /nie/ : new RegExp(`bis ${Math.floor(x.bis + 1e-6)}\\b`))) nein.push(['reicht', c?.hin, x.bis]);
      if (!nein.length && SCHLIMM.test(kurz(r))) nein.push(['Text', kurz(r)]);
      ok('rv_' + name, !nein.length, kurz(nein)); void ab;
    };
    await pruef('anfang');
    ok('ueberschriften', Object.values(await lies(p, 'rv')).map(x => x.nr + x.titel).join('|') === '1Was wird daraus?|2Was bekommst du im Monat?|3Oder doch ein ETF-Sparplan?', kurz(Object.values(await lies(p, 'rv')).map(x => x.titel)));
    await stell(p, 'rv', {rate: 300, alter: 45, ab: 65}); await pruef('andere_angaben', {rate: 300, alter: 45, ab: 65});
    await stell(p, 'rv', {rendite: 4, kosten: .5, faktor: 30.5, satz: 35, zinsr: 1}); await pruef('andere_annahmen', {rate: 300, alter: 45, ab: 65, rendite: 4, kosten: .5, faktor: 30.5, satz: 35, zinsr: 1});
    await stell(p, 'rv', {geld: 'klassisch'});
    ok('klassisch_felder', (await da(p, 'rv', 'zins', 'kostenk', 'etf', 'rendite', 'kosten')).join() === 'true,true,true,false,false', kurz(await da(p, 'rv', 'zins', 'kostenk', 'etf', 'rendite', 'kosten')));
    await pruef('klassisch', {rate: 300, alter: 45, ab: 65, geld: 'klassisch', faktor: 30.5, satz: 35, zinsr: 1});
    await stell(p, 'rv', {wie: 'einmal', einmal: 40000}); await pruef('einmal', {wie: 'einmal', einmal: 40000, alter: 45, ab: 65, geld: 'klassisch', faktor: 30.5, satz: 35, zinsr: 1});
    ok('einmal_felder', (await da(p, 'rv', 'einmal', 'rate')).join() === 'true,false', '');
    // Rentenbeginn liegt immer nach heute
    await stell(p, 'rv', {alter: 70});
    ok('beginn_nach_heute', await p.evaluate(() => { const e = document.getElementById('rv-ab'); return +e.value === 71 && +e.min === 71; }), await p.evaluate(() => document.getElementById('rv-ab').value + '/' + document.getElementById('rv-ab').min));
    // Kirchensteuer aus: Der Rechner rechnet mit
    await stell(p, 'rv', {wie: 'monat', geld: 'fonds', alter: 58, ab: 67, rate: 150, rendite: 6, kosten: 1.9, faktor: 27, satz: 20, zinsr: 3});
    await p.evaluate(() => window.anlageSteuer.setzen({kirche: false})); await p.waitForTimeout(250);
    await pruef('ohne_kirchensteuer', {alter: 58, abgelt: 100 * 1.055 / 4});
    await p.evaluate(() => { window.anlageSteuer.setzen({kirche: true}); window.anlageInflation.setzen({rate: 0}); }); await p.waitForTimeout(250);
    ok('inflation_wirkt', hat((await lies(p, 'rv'))[1], new RegExp(eurR(rv({alter: 58}).wert).replace('.', '\\.'))), kurz((await lies(p, 'rv'))[1]));
    ok('inflationsrechner_da', await p.evaluate(() => { const e = document.getElementById('inf-rv'); return !e.hidden && !!e.querySelector('button[aria-expanded="false"]'); }), '');
    // Sofortrente: kein Ansparen, Vergleich mit einem Auszahlplan
    await p.evaluate(() => window.anlageInflation.setzen({rate: 2}));
    await stell(p, 'rv', {wie: 'sofort', kapital: 100000, alters: 66, faktors: 32, satz: 20, zinsr: 3});
    const r = await lies(p, 'rv'), brutto = 320, netto = VS.nachSteuern(brutto, 66, 20), bis = Math.floor(66 + VS.reicht(100000, netto, 3));
    ok('sofort', !r[1] && r[2].nr === '1' && r[3].nr === '2' && r[2].zahl === eur(netto) && r[2].zeilen['Vor Steuern'] === '320 €' && r[3].zahl === String(bis) && hat(r[2], new RegExp('mit ' + Math.ceil(VS.zurueck(100000, 320, 66)), 'i')) && !SCHLIMM.test(kurz(r)), kurz([r, netto, bis]));
    ok('sofort_ohne_inflationskasten', await p.evaluate(() => document.getElementById('inf-rv').hidden), '');
    await s.zu('rechner_rv');
  },
  async auswahl() {
    const s = await auf('rv', {w: 1280, h: 900}), p = s.page;
    const feld = () => p.evaluate(() => { const g = x => String(x ?? '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), $ = i => document.getElementById(i), L = $('rv-anglist');
      return {text: g($('rv-angq').value), wert: $('rv-ang').value, offen: !L.hidden, zeilen: L.hidden ? [] : [...L.querySelectorAll('li[data-i]')].map(l => ({t: g(l.querySelector('.ot').firstChild.textContent), r: g(l.querySelector(':scope > b')?.textContent)})), fakten: $('rv-angf').hidden ? '' : g($('rv-angf').innerText)}; });
    const oeffne = async () => { await p.click('#rv-angq'); await p.waitForTimeout(100); const f = await feld(); await p.keyboard.press('Escape'); return f; };
    const nimm = async t => { await p.click('#rv-angq'); await p.keyboard.type(t); await p.waitForTimeout(100); await p.click('#rv-anglist li[data-i="0"]'); await p.waitForTimeout(250); };
    // Zur Wahl steht nur, womit sich rechnen lässt
    const zinsen = a => a.zins && (a.zins.l ?? a.zins.g);
    let f = await oeffne(), Z = f.zeilen.slice(1);
    ok('liste_monat', f.zeilen[0].t === 'Kein bestimmtes Angebot' && Z.length === n('rv', 'etf').length + n('rv', 'klassisch').filter(a => /monat|beides/.test(a.zahlung) && zinsen(a)).length && Z.every(z => /%/.test(z.r)), kurz([Z.length, Z.slice(0, 4)]));
    await nimm('alte leipziger');
    f = await feld();
    const G = VS.guenstig(n('rv', 'etf'), {rate: 150, jahre: 32, rendite: 6}).find(x => x.a.id === 'rv-e1'), x = rv({k: A['rv-e1'], faktor: 27.5}); let r = await lies(p, 'rv');
    ok('police_uebernommen', f.wert === 'rv-e1' && r[1].zahl === eurR(x.wert) && r[2].zahl === eur(x.netto) && (await da(p, 'rv', 'kosten'))[0] === false && f.fakten.includes(nf(G.eff, 2) + ' %') && /27,50 €/.test(f.fakten) && /28,94 €/.test(f.fakten), kurz([f, r[1], r[2], G.eff]));
    // Kleiner Beitrag: Manche Policen gibt es erst ab einem höheren
    await nimm('mylife invest');
    await stell(p, 'rv', {rate: 100});
    f = await feld();
    ok('mindestbeitrag', f.wert === 'rv-e6' && /erst ab 150 €/.test(f.fakten), kurz(f));
    await nimm('europa');
    f = await feld(); r = await lies(p, 'rv');
    ok('klassisch_uebernommen', f.wert === 'rv-europa-klassik' && r[1].zahl === eurR(rv({rate: 100, geld: 'klassisch', zins: 2.9}).wert) && /2,9 %/.test(f.fakten) && /nicht garantiert/.test(f.fakten), kurz([f, r[1]]));
    // Andere Zinsen eingestellt: Dann ist es nicht mehr dieses Angebot
    await stell(p, 'rv', {zins: 1});
    ok('eigene_zinsen_loesen', (await feld()).wert === '', kurz(await feld()));
    await stell(p, 'rv', {wie: 'einmal'}); f = await oeffne();
    ok('liste_einmal', f.zeilen.length - 1 === n('rv', 'klassisch').filter(a => /einmal|beides/.test(a.zahlung) && zinsen(a)).length, kurz(f.zeilen));
    await stell(p, 'rv', {wie: 'sofort'}); f = await oeffne();
    ok('liste_sofort', f.zeilen.length - 1 === n('rv', 'sofort').filter(a => a.rente100).length && f.zeilen.slice(1).every(z => /€/.test(z.r)), kurz(f.zeilen));
    await nimm('württ');
    f = await feld(); r = await lies(p, 'rv');
    ok('sofort_uebernommen', r[2].zeilen['Vor Steuern'] === '321 €' && /66/.test(f.fakten), kurz([f, r[2]]));
    // Zurück zum Sparen passt die Sofortrente nicht mehr
    await stell(p, 'rv', {wie: 'monat'});
    ok('andere_art_loest', (await feld()).wert === '', kurz(await feld()));
    // Auf einem langsamen Rechner wird schon getippt, bevor die Seite das nächste Bild zeichnet: Kein Buchstabe geht verloren
    await p.evaluate(() => { const bild = window.requestAnimationFrame; window.requestAnimationFrame = f => setTimeout(() => bild(f), 200); });
    for (const wo of ['von_woanders', 'schon_im_feld']) {
      await p.click('#rv-angq'); await p.keyboard.type('al'); await p.waitForTimeout(450); await p.keyboard.type('te');
      f = await feld();
      ok('getipptes_bleibt_' + wo, f.text === 'alte' && /^Alte Leipziger/.test(f.zeilen[0]?.t), kurz([f.text, f.zeilen.slice(0, 3)]));
      await p.keyboard.press('Escape');
    }
    // Ein zweiter Klick ins offene Feld setzt nur die Schreibmarke: Der Text bleibt zum Verbessern stehen
    await p.click('#rv-angq'); await p.waitForTimeout(450); await p.keyboard.type('alte leipzig'); await p.waitForTimeout(100);
    await p.click('#rv-angq'); await p.waitForTimeout(450); await p.keyboard.press('End'); await p.keyboard.type('er');
    ok('zweiter_klick_behaelt_text', (await feld()).text === 'alte leipziger', kurz(await feld()));
    await s.zu('auswahl');
  },
  async rechner_lv() {
    const s = await auf('lv'), p = s.page;
    const L0 = {rate: 100, alter: 35, ab: 67, rendk: 2.35, rendite: 6, kosten: 1.9, satz: 30, risiko: 8, etf: 6, einmal: 50000, jahre: 20, tod: 102};
    const monat = async (name, o) => {
      const x = {...L0, ...o}, t = x.ab - x.alter, fonds = x.geld === 'fonds', v = VS.sparen({rate: x.rate, jahre: t, rendite: fonds ? x.rendite : x.rendk, k: fonds ? {eff: x.kosten} : {}}), aus = VS.auszahlung({wert: v.wert, ein: v.ein, jahre: t, alter: x.ab, fonds, satz: x.satz, abgelt: ABGELT});
      const depot = R.vermoegen({heute: 0, rate: Math.max(0, x.rate - x.risiko), jahre: t, rendite: fonds ? x.rendite : x.etf, abgelt: ABGELT}), r = await lies(p, 'lv'), V = Object.values(r[2]?.vgl || {});
      ok('lv_' + name, r[1].zahl === eurR(aus.netto) && r[1].zeilen['Selbst eingezahlt'] === eur(v.ein) && hat(r[1], new RegExp(eurR(aus.netto / INFL ** t).replace('.', '\\.'))) && V[0] === eurR(aus.netto) && V[1] === eurR(depot)
        && r[2].zahl === eurR(Math.abs(rund(depot) - rund(aus.netto))) + (depot >= aus.netto ? ' mehr' : ' weniger') && !SCHLIMM.test(kurz(r)), kurz([r, eurR(aus.netto), eurR(depot)]));
    };
    const einmal = async (name, o) => {
      const x = {...L0, ...o}, fonds = x.geld === 'fonds', v = VS.erben(fonds ? {einmal: x.einmal, jahre: x.jahre, rendite: x.rendite, kosten: x.kosten, tod: x.tod, abgelt: ABGELT} : {einmal: x.einmal, jahre: x.jahre, rendite: x.etf, kosten: x.etf - x.rendk, tod: x.tod, abgelt: ABGELT}), r = await lies(p, 'lv'), V = Object.values(r[1].vgl);
      const g = fonds ? v.grenze : x.etf - v.grenze;
      ok('lv_' + name, !r[2] && r[1].zahl === eurR(v.police) && V[0] === eurR(v.police) && V[1] === eurR(v.depot) && hat(r[1], new RegExp(nf(g, 1).replace('.', '\\.') + ' %')) && !SCHLIMM.test(kurz(r)), kurz([r, eurR(v.police), eurR(v.depot), g]));
    };
    await monat('klassisch', {geld: 'klassisch'});
    ok('lv_felder_klassisch', (await da(p, 'lv', 'rendk', 'etf', 'rendite', 'kosten', 'einmal', 'tod')).join() === 'true,true,false,false,false,false', kurz(await da(p, 'lv', 'rendk', 'etf', 'rendite', 'kosten', 'einmal', 'tod')));
    await stell(p, 'lv', {rate: 250, alter: 50, ab: 65, risiko: 20, rendk: 3.1, etf: 5, satz: 42}); await monat('klassisch_geaendert', {geld: 'klassisch', rate: 250, alter: 50, ab: 65, risiko: 20, rendk: 3.1, etf: 5, satz: 42});
    await stell(p, 'lv', {geld: 'fonds'}); await monat('fonds', {geld: 'fonds', rate: 250, alter: 50, ab: 65, risiko: 20, satz: 42});
    // vor 62: volle Abgeltungsteuer statt halbem Gewinn
    await stell(p, 'lv', {alter: 40, ab: 60}); await monat('vor_62', {geld: 'fonds', rate: 250, alter: 40, ab: 60, risiko: 20, satz: 42});
    await stell(p, 'lv', {wie: 'einmal'}); await einmal('einmal_fonds', {geld: 'fonds'});
    await stell(p, 'lv', {einmal: 20000, jahre: 8, tod: 110, kosten: 1, rendite: 5}); await einmal('einmal_fonds_geaendert', {geld: 'fonds', einmal: 20000, jahre: 8, tod: 110, kosten: 1, rendite: 5});
    await stell(p, 'lv', {geld: 'klassisch'}); await einmal('einmal_klassisch', {geld: 'klassisch', einmal: 20000, jahre: 8, tod: 110, rendk: 3.1, etf: 5});
    // Ohne Kapital: das ist die Risikolebensversicherung, mit eigenem Rechner
    await stell(p, 'lv', {geld: 'ohne'});
    const r = await lies(p, 'lv'), o = await p.evaluate(() => { const e = document.getElementById('lv-ohne'); return {da: !!e?.offsetParent, text: e?.innerText || '', ziel: e?.querySelector('a')?.getAttribute('href')}; });
    ok('lv_ohne_kapital', !Object.keys(r).length && o.da && /Risikolebensversicherung/.test(o.text) && o.ziel === '#risikoleben-rechner', kurz([r, o]));
    await s.zu('rechner_lv');
  },
  async rechner_rlv() {
    const s = await auf('rlv'), p = s.page, PREISE = n('rlv');
    const pruef = async (name, o) => {
      const x = {wofuer: 'familie', alter: 35, brutto: 45000, faktor: 4, kind: 'ja', kindalter: 3, schulden: 150000, kredit: 20, vorhanden: 0, monat: 1500, ...o}, fam = x.wofuer !== 'kredit', kr = x.wofuer !== 'familie';
      const v = VS.risiko({alter: x.alter, brutto: fam ? x.brutto : 0, faktor: x.faktor, schulden: kr ? x.schulden : 0, vorhanden: x.vorhanden, kind: fam && x.kind === 'ja' ? x.kindalter : null, kredit: kr ? x.kredit : 0}), r = await lies(p, 'rlv');
      const B = await p.evaluate(() => [...document.querySelectorAll('#rlv-beispiele > li')].map(l => l.innerText.replace(/[\u00a0\s]+/g, ' ').trim())), soll = VS.beispiele(PREISE, {alter: x.alter, summe: v.summe, jahre: v.jahre}).slice(0, 3);
      const reicht = Math.max(0, v.summe - (kr ? x.schulden : 0)) / x.monat / 12;
      ok('rlv_' + name, r[1].zahl === eur(v.summe) && (v.jahre ? r[1].unter.includes(`${v.jahre} Jahre`) && r[1].unter.includes(String(v.bis)) : true) && (!fam || !v.summe || hat(r[1], new RegExp(`${nf(reicht, reicht < 10 ? 1 : 0, 0).replace('.', '\\.')} Jahre`))) && !SCHLIMM.test(kurz(r)), kurz([r, v, reicht]));
      ok('rlv_' + name + '_beispiele', (!v.summe && !B.length) || (B.length >= 3 && soll.every((y, i) => B[i].includes(y.a.anbieter) && B[i].includes(nf(y.p.euro, 2) + ' €') && B[i].includes(nf(y.p.summe) + ' €') && B[i].includes(String(y.p.alter)))), kurz([B, soll.map(y => [y.a.anbieter, y.p])]));
    };
    await pruef('anfang', {});
    ok('rlv_felder', (await da(p, 'rlv', 'brutto', 'kindalter', 'schulden', 'kredit')).join() === 'true,true,false,false', '');
    await stell(p, 'rlv', {alter: 42, brutto: 60000, faktor: 3.5, kindalter: 9, vorhanden: 30000, monat: 2000}); await pruef('geaendert', {alter: 42, brutto: 60000, faktor: 3.5, kindalter: 9, vorhanden: 30000, monat: 2000});
    await stell(p, 'rlv', {wofuer: 'beides', schulden: 180000, kredit: 25}); await pruef('beides', {wofuer: 'beides', alter: 42, brutto: 60000, faktor: 3.5, kindalter: 9, vorhanden: 30000, monat: 2000, schulden: 180000, kredit: 25});
    await stell(p, 'rlv', {wofuer: 'kredit'}); await pruef('kredit', {wofuer: 'kredit', alter: 42, vorhanden: 30000, schulden: 180000, kredit: 25});
    ok('rlv_kredit_felder', (await da(p, 'rlv', 'brutto', 'faktor', 'kind', 'schulden', 'kredit')).join() === 'false,false,false,true,true', '');
    ok('rlv_kredit_fallend', /fallend|sinkt/.test(await p.evaluate(() => document.getElementById('rlv-s2').innerText)) && await p.evaluate(() => /6,84/.test(document.getElementById('rlv-beispiele').innerText)), '');
    // Ohne Kinder und ohne Kredit hängt niemand an der Laufzeit: Das sagt der Rechner
    await stell(p, 'rlv', {wofuer: 'familie', kind: 'nein'});
    ok('rlv_ohne_kinder', !SCHLIMM.test(kurz(await lies(p, 'rlv'))) && hat((await lies(p, 'rlv'))[1], /Partner|Rente/), kurz((await lies(p, 'rlv'))[1]));
    await s.zu('rechner_rlv');
  },
  async rechner_bu() {
    const s = await auf('bu'), p = s.page;
    const pruef = async (name, o) => {
      const x = {beruf: 'handel', brutto: 45000, alter: 30, kinder: 'nein', beginn: 20, rente: 0, ...o}, k = x.kinder === 'ja' ? 1 : 0, netto = R.nettoHeute(x.brutto, {heute: HEUTE, kinder: k}), st = VS.staat({heute: HEUTE, alter: x.alter, brutto: x.brutto, beginn: x.beginn, kinder: k});
      const rente = x.rente || Math.min(4000, Math.max(500, VS.buBedarf({netto, brutto: x.brutto}))), b = VS.buBeitrag(x.beruf, x.alter, Math.round(rente / 50) * 50 === rente ? rente : rente), r = await lies(p, 'bu'), V = r[1].vgl;
      const da = await p.evaluate(() => +document.getElementById('bu-rente').value);
      ok('bu_' + name, r[1].zahl === eur(Math.round(netto) - Math.round(st.netto)) && Object.values(V)[0] === eur(netto) && (st.warte ? hat(r[1], /fünf|noch nichts/) : Object.values(V)[1] === eur(st.netto) && Object.values(V)[2] === eur(st.netto / 2)) && !SCHLIMM.test(kurz(r)), kurz([r[1], netto, st]));
      const beitrag = VS.buBeitrag(x.beruf, x.alter, da);
      ok('bu_' + name + '_beitrag', Math.abs(da - rente) <= 50 && (beitrag === null ? /kein/i.test(kurz(r[2])) : r[2].zahl === eur(beitrag)) && hat(r[2], /Durchschnitt|kein/i) && (void b, true), kurz([r[2], da, rente, beitrag]));
    };
    await pruef('anfang', {});
    await stell(p, 'bu', {brutto: 70000, alter: 41, kinder: 'ja', beginn: 25, beruf: 'it'}); await pruef('geaendert', {brutto: 70000, alter: 41, kinder: 'ja', beginn: 25, beruf: 'it'});
    await stell(p, 'bu', {rente: 1500}); await pruef('eigene_rente', {brutto: 70000, alter: 41, kinder: 'ja', beginn: 25, beruf: 'it', rente: 1500});
    await stell(p, 'bu', {brutto: 30000}); await pruef('eigene_rente_bleibt', {brutto: 30000, alter: 41, kinder: 'ja', beginn: 25, beruf: 'it', rente: 1500});
    await stell(p, 'bu', {alter: 22, beginn: 20}); await pruef('noch_keine_fuenf_jahre', {brutto: 30000, alter: 22, kinder: 'ja', beginn: 20, beruf: 'it', rente: 1500});
    await stell(p, 'bu', {alter: 52}); await pruef('ueber_45', {brutto: 30000, alter: 52, kinder: 'ja', beginn: 20, beruf: 'it', rente: 1500});
    ok('bu_summe_bis_67', (await lies(p, 'bu'))[2].zeilen['Bis 67 zusammen'] === eurR(1500 * 12 * 15), kurz((await lies(p, 'bu'))[2]));
    await s.zu('rechner_bu');
  },
  // Die Rente aus der Versicherung wandert auf Knopfdruck in den Rentenrechner
  async rentenrechner() {
    const s = await auf('rv'), p = s.page;
    await stell(p, 'rv', {rate: 200});
    const x = rv({rate: 200});
    await p.click('#rv-dazu'); await p.waitForTimeout(900);
    const lese = () => p.evaluate(() => ({v: document.body.dataset.view, L: [...document.querySelectorAll('#rtteile > li')].map(l => [l.querySelector('.rttk b').textContent, l.querySelector('.unit input').value, l.querySelector('input[type=radio]:checked')?.value]), y: Math.round(document.getElementById('rt-gesamt').getBoundingClientRect().top)}));
    let r = await lese();
    ok('rente_uebernommen', r.v === 'rente' && r.L.length === 1 && r.L[0][0] === 'Private Rente' && r.L[0][1] === nf(Math.round(x.brutto)) && r.L[0][2] === 'dann' && r.y > -40 && r.y < 160, kurz(r));
    // Noch einmal: derselbe Eintrag wird erneuert, nicht verdoppelt
    await geh(p, '#rentenversicherung', 500); await stell(p, 'rv', {rate: 300}); await p.click('#rv-dazu'); await p.waitForTimeout(900);
    r = await lese();
    ok('rente_nicht_doppelt', r.L.length === 1 && r.L[0][1] === nf(Math.round(rv({rate: 300}).brutto)), kurz(r));
    // Bei der Lebensversicherung ist es ein Betrag auf einmal
    await geh(p, '#lebensversicherung', 700); await p.click('#lv-dazu'); await p.waitForTimeout(900);
    r = await lese();
    const v = VS.sparen({rate: 100, jahre: 32, rendite: 2.35, k: {}}), aus = VS.auszahlung({wert: v.wert, ein: v.ein, jahre: 32, alter: 67, fonds: false, satz: 30, abgelt: ABGELT});
    ok('auszahlung_uebernommen', r.L.length === 2 && r.L[1][0] === 'Lebensversicherung' && r.L[1][1] === nf(rund(aus.netto)), kurz(r));
    await s.zu('rentenrechner');
  },

  /* ---------- Welche Angebote gibt es überhaupt? ---------- */
  async angebote() {
    for (const k of Object.keys(BEREICHE)) {
      const s = await auf(k, {w: 1280, h: 900}), p = s.page, B = n(k);
      let Z = await zeilen(p, k);
      ok(k + '_erst_zwoelf', Z.length === Math.min(12, B.length), String(Z.length));
      await alleZeigen(p, k); Z = await zeilen(p, k);
      ok(k + '_alle', Z.length === B.length && new Set(Z.map(z => z.id)).size === B.length && Z.every(z => z.logo && z.name === A[z.id].anbieter && z.sub.includes(A[z.id].name) && z.werte.length === 3), kurz([Z.length, Z.filter(z => z.name !== A[z.id].anbieter).slice(0, 2), Z[0]]));
      ok(k + '_zahl', new RegExp(`^${B.length} Angebote$`).test(await p.evaluate(k => document.getElementById(k + '-zahl').textContent.trim(), k)), '');
      const K = await kaputt(p, `#${k}-liste`);
      ok(k + '_logos_laden', !K.length, kurz(K));
      // jede Zeile lässt sich aufklappen, nennt Quellen, und nichts Unfertiges steht darin
      const D = await p.evaluate(k => [...document.querySelectorAll(`#${k}-liste .bsk`)].map(b => { b.click(); const d = document.getElementById(b.getAttribute('aria-controls')), g = s => s.replace(/[\u00a0\s]+/g, ' ').trim();
        return {id: b.dataset.id, text: g(d.textContent), links: [...d.querySelectorAll('a[href]')].map(a => [a.getAttribute('href'), a.rel, a.target]), rechne: !!d.querySelector('button[data-rechne]'), vgl: d.querySelector('button[data-vgl]')?.dataset.vgl}; }), k);
      const rechenbar = a => k === 'rv' ? a.art === 'etf' || a.rente100 > 0 || (a.art === 'klassisch' && !!a.zins) : k === 'lv' ? !!a.todBis : false;
      const falsch = D.filter(d => { const a = A[d.id]; return SCHLIMM.test(d.text) || d.vgl !== 'vs:' + d.id || d.rechne !== rechenbar(a) || !d.links.some(l => l[0] === a.url) || a.quellen.some(q => !d.links.some(l => l[0] === q.url)) || d.links.some(l => !/^https:/.test(l[0]) || l[1] !== 'noopener' || l[2] !== '_blank')
        || (a.punkte || []).some(x => !d.text.includes(x.replace(/\u00a0/g, ' '))) || (a.text && !d.text.includes(a.text)) || (a.preise || []).some(x => !d.text.includes(nf(x.euro, 2) + ' €')) || (a.stufen || []).some(x => !d.text.includes(x[0])) || (a.test?.note && !d.text.includes(nf(a.test.note, 1))) || (a.rating || []).some(x => !d.text.includes(x.note)); });
      ok(k + '_einzelheiten', D.length === B.length && !falsch.length, falsch.length + ': ' + kurz(falsch.slice(0, 2)));
      // Filter: jede Art, Anbieter, Beratung, online
      const arten = await p.evaluate(k => [...document.querySelectorAll(`input[name="${k}-art"]`)].map(i => i.value), k), F = [];
      const passt = (a, art) => (a.anlage || []).includes(art) && a.art !== 'ruerup' && art !== 'fonds' ? true : a.art === art;
      for (const art of arten.filter(Boolean)) { await filter(p, `${k}-art-${art}`); await alleZeigen(p, k); const L = await zeilen(p, k); if (!L.length || L.some(z => !passt(A[z.id], art) && A[z.id].art !== art && !(A[z.id].anlage || []).includes(art)) || B.filter(a => a.art === art).some(a => !L.some(z => z.id === a.id))) F.push([art, L.length]); }
      ok(k + '_arten', !F.length && (k === 'rlv' || k === 'bu' ? !arten.length : arten.length > 2), kurz([F, arten]));
      if (arten.length) await filter(p, `${k}-art-alle`);
      for (const w of ['ort', 'online']) if (await p.$(`#${k}-${w}`)) { await filter(p, `${k}-${w}`, true); await alleZeigen(p, k); const L = await zeilen(p, k); if (L.length !== B.filter(a => a[w]).length || L.some(z => !A[z.id][w])) F.push([w, L.length]); await filter(p, `${k}-${w}`, false); }
      const anb = B[0].anbieter; await filter(p, `${k}-anb`, anb); let L = await zeilen(p, k);
      ok(k + '_filter', !F.length && L.length === B.filter(a => a.anbieter === anb).length && /von/.test(await p.evaluate(k => document.getElementById(k + '-zahl').textContent, k)), kurz([F, L.length]));
      await filter(p, `${k}-anb`, '');
      // Sortieren nach jedem angebotenen Wert ändert nur die Reihenfolge
      const S = await p.evaluate(k => [...document.getElementById(k + '-sort').options].map(o => o.value), k), Q = [];
      for (const w of S) { await filter(p, `${k}-sort`, w); await alleZeigen(p, k); L = await zeilen(p, k); if (L.length !== B.length) Q.push([w, L.length]); if (w === 'name' && L.some((z, i) => i && z.name.localeCompare(L[i - 1].name, 'de') < 0)) Q.push('name'); }
      ok(k + '_sortieren', S.length >= 2 && S.includes('name') && !Q.length, kurz([S, Q]));
      await s.zu(k);
    }
  },
  async reihenfolge() {
    let s = await auf('rv', {w: 1280, h: 900}), p = s.page, Z = await zeilen(p, 'rv');
    const E = n('rv', 'etf'), G = VS.guenstig(E, {rate: 150, jahre: 32, rendite: 6});
    ok('policen_nach_kosten', Z.slice(0, 6).map(z => z.id).join() === G.slice(0, 6).map(x => x.a.id).join() && Z[0].werte[0][0] === nf(G[0].eff, 2) + ' %' && /Kosten/.test(Z[0].werte[0][1]) && Z[0].werte[1][0] === nf(G[0].a.rfg, 2) + ' €', kurz(Z.slice(0, 3)));
    // andere Rate im Rechner: Kosten und Reihenfolge gehen mit
    await stell(p, 'rv', {rate: 500}, 500); Z = await zeilen(p, 'rv');
    const H = VS.guenstig(E, {rate: 500, jahre: 32, rendite: 6});
    ok('folgt_dem_rechner', Z.slice(0, 6).map(z => z.id).join() === H.slice(0, 6).map(x => x.a.id).join() && Z[0].werte[0][0] === nf(H[0].eff, 2) + ' %', kurz(Z.slice(0, 3)));
    await filter(p, 'rv-art-sofort'); Z = await zeilen(p, 'rv');
    ok('sofort_nach_rente', Z[0].id === 'rv-sofort-europa' && Z[0].werte.some(w => w && w[0] === '334,49 €' && /100\.000 €/.test(w[1])) && Z.length === n('rv', 'sofort').length, kurz(Z.slice(0, 2)));
    await filter(p, 'rv-art-klassisch'); await filter(p, 'rv-sort', 'note'); Z = await zeilen(p, 'rv');
    ok('klassisch_nach_note', Z[0].id === 'rv-europa-klassik' && Z[0].werte.some(w => w && w[0] === '2,2') && Z[0].werte.some(w => w && w[0] === '2,9 %' && /2025/.test(w[1])), kurz(Z[0]));
    await s.zu('rv');
    s = await auf('rlv', {w: 1280, h: 900}); p = s.page; Z = await zeilen(p, 'rlv');
    ok('empfohlene_zuerst', Z.slice(0, 2).map(z => z.id).sort().join() === 'rlv-huk24,rlv-wgv' && Z.find(z => z.id === 'rlv-huk24').werte.some(w => w && w[0] === '7,28 €') && Z.find(z => z.id === 'rlv-huk24').werte.some(w => w && /200\.000 €/.test(w.join(' ')) && /35/.test(w.join(' '))), kurz(Z.slice(0, 2)));
    await s.zu('rlv');
    s = await auf('bu', {w: 1280, h: 900}); p = s.page; Z = await zeilen(p, 'bu');
    ok('beste_note_zuerst', Z[0].id === 'bu-hdi' && Z[0].werte[0][0] === '0,8' && Z.some(z => z.werte.some(w => w && w[0] === 'FFF+')), kurz(Z.slice(0, 2)));
    await s.zu('bu');
  },

  async wissen() {
    for (const k of ['vs', ...Object.keys(BEREICHE)]) {
      const s = await auf(k), p = s.page;
      const w = await p.evaluate(k => [...document.querySelectorAll(`#${k}-wissen details`)].map(d => { d.open = true; return {titel: d.querySelector('summary').innerText.trim(), text: d.innerText, links: [...d.querySelectorAll('a[href^=http]')].map(a => [a.href, a.rel, a.target])}; }), k);
      ok(k + '_themen', w.length >= (k === 'vs' ? 3 : 5) && w.every(x => x.titel.length < 60 && x.text.length < 1100), kurz(w.map(x => [x.titel, x.text.length])));
      ok(k + '_quellen', w.every(x => x.links.length && x.links.every(l => /^https:/.test(l[0]) && l[1] === 'noopener' && l[2] === '_blank')), kurz(w.filter(x => !x.links.length).map(x => x.titel)));
      const t = await p.evaluate(k => document.getElementById(k === 'vs' ? 'v-versicherungen' : 'v-' + k).innerText, k);
      ok(k + '_text_sauber', !SCHLIMM.test(t) && !/Testsieger-Angebot|Top-Angebot|beste Wahl/i.test(t), (SCHLIMM.exec(t) || [''])[0]);
      const fuss = await p.evaluate(() => [...document.querySelectorAll('.foot [data-fuer]')].filter(e => e.offsetParent).map(e => e.innerText).join('\n'));
      ok(k + '_fusszeile', /Beratung/.test(fuss) && /Quellen/.test(fuss) && !/Tagesgeld-Zinsen/.test(fuss), fuss.slice(0, 300));
      await s.zu('wissen_' + k);
    }
  },
  async wege() {
    const s = await seite({hash: '#start', warte: 1500}, RUHIG), p = s.page;
    const wo = () => p.evaluate(() => ({view: document.body.dataset.view, nav: document.querySelector('.sbnav [aria-current=page]')?.textContent.trim(), y: Math.round(scrollY), an: document.activeElement?.tagName}));
    const N = [['versicherungen', 'versicherungen', 'Versicherungen'], ['rentenversicherung', 'rv', 'Rentenversicherung'], ['lebensversicherung', 'lv', 'Lebensversicherung'], ['risikoleben', 'rlv', 'Risikoleben'], ['berufsunfaehigkeit', 'bu', 'Berufsunfähigkeit']], nein = [];
    // Die vier Arten stehen links nur, solange man bei den Versicherungen ist, sonst bliebe für den Rest kein Platz
    const links = () => p.evaluate(() => [...document.querySelectorAll('.sbnav a')].filter(a => a.getClientRects().length).map(a => a.dataset.nav).join(' ')), da = 'rente vorsorge versicherungen rv lv rlv bu fonds';
    const zu = await links(); ok('seitenleiste_zu', /vorsorge versicherungen fonds/.test(zu) && !/\b(rv|lv|rlv|bu)\b/.test(zu), zu);
    for (const [h, v, name] of N) { await p.click(`.sbnav a[href="#${h}"]`); await p.waitForTimeout(700); const w = await wo(), L = await links(); if (w.view !== v || w.nav !== name || w.y || w.an !== 'H1' || !L.includes(da)) nein.push([h, w, L]); }
    ok('seitenleiste', !nein.length, kurz(nein));
    await p.click('.sbnav a[href="#fonds"]'); await p.waitForTimeout(700); ok('seitenleiste_wieder_zu', await links() === zu, await links());
    const X = [];
    for (const [L, v] of [['versicherung vs-quatsch', ''], ['versicherung', 'versicherungen'], ['rv rentenversicherung-quatsch', ''], ['rv private-rentenversicherung Rentenversicherung', 'rv'], ['lv kapitallebensversicherung', 'lv'], ['rlv risikolebensversicherung', 'rlv'], ['bu berufsunfähigkeit berufsunfaehigkeitsversicherung berufsunfähigkeitsversicherung', 'bu']])
      for (const h of L.split(' ')) { const soll = v || (/quatsch/.test(h) ? 'start' : {versicherung: 'versicherungen', rv: 'rv'}[h]); await geh(p, '#start', 200); await geh(p, '#' + h, 350); if ((await wo()).view !== soll) X.push([h, soll, (await wo()).view]); }
    ok('adressen', !X.length, kurz(X));
    const oben = id => p.evaluate(id => Math.round(document.getElementById(id).getBoundingClientRect().top), id), Y = [];
    for (const [k, [h]] of Object.entries(BEREICHE)) for (const t of ['finder', 'rechner', 'angebote', 'wissen']) {
      await geh(p, '#start', 250); await geh(p, `#${h}-${t}`, 700);
      const y = await oben(`${k}-${t}`), ende = await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4);
      if (!((y > -40 && y < 140) || ende)) Y.push([h, t, y]);
    }
    ok('teile', !Y.length, kurz(Y));
    // Sprungleiste, auch zweimal derselbe Link, und zurück zur Übersicht
    await geh(p, '#berufsunfaehigkeit', 600);
    for (const i of [1, 2]) { await p.evaluate(() => { scrollTo({top: 0, behavior: 'instant'}); document.querySelector('#v-bu .avsprung a[href="#berufsunfaehigkeit-angebote"]').click(); }); await p.waitForTimeout(1000); const y = await oben('bu-angebote'); ok('sprungleiste_' + i, y > -40 && y < 140, String(y)); }
    await p.evaluate(() => document.querySelector('#v-bu .back').click()); await p.waitForTimeout(600);
    ok('zurueck_zur_uebersicht', (await wo()).view === 'versicherungen', '');
    await s.zu('wege');
  },
  async zurueck() {
    const s = await auf('rv', {w: 1280, h: 900}), p = s.page;
    const bild = k => p.evaluate(k => ({felder: Object.fromEntries([...document.querySelectorAll(`#v-${k} input, #v-${k} select`)].filter(e => e.id).map(e => [e.id, /checkbox|radio/.test(e.type) ? e.checked : e.value])),
      text: [...document.querySelectorAll(`#v-${k} .avsec`)].map(e => e.innerText).join('\n').replace(document.getElementById(k + '-stat')?.innerText || '\u0000', '').replace(/\s+/g, ' '), auf: document.querySelectorAll(`#v-${k} .avsec [aria-expanded=true], #v-${k} details[open]`).length}), k);
    const anders = (a, b) => [...Object.keys({...a.felder, ...b.felder}).filter(k => a.felder[k] !== b.felder[k]).map(k => `${k}: ${a.felder[k]} → ${b.felder[k]}`), ...(a.text === b.text ? [] : ['Text']), ...(a.auf === b.auf ? [] : ['aufgeklappt ' + a.auf + ' → ' + b.auf])];
    const verstellen = {
      async rv() { await frag(p, 'rv', {was: 'monat', geld: 'klassisch', ruerup: true, wo: 'online', prio: 'test'}); await stell(p, 'rv', {rate: 400, alter: 50, rendite: 3, kosten: 1, faktor: 33, satz: 11, zinsr: 5}); await stell(p, 'rv', {geld: 'klassisch', zins: 1.4, kostenk: 2, etf: 4}); await filter(p, 'rv-art-klassisch'); await filter(p, 'rv-sort', 'name'); await filter(p, 'rv-ort', true); },
      async lv() { await frag(p, 'lv', {ziel: 'erben', geld: 'fonds', wo: 'vb'}); await stell(p, 'lv', {geld: 'fonds', wie: 'einmal', einmal: 12000, jahre: 5, rendite: 4, kosten: 1, tod: 105}); await filter(p, 'lv-sort', 'name'); await filter(p, 'lv-anb', 'Allianz'); },
      async rlv() { await frag(p, 'rlv', {wen: 'kredit', rauch: 'ja', wo: 'vb', prio: 'extras'}); await stell(p, 'rlv', {wofuer: 'beides', alter: 50, brutto: 90000, faktor: 5, kind: 'nein', schulden: 70000, kredit: 10, vorhanden: 5000, monat: 3000}); await filter(p, 'rlv-online', true); },
      async bu() { await frag(p, 'bu', {beruf: 'pflege', krank: 'ja', wo: 'ort', prio: 'zahlt'}); await stell(p, 'bu', {beruf: 'arzt', brutto: 90000, alter: 44, kinder: 'ja', beginn: 30, rente: 3000}); await filter(p, 'bu-sort', 'name'); },
    };
    const NEU = {};
    for (const k of Object.keys(BEREICHE)) {
      await geh(p, '#' + BEREICHE[k][0], 600);
      const neu = NEU[k] = await bild(k);
      await verstellen[k]();
      await p.evaluate(k => { document.querySelector(`#${k}-liste .bsk`)?.click(); document.querySelector(`#${k}-wissen details`).open = true; }, k); await p.waitForTimeout(200);
      const voll = await bild(k);
      ok(k + '_vorher_anders', anders(neu, voll).length > 9, kurz(anders(neu, voll)));
      await p.evaluate(k => document.getElementById(k + '-reset').scrollIntoView({block: 'center', behavior: 'instant'}), k);
      const y = () => p.evaluate(k => [Math.round(document.getElementById(k + '-reset').getBoundingClientRect().top), document.activeElement?.id], k), y0 = await y();
      await p.click(`#${k}-reset`); await p.waitForTimeout(500);
      const y1 = await y(), leer = await bild(k);
      ok(k + '_auf_anfang', !anders(neu, leer).length, kurz(anders(neu, leer)));
      ok(k + '_bleibt_an_der_stelle', Math.abs(y1[0] - y0[0]) <= 2 && y1[1] === k + '-reset', kurz([y0, y1]));
      await p.click(`#${k}-stat button`); await p.waitForTimeout(400);
      const wieder = await bild(k);
      ok(k + '_rueckgaengig', !anders({...voll, auf: 0}, {...wieder, auf: 0}).filter(x => x !== 'Text').length, kurz(anders(voll, wieder)));
    }
    // Das Rädchen in der Leiste setzt auch diese Bereiche zurück, einzeln wird nur der eigene zurückgesetzt
    await geh(p, '#versicherungen', 500); await frag(p, 'vs', {was: 'rente', arbeit: 'ja', haengt: 'nein', bu: 'ja'});
    await p.evaluate(() => document.getElementById('sbzr').click()); await p.waitForTimeout(700);
    ok('raedchen_uebersicht', !(await erg(p, 'vs')).id, '');
    for (const k of Object.keys(BEREICHE)) { await geh(p, '#' + BEREICHE[k][0], 600); const b = await bild(k); ok('raedchen_' + k, !anders(NEU[k], b).length, kurz(anders(NEU[k], b))); }
    await s.zu('zurueck');
  },
  async merken() {
    const s = await auf('rv'), p = s.page;
    await frag(p, 'rv', {was: 'monat', geld: 'fonds', wo: 'egal', prio: 'rente'}); await stell(p, 'rv', {rate: 200, alter: 41, faktor: 29});
    const vor = [await lies(p, 'rv'), await erg(p, 'rv')];
    await geh(p, '#berufsunfaehigkeit', 600); await stell(p, 'bu', {brutto: 80000, beruf: 'arzt'}); const buvor = await lies(p, 'bu');
    await p.reload(); await p.waitForTimeout(1500);
    ok('bu_bleibt', kurz(buvor) === kurz(await lies(p, 'bu')), kurz([buvor, await lies(p, 'bu')]));
    await geh(p, '#rentenversicherung', 700);
    ok('rv_bleibt', kurz(vor) === kurz([await lies(p, 'rv'), await erg(p, 'rv')]), kurz([vor, await lies(p, 'rv')]));
    ok('ein_eintrag', await p.evaluate(() => Object.keys(localStorage).filter(k => /versicherung/i.test(k)).join()) === 'versicherungen', '');
    // Unsinn im Speicher: Es gilt der Anfang
    for (const [name, x] of [['falsche_werte', JSON.stringify({rv: {q: {was: 'x', wo: 7}, r: {rate: 1e9, alter: 'alt', ab: -3, wie: '<b>', geld: null, faktor: {}, einmal: 'viel', ang: 'gibtsnicht'}, f: 5}, lv: null, rlv: [1], bu: {r: {beruf: 'pirat', rente: NaN, brutto: -5}}})], ['kaputt', '{"rv":'], ['liste', '[1,2]'], ['zahl', '7']]) {
      await p.evaluate(x => localStorage.setItem('versicherungen', x), x);
      let r;
      for (const k of ['rv', 'bu']) { await geh(p, '#' + BEREICHE[k][0], 200); await p.reload(); await p.waitForTimeout(1300); r = await lies(p, k); const t = await p.evaluate(k => document.getElementById('v-' + k).innerText, k); ok(`${name}_${k}`, !SCHLIMM.test(t) && /\d/.test(r[1].zahl) && (k !== 'rv' || name === 'falsche_werte' || r[1].zahl === eurR(rv().wert)), kurz(r)); await p.evaluate(x => localStorage.setItem('versicherungen', x), x); }
    }
    await s.zu('merken');
  },
  async leer() {
    const verdreht = async (hash, wie) => {
      const s = await seite({hash, warte: 300}, RUHIG);
      await s.ctx.addInitScript(wie => {
        const V = eval(wie), use0 = window.claude.use;
        window.claude.use = async n => { const x = await use0(n); if (n !== 'db' || !x) return x;
          return {...x, collection: c => { const q = x.collection(c); if (c !== 'versicherung') return q;
            return {...q, onSnapshot: (cb, err) => q.onSnapshot(snap => cb({...snap, docs: snap.docs.map(d => ({...d, v: V(d.data())})).filter(d => d.v !== undefined).map(d => ({...d, data: () => d.v}))}), err)}; }}; };
      }, wie);
      await s.page.reload(); await s.page.waitForTimeout(1600);
      return s;
    };
    let s = await verdreht('#rentenversicherung', 'd => undefined'), p = s.page;
    let t = await p.evaluate(() => ({l: document.getElementById('rv-liste')?.textContent.trim(), alles: document.getElementById('v-rv')?.innerText || ''}));
    ok('ohne_daten_sagt_es', /keine Angebote/.test(t.l) && !SCHLIMM.test(t.alles), kurz(t.l));
    ok('ohne_daten_rechnet_trotzdem', (await lies(p, 'rv'))[1].zahl === eurR(rv().wert), '');
    let e = await frag(p, 'rv', {was: 'monat', geld: 'fonds', wo: 'egal', prio: 'kosten'});
    ok('ohne_daten_kein_vorschlag', !e.id && e.text.length > 10 && !SCHLIMM.test(e.text), kurz(e));
    await geh(p, '#versicherungen', 600);
    ok('ohne_daten_uebersicht', !SCHLIMM.test(await p.evaluate(() => document.getElementById('v-versicherungen').innerText)) && (await frag(p, 'vs', {was: 'familie', arbeit: 'ja', haengt: 'ja', bu: 'ja'})).id === 'rlv', '');
    await geh(p, '#risikoleben', 600);
    ok('ohne_daten_beispiele', !SCHLIMM.test(await p.evaluate(() => document.getElementById('v-rlv').innerText)), '');
    await s.zu('leer');
    // halbe und falsche Einträge fliegen heraus oder zeigen nur, was sicher ist
    s = await verdreht('#rentenversicherung', `d => ({...d, angebote: [null, 7, {}, {id: 'rv-x'}, {id: 'rv-a1', b: 'rv', art: 'klassisch', anbieter: 'Testhaus <b>', name: 'Nur Name'}, {id: 'rv-a2', b: 'rv', art: 'quatsch', anbieter: 'B', name: 'C'},
      {id: 'rv-a3', b: 'rv', art: 'etf', anbieter: 'Neu', name: 'Police', gp: '0,2', min: 'viel', rfg: null, url: 'javascript:alert(1)', quellen: [{name: 'X', url: 'http://x.de'}, 5], punkte: [7, null], test: 'gut', zins: [1], preise: {}, stufen: [[1]]}, {id: 'rv-a3', b: 'rv', art: 'sofort', anbieter: 'Doppelt', name: 'H'}, {id: 'rv-a"5', b: 'rv', art: 'fonds', anbieter: 'K', name: 'I'}, {id: 'zz-1', b: 'zz', art: 'fonds', anbieter: 'K', name: 'I'}]})`);
    p = s.page;
    const Z = await zeilen(p, 'rv');
    ok('nur_gueltige', Z.map(x => x.id).sort().join() === 'rv-a1,rv-a3', kurz(Z));
    const d = await details(p, 'rv-a3');
    t = await p.evaluate(() => document.getElementById('v-rv').innerText);
    ok('falsches_bleibt_weg', !d.links.some(l => !/^https:/.test(l[1])) && !d.rechne && !SCHLIMM.test(t) && t.includes('Testhaus <b>'), kurz([d, (SCHLIMM.exec(t) || [''])[0]]));
    for (const q of [{was: 'monat', geld: 'fonds', wo: 'egal', prio: 'kosten'}, {geld: 'klassisch', prio: 'rente'}, {was: 'sofort', wo: 'vb', prio: 'test'}]) { e = await frag(p, 'rv', q); ok('halbe_daten_' + Object.values(q).join('_'), !SCHLIMM.test(e.text) && e.text.length > 10, kurz(e)); }
    await s.zu('kaputt');
  },
  // Der Vorschlag steht über dem Rechner: Dreht man unten, darf oben nichts höher oder niedriger werden
  async ruhig() {
    const s = await auf('rv', {w: 344, h: 844}), p = s.page, falsch = [];
    for (const [w, q] of [[344, {was: 'monat', geld: 'fonds', wo: 'egal', prio: 'kosten'}], [320, {prio: 'rente'}], [390, {prio: 'kosten'}], [1024, {}]]) {
      await p.setViewportSize({width: w, height: 844}); await frag(p, 'rv', q);
      const H = new Map(), Y = [];
      await p.evaluate(() => { const e = document.getElementById('rv-rate'); scrollBy(0, e.getBoundingClientRect().top - 420); }); await p.waitForTimeout(150);
      for (const rate of [100, 25, 150, 475, 1000]) {
        await stell(p, 'rv', {rate}, 330);
        const [id, h, y] = await p.evaluate(() => [document.querySelector('#rv-ferg [data-angebot]').dataset.angebot, Math.round(document.getElementById('rv-finder').getBoundingClientRect().height), Math.round(document.getElementById('rv-rate').getBoundingClientRect().top)]);
        H.set(id, (H.get(id) || new Set()).add(h)); Y.push(y);
      }
      if ([...H.values()].some(s => s.size > 1) || Math.max(...Y) - Math.min(...Y) > 1) falsch.push([w, [...H].map(([id, s]) => [id, ...s]), Y]);
    }
    ok('rechner_springt_nicht', !falsch.length, kurz(falsch));
    await s.zu('ruhig');
  },
  async handy() {
    for (const [w, h] of [[320, 640], [390, 844], [700, 900], [1024, 768]]) for (const k of (process.env.BEREICH || 'vs,rv,lv,rlv,bu').split(',')) {
      const s = await auf(k, {w, h}), p = s.page, Q = {vs: {was: 'beides', arbeit: 'bald', haengt: 'ja', bu: 'nein'}, rv: {was: 'monat', geld: 'fonds', wo: 'egal', prio: 'kosten'}, lv: {ziel: 'erben', geld: 'fonds', wo: 'vb'}, rlv: {wen: 'partner', rauch: 'ja', wo: 'egal', prio: 'extras'}, bu: {beruf: 'pflege', krank: 'ja', wo: 'egal', prio: 'note'}}[k];
      await frag(p, k, Q);
      if (k === 'rlv') await stell(p, k, {wofuer: 'beides', brutto: 180000, faktor: 5, schulden: 600000, kredit: 30});
      if (k === 'lv') await stell(p, k, {rate: 500, alter: 16});
      if (k === 'rv') await stell(p, k, {rate: 1000, alter: 16, ang: 'rv-e2'}).catch(() => {});
      if (k !== 'vs') await alleZeigen(p, k);
      await p.evaluate(k => { const v = document.getElementById(k === 'vs' ? 'v-versicherungen' : 'v-' + k); for (const b of [...v.querySelectorAll('.bsk')].slice(0, 4)) b.click(); for (const d of v.querySelectorAll('details')) d.open = true; }, k);
      await p.waitForTimeout(200);
      const m = await p.evaluate(k => {
        const W = document.documentElement.clientWidth, raus = [], klein = [], schrift = new Set();
        for (const e of document.querySelectorAll((k === 'vs' ? '#v-versicherungen' : '#v-' + k) + ' *')) {
          const r = e.getBoundingClientRect(), c = getComputedStyle(e);
          if (!r.width || c.visibility === 'hidden' || e.closest('.sr') || (e.tagName === 'INPUT' && c.opacity === '0')) continue;
          if (r.right > W + 1 || r.left < -1) raus.push(`${e.tagName}.${e.className} ${Math.round(r.left)}–${Math.round(r.right)}`);
          if (e.matches('button,select,label[for],a.pill,summary') && !e.closest('.bsk') && r.height < 43.5 && !e.matches('.ctl>label,.rglk label')) klein.push(`${e.tagName}.${e.className} ${e.textContent.trim().slice(0, 20)} ${Math.round(r.height)}`);
          if (e.matches('label,button,b,summary,h2,h3,small,p,li,dt,dd,span,a') && !e.closest('.logo') && e.scrollWidth > e.clientWidth + 1 && c.display !== 'inline') raus.push(`Text zu breit: ${e.className} ${e.textContent.trim().slice(0, 30)}`);
          if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(c.fontSize) < 13 && !e.closest('.logo')) schrift.add(`${e.className} ${c.fontSize}`);
        }
        return {quer: document.documentElement.scrollWidth - W, raus: raus.slice(0, 5), klein: klein.slice(0, 6), schrift: [...schrift]};
      }, k);
      ok(`${k}_passt_${w}`, m.quer <= 0 && !m.raus.length, kurz(m));
      ok(`${k}_knoepfe_${w}`, !m.klein.length, kurz(m.klein));
      ok(`${k}_schrift_${w}`, !m.schrift.length, kurz(m.schrift));
      // Das Ergebnis bleibt im Bild, solange man an den Reglern dieses Schritts dreht
      if (k !== 'vs') { const y = await p.evaluate(k => { const L = [...document.querySelectorAll(`#${k}-s1 .avin .ctl`)].filter(e => e.offsetParent), e = L[L.length - 1]; scrollTo({top: scrollY + e.getBoundingClientRect().bottom - innerHeight * .7, behavior: 'instant'}); const r = document.querySelector(`#${k}-erg1 .avg2`).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; }, k); ok(`${k}_ergebnis_im_bild_${w}`, y[0] >= 0 && y[1] <= y[2], kurz(y)); }
      await s.zu(`handy_${k}_${w}`);
    }
  },

  /* ---------- Startseite, Suche, Vergleich ---------- */
  async kachel() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const k = await p.evaluate(() => { const g = x => (x?.textContent || '').replace(/\u00ad/g, '').replace(/[\u00a0\s]+/g, ' ').trim(), t = document.querySelector('.tiles .t-vs'), L = [...document.querySelectorAll('.tiles > li')]; return t && {name: g(t.querySelector('h3')), gross: g(t.querySelector('.tbig')), klein: g(t.querySelector('.tlive')), href: t.querySelector('a.tcl').getAttribute('href'), bild: !!t.querySelector(':scope > svg.bild'), platz: L.indexOf(t), erste: L.slice(0, 3).map(x => g(x.querySelector('h3')))}; });
    ok('kachel', !!k && k.name === 'Versicherungen' && k.gross === String(ALLE.length) && k.klein === 'Angebote im Vergleich' && k.href === '#versicherungen' && k.bild, kurz(k));
    ok('kachel_neben_rente', k?.erste.join() === 'Rente,Altersvorsorge,Versicherungen', kurz(k?.erste));
    const meta = await p.evaluate(() => document.querySelector('meta[name="claude:search"]')?.content || '');
    ok('beschreibung', /Versicherung/.test(meta) && /Berufsunfähigkeit/.test(meta) && meta.length < 600, String(meta.length));
    await p.click('.tiles .t-vs a.tcl'); await p.waitForTimeout(1300);
    ok('kachel_oeffnet', await p.evaluate(() => document.body.dataset.view) === 'versicherungen', '');
    for (const h of ['versicherungen', 'rentenversicherung', 'berufsunfaehigkeit']) { await geh(p, '#' + h, 900); const n = await p.evaluate(() => document.querySelectorAll('#hg svg').length); ok('hintergrund_' + h, n >= 1, String(n)); }
    await s.zu('kachel');
  },
  async suche() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const f = (...t) => p.evaluate(t => (window.anlage.vsSuche?.(t, t.join(' ')) || []).map(x => ({key: x.p?.key || '', name: x.p?.name || '', text: x.html.replace(/<[^>]+>/g, ' ').replace(/[\u00a0\s]+/g, ' ').trim(), logo: /class="logo/.test(x.html), mehr: !!x.mehr})), t), nein = [];
    for (const [t, wort] of [['versicherung', 'Versicherungen'], ['rentenversicherung', 'Rentenversicherung'], ['lebensversicherung', 'Lebensversicherung'], ['risikoleben', 'Risikolebensversicherung'], ['berufsunfahigkeit', 'Berufsunfähigkeit'], ['bu', 'Berufsunfähigkeit'], ['sofortrente', 'Rentenversicherung'], ['ruerup', 'Rentenversicherung'], ['rurup', 'Rentenversicherung'], ['kapitallebensversicherung', 'Lebensversicherung'], ['todesfall', 'Risikolebensversicherung']]) { const L = await f(t); if (!L.length || !L[0].text.includes(wort) || L.some(x => !x.logo && !x.mehr)) nein.push([t, L.slice(0, 2)]); }
    ok('suche_bereiche', !nein.length, kurz(nein));
    const hu = await f('huk24'), ruv = await f('allianz', 'berufsunfahigkeit');
    ok('suche_anbieter', hu[0]?.key === 'vs:rlv-huk24' && ruv.some(x => x.key === 'vs:bu-allianz') && ruv.every(x => !x.key || /^vs:/.test(x.key)), kurz([hu, ruv]));
    const nix = {};
    for (const t of ['sparbuch', 'bitcoin', 'gold', 'uni', 'bundesanleihe', 'bun', 'l']) { const L = await f(t); if (L.length) nix[t] = L; }
    ok('suche_ohne_treffer', !Object.keys(nix).length, kurz(nix));
    // Auf der Startseite: Gruppe zuerst, Enter führt in den Bereich
    await p.click('#gsuche'); await p.keyboard.type('Berufsunfähigkeit'); await p.waitForTimeout(500);
    const g = await p.evaluate(() => [...document.querySelectorAll('#gsliste .gsh')].map(e => e.innerText.trim()));
    ok('suche_startseite', /^Versicherungen/i.test(g[0] || ''), kurz(g));
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000);
    ok('suche_oeffnet', await p.evaluate(() => document.body.dataset.view) === 'bu', '');
    // Ein Angebot aus der Suche ist aufgeklappt und im Bild, auch wenn ein Filter es verdeckt hat
    await geh(p, '#risikoleben', 500); await filter(p, 'rlv-ort', true); await geh(p, '#start', 500);
    await p.evaluate(() => window.anlage.vsSuche(['huk24'], 'huk24')[0].go()); await p.waitForTimeout(1100);
    const z = await p.evaluate(() => { const b = document.querySelector('#vsr-rlv-huk24 .bsk'), r = b?.getBoundingClientRect(); return [b?.getAttribute('aria-expanded'), document.activeElement === b, !!r && r.top >= 0 && r.top < innerHeight * .5, document.body.dataset.view].join(); });
    ok('suche_zeigt_angebot', z === 'true,true,true,rlv', z);
    await s.zu('suche');
  },
  async vergleich() {
    const s = await seite({w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const x = await faktenPruefen(p, {vs: ALLE.map(a => a.id)});
    ok('fakten_alle', x.vs.da === ALLE.length && !x.vs.fehler.length && !x.vs.laedt && !x.vs.fehlt, kurz(x));
    const f = id => p.evaluate(id => { const x = window.anlage.vsVgl(id, {A: 10000, J: 5}); return x && JSON.parse(JSON.stringify(x)); }, id), falsch = [];
    for (const a of ALLE) {
      const v = await f(a.id), t = kurz(v).replace(/\u00a0/g, ' ');
      if (v.ertrag !== null || !v.art.includes({rv: a.art === 'ruerup' ? 'Rürup' : a.art === 'sofort' ? 'Sofortrente' : 'Rentenversicherung', lv: 'Lebensversicherung', rlv: 'Risikolebensversicherung', bu: 'Berufsunfähigkeit'}[a.b])) falsch.push(a.id + ' Art ' + v.art);
      if (a.garantie && !Array.isArray(a.garantie) && !v.fragen.zusage.join(' ').includes(a.garantie + '\u00a0%') && !v.fragen.zusage.join(' ').includes(a.garantie + ' %')) falsch.push(a.id + ' Garantie');
      if (a.art === 'ruerup' && !/kündbar/.test(v.fragen.frei.join(' '))) falsch.push(a.id + ' Rürup');
      if (['risiko', 'bu'].includes(a.art) && !/nichts|kein Geld/.test(t)) falsch.push(a.id + ' ohne Hinweis, dass nichts zurückkommt');
    }
    ok('fakten_stimmen', !falsch.length, kurz(falsch));
    ok('fakten_unbekannt', await f('gibtsnicht') === null, '');
    await geh(p, '#berufsunfaehigkeit', 900); await alleZeigen(p, 'bu'); await details(p, 'bu-allianz');
    await p.evaluate(() => document.querySelector('#vsd-bu-allianz button[data-vgl="vs:bu-allianz"]').click()); await p.waitForTimeout(200);
    await p.evaluate(() => { const L = JSON.parse(localStorage.getItem('anlageVergleich')); localStorage.setItem('anlageVergleich', JSON.stringify([...L, {key: 'vs:rv-e1', name: 'Alte Leipziger', f: 2}, {key: 'vs:gibtsnicht', name: 'Altes Angebot', f: 3}])); location.hash = 'vergleich'; });
    await p.reload(); await p.waitForTimeout(3000);
    const v = await p.evaluate(() => ({k: [...document.querySelectorAll('#vkarten li[data-key]')].map(l => [l.dataset.key, l.innerText.replace(/[\u00a0\s]+/g, ' ')]), t: document.getElementById('v-vergleich').innerText}));
    ok('vergleich_karten', v.k.length === 3 && v.k[0][0] === 'vs:bu-allianz' && /Allianz/.test(v.k[0][1]) && /nicht mehr/.test(v.k[2][1]) && !SCHLIMM.test(v.t), kurz(v));
    await p.click('#vkarten li[data-key="vs:bu-allianz"] .vkn'); await p.waitForTimeout(1100);
    const z = await p.evaluate(() => [document.body.dataset.view, document.querySelector('#vsr-bu-allianz .bsk')?.getAttribute('aria-expanded'), document.querySelector('#vsd-bu-allianz button[data-vgl]')?.getAttribute('aria-pressed')].join());
    ok('vergleich_zurueck', z === 'bu,true,true', z);
    await s.zu('vergleich');
  },
  // Lange Namen brechen im Vergleich nur an einer Wortfuge um, nie mitten in der Silbe
  async umbruch() {
    const IDS = ['rlv-huk24', 'lv-ergo-kapital', 'lv-vkb-generationendepot', 'bu-aerzte', 'bu-zurich'], falsch = [];
    ok('umbruch_angebote_da', IDS.every(id => A[id]), kurz(IDS.filter(id => !A[id])));
    for (const w of [1280, 390, 360, 320]) {
      const s = await seite({w, h: 900, warte: 1200}, RUHIG), p = s.page;
      await p.evaluate(L => { localStorage.setItem('anlageVergleich', JSON.stringify(L)); location.hash = 'vergleich'; }, IDS.map((id, f) => ({key: 'vs:' + id, name: id, f})));
      await p.reload(); await p.waitForTimeout(2600);
      const x = await p.evaluate(() => {
        const r = document.createRange(), L = []; let n = 0;
        for (const e of document.querySelectorAll('#v-vergleich :is(.vkn, .vdn, .vfn)')) {
          if (!e.getClientRects().length) continue;
          n++;
          const W = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          for (let t; t = W.nextNode();) {
            const oben = i => { r.setStart(t, i); r.setEnd(t, i + 1); return [...r.getClientRects()].filter(x => x.width > .5).pop()?.top; };  // nach einer Trennstelle liegt der erste Kasten noch leer in der alten Zeile
            for (const m of t.data.matchAll(/\p{L}(?=\p{L})/gu)) if (Math.abs(oben(m.index) - oben(m.index + 1)) > 4) L.push(`${e.className}: ${t.data.slice(0, m.index + 1)}|${t.data.slice(m.index + 1)}`);
          }
        }
        // In den Karten ragt kein Text aus seinem Feld, also liegt auch keiner auf dem Nachbarn
        const raus = [...document.querySelectorAll('#vkarten :is(.vkn, .vks, .vkp, .vkpl, .vkf dd)')].filter(e => { r.selectNodeContents(e); const k = e.getBoundingClientRect(); return [...r.getClientRects()].some(x => x.right > k.right + 1.5 || x.left < k.left - 1.5); }).map(e => 'ragt heraus: ' + e.textContent);
        return {n, L: raus.concat(L), quer: document.documentElement.scrollWidth - innerWidth};
      });
      if (x.n < 15 || x.L.length || x.quer > 0) falsch.push([w, x.n, x.quer, x.L.length, x.L.slice(0, 3)]);
      await s.zu('umbruch_' + w);
    }
    ok('umbruch_an_wortfugen', !falsch.length, kurz(falsch));
  },
};

(async () => {
  const L = (process.env.NUR || Object.keys(LAEUFE).join()).split(',');
  for (const x of L) await LAEUFE[x]();
  ende();
})();
