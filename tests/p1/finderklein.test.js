// Anlage-Finder (Startseite) und Darlehensfinder fangen immer klein an. Mit der Maus darüber gehen sie auf wie die Seitenleiste: Die Karte legt sich über
// das, was darunter steht, und wird beim Weggehen wieder klein. „Fixieren“ oder die erste Antwort hält sie offen, dann rückt der Rest nach unten.
// NUR=maus|vorbei|wahl|knopf|finger|tasten|neu|wechsel|ruhig prüft einen Teil, WO=start|darlehen nur einen Finder.
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const F = {
  start: {hash: '#start', box: 'fibox', inhalt: 'fiinhalt', knopf: 'fizu', zeile: 'fizus', wahl: 'fz-rente', neu: 'fireset', danach: '#tsh', name: 'Anlage-Finder', teaser: /Vier kurze Fragen/, antwort: /Altersvorsorge/, speicher: 'anlageFinder'},
  darlehen: {hash: '#darlehen', box: 'dfbox', inhalt: 'dfinhalt', knopf: 'dfzu', zeile: 'dfzus', wahl: 'dfz-auto', neu: 'dfreset', danach: '#dlvh', name: 'Darlehensfinder', teaser: /Drei Fragen/, antwort: /Auto/, speicher: 'darlehenRechner'},
};
const kurz = x => JSON.stringify(x).slice(0, 700);
const lage = (p, f) => p.evaluate(({box, inhalt, knopf, zeile, neu, danach, wahl}) => {
  const e = id => document.getElementById(id), r = e(box).getBoundingClientRect(), k = e(knopf), n = document.querySelector(danach).getBoundingClientRect();
  const da = x => !!(x && x.offsetWidth && getComputedStyle(x).visibility !== 'hidden');
  return {zu: e(inhalt).hidden, klasse: e(box).classList.contains('zu'), aria: k.getAttribute('aria-expanded'), name: k.getAttribute('aria-label') || '', text: k.innerText.trim(), zeile: da(e(zeile)) ? e(zeile).textContent : '',
    neu: da(e(neu)), h: Math.round(r.height), oben: Math.round(r.top + scrollY), unten: Math.round(r.bottom + scrollY), links: r.left, breit: r.width, danach: Math.round(n.top + scrollY), y: scrollY, gewaehlt: e(wahl).checked,
    // liegt an der unteren Kante der Karte wirklich die Karte obenauf (und nicht der Inhalt, der unter ihr durchläuft)?
    vorn: (() => { const y = Math.min(r.bottom - 12, innerHeight - 8), t = document.elementFromPoint(r.left + r.width / 2, y); return !!t && e(box).contains(t); })()};
}, f);
const klein = x => x.zu && x.klasse && x.aria === 'false' && x.h < 230;
const auf = x => !x.zu && !x.klasse && x.aria === 'true' && x.h > 420;
const w = (p, t) => p.waitForTimeout(t);
const mitte = async (p, f, dy = 40) => { const x = await lage(p, f); return [x.links + x.breit * .4, x.oben - x.y + dy]; };
// Maus wie ein Mensch auf die Karte: von oben hinein und kurz stehen bleiben
async function hin(p, f, ms = 1000) { const [x, y] = await mitte(p, f); await p.mouse.move(x, Math.max(4, y - 90)); await p.mouse.move(x, y, {steps: 5}); await w(p, 60); await p.mouse.move(x + 3, y + 1); await w(p, ms); }
async function weg(p, ms = 1100) { await p.mouse.move(1272, 60, {steps: 6}); await w(p, ms); }
const seiteAuf = (f, opts = {}, vor) => seite({hash: f.hash, w: 1280, h: 1000, warte: 2300, ...opts}, vor);

const LAEUFE = {
  // Anfang klein, Maus darüber: auf, ohne dass darunter etwas springt; Maus weg: wieder klein
  async maus(f, n) {
    const s = await seiteAuf(f), p = s.page; p.setDefaultTimeout(6000);
    const a = await lage(p, f);
    ok(n + '_faengt_klein_an', klein(a) && f.teaser.test(a.zeile) && a.name === f.name + ' öffnen' && a.text === 'Öffnen' && !a.neu, kurz(a));
    await hin(p, f);
    const b = await lage(p, f);
    ok(n + '_geht_auf', auf(b) && b.name === f.name + ' fixieren' && b.text === 'Fixieren' && b.neu, kurz(b));
    ok(n + '_nichts_springt', b.danach === a.danach && b.y === a.y && b.oben === a.oben && b.unten > a.danach && b.vorn, kurz([a, b]));
    // in der Karte darf man sich frei bewegen
    const [x, y] = await mitte(p, f, 330);
    await p.mouse.move(x, y, {steps: 8}); await w(p, 700);
    ok(n + '_bleibt_auf_solange_die_maus_da_ist', auf(await lage(p, f)), kurz(await lage(p, f)));
    await weg(p);
    const c = await lage(p, f);
    ok(n + '_wird_wieder_klein', klein(c) && c.danach === a.danach && c.h === a.h && c.text === 'Öffnen', kurz(c));
    await s.zu(n + '_maus');
  },
  // Nur vorbeigefahren oder vorbeigerollt: bleibt klein
  async vorbei(f, n) {
    const s = await seiteAuf(f), p = s.page; p.setDefaultTimeout(6000);
    const a = await lage(p, f), x = a.links + a.breit / 2;
    await p.mouse.move(x, a.oben - a.y - 30);
    await p.mouse.move(x, a.unten - a.y + 40, {steps: 4});
    await w(p, 900);
    ok(n + '_schnell_vorbei', klein(await lage(p, f)), kurz(await lage(p, f)));
    // Maus steht unter der Karte, die Seite rollt unter ihr durch
    await p.mouse.move(x, 60); await p.evaluate(() => scrollTo(0, 0)); await w(p, 200);
    const ziel = a.oben + a.h / 2;  // hier soll die Maus nach dem Rollen stehen
    await p.mouse.move(x, 330); await w(p, 80);
    const drauf = klein(await lage(p, f));
    await p.mouse.move(x, 60); await w(p, 60); await p.mouse.move(1272, 330); await w(p, 60);
    await p.mouse.move(1272, 40); await p.mouse.move(x, 40, {steps: 3}); await w(p, 60);
    await p.mouse.wheel(0, Math.round(ziel - 40)); await w(p, 1300);
    const c = await p.evaluate(({box, x}) => { const t = document.elementFromPoint(x, 40); return {y: scrollY, drunter: !!t && document.getElementById(box).contains(t)}; }, {box: f.box, x});
    ok(n + '_rollen_oeffnet_nicht', c.y > 50 && c.drunter && klein(await lage(p, f)), kurz([drauf, c, await lage(p, f)]));
    // erst wenn man die Maus dort bewegt
    await p.mouse.move(x + 6, 44, {steps: 2}); await w(p, 900);
    ok(n + '_bewegen_oeffnet', auf(await lage(p, f)), kurz(await lage(p, f)));
    await s.zu(n + '_vorbei');
  },
  // Etwas ausgewählt: bleibt offen, der Rest der Seite steht darunter
  async wahl(f, n) {
    const s = await seiteAuf(f), p = s.page; p.setDefaultTimeout(6000);
    await hin(p, f);
    const a = await lage(p, f);
    await p.click(`label[for="${f.wahl}"]`); await w(p, 900);
    const b = await lage(p, f);
    ok(n + '_wahl_fixiert', auf(b) && b.gewaehlt && b.text === 'Einklappen' && b.name === f.name + ' einklappen' && b.danach > b.unten && b.oben === a.oben, kurz(b));
    await weg(p);
    const c = await lage(p, f);
    ok(n + '_bleibt_offen', auf(c) && c.danach > c.unten, kurz(c));
    const t = await p.evaluate(f => document.getElementById(f.box).innerText, f);
    ok(n + '_ergebnis_da', !SCHLIMM.test(t) && (n === 'start' ? /Empfehlung/ : /Deine Top/).test(t), t.slice(-300));
    // Einklappen: klein, zeigt die Angaben, bleibt klein, obwohl die Maus noch dort steht
    await p.click('#' + f.knopf); await w(p, 900);
    const d = await lage(p, f);
    ok(n + '_einklappen', klein(d) && f.antwort.test(d.zeile) && /^Deine Angaben: /.test(d.zeile) && d.text === 'Öffnen', kurz(d));
    // Ins Betragsfeld geklickt zählt auch als ausgewählt
    await weg(p, 300); await hin(p, f);
    ok(n + '_geht_wieder_auf', auf(await lage(p, f)) && (await lage(p, f)).gewaehlt, kurz(await lage(p, f)));
    await p.click(n === 'start' ? '#fbetrag' : '#dfbetrag'); await w(p, 400); await weg(p);
    ok(n + '_betragsfeld_fixiert', auf(await lage(p, f)) && (await lage(p, f)).text === 'Einklappen', kurz(await lage(p, f)));
    await s.zu(n + '_wahl');
  },
  // Knopf: fixieren, einklappen; danach öffnet sie erst wieder, wenn die Maus einmal weg war
  async knopf(f, n) {
    const s = await seiteAuf(f), p = s.page; p.setDefaultTimeout(6000);
    await hin(p, f);
    await p.click('#' + f.knopf); await w(p, 900);
    const a = await lage(p, f);
    ok(n + '_fixieren', auf(a) && a.text === 'Einklappen' && a.danach > a.unten && !a.gewaehlt, kurz(a));
    await weg(p);
    ok(n + '_fixiert_bleibt_offen', auf(await lage(p, f)), kurz(await lage(p, f)));
    await p.click('#' + f.knopf); await w(p, 900);
    const b = await lage(p, f);
    await p.mouse.move(...await mitte(p, f, 30), {steps: 5}); await w(p, 900);
    const c = await lage(p, f);
    ok(n + '_eingeklappt_bleibt_klein', klein(b) && klein(c), kurz([b, c]));
    await weg(p, 300); await hin(p, f);
    ok(n + '_danach_wieder_mit_der_maus', auf(await lage(p, f)), kurz(await lage(p, f)));
    // Escape macht eine nur kurz geöffnete Karte zu
    await p.keyboard.press('Escape'); await w(p, 800);
    ok(n + '_escape', klein(await lage(p, f)), kurz(await lage(p, f)));
    await s.zu(n + '_knopf');
  },
  // Handy: antippen öffnet und hält offen, ohne Maus gibt es kein „Fixieren“
  async finger(f, n) {
    for (const device of ['iPhone 13', 'iPad Pro 11 landscape']) {
      const s = await seite({hash: f.hash, device, warte: 2300}), p = s.page, g = device.split(' ')[0]; p.setDefaultTimeout(6000);
      const a = await lage(p, f);
      ok(`${n}_${g}_klein`, a.zu && a.klasse && a.h < 260 && f.teaser.test(a.zeile), kurz(a));
      await p.evaluate(f => document.getElementById(f.box).scrollIntoView({block: 'center', behavior: 'instant'}), f); await w(p, 200);
      await p.tap(`#${f.box} h2`); await w(p, 900);
      const b = await lage(p, f);
      ok(`${n}_${g}_antippen_oeffnet`, auf(b) && b.name === f.name + ' einklappen' && b.danach > b.unten, kurz(b));
      const breite = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(`${n}_${g}_nichts_ragt_heraus`, breite <= 0, breite + ' px');
      await p.tap('#' + f.knopf); await w(p, 900);
      ok(`${n}_${g}_antippen_schliesst`, (await lage(p, f)).zu, kurz(await lage(p, f)));
      await p.tap('#' + f.knopf); await w(p, 900);
      ok(`${n}_${g}_knopf_oeffnet`, auf(await lage(p, f)), kurz(await lage(p, f)));
      await s.zu(`${n}_${g}`);
    }
  },
  // Tastatur: Der Knopf öffnet und hält offen
  async tasten(f, n) {
    const s = await seiteAuf(f, {}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
    await p.focus('#' + f.knopf);
    await p.keyboard.press('Enter'); await w(p, 200);
    const a = await lage(p, f);
    ok(n + '_enter_oeffnet', auf(a) && a.text === 'Einklappen' && await p.evaluate(f => document.activeElement.id === f.knopf, f), kurz(a));
    await p.keyboard.press('Tab'); await p.keyboard.press('Space'); await w(p, 200);
    ok(n + '_tab_in_die_fragen', await p.evaluate(f => document.getElementById(f.inhalt).contains(document.activeElement), f) && auf(await lage(p, f)), kurz(await p.evaluate(() => document.activeElement.id)));
    await p.focus('#' + f.knopf); await p.keyboard.press('Enter'); await w(p, 200);
    ok(n + '_enter_schliesst', klein(await lage(p, f)), kurz(await lage(p, f)));
    await s.zu(n + '_tasten');
  },
  // Neu geladen fängt sie wieder klein an, die Angaben sind noch da; ohne neue Antwort wird sie wieder klein
  async neu(f, n) {
    const s = await seiteAuf(f, {}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
    await p.click('#' + f.knopf); await p.click(`label[for="${f.wahl}"]`); await w(p, 300);
    const alt = await p.evaluate(k => localStorage.getItem(k), f.speicher);
    ok(n + '_offen_wird_nicht_gemerkt', !/fiZu/.test(alt || ''), kurz(alt));
    await p.mouse.move(1272, 60); await p.reload(); await w(p, 2300);
    const a = await lage(p, f);
    ok(n + '_neu_geladen_klein', klein(a) && f.antwort.test(a.zeile) && a.gewaehlt, kurz(a));
    await hin(p, f, 500);
    const b = await lage(p, f);
    ok(n + '_alte_antwort_fixiert_nicht', auf(b) && b.text === 'Fixieren' && b.gewaehlt, kurz(b));
    await weg(p);
    ok(n + '_wieder_klein', klein(await lage(p, f)), kurz(await lage(p, f)));
    // Wer früher „auf“ gespeichert hatte, bekommt sie trotzdem klein
    await p.evaluate(k => { const x = JSON.parse(localStorage.getItem(k) || '{}'); x.fiZu = false; localStorage.setItem(k, JSON.stringify(x)); }, f.speicher);
    await p.reload(); await w(p, 2300);
    ok(n + '_alter_speicher', klein(await lage(p, f)), kurz(await lage(p, f)));
    // „Zurücksetzen“ in der Karte leert sie und lässt sie offen
    await p.click('#' + f.knopf); await w(p, 200); await p.click('#' + f.neu); await w(p, 300);
    const c = await lage(p, f);
    ok(n + '_leeren', auf(c) && !c.gewaehlt, kurz(c));
    await p.click('#' + f.knopf); await w(p, 300);
    ok(n + '_leer_steht_wieder_der_hinweis', f.teaser.test((await lage(p, f)).zeile), kurz(await lage(p, f)));
    await s.zu(n + '_neu');
  },
  // Anderer Bereich und zurück: nur kurz geöffnet ist sie danach klein, fixiert bleibt sie, wie sie war
  async wechsel(f, n) {
    const s = await seiteAuf(f, {}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
    const geh = async h => { await p.evaluate(h => { location.hash = h; }, h); await w(p, 700); };
    await hin(p, f, 500);
    const war = auf(await lage(p, f));
    await geh('#rente'); await p.mouse.move(1272, 60); await geh(f.hash);
    ok(n + '_zurueck_klein', war && klein(await lage(p, f)), kurz([war, await lage(p, f)]));
    await p.click('#' + f.knopf); await w(p, 300);
    await geh('#rente'); await geh(f.hash);
    ok(n + '_zurueck_fixiert', auf(await lage(p, f)), kurz(await lage(p, f)));
    // Rädchen in der Leiste: wieder klein, „Rückgängig“ öffnet sie wieder
    await p.hover('#sbpin'); await p.click('#sbzr'); await p.mouse.move(1272, 300); await w(p, 500);
    const a = await lage(p, f);
    await p.click('#hinweis button'); await w(p, 500);
    const b = await lage(p, f);
    ok(n + '_raedchen', klein(a) && f.teaser.test(a.zeile) && auf(b) && b.text === 'Einklappen', kurz([a, b]));
    await s.zu(n + '_wechsel');
  },
  // Ohne Bewegung (Einstellungen) geht es genauso, nur ohne Gleiten
  async ruhig(f, n) {
    const s = await seiteAuf(f, {w: 1000}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
    const a = await lage(p, f);
    await hin(p, f, 450);
    const b = await lage(p, f);
    await p.mouse.move(990, 40, {steps: 4}); await w(p, 650);
    const c = await lage(p, f);
    ok(n + '_ohne_bewegung', klein(a) && auf(b) && b.danach === a.danach && b.vorn && klein(c), kurz([a, b, c]));
    await s.zu(n + '_ruhig');
  },
};
(async () => {
  for (const l of (process.env.NUR || Object.keys(LAEUFE).join()).split(','))
    for (const n of (process.env.WO || 'start,darlehen').split(',')) await LAEUFE[l](F[n], n).catch(e => ok(`${n}_${l}_abbruch`, false, String(e).slice(0, 400)));
  ende();
})();
