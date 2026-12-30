// Fondsseite: Leiste mit den Abschnitten. Am Computer links neben dem Inhalt, am Handy als Zeile oben. Sie bleibt beim Rollen stehen,
// zeigt, wo man gerade ist, und springt auf Klick genau dorthin.
const {seite, ok, ende} = require('./hilfe');
const kurz = o => JSON.stringify(o).slice(0, 700), FONDS = '#fonds-de0008491051', ANDERER = '#fonds-de0008491044'; // UniGlobal, UniRak
const TEILE = ['Kurs', 'Wertentwicklung', 'Länder', 'Größte Positionen', 'Kosten', 'Sparplan', 'Risiko', 'Steckbrief'];
const NUR = (process.env.NUR || '').split(',').filter(Boolean);
const auf = (o = {}, ruhig = true) => seite({hash: FONDS, w: 1716, h: 900, warte: 2600, ...o}, {lokal: {v: 2, bewegung: !ruhig, leiste: o.fest ? 'fest' : 'schmal', t: 5}});
// Lage von Leiste und Inhalt, welcher Eintrag markiert ist und wo der Abschnitt dazu beginnt
const lage = p => p.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return {l: Math.round(b.left), r: Math.round(b.right), o: Math.round(b.top), u: Math.round(b.bottom)}; };
  const n = document.getElementById('dnav'), B = n ? [...n.querySelectorAll('button')] : [], an = B.filter(b => b.hasAttribute('aria-current')), main = document.getElementById('inhalt');
  const ziel = b => { const e = document.getElementById(b.dataset.zu); return e && r(e).o; }, da = !!n && n.getClientRects().length > 0;
  return {da, name: n?.getAttribute('aria-label'), namen: B.map(b => b.textContent.trim()), an: an.map(b => b.textContent.trim()), wert: an.map(b => b.getAttribute('aria-current')), ziel: an.map(ziel), leiste: da ? r(n.firstElementChild) : null, knopf: B.map(r),
    inhalt: r(document.getElementById('dbody')), main: r(main), quer: document.documentElement.scrollWidth - innerWidth, y: Math.round(scrollY), ende: Math.round(document.documentElement.scrollHeight - innerHeight - scrollY), rand: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)};
});
const klick = async (p, name, warte = 350) => { await p.locator('#dnav button', {hasText: new RegExp(`^${name}$`)}).click({timeout: 3000}); await p.waitForTimeout(warte); };

const T = {
  // großer Bildschirm: links im freien Rand, der Inhalt bleibt, wo er war
  async breit() {
    const s = await auf(), p = s.page, a = await lage(p);
    ok('eintraege', kurz(a.namen) === kurz(TEILE) && a.name === 'Auf dieser Seite', kurz([a.namen, a.name]));
    ok('links_im_rand', a.da && a.leiste.l >= a.main.l + 12 && a.leiste.r <= a.inhalt.l - 12 && a.leiste.r - a.leiste.l >= 150, kurz([a.leiste, a.inhalt, a.main]));
    ok('inhalt_bleibt_mittig', Math.abs((a.inhalt.l - a.main.l) - (a.main.r - a.inhalt.r)) <= 2 && a.inhalt.r - a.inhalt.l === 980, kurz([a.inhalt, a.main]));
    ok('am_anfang_kurs', kurz(a.an) === '["Kurs"]' && a.wert[0] === 'location', kurz([a.an, a.wert]));
    const falsch = [], rutscht = [];
    for (const n of ['Sparplan', 'Kosten', 'Risiko', 'Länder', 'Größte Positionen', 'Steckbrief', 'Wertentwicklung', 'Kurs']) {
      await klick(p, n);
      const x = await lage(p);
      if (kurz(x.an) !== kurz([n]) || (Math.abs(x.ziel[0] - x.rand) > 3 && x.ende > 2) || !x.da || x.leiste.u > 900) falsch.push([n, x.an, x.ziel, x.leiste, x.y, x.ende]);
      if (x.leiste.o !== a.leiste.o) rutscht.push([n, a.leiste.o, x.leiste.o]);
    }
    ok('springt_genau_hin', !falsch.length, kurz(falsch));
    ok('leiste_bleibt_unter_der_maus', !rutscht.length, kurz(rutscht));
    ok('passt_ins_bild', a.quer <= 0 && a.knopf.every(k => k.u - k.o >= 40), kurz([a.quer, a.knopf]));
    await s.zu('breit');
  },
  // beim Rollen mit der Maus wandert die Markierung mit
  async rollt() {
    const s = await auf(), p = s.page, falsch = [];
    await p.mouse.move(900, 500);
    const Z = await p.evaluate(() => [...document.querySelectorAll('#dnav button')].map(b => Math.round(document.getElementById(b.dataset.zu).getBoundingClientRect().top + scrollY)));
    ok('ziele_von_oben_nach_unten', Z.length === TEILE.length && Z.every((y, i) => !i || y > Z[i - 1]), kurz(Z));
    for (let i = 0; i < Z.length; i++) {
      const y = await p.evaluate(() => scrollY);
      await p.mouse.wheel(0, Z[i] - 100 - y); await p.waitForTimeout(220);
      const x = await lage(p);
      if (kurz(x.an) !== kurz([TEILE[i]])) falsch.push([TEILE[i], x.an, x.y, x.ende]);
    }
    ok('markierung_wandert_mit', !falsch.length, kurz(falsch));
    await p.mouse.wheel(0, 99999); await p.waitForTimeout(250);
    ok('ganz_unten_der_letzte', kurz((await lage(p)).an) === '["Steckbrief"]', kurz(await lage(p)));
    await s.zu('rollt');
  },
  // hoher Bildschirm: Das Ziel kann nicht ganz nach oben, markiert ist trotzdem, was angeklickt wurde, bis jemand selbst rollt
  async hoch() {
    const s = await auf({h: 1700}), p = s.page, falsch = [];
    for (const n of ['Risiko', 'Steckbrief', 'Sparplan']) { await klick(p, n); const x = await lage(p); if (kurz(x.an) !== kurz([n]) || x.ziel[0] < 0 || x.ziel[0] > 1500) falsch.push([n, x.an, x.ziel, x.ende]); }
    ok('angeklickt_bleibt_markiert', !falsch.length, kurz(falsch));
    await p.mouse.move(900, 500); await p.mouse.wheel(0, -99999); await p.waitForTimeout(250);
    ok('danach_zaehlt_das_rollen', kurz((await lage(p)).an) === '["Kurs"]', kurz(await lage(p)));
    await s.zu('hoch');
  },
  // sanftes Rollen: am Ende steht der Abschnitt am Platz und ist markiert
  async sanft() {
    const s = await auf({}, false), p = s.page;
    await klick(p, 'Sparplan', 60);
    const unterwegs = await lage(p);
    await p.waitForFunction(() => { const t = document.getElementById('dsph').getBoundingClientRect().top; return Math.abs(t - 24) < 3; }, null, {timeout: 6000}).catch(() => {});
    await p.waitForTimeout(250);
    const x = await lage(p);
    ok('sanft_kommt_an', kurz(unterwegs.an) === '["Sparplan"]' && kurz(x.an) === '["Sparplan"]' && Math.abs(x.ziel[0] - 24) <= 3, kurz([unterwegs.an, x.an, x.ziel]));
    await s.zu('sanft');
  },
  // Am Rollbalken gezogen: Das meldet dem Browser weder Rad noch Taste noch Klick. Die Markierung wandert trotzdem mit
  async balken() {
    for (const [name, o] of [['breit', {}], ['handy', {w: 390, h: 780}]]) {
      const s = await auf(o), p = s.page, falsch = [];
      for (const [n, dann, soll] of [['Sparplan', 'dwh', 'Wertentwicklung'], ['Kosten', 'drh', 'Risiko'], ['Steckbrief', 'dch', 'Kosten']]) {
        await klick(p, n);
        await p.evaluate(i => scrollTo({top: document.getElementById(i).getBoundingClientRect().top + scrollY - 120, behavior: 'instant'}), dann); await p.waitForTimeout(200);
        const x = await lage(p);
        if (kurz(x.an) !== kurz([soll])) falsch.push([n, soll, x.an]);
      }
      ok('rollbalken_' + name, !falsch.length, kurz(falsch));
      await s.zu('balken_' + name);
    }
  },
  // Die Leiste steht beim Rollen genau dort, wo sie am Anfang steht: nach dem Schließen der Meldung oben, unter der Kopfzeile und beim sanften Rollen.
  // Nur in einem sehr niedrigen Fenster rückt sie hoch, damit alle Einträge zu sehen sind
  async platz() {
    for (const [name, w, h, ruhig, zu] of [['meldung', 1716, 900, true, true], ['kopfzeile', 1050, 800, true], ['sanft', 1280, 800, false], ['niedrig', 1280, 470, true]]) {
      const s = await auf({w, h}, ruhig), p = s.page;
      const vorher = await lage(p);
      if (zu) { await p.locator('#eilzu').click({timeout: 3000}); await p.waitForTimeout(500); }
      const a = await lage(p); await klick(p, 'Sparplan', ruhig ? 350 : 1300);
      const x = await lage(p); await klick(p, 'Länder', ruhig ? 350 : 1300);
      const y = await lage(p), gleich = (h > 500 ? Math.abs(x.leiste.o - a.leiste.o) <= 1 : x.leiste.o >= 24) && (!zu || a.leiste.o < vorher.leiste.o - 20);
      ok('leiste_steht_' + name, gleich && Math.abs(y.leiste.o - x.leiste.o) <= 1 && x.leiste.u <= h && Math.abs(x.ziel[0] - x.rand) <= 3, kurz([a.leiste, x.leiste, y.leiste, x.ziel, x.rand]));
      await s.zu('platz_' + name);
    }
  },
  // kleinere Fenster und fixierte Leiste: nebeneinander, nichts überlappt, nichts läuft hinaus
  async mittel() {
    const falsch = [];
    for (const [w, h, fest] of [[1100, 800, false], [1280, 800, false], [1280, 720, true], [1440, 900, true], [1716, 900, true]]) {
      const s = await auf({w, h, fest}), p = s.page;
      await klick(p, 'Sparplan');
      const x = await lage(p);
      if (!x.da || x.leiste.l < x.main.l + 8 || x.leiste.r > x.inhalt.l - 8 || x.inhalt.r > w - 12 || x.inhalt.r - x.inhalt.l < 640 && w > 1100 || x.quer > 0 || kurz(x.an) !== '["Sparplan"]' || Math.abs(x.ziel[0] - x.rand) > 3 || x.leiste.u > h) falsch.push([w, fest, x.leiste, x.inhalt, x.main, x.an, x.ziel, x.quer]);
      await s.zu('mittel_' + w);
    }
    ok('mittlere_fenster', !falsch.length, kurz(falsch));
  },
  // Handy und Tablet: eine Zeile oben, die stehen bleibt und den markierten Eintrag zeigt. Genauso, wenn neben der fixierten Seitenleiste wenig Platz ist:
  // Dort gibt es keine Kopfzeile, die Zeile steht also ganz oben
  async handy() {
    for (const [w, h, fest] of [[320, 640], [390, 780], [820, 1000], [1180, 800, true]]) {
      const s = await auf({w, h, fest}), p = s.page, falsch = [], a = await lage(p), kopf = await p.evaluate(() => Math.round(document.querySelector('.nav').getBoundingClientRect().height));
      ok('handy_zeile_' + w, a.da && a.leiste.u - a.leiste.o <= 60 && a.knopf.every(k => k.u - k.o >= 44) && a.quer <= 0 && kurz(a.namen) === kurz(TEILE), kurz([a.leiste, a.knopf[0], a.quer]));
      for (const n of ['Sparplan', 'Steckbrief', 'Länder', 'Risiko']) {
        await klick(p, n, 500);
        const x = await lage(p), k = x.knopf[TEILE.indexOf(n)];
        if (kurz(x.an) !== kurz([n]) || Math.abs(x.leiste.o - kopf) > 2 || k.l < x.leiste.l - 1 || k.r > x.leiste.r + 1 || x.quer > 0 || (x.ende > 2 && (x.ziel[0] < x.leiste.u - 1 || x.ziel[0] > x.leiste.u + 40))) falsch.push([n, x.an, x.ziel, x.leiste, k, x.ende]);
      }
      ok('handy_springt_' + w, !falsch.length, kurz(falsch));
      await s.zu('handy_' + w);
    }
  },
  // Tastatur und Zurück: Enter springt und liest dort weiter, „Zurück“ führt zur Liste und nicht durch die Abschnitte
  async tasten() {
    const s = await seite({hash: '#fonds', w: 1716, h: 900, warte: 2400}, {lokal: {v: 2, bewegung: false, t: 5}}), p = s.page;
    await p.evaluate(h => { location.hash = h; }, FONDS); await p.waitForTimeout(1200);
    await p.locator('#dnav button', {hasText: /^Sparplan$/}).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const f = await p.evaluate(() => document.activeElement.id); await p.keyboard.press('Tab');
    const danach = await p.evaluate(() => document.activeElement.closest('section')?.getAttribute('aria-labelledby') === 'dsph');
    ok('enter_springt_mit_fokus', f && danach && kurz((await lage(p)).an) === '["Sparplan"]', kurz([f, danach]));
    await klick(p, 'Kosten'); await klick(p, 'Risiko');
    await p.goBack(); await p.waitForTimeout(500);
    ok('zurueck_zur_liste', await p.evaluate(() => location.hash === '#fonds' && document.getElementById('v-detail').hidden), await p.evaluate(() => location.hash));
    await s.zu('tasten');
  },
  // anderer Fonds: wieder von vorn. Kein Fonds: keine Leiste
  async wechsel() {
    const s = await auf(), p = s.page;
    await klick(p, 'Risiko');
    await p.evaluate(h => { location.hash = h; }, ANDERER); await p.waitForTimeout(900);
    const a = await lage(p);
    ok('anderer_fonds_von_vorn', a.da && kurz(a.an) === '["Kurs"]' && a.y === 0, kurz([a.an, a.y]));
    await klick(p, 'Kosten'); const b = await lage(p);
    ok('springt_auch_dort', kurz(b.an) === '["Kosten"]' && Math.abs(b.ziel[0] - 24) <= 3, kurz([b.an, b.ziel]));
    await p.evaluate(() => { location.hash = '#fonds-xx0000000000'; }); await p.waitForTimeout(500);
    ok('ohne_fonds_keine_leiste', !(await lage(p)).da && await p.evaluate(() => /gibt es hier noch nicht/.test(document.getElementById('dbody').textContent)), 'Leiste ist da');
    await p.evaluate(h => { location.hash = h; }, FONDS); await p.waitForTimeout(900);
    ok('danach_wieder_da', (await lage(p)).da, 'Leiste fehlt');
    await s.zu('wechsel');
  },
};
(async () => {
  for (const [n, f] of Object.entries(T)) if (!NUR.length || NUR.includes(n)) await f();
  ende();
})();
