/* Öffentliche Seite: Stand-in für window.claude. Die Seitenskripte lesen ihre Daten sonst aus der Claude-Datenbank,
   hier kommen sie aus den Dateien unter /daten/ (gebaut von web/bauen.py, etwa alle zwei Stunden neu):
     /daten/<sammlung>.json       {"docs": [{"id", "data"}]}   für db.collection(name)
     /daten/<sammlung>/<id>.json  die Daten eines Dokuments    für db.doc('sammlung/id')
   Nur lesen: set, update und delete werden mit code 'permission-denied' abgelehnt. Die Seite speichert Eigenes
   (Einstellungen, Auswahl für den Vergleich) dann wie für Besucher ohne Konto im Browser.
   Dazu die Vorgaben aus dem Admin (/api/einstellungen): Meldung, Texte, Aussehen und die Steuerung der Angebote
   (ausblenden, anheften, hervorheben) als window.anlageVorgaben, window.anlageVorgabenWert, window.anlageSteuerung
   und das Ereignis 'anlage-vorgaben'. Ausgeblendete Angebote fehlen schon in den Daten, also überall auf der Seite.
   Wird nur in die öffentliche Seite eingebaut und tut nichts, wenn es window.claude schon gibt (im Artifact). */
(() => {
  'use strict';
  if (window.claude) return;
  const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$/;

  // sobald die Seite im Fenster steht
  const bereit = los => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los, {once: true}); else los(); };

  /* ---------- Vorgaben aus dem Admin ---------- */
  const MODI = ['auto', 'hell', 'dunkel'], THEMEN = ['blau', 'gruen', 'orange', 'tuerkis', 'violett', 'pink'];
  const BEREICHE = ['start', 'tagesgeld', 'festgeld', 'bauspar', 'fonds', 'aktien', 'anleihen', 'aa', 'edelmetalle', 'krypto', 'darlehen'];
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const str = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
  // der Server prüft streng; hier nur, dass die Seite sicher damit rechnen kann (Typen, Längen)
  function pruefe(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    const m = obj(x.meldung), t = obj(x.texte), a = obj(x.aussehen), steuerung = {};
    for (const b of ['tagesgeld', 'festgeld', 'fonds']) {
      steuerung[b] = {};
      for (const [id, f] of Object.entries(obj(obj(x.steuerung)[b]))) {
        const e = obj(f);
        if (e.weg === true || e.hoch === true || e.pin === true) steuerung[b][id] = {weg: e.weg === true, hoch: e.hoch === true, pin: e.pin === true};
      }
    }
    const bereiche = {};
    for (const b of BEREICHE) {
      const e = obj(obj(t.bereiche)[b]);
      if (str(e.titel, 80) || str(e.intro, 300)) bereiche[b] = {titel: str(e.titel, 80), intro: str(e.intro, 300)};
    }
    return {
      meldung: {an: m.an === true, titel: str(m.titel, 120), text: str(m.text, 300), link: str(m.link, 300), bis: /^\d{4}-\d{2}-\d{2}$/.test(m.bis) ? m.bis : ''},
      steuerung, texte: {bereiche, fuss: str(t.fuss, 300)},
      aussehen: {name: str(a.name, 40), modus: MODI.includes(a.modus) ? a.modus : '', thema: THEMEN.includes(a.thema) ? a.thema : ''},
      impressum: Object.fromEntries(['name', 'strasse', 'ort', 'email', 'telefon'].map(k => [k, str(obj(x.impressum)[k], 120)])),
    };
  }
  // höchstens 2 s warten: antwortet der Server nicht, gilt die Seite ohne Vorgaben
  const vorgaben = new Promise(fertig => {
    const ab = new AbortController();
    const uhr = setTimeout(() => { ab.abort(); fertig(null); }, 2000);
    fetch('/api/einstellungen', {signal: ab.signal, credentials: 'same-origin', cache: 'no-store'})
      .then(r => (r.ok ? r.json() : null))
      .then(x => { clearTimeout(uhr); fertig(pruefe(x)); }, () => { clearTimeout(uhr); fertig(null); });
  });
  window.anlageVorgabenWert = null;
  window.anlageVorgaben = vorgaben.then(w => {
    window.anlageVorgabenWert = w;
    if (w) {
      // für den nächsten Besuch: das Kopf-Skript setzt Hell/Dunkel und Farbe dann schon beim Laden
      try { localStorage.setItem('anlageVorgaben', JSON.stringify({modus: w.aussehen.modus, thema: w.aussehen.thema})); } catch {}
      bereit(() => { texteSetzen(w); document.dispatchEvent(new CustomEvent('anlage-vorgaben', {detail: w})); });
    }
    return w;
  });
  // Name der Seite, Überschrift und Einleitung je Bereich, Fußzeile (nur als Text)
  function texteSetzen(w) {
    const setze = (el, text) => { if (el && text) el.textContent = text; };
    if (w.aussehen.name) {
      document.title = w.aussehen.name;
      for (const el of document.querySelectorAll('.sbbrand .sbtx, .brand')) setze(el, w.aussehen.name);
    }
    for (const [b, e] of Object.entries(w.texte.bereiche)) {
      setze(document.querySelector('#v-' + b + ' h1'), e.titel);
      setze(document.querySelector('#v-' + b + ' .lead'), e.intro);
    }
    const f = document.getElementById('fusstext');
    if (f && w.texte.fuss) { f.textContent = w.texte.fuss; f.hidden = false; }
  }
  const eintrag = (b, id) => {
    const s = window.anlageVorgabenWert?.steuerung?.[b];
    return s && typeof id === 'string' && Object.prototype.hasOwnProperty.call(s, id) ? s[id] : null;
  };
  window.anlageSteuerung = Object.freeze({
    weg: (b, id) => !!eintrag(b, id)?.weg,
    hoch: (b, id) => !!eintrag(b, id)?.hoch,
    // Angeheftete zuerst, sonst bleibt die Reihenfolge (die Ränge rechnet die Seite vorher, objektiv)
    vorn: (b, liste, idVon) => {
      const vorne = [], rest = [];
      for (const x of liste) (eintrag(b, idVon(x))?.pin ? vorne : rest).push(x);
      return vorne.concat(rest);
    },
    // feste Marken, kein Text aus den Vorgaben
    marken: (b, id) => {
      const e = eintrag(b, id);
      return e ? (e.pin ? '<span class="st st-pin">Angeheftet</span>' : '') + (e.hoch ? '<span class="st st-hoch">Hervorgehoben</span>' : '') : '';
    },
  });
  // Ausgeblendetes fehlt schon in den Daten: Tagesgeld (angebote), Fonds (fonds), Festgeld (Einträge in festgeld/liste)
  const BEREICH_VON = {angebote: 'tagesgeld', fonds: 'fonds'};
  const weg = (b, id) => window.anlageSteuerung.weg(b, id);
  function ohneFestgeldWeg(daten) {
    if (!Array.isArray(daten?.angebote)) return daten;
    return {...daten, angebote: daten.angebote.filter(a => !(a && weg('festgeld', String(a.id))))};
  }
  async function gesteuert(name, id, daten) {
    if (!BEREICH_VON[name] && name !== 'festgeld') return daten;
    await window.anlageVorgaben;
    if (BEREICH_VON[name]) return weg(BEREICH_VON[name], id) ? null : daten;
    return id === 'liste' ? ohneFestgeldWeg(daten) : daten;
  }
  const fehler = (code, text) => Object.assign(new Error(text), {code});
  const nurLesen = () => Promise.reject(fehler('permission-denied', 'Auf dieser Seite kann nichts gespeichert werden.'));

  // eine Anfrage je Adresse; 404 heißt „gibt es nicht“ (null), andere Fehler werden gemeldet und beim nächsten Mal neu versucht.
  // In früher liegt, was vor der neuen Fassung galt: Kommt das Neue nicht an, zählt das noch
  const vorrat = new Map(), frueher = new Map();
  function hole(url) {
    if (!vorrat.has(url)) {
      const abruf = fetch(url, {credentials: 'same-origin'}).then(r => {
        if (r.status === 404) return null;
        if (!r.ok) throw fehler('unavailable', 'Die Daten antworten gerade nicht (' + r.status + ').');
        return r.json();
      }).catch(e => {
        // dieser Abruf kann selbst schon der frühere sein: Er hing noch, als die neue Fassung kam
        const alt = frueher.get(url);
        if (vorrat.get(url) === abruf) vorrat.delete(url);
        if (alt && alt !== abruf) return alt;
        throw e && e.code ? e : fehler('unavailable', 'Die Daten antworten gerade nicht.');
      });
      vorrat.set(url, abruf);
    }
    return vorrat.get(url);
  }
  const adresse = (...teile) => '/daten/' + teile.map(encodeURIComponent).join('/') + '.json';

  const meta = Object.freeze({fromCache: false});
  function dokument(id, roh) {
    const da = !!roh && typeof roh === 'object';
    return {id, exists: da, metadata: meta, data: () => (da ? structuredClone(roh) : undefined),
      get: feld => (da && roh[feld] !== undefined ? structuredClone(roh[feld]) : undefined)};
  }
  function liste(docs) {
    return {docs, empty: !docs.length, size: docs.length, metadata: meta, forEach: (fn, dies) => docs.forEach(fn, dies)};
  }
  // wie die Datenbank: Dokumente ohne das Sortierfeld fallen bei orderBy weg; gleiche Werte bleiben in der Reihenfolge der ids
  const typ = v => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : 3);
  function vergleiche(a, b) {
    const ta = typ(a), tb = typ(b);
    if (ta !== tb) return ta - tb;
    return ta === 3 ? 0 : a < b ? -1 : a > b ? 1 : 0;
  }

  // Lauscher je Adresse: liefert gleich einmal und später wieder, wenn dort etwas Neues steht; nie nach dem Abmelden
  const lauscher = new Map();
  function lauschen(url, lesen, ok, err) {
    let an = true;
    const liefern = () => lesen().then(x => { if (an) ok(x); }, e => { if (an && typeof err === 'function') err(e); });
    if (!lauscher.has(url)) lauscher.set(url, new Set());
    lauscher.get(url).add(liefern);
    liefern();
    return () => { an = false; lauscher.get(url).delete(liefern); };
  }

  /* Etwa alle zwei Stunden entstehen neue Daten (web/nacht.py). Eine offene Seite fragt alle 15 Minuten nach der Fassung
     (/version.json), nach einer Pause im Hintergrund gleich beim Zurückkommen. Ist sie neu, holt sie alles nach, worauf sie
     hört, und liefert nur, was sich geändert hat. Einzelne Dokumente (Kursverläufe) kommen beim nächsten Öffnen frisch.
     Was sich nicht laden ließ, fehlt danach im Vorrat und ist beim nächsten Nachsehen wieder dran. */
  const ABSTAND = 15 * 60e3;
  const holeFassung = () => fetch('/version.json', {credentials: 'same-origin', cache: 'no-cache'}).then(r => (r.ok ? r.json() : null))
    .then(x => { bereit(() => standZeigen(x?.daten)); return typeof x?.gebaut === 'string' ? x.gebaut : null; }).catch(() => null);
  // unten auf der Seite: wann die Daten zuletzt geholt wurden
  const ZEIT = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  function standZeigen(iso) {
    const t = Date.parse(iso || ''), el = document.getElementById('datenstand');
    if (el && t > 0) el.textContent = ` Zuletzt: ${ZEIT.format(t)} Uhr.`;
  }
  let geprueft = Date.now(), fassung = holeFassung();   // vor den Daten geholt: Kommt dazwischen etwas Neues, fällt es beim Nachsehen auf
  async function nachholen(url) {
    const alt = JSON.stringify(await vorrat.get(url)?.catch(() => undefined));
    try {
      const r = await fetch(url, {credentials: 'same-origin', cache: 'no-cache'});
      if (!r.ok && r.status !== 404) throw fehler('unavailable', String(r.status));
      const neu = r.ok ? await r.json() : null;
      vorrat.set(url, Promise.resolve(neu));
      if (JSON.stringify(neu) !== alt) for (const liefern of [...lauscher.get(url)]) liefern();
    } catch { vorrat.delete(url); }
  }
  async function nachsehen() {
    if (document.hidden || Date.now() - geprueft < ABSTAND) return;
    geprueft = Date.now();
    const neu = await holeFassung(), anders = neu !== null && neu !== await fassung;
    if (neu === null) return;
    const gehoert = [...lauscher].filter(([, l]) => l.size).map(([url]) => url);
    if (anders) {
      fassung = Promise.resolve(neu);
      for (const [url, x] of [...vorrat]) if (!gehoert.includes(url)) { frueher.set(url, x); vorrat.delete(url); }
    }
    await Promise.all(gehoert.filter(url => anders || !vorrat.has(url)).map(nachholen));
  }
  setInterval(nachsehen, 5 * 60e3);
  document.addEventListener('visibilitychange', nachsehen);

  function abfrage(name, ordnung = [], max = Infinity) {
    const lesen = async () => {
      if (!ID.test(name)) return liste([]);
      const b = await hole(adresse(name));
      let docs = Array.isArray(b?.docs) ? b.docs.filter(d => d && typeof d.id === 'string' && d.data && typeof d.data === 'object') : [];
      if (BEREICH_VON[name] || name === 'festgeld') {
        const neu = [];
        for (const d of docs) { const x = await gesteuert(name, d.id, d.data); if (x) neu.push({id: d.id, data: x}); }
        docs = neu;
      }
      for (const [feld] of ordnung) docs = docs.filter(d => d.data[feld] !== undefined);
      if (ordnung.length) {
        docs = docs.slice().sort((x, y) => {
          for (const [feld, richtung] of ordnung) {
            const c = vergleiche(x.data[feld], y.data[feld]);
            if (c) return richtung === 'desc' ? -c : c;
          }
          return 0;
        });
      }
      return liste(docs.slice(0, max).map(d => dokument(d.id, d.data)));
    };
    return {
      orderBy: (feld, richtung = 'asc') => abfrage(name, [...ordnung, [String(feld), richtung === 'desc' ? 'desc' : 'asc']], max),
      limit: n => abfrage(name, ordnung, Math.max(0, Math.floor(Number(n)) || 0)),
      get: lesen,
      onSnapshot: (ok, err) => lauschen(adresse(name), lesen, ok, err),
    };
  }

  function verweis(pfad) {
    const teile = String(pfad).split('/');
    const gueltig = teile.length === 2 && teile.every(t => ID.test(t));
    const [s, id] = gueltig ? teile : ['', teile[teile.length - 1] || ''];
    const lesen = async () => {
      const roh = gueltig ? await hole(adresse(s, id)) : null;
      return dokument(id, roh && typeof roh === 'object' ? await gesteuert(s, id, roh) : roh);
    };
    return {id, path: String(pfad), get: lesen, onSnapshot: (ok, err) => lauschen(adresse(...teile), lesen, ok, err), set: nurLesen, update: nurLesen, delete: nurLesen};
  }

  const db = Object.freeze({collection: name => abfrage(String(name)), doc: verweis});
  window.claude = Object.freeze({use: name => Promise.resolve(name === 'db' ? db : null)});
})();
