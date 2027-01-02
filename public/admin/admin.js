// Admin der öffentlichen Seite: lädt die Einstellungen (Cloudflare Access schickt das Anmelde-Token mit),
// zeigt sie im Formular und speichert alles mit einem Knopf. Text kommt nur über textContent auf die Seite.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const API = '/api/admin/einstellungen';
  const BEREICHE = [['start', 'Startseite'], ['tagesgeld', 'Tagesgeld'], ['festgeld', 'Festgeld'],
    ['bauspar', 'Bausparen'], ['rente', 'Rente'], ['vorsorge', 'Altersvorsorge'],
    ['versicherungen', 'Versicherungen'], ['rv', 'Rentenversicherung'], ['lv', 'Lebensversicherung'], ['rlv', 'Risikolebensversicherung'], ['bu', 'Berufsunfähigkeit'],
    ['fonds', 'Fonds und ETFs'], ['aktien', 'Aktien'], ['anleihen', 'Anleihen'], ['aa', 'Aktienanleihen'],
    ['edelmetalle', 'Edelmetalle'], ['krypto', 'Kryptowährungen'], ['darlehen', 'Darlehen']];
  const BEREICH_NAME = Object.fromEntries(BEREICHE);
  const STEUERBAR = ['tagesgeld', 'festgeld', 'fonds'];
  const FLAGS = [['weg', 'Ausblenden'], ['hoch', 'Hervorheben'], ['pin', 'Oben anheften']];
  const MAX_ZEILEN = 50;
  const TEXT = {
    ok: 'Gespeichert. Auf der Seite in etwa einer Minute sichtbar.',
    zugang: 'Kein Zugriff. Bitte über die Anmeldung öffnen.',
    einrichten: 'Der Admin ist noch nicht fertig eingerichtet.',
    konflikt: 'Inzwischen woanders geändert. Bitte neu laden.',
    netz: 'Keine Verbindung oder Anmeldung abgelaufen. Bitte die Seite neu laden.',
  };

  let wert = null;                                       // gespeicherter Stand (mit v)
  let steuerung = {tagesgeld: {}, festgeld: {}, fonds: {}}; // Arbeitskopie
  let reiter = 'tagesgeld';
  const listen = {};                                     // Bereich → Promise<[{id, name, zusatz}]>
  let offen = false;

  // ---------- kleine Helfer ----------
  function el(tag, text, klasse) {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (klasse) e.className = klasse;
    return e;
  }
  async function holen(url, opts = {}) {
    try {
      const r = await fetch(url, {cache: 'no-store', credentials: 'same-origin', ...opts, headers: {Accept: 'application/json', ...(opts.headers || {})}});
      let daten = null;
      try { daten = await r.json(); } catch { daten = null; }
      return {status: r.status, daten};
    } catch {
      return {status: 0, daten: null};
    }
  }
  const detail = d => (d && typeof d.fehler === 'string') ? d.fehler : '';
  const datumZeit = iso => {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString('de-DE', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  };
  const sichererLink = (href, text) => {
    if (typeof href !== 'string' || !/^https:\/\/[^\s]+$/.test(href)) return null;
    const a = el('a', text);
    a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  };

  // ---------- Meldungen ----------
  function zugangZeigen(r) {
    $('laden').hidden = true;
    $('formular').hidden = true;
    $('leiste').hidden = true;
    const t = r.status === 401 || r.status === 403 ? TEXT.zugang
      : r.status === 503 ? TEXT.einrichten
      : r.status === 0 ? TEXT.netz
      : `Laden ging nicht (Fehler ${r.status}).`;
    $('zugang-text').textContent = t;
    $('zugang-detail').textContent = detail(r.daten);
    $('zugang').hidden = false;
  }
  function status(art, text, liste) {
    const s = $('status');
    s.replaceChildren();
    s.dataset.art = art;
    if (text) s.append(el('p', text));
    if (Array.isArray(liste) && liste.length) {
      const ul = el('ul');
      for (const f of liste.slice(0, 30)) ul.append(el('li', fehlerText(f)));
      s.append(ul);
    }
    if (art === 'konflikt') {
      s.dataset.art = 'fehler';
      const b = el('button', 'Neu laden', 'leise-knopf');
      b.type = 'button';
      b.addEventListener('click', () => location.reload());
      s.append(b);
    }
  }
  // „meldung.link: nur https://…“ → „Meldung oben – Link: nur https://…“
  const FELD = {'meldung.an': 'Meldung oben – zeigen', 'meldung.titel': 'Meldung oben – Titel', 'meldung.text': 'Meldung oben – Text',
    'meldung.link': 'Meldung oben – Link', 'meldung.bis': 'Meldung oben – Zeigen bis', 'texte.fuss': 'Texte – Fußzeile',
    'aussehen.name': 'Aussehen – Name der Seite', 'aussehen.modus': 'Aussehen – Hell oder Dunkel', 'aussehen.thema': 'Aussehen – Farbe',
    'impressum.name': 'Impressum – Name', 'impressum.strasse': 'Impressum – Straße', 'impressum.ort': 'Impressum – PLZ und Ort',
    'impressum.email': 'Impressum – E-Mail', 'impressum.telefon': 'Impressum – Telefon'};
  function fehlerText(f) {
    const s = String(f), i = s.indexOf(': ');
    if (i < 0) return s;
    const pfad = s.slice(0, i), rest = s.slice(i + 2);
    let name = FELD[pfad];
    const t = /^texte\.bereiche\.([a-z]+)\.(titel|intro)$/.exec(pfad);
    if (t) name = `Texte – ${BEREICH_NAME[t[1]] || t[1]} – ${t[2] === 'titel' ? 'Überschrift' : 'Einleitung'}`;
    const st = /^steuerung\.([a-z]+)/.exec(pfad);
    if (st) name = `Angebote steuern – ${BEREICH_NAME[st[1]] || st[1]}`;
    return (name || pfad) + ': ' + rest;
  }
  function geaendert(ja) {
    offen = ja;
    $('offen').hidden = !ja;
  }

  // ---------- Formular füllen und auslesen ----------
  const FELDER = {'m-titel': ['meldung', 'titel'], 'm-text': ['meldung', 'text'], 'm-link': ['meldung', 'link'], 'm-bis': ['meldung', 'bis'],
    'a-name': ['aussehen', 'name'], 'a-modus': ['aussehen', 'modus'], 'a-thema': ['aussehen', 'thema'],
    'i-name': ['impressum', 'name'], 'i-strasse': ['impressum', 'strasse'], 'i-ort': ['impressum', 'ort'],
    'i-email': ['impressum', 'email'], 'i-telefon': ['impressum', 'telefon']};

  function fuellen(w) {
    $('m-an').checked = !!w.meldung.an;
    for (const [id, [teil, k]] of Object.entries(FELDER)) $(id).value = w[teil][k] || '';
    for (const d of document.querySelectorAll('#texte details[data-bereich]')) {
      const e = w.texte.bereiche[d.dataset.bereich] || {};
      d.querySelector('[data-feld=titel]').value = e.titel || '';
      d.querySelector('[data-feld=intro]').value = e.intro || '';
    }
    $('t-fuss').value = w.texte.fuss || '';
    steuerung = {};
    for (const b of STEUERBAR) steuerung[b] = JSON.parse(JSON.stringify(w.steuerung[b] || {}));
    texteMarken();
    reiterZahlen();
    zeilen();
    geaendert(false);
  }

  function sammeln() {
    const w = {v: wert.v, geaendert: wert.geaendert || '', meldung: {an: $('m-an').checked}, aussehen: {}, impressum: {},
      texte: {bereiche: {}, fuss: $('t-fuss').value}, steuerung: {}};
    for (const [id, [teil, k]] of Object.entries(FELDER)) w[teil][k] = $(id).value;
    for (const d of document.querySelectorAll('#texte details[data-bereich]')) {
      const titel = d.querySelector('[data-feld=titel]').value, intro = d.querySelector('[data-feld=intro]').value;
      if (titel.trim() || intro.trim()) w.texte.bereiche[d.dataset.bereich] = {titel, intro};
    }
    for (const b of STEUERBAR) {
      w.steuerung[b] = {};
      for (const [id, f] of Object.entries(steuerung[b])) {
        const e = {};
        for (const [k] of FLAGS) if (f[k]) e[k] = true;
        if (Object.keys(e).length) w.steuerung[b][id] = e;
      }
    }
    return w;
  }

  // ---------- Texte je Bereich ----------
  function texteBauen() {
    const box = $('texte');
    for (const [b, name] of BEREICHE) {
      const d = el('details');
      d.dataset.bereich = b;
      const s = el('summary');
      s.append(el('span', name), el('span', 'geändert', 'abzeichen'));
      const titel = el('input');
      titel.maxLength = 80; titel.dataset.feld = 'titel'; titel.autocomplete = 'off';
      const intro = el('textarea');
      intro.maxLength = 300; intro.rows = 2; intro.dataset.feld = 'intro';
      const l1 = el('label', 'Überschrift '), l2 = el('label', 'Einleitung ');
      l1.append(titel); l2.append(intro);
      const f = el('div', null, 'felder');
      f.append(l1, l2);
      d.append(s, f);
      box.append(d);
    }
  }
  function texteMarken() {
    for (const d of document.querySelectorAll('#texte details[data-bereich]')) {
      const da = [...d.querySelectorAll('[data-feld]')].some(e => e.value.trim());
      d.querySelector('.abzeichen').hidden = !da;
    }
  }
  // eingebaute Texte der Seite als Platzhalter
  async function vorgabenLaden() {
    try {
      const r = await fetch('/index.html', {cache: 'no-store', credentials: 'same-origin'});
      if (!r.ok) return;
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      for (const d of document.querySelectorAll('#texte details[data-bereich]')) {
        const v = doc.getElementById('v-' + d.dataset.bereich);
        const h = v?.querySelector('h1')?.textContent.trim(), l = v?.querySelector('.lead')?.textContent.replace(/\s+/g, ' ').trim();
        if (h) d.querySelector('[data-feld=titel]').placeholder = h;
        if (l) d.querySelector('[data-feld=intro]').placeholder = l;
      }
      const marke = doc.querySelector('.brand')?.textContent.trim();
      if (marke) $('a-name').placeholder = marke;
    } catch { /* ohne Platzhalter geht es auch */ }
  }

  // ---------- Stand und Hinweise ----------
  const TEILE = {tagesgeld: 'Tagesgeld', festgeld_darlehen: 'Festgeld und Darlehen', maerkte: 'Aktien und Anleihen',
    edelmetalle: 'Edelmetalle', krypto: 'Kryptowährungen', aktienanleihen: 'Aktienanleihen', fonds: 'Fonds', bauspar: 'Bausparen',
    vorsorge: 'Altersvorsorge', versicherung: 'Versicherungen', inflation: 'Inflationsrechner'};
  async function standLaden() {
    const [b, v] = await Promise.all([holen('/admin/bericht.json'), holen('/version.json')]);
    const box = $('stand');
    box.replaceChildren();
    const zeile = (k, t) => { const p = el('p'); p.append(el('b', k + ': '), document.createTextNode(t)); box.append(p); };
    if (v.status === 200 && v.daten?.gebaut) zeile('Seite gebaut', datumZeit(v.daten.gebaut));
    const bericht = b.status === 200 && b.daten && typeof b.daten === 'object' ? b.daten : null;
    if (!bericht) { box.append(el('p', 'Noch kein Bericht.', 'leise')); return; }
    if (bericht.lauf) zeile('Daten geholt', datumZeit(bericht.lauf));

    const teile = Object.entries(bericht.teile && typeof bericht.teile === 'object' ? bericht.teile : {});
    if (teile.length) {
      const tab = el('table', null, 'stand-tabelle');
      const kopf = el('tr');
      for (const h of ['Teil', 'Ergebnis', 'Letzter Erfolg', 'Dauer']) { const th = el('th', h); th.scope = 'col'; kopf.append(th); }
      const thead = el('thead'); thead.append(kopf);
      const tbody = el('tbody');
      for (const [k, t] of teile) {
        if (!t || typeof t !== 'object') continue;
        const tr = el('tr');
        const ok = t.ok === true;
        const erg = el('td', ok ? 'in Ordnung' + (Number.isFinite(t.ops) ? ` · ${t.ops} Änderungen` : '') : 'Fehler', ok ? 'gut' : 'schlecht');
        tr.append(el('td', TEILE[k] || k), erg, el('td', t.letzterErfolg ? datumZeit(t.letzterErfolg) : '–'),
          el('td', Number.isFinite(t.dauer) ? `${Math.round(t.dauer)} s` : '–'));
        tbody.append(tr);
        const notizen = [...(typeof t.fehler === 'string' && t.fehler ? [t.fehler] : []), ...(Array.isArray(t.warnungen) ? t.warnungen : [])];
        if (notizen.length) {
          const tr2 = el('tr', null, 'notiz'), td = el('td');
          td.colSpan = 4;
          for (const n of notizen.slice(0, 10)) td.append(el('div', String(n)));
          tr2.append(td);
          tbody.append(tr2);
        }
      }
      tab.append(thead, tbody);
      box.append(tab);
    }

    const hinweise = bericht.hinweise && typeof bericht.hinweise === 'object' ? Object.entries(bericht.hinweise) : [];
    const alle = hinweise.flatMap(([bereich, l]) => Array.isArray(l) ? l.map(h => [bereich, h]) : []);
    box.append(el('h3', 'Hinweise'));
    if (!alle.length) { box.append(el('p', 'Keine Hinweise.', 'leise')); return; }
    const ul = el('ul', null, 'hinweise');
    for (const [bereich, h] of alle.slice(0, 100)) {
      const li = el('li');
      li.append(el('b', (BEREICH_NAME[bereich] || TEILE[bereich] || bereich) + ': '));
      if (typeof h === 'string') li.append(document.createTextNode(h));
      else if (h && typeof h === 'object') {
        const wer = [h.bank, h.name, h.tarif, h.titel].find(x => typeof x === 'string' && x);
        const was = [h.grund, h.text].find(x => typeof x === 'string' && x);
        li.append(document.createTextNode([wer, was].filter(Boolean).join(' – ')));
        const a = sichererLink(h.quelle, 'Quelle');
        if (a) li.append(document.createTextNode(' · '), a);
      }
      ul.append(li);
    }
    box.append(ul);
  }

  // ---------- Angebote steuern ----------
  function listeLaden(b) {
    if (listen[b]) return listen[b];
    const text = x => typeof x === 'string' ? x : '';
    const ART = {bund: 'bundesweit', broker: 'Broker', bayern: 'Hausbank in Bayern'};
    listen[b] = (async () => {
      if (b === 'tagesgeld') {
        const r = await holen('/daten/angebote.json');
        return (r.daten?.docs || []).map(d => ({id: String(d.id), name: [text(d.data?.bank), text(d.data?.produkt)].filter(Boolean).join(' – ') || String(d.id),
          zusatz: d.data?.aktiv === false ? 'zurzeit nicht im Vergleich' : ''}));
      }
      if (b === 'festgeld') {
        const r = await holen('/daten/festgeld/liste.json');
        return (Array.isArray(r.daten?.angebote) ? r.daten.angebote : []).filter(a => a && a.id != null).map(a => ({id: String(a.id),
          name: [text(a.bank), text(a.produkt)].filter(Boolean).join(' – ') || String(a.id), zusatz: ART[a.art] || ''}));
      }
      const r = await holen('/daten/fonds.json');
      return (r.daten?.docs || []).map(d => ({id: String(d.id), name: text(d.data?.name) || String(d.id),
        zusatz: [text(d.data?.kvg), String(d.id)].filter(Boolean).join(' · ')}));
    })().then(l => l.sort((x, y) => x.name.localeCompare(y.name, 'de')));
    return listen[b];
  }

  let zeichnung = 0;
  async function zeilen() {
    const nr = ++zeichnung, b = reiter;
    const liste = await listeLaden(b);
    if (nr !== zeichnung) return;
    const gesteuert = steuerung[b];
    const bekannt = new Set(liste.map(x => x.id));
    // gesteuerte Angebote, die es in den Daten nicht mehr gibt, bleiben sichtbar, damit man sie lösen kann
    const alle = [...liste, ...Object.keys(gesteuert).filter(id => !bekannt.has(id)).map(id => ({id, name: id, zusatz: 'nicht mehr in den Daten'}))];
    const q = $('st-suche').value.trim().toLowerCase(), nur = $('st-nur').checked;
    const treffer = alle.filter(x => (!nur || gesteuert[x.id]) && (!q || (x.name + ' ' + x.zusatz + ' ' + x.id).toLowerCase().includes(q)));
    const tbody = $('st-liste');
    tbody.replaceChildren();
    for (const x of treffer.slice(0, MAX_ZEILEN)) {
      const tr = el('tr');
      tr.dataset.id = x.id;
      const td = el('td');
      td.append(el('span', x.name, 'name'));
      if (x.zusatz) td.append(el('span', x.zusatz, 'zusatz'));
      tr.append(td);
      for (const [k, label] of FLAGS) {
        const c = el('input');
        c.type = 'checkbox';
        c.dataset.flag = k;
        c.checked = !!gesteuert[x.id]?.[k];
        c.setAttribute('aria-label', `${label}: ${x.name}`);
        const zelle = el('td', null, 'mitte');
        zelle.append(c);
        tr.append(zelle);
      }
      tbody.append(tr);
    }
    $('st-info').textContent = !alle.length ? 'Keine Daten gefunden.'
      : !treffer.length ? 'Nichts gefunden.'
      : treffer.length > MAX_ZEILEN ? `${MAX_ZEILEN} von ${treffer.length} – such genauer, um die übrigen zu sehen.`
      : `${treffer.length} ${treffer.length === 1 ? 'Angebot' : 'Angebote'}`;
  }
  function reiterZahlen() {
    for (const t of document.querySelectorAll('[role=tab][data-bereich]')) {
      const n = Object.keys(steuerung[t.dataset.bereich] || {}).length;
      t.querySelector('.zahl').textContent = n ? String(n) : '';
    }
  }
  function reiterWaehlen(b, fokus) {
    reiter = b;
    for (const t of document.querySelectorAll('[role=tab][data-bereich]')) {
      const an = t.dataset.bereich === b;
      t.setAttribute('aria-selected', String(an));
      t.tabIndex = an ? 0 : -1;
      if (an && fokus) t.focus();
    }
    zeilen();
  }

  // ---------- Speichern ----------
  async function speichern() {
    const knopf = $('speichern');
    knopf.disabled = true;
    status('laeuft', 'Speichert …');
    const r = await holen(API, {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(sammeln())});
    knopf.disabled = false;
    if (r.status === 200 && r.daten?.wert) {
      wert = r.daten.wert;
      fuellen(wert);
      status('ok', TEXT.ok);
    } else if (r.status === 400) status('fehler', 'Bitte korrigieren:', Array.isArray(r.daten?.fehler) ? r.daten.fehler : [detail(r.daten) || 'Ungültige Angaben.']);
    else if (r.status === 401 || r.status === 403) status('fehler', TEXT.zugang + (detail(r.daten) ? ' (' + detail(r.daten) + ')' : ''));
    else if (r.status === 409) status('konflikt', TEXT.konflikt);
    else if (r.status === 503) status('fehler', TEXT.einrichten + (detail(r.daten) ? ' (' + detail(r.daten) + ')' : ''));
    else if (r.status === 0) status('fehler', TEXT.netz);
    else status('fehler', detail(r.daten) || `Speichern ging nicht (Fehler ${r.status}).`);
  }

  // ---------- Start ----------
  async function start() {
    texteBauen();
    const r = await holen(API);
    if (r.status !== 200 || !r.daten || typeof r.daten !== 'object' || !r.daten.meldung) { zugangZeigen(r); return; }
    wert = r.daten;
    fuellen(wert);
    $('laden').hidden = true;
    $('formular').hidden = false;
    $('leiste').hidden = false;
    standLaden();
    vorgabenLaden();

    $('formular').addEventListener('input', e => {
      if (e.target.id === 'st-suche') { zeilen(); return; }
      if (e.target.closest('#texte')) texteMarken();
      if (!e.target.dataset.flag && e.target.id !== 'st-nur') geaendert(true);
    });
    $('formular').addEventListener('change', e => {
      const c = e.target;
      if (c.id === 'st-nur') { zeilen(); return; }
      if (c.dataset.flag) {
        const id = c.closest('tr[data-id]')?.dataset.id;
        if (!id) return;
        const s = steuerung[reiter], f = {...(s[id] || {}), [c.dataset.flag]: c.checked};
        for (const [k] of FLAGS) if (!f[k]) delete f[k];
        if (Object.keys(f).length) s[id] = f; else delete s[id];
        reiterZahlen();
        geaendert(true);
      } else if (c.type === 'checkbox' || c.tagName === 'SELECT' || c.type === 'date') geaendert(true);
    });
    const tabs = [...document.querySelectorAll('[role=tab][data-bereich]')];
    for (const t of tabs) {
      t.addEventListener('click', () => reiterWaehlen(t.dataset.bereich, false));
      t.addEventListener('keydown', e => {
        const i = tabs.indexOf(t), n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (n) { e.preventDefault(); reiterWaehlen(tabs[(i + n + tabs.length) % tabs.length].dataset.bereich, true); }
      });
    }
    $('speichern').addEventListener('click', speichern);
  }
  start();
})();
