// Das Bild jedes Vergleichs liegt als ruhiger Hintergrund hinter der Seite (#hg, flug.js): Aufbau, Maße, Ruhe, Landung.
// TEIL=1|2|3|4|5 führt nur einen Teil aus (1 Aufbau, 2 Maße, 3 Ruhe, 4 Landung, 5 Landung auf langsamen Geräten), ohne TEIL alles.
const {seite, ok, ende} = require('./hilfe');
const SEK = [
  {sek: 'fonds', view: 'fonds', hash: '#fonds'}, {sek: 'aktien', view: 'aktien', hash: '#aktien'},
  {sek: 'tagesgeld', view: 'tagesgeld', hash: '#tagesgeld'}, {sek: 'festgeld', view: 'festgeld', hash: '#festgeld'},
  {sek: 'anleihen', view: 'anleihen', hash: '#anleihen'}, {sek: 'edelmetalle', view: 'edelmetalle', hash: '#edelmetalle'},
  {sek: 'aa', view: 'aa', hash: '#aktienanleihen'}, {sek: 'bauspar', view: 'bauspar', hash: '#bausparen'},
  {sek: 'darlehen', view: 'darlehen', hash: '#darlehen'}, {sek: 'krypto', view: 'krypto', hash: '#krypto'},
  {sek: 'vorsorge', view: 'vorsorge', hash: '#altersvorsorge'}, {sek: 'rente', view: 'rente', hash: '#rente'},
  {sek: 'versicherungen', view: 'versicherungen', hash: '#versicherungen'},
];
// Die vier Arten von Versicherungen haben dasselbe Bild wie ihre Übersicht
const ARTEN = [['rv', '#rentenversicherung'], ['lv', '#lebensversicherung'], ['rlv', '#risikoleben'], ['bu', '#berufsunfaehigkeit']];
const TEIL = process.env.TEIL || '';
const teil = n => !TEIL || TEIL === String(n);
const AUS = {lokal: {v: 2, bewegung: false, t: 5}};
const gehe = (p, h, ms = 120) => p.evaluate(h => { location.hash = h; }, h).then(() => p.waitForTimeout(ms));
const rolle = (p, y, ms = 120) => p.evaluate(y => scrollTo({top: y, behavior: 'instant'}), y).then(() => p.waitForTimeout(ms));
const saetze = p => p.evaluate(() => [...document.querySelectorAll('#hg .hg-satz')].map(s => s.dataset.sek));

(async () => {
  if (teil(1)) {
    const s = await seite({}, AUS);
    const p = s.page;
    const fehl = [];
    for (const x of SEK) {
      await gehe(p, x.hash);
      const m = await p.evaluate(({sek, view}) => {
        const hg = document.getElementById('hg'), L = hg ? [...hg.querySelectorAll('.hg-satz')] : [], a = L[0];
        const cs = hg && getComputedStyle(hg), h1 = document.querySelector(`#v-${view} h1`), r = h1.getBoundingClientRect();
        const oben = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {da: !!hg, still: hg?.getAttribute('aria-hidden') === 'true', lage: cs ? [cs.position, cs.zIndex, cs.pointerEvents].join() : '',
          n: L.length, sek: a?.dataset.sek === sek && a.classList.contains('b-' + sek),
          teile: a ? ['.hg-b', '.hg-m', '.hg-l', '.hg-x', '.hg-s', '.hg-schleier', '.hg-farbe'].filter(q => !a.querySelector(q)) : ['alles'],
          gezeichnet: a ? ['.hg-b', '.hg-m'].every(q => a.querySelector(q)?.querySelectorAll('path,rect,circle,ellipse').length > 2) : false,
          titel: oben === h1, banner: document.querySelectorAll('.banner').length};
      }, x);
      if (!(m.da && m.still && m.lage === 'fixed,-1,none' && m.n === 1 && m.sek && !m.teile.length && m.gezeichnet && m.titel && !m.banner)) fehl.push(x.sek + ' ' + JSON.stringify(m));
    }
    ok('hintergrund_je_bereich', fehl.length === 0, fehl.join(' | ').slice(0, 900));
    // zwischen den Versicherungen bleibt dasselbe Bild einfach stehen
    const steht = [];
    await gehe(p, '#versicherungen', 900); await p.evaluate(() => { document.querySelector('#hg .hg-satz').dataset.probe = '1'; });
    for (const [v, h] of ARTEN) { await gehe(p, h, 500); steht.push(await p.evaluate(v => { const L = [...document.querySelectorAll('#hg .hg-satz')]; return document.body.dataset.view === v && L.length === 1 && L[0].dataset.sek === 'versicherungen' && L[0].dataset.probe === '1'; }, v)); }
    await gehe(p, '#rente', 900); steht.push(await p.evaluate(() => [...document.querySelectorAll('#hg .hg-satz')].map(s => s.dataset.sek).join()) === 'rente');
    await gehe(p, '#risikoleben', 900); steht.push((await saetze(p)).join() === 'versicherungen');
    ok('versicherungen_teilen_ein_bild', steht.every(Boolean), JSON.stringify(steht));
    const ids = await p.evaluate(() => { const c = {}; for (const e of document.querySelectorAll('[id]')) c[e.id] = (c[e.id] || 0) + 1; return Object.entries(c).filter(([, n]) => n > 1).map(([i]) => i); });
    ok('ids_eindeutig', ids.length === 0, ids.join());
    // alle Verweise (Verläufe, Ausschnitte) des Bilds zeigen auf etwas, das es gibt
    const tot = [];
    for (const x of SEK) {
      await gehe(p, x.hash, 60);
      tot.push(...await p.evaluate(sek => {
        const L = [...document.querySelectorAll('#hg *')].flatMap(e => ['fill', 'clip-path', 'mask', 'stroke'].map(a => /url\(#([^)]+)\)/.exec(e.getAttribute(a) || '')?.[1]).filter(Boolean));
        return L.length ? [...new Set(L)].filter(i => !document.getElementById(i)).map(i => sek + ' ' + i) : [sek + ' ohne Verlauf'];
      }, x.sek));
    }
    ok('verweise_im_bild', tot.length === 0, tot.join().slice(0, 400));
    // Unterwege: derselbe Bereich behält sein Bild, Übersicht, Vergleich und Einzelfonds haben keins
    await gehe(p, '#anleihen');
    await p.evaluate(() => { document.querySelector('#hg .hg-satz').__alt = 1; });
    await gehe(p, '#staatsanleihen');
    ok('gleicher_bereich_behaelt_bild', await p.evaluate(() => document.querySelector('#hg .hg-satz')?.__alt === 1), 'neu gezeichnet');
    const isin = await p.evaluate(() => Object.keys(window.anlage?.fonds || {})[0] || '');
    const leer = [];
    for (const h of ['#start', '#vergleich', '#fonds-ie00b4l5y983']) { await gehe(p, '#fonds'); await gehe(p, h); const n = await saetze(p); if (n.length) leer.push(h + ' ' + n); }
    ok('uebersicht_vergleich_einzelfonds_ohne_bild', leer.length === 0, leer.join(' | ') + isin);
    // direkt geöffnet: das Bild ist sofort da
    await p.evaluate(() => { location.hash = '#edelmetalle'; });
    await p.reload();
    await p.waitForFunction(() => document.querySelector('.view:not([hidden])'));
    ok('direkt_geoeffnet', (await saetze(p)).join() === 'edelmetalle', JSON.stringify(await saetze(p)));
    // hoher Kontrast und Druck: kein Bild
    await p.emulateMedia({forcedColors: 'active'});
    const fc = await p.evaluate(() => getComputedStyle(document.getElementById('hg') || document.body).display);
    await p.emulateMedia({forcedColors: 'none', media: 'print'});
    const pr = await p.evaluate(() => getComputedStyle(document.getElementById('hg') || document.body).display);
    ok('hoher_kontrast_und_druck_ohne_bild', fc === 'none' && pr === 'none', fc + ' ' + pr);
    // ohne Bild bleibt über der Überschrift keine Lücke
    const luecke = [];
    for (const w of [390, 1280]) for (const m of [{forcedColors: 'none', media: 'print'}, {forcedColors: 'active', media: 'screen'}]) {
      await p.setViewportSize({width: w, height: 860});
      await p.emulateMedia(m);
      luecke.push(await p.evaluate(() => Math.round(document.querySelector('.view:not([hidden]) h1').getBoundingClientRect().top - document.getElementById('inhalt').getBoundingClientRect().top)));
    }
    ok('ohne_bild_keine_luecke', luecke.every(x => x <= 60), luecke.join());
    await s.zu('aufbau');
  }

  if (teil(2)) {
    const s = await seite({}, AUS);
    const p = s.page;
    for (const w of [320, 390, 820, 1100, 1280, 1920, 2560]) {
      await p.setViewportSize({width: w, height: 860});
      await p.waitForTimeout(150);
      const fehl = [];
      for (const x of SEK) {
        await gehe(p, x.hash, 90);
        const m = await p.evaluate(({view}) => {
          const r = q => { const e = typeof q === 'string' ? document.querySelector(q) : q, b = e?.getBoundingClientRect(); return b ? {l: Math.round(b.left), r: Math.round(b.right), o: Math.round(b.top), u: Math.round(b.bottom), h: b.height} : null; };
          const v = document.getElementById('v-' + view), hero = v.querySelector('.hero'), h1 = v.querySelector('h1');
          const text = [...hero.children].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }).filter(b => b.width);
          const b = document.querySelector('#hg .hg-buehne'), B = b?.getBoundingClientRect(), svg = document.querySelector('#hg .hg-m');
          const e = B ? B.height / 220 : 0, W = svg?.viewBox.baseVal.width || 0, S = svg?.getBoundingClientRect();
          return {hg: r('#hg'), main: r('#inhalt'), svg: r(svg), sb: r('#hg .hg-b'), e, je: S ? S.height / 220 : 0,
            licht: B && b.dataset.fx ? {x: Math.round(S.right - (W - +b.dataset.fx) * e), y: Math.round(B.top + +b.dataset.fy * e)} : null,
            motivRechts: Math.round(document.querySelector('#hg .hg-m > g')?.getBoundingClientRect().right ?? 0),
            // Zeilen von Text und Stand-Zeile: Wörter (an umbrechbaren Leerzeichen getrennt) nach ihrer Höhe
            zeilen: [...hero.querySelectorAll('.lead,.stand')].map(e => {
              const L = [], g = document.createRange(), W = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
              let y = null;
              for (let n; (n = W.nextNode());) for (const t of n.data.matchAll(/[^ \n]+/g)) {
                g.setStart(n, t.index);
                g.setEnd(n, t.index + t[0].length);
                const b = g.getClientRects()[0];
                if (!b) continue;
                if (y === null || b.top > y + 4) { L.push([]); y = b.top; }
                L[L.length - 1].push(t[0]);
              }
              return L.map(x => x.join(' '));
            }),
            titel: r(h1), textRechts: Math.round(Math.max(...text.map(t => t.right))), sw: document.documentElement.scrollWidth, iw: innerWidth};
        }, x);
        const nein = [];
        if (!m.hg || m.hg.l !== m.main.l || m.hg.r !== m.iw || m.hg.o !== 0) nein.push('Ebene');
        // die Zeichnung reicht über die ganze Breite und ist nicht verzerrt oder oben abgeschnitten
        if (!m.svg || m.svg.l > m.main.l || m.svg.r < m.iw || m.sb.l > m.main.l || m.sb.r < m.iw || Math.abs(m.je - m.e) > .02) nein.push('Zeichnung');
        // rechts ist das Motiv ganz da, auch wenn es sich beim ruhigen Ziehen 8 px nach rechts bewegt (die Bäume neben dem Haus dürfen angeschnitten sein)
        if (m.motivRechts > m.iw - 8 && x.sek !== 'bauspar') nein.push('Motiv abgeschnitten');
        // der helle Punkt ist zu sehen: am Handy und Tablet über der Überschrift, am Computer rechts neben dem Text
        if (!m.licht || m.licht.x < m.main.l + 40 || m.licht.x > m.iw - 8 || m.licht.y < m.main.o + 8) nein.push('Licht');
        else if (w < 1100 ? m.licht.y > m.titel.o + 4 : m.licht.x < m.textRechts + 20) nein.push('Licht hinter dem Text');
        if (m.sw > m.iw) nein.push('Überlauf');
        if (m.titel.o - m.main.o > 136) nein.push('Titel zu tief');
        // kein Trennpunkt am Zeilenanfang, kein Datum und kein Indexname auseinandergerissen
        const bruch = m.zeilen.flatMap(z => z.slice(1).filter((b, i) => /^·/.test(b) || /(^|\s)(vom|am|Stand|Stoxx|Dow|Nasdaq|S&P|\d+\.?)$/.test(z[i]) || /^vom\s/.test(b)).map(b => '/ ' + b.slice(0, 24)));
        if (bruch.length) nein.push('Zeilenumbruch ' + bruch.join());
        if (nein.length) fehl.push(x.sek + ': ' + nein.join('+') + ' ' + JSON.stringify(m));
      }
      ok('masse_' + w, fehl.length === 0, fehl.length + ' Bereiche, ' + fehl.slice(0, 2).join(' | ').slice(0, 900));
    }
    // Leiste fixieren macht die Spalte schmaler: der Hintergrund geht mit; die Meldung oben verschiebt das Bild mit dem Inhalt
    await p.setViewportSize({width: 1280, height: 860});
    await gehe(p, '#festgeld');
    const lage = () => p.evaluate(() => { const b = document.querySelector('#hg .hg-buehne')?.getBoundingClientRect(), m = document.getElementById('inhalt').getBoundingClientRect(); return b ? {hg: Math.round(document.getElementById('hg').getBoundingClientRect().left), main: Math.round(m.left), dy: Math.round(b.top - m.top)} : null; });
    const l0 = await lage();
    await p.evaluate(() => { document.documentElement.dataset.leiste = 'fest'; });
    await p.waitForTimeout(150);
    const l1 = await lage();
    await p.evaluate(() => { delete document.documentElement.dataset.leiste; const e = document.getElementById('eil'); e.hidden = !e.hidden; });
    await p.waitForTimeout(150);
    const l2 = await lage();
    ok('geht_mit_dem_inhalt', !!l0 && l0.hg === l0.main && l1.hg === l1.main && l1.main > l0.main && l0.dy === l2.dy, JSON.stringify({l0, l1, l2}));
    await s.zu('masse');
  }

  if (teil(3)) {
    const lauf = p => p.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.closest?.('#hg')).map(a => ({
      css: a.constructor.name === 'CSSAnimation', wer: a.effect.target.getAttribute('class') || a.effect.target.tagName, zustand: a.playState, dauer: a.effect.getTiming().duration,
      eigen: [...new Set(a.effect.getKeyframes().flatMap(k => Object.keys(k)))].filter(k => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)),
      name: a.animationName || '', weg: Math.max(0, ...a.effect.getKeyframes().map(k => Math.abs(parseFloat(/translate(?:3d|X)?\((-?[\d.]+)px/.exec(k.transform || '')?.[1] || 0))))})));
    const s = await seite({hash: '#festgeld'});
    const p = s.page;
    await p.waitForTimeout(400);
    const a = await lauf(p);
    const css = a.filter(x => x.css);
    ok('ruhig_bewegt', css.length >= 4 && css.every(x => x.zustand === 'running' && x.dauer >= 4000 && x.weg <= 12 && x.eigen.every(k => k === 'transform' || k === 'opacity')) &&
      css.filter(x => x.weg >= 4).length >= 5, JSON.stringify(a));
    // Jeder Bereich hat genau eine eigene kleine Bewegung. In der ersten guten Sekunde steht sie noch: beim Landen liegt das Bild des Flugs darüber (nur der Rauch zieht gleich los).
    const EIGEN = {fonds: 'puls', aktien: 'puls', aa: 'puls', anleihen: 'puls', tagesgeld: 'muenze', festgeld: 'dreh', edelmetalle: 'blitz', darlehen: 'blitz', bauspar: 'rauch', krypto: 'puls', vorsorge: 'puls', rente: 'blitz', versicherungen: 'blitz'};
    const starr = [];
    for (const x of SEK) {
      await gehe(p, x.hash, 400);
      const m = await p.evaluate(art => {
        const L = document.querySelectorAll('#hg .hg-satz:last-child .hg-x'), e = L[0]?.querySelector('svg');
        const A = e ? L[0].getAnimations({subtree: true}).filter(a => a.constructor.name === 'CSSAnimation') : [], E = A.filter(a => a.effect.target === e);
        const bei = t => { for (const a of E) { a.pause(); a.currentTime = t; } const c = getComputedStyle(e); return c.transform + ' ' + Math.round(c.opacity * 100); };
        const dauer = E[0]?.effect.getTiming().duration || 0;
        const r = {n: L.length, art: !!e?.classList.contains('x-' + art), eigene: E.length, alle: A.length, dauer,
          zustaende: E.length ? new Set(Array.from({length: 41}, (_, i) => bei(dauer * i / 40))).size : 0, anfang: E.length ? new Set([0, 300, 600, 900, 1100].map(bei)).size : 0};
        for (const a of E) a.play();
        return r;
      }, EIGEN[x.sek]);
      if (!(m.n === 1 && m.art && m.eigene === 1 && m.alle === 2 && m.dauer >= 6000 && m.zustaende >= 6 && (m.anfang === 1 || x.sek === 'bauspar'))) starr.push(x.sek + ' ' + JSON.stringify(m));
    }
    ok('eigene_bewegung', starr.length === 0, starr.join(' | ').slice(0, 900));
    // Der Glanz liegt ganz auf Gold, Schlüssel, Tempel und Schirm und auf keinem anderen Stern: auf hellem Grund fehlte sonst scheinbar ein Stück
    const glanz = [];
    for (const h of ['#edelmetalle', '#darlehen', '#rente', '#versicherungen']) {
      await gehe(p, h, 300);
      glanz.push(await p.evaluate(() => {
        const neu = [...document.querySelectorAll('#hg .hg-satz')].pop(), b = neu.querySelector('.x-blitz path').getBBox(), r = b.height / 2, x = b.x + b.width / 2, y = b.y + r;
        const M = [...neu.querySelectorAll('.hg-m :is(path,rect,circle)')].filter(e => getComputedStyle(e).fill !== 'none');
        const neben = Array.from({length: 16}, (_, i) => i * Math.PI / 8).filter(w => !M.some(e => e.isPointInFill(new DOMPoint(x + r * Math.cos(w), y + r * Math.sin(w)))));
        const nah = [...neu.querySelectorAll('.hg-s path')].map(e => e.getBBox()).filter(q => Math.hypot(q.x + q.width / 2 - x, q.y + q.height / 2 - y) < r + q.width / 2);
        return {r, neben: neben.length, nah: nah.length};
      }));
    }
    ok('glanz_liegt_auf_dem_motiv', glanz.every(g => g.r >= 8 && !g.neben && !g.nah), JSON.stringify(glanz));
    await gehe(p, '#festgeld', 1300);
    // im Ruhezustand rechnet die Seite nichts: kein Layout, keine Stilberechnung je Bild (ohne den Rand des Steuerrechners, der hat eine eigene Animation)
    await p.addStyleTag({content: '.stxk::before{animation:none!important}'});
    await p.waitForTimeout(500);
    const cdp = await s.ctx.newCDPSession(p);
    await cdp.send('Performance.enable');
    const werte = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    const w0 = await werte();
    await p.waitForTimeout(1500);
    const w1 = await werte();
    ok('ruhe_ohne_arbeit', w1.LayoutCount - w0.LayoutCount <= 2 && w1.RecalcStyleCount - w0.RecalcStyleCount <= 4, JSON.stringify({layout: w1.LayoutCount - w0.LayoutCount, stil: w1.RecalcStyleCount - w0.RecalcStyleCount}));
    // Weiterlesen: das Bild tritt zurück und steht; wieder oben ist es da wie vorher
    const deck = () => p.evaluate(() => { let o = 1; for (let e = document.querySelector('#hg .hg-satz'); e && e.id !== 'inhalt'; e = e.parentElement) o *= +getComputedStyle(e).opacity; return Math.round(o * 100) / 100; });
    const o0 = await deck();
    await rolle(p, 700, 900);
    const o1 = await deck(), b = (await lauf(p)).filter(x => x.css);
    await rolle(p, 0, 900);
    const o2 = await deck(), c = (await lauf(p)).filter(x => x.css);
    ok('beim_lesen_zurueck', o0 === 1 && o1 > .1 && o1 <= .4 && b.length > 0 && b.every(x => x.zustand === 'paused') && o2 === 1 && c.every(x => x.zustand === 'running'), JSON.stringify({o0, o1, o2, b: b.map(x => x.zustand), c: c.map(x => x.zustand)}));
    await s.zu('ruhe');
    // Handy: das Bild scrollt mit der Überschrift weg, hinter dem Text darunter läuft nichts durch
    const s1 = await seite({device: 'iPhone 13', hash: '#aktien'}, AUS), p1 = s1.page;
    const oben = () => p1.evaluate(() => ({bild: Math.round(document.querySelector('#hg .hg-m').getBoundingClientRect().bottom), titel: Math.round(document.querySelector('#v-aktien h1').getBoundingClientRect().top)}));
    const h0 = await oben();
    await rolle(p1, 400);
    const h1 = await oben();
    ok('handy_scrollt_mit', h0.titel - h1.titel === 400 && h0.bild - h1.bild === 400 && h1.bild < 0, JSON.stringify({h0, h1}));
    await s1.zu('handy');
    for (const [name, opts, extra] of [['bewegung_aus', {hash: '#fonds'}, AUS], ['bewegung_reduziert', {hash: '#fonds', motion: false}, {}]]) {
      const s2 = await seite(opts, extra), p2 = s2.page;
      const l = await lauf(p2);
      await gehe(p2, '#aktien', 60);
      const l2 = await lauf(p2), n = await saetze(p2);
      ok(name, l.length === 0 && l2.length === 0 && n.join() === 'aktien', JSON.stringify({l, l2, n}));
      // was nur als Bewegung da ist (Welle, fallende Münze, Blitzen), sieht man dann nicht; Rad und Rauch stehen
      const da = {};
      for (const x of SEK) { await gehe(p2, x.hash, 60); da[x.sek] = await p2.evaluate(() => getComputedStyle(document.querySelector('#hg .hg-x > svg') || document.body).opacity); }
      ok(name + '_steht', SEK.every(x => da[x.sek] === (['festgeld', 'bauspar'].includes(x.sek) ? '1' : '0')), JSON.stringify(da));
      await s2.zu(name);
    }
  }

  if (teil(4)) {
    const s = await seite();
    const p = s.page;
    // Der Flug endet damit, dass das Bild zurücksinkt: Flug-Bild und Hintergrund-Bild liegen dabei übereinander (kein Doppelbild)
    await p.evaluate(() => {
      window.__m = [];
      const mass = e => { const b = e?.getBoundingClientRect(); return b && b.width ? {x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width} : null; };
      let t0 = 0;
      const schritt = () => {
        const f = document.querySelector('.flug'), h = document.querySelector('#hg .hg-m');
        window.__m.push({t: Math.round(performance.now() - t0), flug: mass(f?.querySelector('svg.bild g.zm')), deckt: f ? +getComputedStyle(f).opacity : 0, hell: +getComputedStyle(document.getElementById('hg')).opacity, start: +(/scale\(([\d.]+)/.exec(document.querySelector('#hg .hg-buehne')?.getAnimations().find(a => a.effect.getTiming().duration > 900)?.effect.getKeyframes()[0].transform || '')?.[1] || 0), grund: mass(h?.querySelector('g')), view: document.body.dataset.view});
        if (performance.now() - t0 < 2300) requestAnimationFrame(schritt);
      };
      document.addEventListener('click', () => { t0 = performance.now(); requestAnimationFrame(schritt); }, {capture: true, once: true});
    });
    await p.locator('.t-fg a.tcl').scrollIntoViewIfNeeded();
    await p.evaluate(() => scrollTo({top: Math.max(scrollY, 140), behavior: 'instant'}));
    await p.waitForTimeout(700);
    const gescrollt = await p.evaluate(() => scrollY);
    await p.click('.t-fg a.tcl');
    await p.waitForTimeout(2500);
    const M = await p.evaluate(() => window.__m);
    const dunkel = M.filter(m => m.grund && m.view === 'festgeld' && m.hell < 1);
    ok('landet_gleich_hell', gescrollt > 60 && dunkel.length === 0, JSON.stringify({gescrollt, n: dunkel.length, erst: dunkel[0]}));
    const beide = M.filter(m => m.flug && m.grund && m.view === 'festgeld' && m.deckt > .05 && m.deckt < 1);
    const weit = beide.map(m => ({t: m.t, d: Math.round(Math.hypot(m.flug.x - m.grund.x, m.flug.y - m.grund.y)), k: m.flug.w / m.grund.w}));
    ok('ein_bild_beim_landen', beide.length >= 5 && weit.every(x => x.d <= 14 && Math.abs(x.k - 1) <= .04), JSON.stringify({n: beide.length, weit: weit.slice(0, 12)}));
    // Solange die neue Seite gezeichnet wird, deckt der Flug alles: das ruhende Bild blitzt nicht auf
    const vorher = M.filter(m => m.grund && m.view === 'festgeld' && !m.start && m.t < 1000);
    ok('vor_der_landung_verdeckt', vorher.length > 0 && vorher.every(m => m.deckt === 1), JSON.stringify(vorher.slice(0, 3)));
    const alle = M.filter(m => m.grund && m.view === 'festgeld'), g = alle.slice(alle.findIndex(m => m.start)), ruhe = g[g.length - 1]?.grund.w || 0;
    // start: Größe, mit der das Zurücksinken beginnt; in Ruhe 1,5-fach, auf einem langsamen Gerät etwas weniger, weil der Flug dann noch nicht so nah dran ist
    ok('sinkt_in_den_hintergrund', g.length > 20 && g[0].start >= 1.2 && g.some(m => m.grund.w / ruhe > 1.1) && Math.abs(g.filter(m => m.t > 1900)[0].grund.w / ruhe - 1) < .02, JSON.stringify({erst: g[0], ruhe, n: g.length}));
    const rest = await p.evaluate(() => ({n: document.querySelectorAll('#hg .hg-satz').length, flug: document.querySelectorAll('.flug').length,
      js: document.getAnimations().filter(a => a.constructor.name === 'Animation' && a.effect?.target?.closest?.('#hg')).length, stil: document.querySelector('#hg .hg-buehne')?.style.transform || ''}));
    ok('gelandet_aufgeraeumt', rest.n === 1 && !rest.flug && !rest.js && !rest.stil, JSON.stringify(rest));
    // Seitenleiste: altes Bild geht, neues setzt sich
    await p.click('#sb a[data-nav=anleihen]');
    await p.waitForTimeout(90);
    const k = await p.evaluate(() => ({L: [...document.querySelectorAll('#hg .hg-satz')].map(e => e.dataset.sek), setzt: document.getAnimations().some(a => a.constructor.name === 'Animation' && a.playState === 'running' && a.effect?.target?.closest?.('#hg .hg-satz[data-sek=anleihen]'))}));
    await p.waitForTimeout(1300);
    const n = await saetze(p);
    ok('kurz_gesetzt', k.setzt && k.L.length <= 2 && k.L.includes('anleihen') && n.join() === 'anleihen', JSON.stringify({k, n}));
    // schnell hin und her: am Ende genau ein Bild, das richtige, nie ein Stau
    const max = await p.evaluate(async () => {
      let m = 0;
      for (const h of ['#fonds', '#aktien', '#start', '#tagesgeld', '#festgeld', '#vergleich', '#bausparen', '#darlehen', '#edelmetalle', '#aktienanleihen']) {
        location.hash = h; await new Promise(r => setTimeout(r, 45)); m = Math.max(m, document.querySelectorAll('#hg .hg-satz').length);
      }
      return m;
    });
    await p.waitForTimeout(1300);
    const e = await saetze(p);
    ok('schneller_wechsel', max <= 2 && e.join() === 'aa', JSON.stringify({max, e}));
    // zurück zur Übersicht: das Bild geht
    await gehe(p, '#start', 700);
    ok('uebersicht_leer', (await saetze(p)).length === 0, JSON.stringify(await saetze(p)));
    await s.zu('landung');
  }

  if (teil(5)) {
    const s = await seite({warte: 1800});
    const p = s.page, cdp = await s.ctx.newCDPSession(p);
    // Bewegungen des Flug-Bildes mitschreiben: zuerst der Flug hinein, dann das Zurücksinken
    await p.evaluate(() => {
      window.__s = [];
      const urs = window.__urs = Element.prototype.animate;
      Element.prototype.animate = function (k, o) {
        const a = urs.call(this, k, o);
        if (this.matches('.flug>svg.bild')) {
          const r = {a, flug: window.__s[0]?.a.startTime};
          window.__s.push(r);
          a.ready.then(() => { r.start = a.startTime; }, () => {});
        }
        return a;
      };
      addEventListener('hashchange', () => { const g = document.querySelector('.flug-grund'); if (g) window.__deckt = getComputedStyle(g).clipPath; });
    });
    // Beide Bilder müssen auf der Grafikseite laufen: was der Haupt-Thread bewegt, hinkt nach, sobald er zu tun hat, und man sieht das Bild doppelt.
    // Nur der Grund der Kachel wächst auf dem Haupt-Thread (clip-path): da hat er noch nichts zu tun.
    const haupt = async (tun, ms) => {
      const E = [], sammeln = d => E.push(...d.value);
      cdp.on('Tracing.dataCollected', sammeln);
      await cdp.send('Tracing.start', {transferMode: 'ReportEvents', traceConfig: {includedCategories: ['blink.animations', 'devtools.timeline', 'benchmark', 'rail']}});
      await tun();
      await p.waitForTimeout(ms);
      const da = new Promise(r => cdp.once('Tracing.tracingComplete', r));
      await cdp.send('Tracing.end');
      await da;
      cdp.off('Tracing.dataCollected', sammeln);
      // eine Kennung wird nach dem Ende einer Bewegung neu vergeben: b beginnt eine neue, n ergänzt die laufende
      const A = [], offen = {};
      for (const e of E.filter(e => e.name === 'Animation').sort((a, b) => a.ts - b.ts)) {
        const id = e.id2?.local || e.id;
        if (e.ph === 'b') A.push(offen[id] = {...e.args.data});
        else if (offen[id]) Object.assign(offen[id], e.args?.data);
      }
      const L = A.filter(a => /flug(?!-grund)|bild b-|hg-|class='x-|class='view/.test(a.nodeName || ''));
      return {n: L.length, haupt: L.filter(a => a.compositeFailed).map(a => `${a.nodeName} ${a.displayName || ''} ${a.compositeFailed}`)};
    };
    const kachel = async k => {
      await p.mouse.move(1270, 6); // weg von der Seitenleiste, sonst bleibt sie offen und liegt über der linken Kachel
      await p.locator(k + ' a.tcl').scrollIntoViewIfNeeded();
      await p.waitForTimeout(500);
      await p.evaluate(() => { window.__s.length = 0; });
    };
    await kachel('.t-fg');
    const f = await haupt(() => p.click('.t-fg a.tcl'), 1900);
    ok('flug_auf_der_grafikseite', f.n >= 30 && !f.haupt.length, JSON.stringify(f));
    const k = await haupt(() => p.click('#sb a[data-nav=anleihen]'), 1100);
    ok('wechsel_auf_der_grafikseite', k.n >= 8 && !k.haupt.length, JSON.stringify(k));
    // Langsames Gerät: wenn die zweite Bewegung übernimmt, zeigt sie genau die Größe, in der der Flug gerade ist, auch wenn die Übergabe dauert
    const sprung = [];
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    // zuletzt ein sehr langsames: die neue Seite ist erst da, wenn der Flug schon am Ende ist
    for (const x of ['.t-fg', '.t-an', '.t-fonds', '.t-tg']) {
      await gehe(p, '#start', 1500);
      await kachel(x);
      const lang = x === '.t-tg';
      if (lang) await p.evaluate(() => addEventListener('ansicht', () => { const bis = performance.now() + 1100; while (performance.now() < bis); }, {once: true}));
      await p.click(x + ' a.tcl');
      await p.waitForTimeout(lang ? 3400 : 2600);
      sprung.push(await p.evaluate(x => {
        const [zu, ab] = window.__s;
        if (!ab?.start) return {x, ab: !!ab};
        const groesse = (von, t) => {
          const e = document.body.appendChild(document.createElement('div'));
          const a = window.__urs.call(e, von.effect.getKeyframes().map(({transform, easing, offset}) => ({transform, easing, offset})), {...von.effect.getTiming(), fill: 'both'});
          a.pause();
          a.currentTime = t;
          const k = new DOMMatrixReadOnly(getComputedStyle(e).transform).a;
          e.remove();
          return Math.round(k * 1000) / 1000;
        };
        return {x, ms: Math.round(ab.start - ab.flug), deckt: window.__deckt, L: [0, 20, 40, 60].map(d => [groesse(zu.a, ab.start - ab.flug + d), groesse(ab.a, d)])};
      }, x));
    }
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
    ok('landet_ohne_sprung', sprung.every(m => m.L?.every(([flug, neu]) => Math.abs(neu / flug - 1) <= .005)) && sprung[3].ms > 1500, JSON.stringify(sprung));
    ok('wechsel_erst_wenn_alles_verdeckt', sprung.every(m => m.deckt && Math.max(...m.deckt.match(/-?[\d.]+(?=px)/g).map(Number)) < .5), sprung.map(m => m.deckt).join(' | '));
    await s.zu('grafikseite');
  }
  ende();
})();
