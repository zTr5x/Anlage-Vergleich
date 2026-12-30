/* Claude-Version: Die Sammlungen aus dem Datenlauf (Fonds, Kurse, Anleihen, Gold, Krypto, Festgeld …) liegen als Dateien neben der
   Seite im Ordner daten/ und nicht in der Datenbank. web/claude_daten.py baut sie aus dem Datenstand der öffentlichen
   Website; eine Aktualisierung ist damit ein Schritt statt Tausender Schreibvorgänge.
     daten/<sammlung>.json          {"docs": [{"id", "data"}]}   alles in einer Datei
     daten/<sammlung>-<fach>.json   dasselbe, aufgeteilt: je Dokument eine Datei oder nach dem Fach der Kennung
     daten/stand.json               {"daten": Zeit}          wann die Daten geholt wurden, steht oben auf der Seite
   window.anlageDb() liefert den Bereichen einen Zugriff wie die Datenbank. Was nicht in TEILE steht (Tagesgeld,
   Nachrichten, Einstellungen), kommt weiter aus der Datenbank. In die öffentliche Seite wird das hier nicht eingebaut. */
(() => {
  'use strict';
  // 0: eine Datei, "id": eine Datei je Dokument, Zahl: so viele Fächer. web/claude_daten.py liest diese Zeile mit
  const TEILE = {"aktienanleihen": 0, "bauspar": 0, "darlehen": 0, "edelmetalle": 0, "emkurse": 0, "festgeld": 0, "fonds": 0, "krypto": 0, "krkurse": "id", "maerkte": "id", "kurse": 40, "fondsinfo": 20, "vorsorge": 0, "versicherung": 0, "inflation": 0};
  const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$/;
  const inDatei = s => Object.prototype.hasOwnProperty.call(TEILE, s);
  function fach(s, id) {
    const n = TEILE[s];
    if (n === 0) return s;
    if (n === 'id') return s + '-' + id;
    let h = 0;
    for (const z of id) h = (h * 31 + z.charCodeAt(0)) % 65521;
    return s + '-' + String(h % n).padStart(2, '0');
  }

  // je Datei eine Anfrage: Kennung → Daten, null wenn es die Datei nicht gibt; nach einem Fehler wird neu geladen
  const vorrat = new Map();
  function hole(datei) {
    if (!vorrat.has(datei)) {
      vorrat.set(datei, fetch('daten/' + datei + '.json').then(r => {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('Die Daten antworten gerade nicht (' + r.status + ').');
        return r.json();
      }).then(b => {
        if (!b) vorrat.delete(datei);
        return b && new Map(b.docs.map(d => [d.id, d.data]));
      }).catch(e => { vorrat.delete(datei); throw e; }));
    }
    return vorrat.get(datei);
  }

  const meta = Object.freeze({fromCache: false});
  const schnappschuss = (id, roh) => ({id, exists: roh !== undefined, metadata: meta, data: () => structuredClone(roh)});
  // liefert einmal, nie nach dem Abmelden: Neue Daten kommen mit der nächsten Fassung der Seite
  const einmal = get => (ok, err) => {
    let an = true;
    get().then(x => { if (an) ok(x); }, e => { if (an && err) err(e); });
    return () => { an = false; };
  };
  function sammlung(name) {
    const get = async () => {
      const m = await hole(name);
      if (!m) throw new Error('daten/' + name + '.json fehlt.');
      const docs = [...m].map(([id, roh]) => schnappschuss(id, roh));
      return {docs, empty: !docs.length, size: docs.length, metadata: meta};
    };
    return {get, onSnapshot: einmal(get)};
  }
  function dokument(s, id) {
    const get = async () => schnappschuss(id, ID.test(id) ? (await hole(fach(s, id)))?.get(id) : undefined);
    return {id, get, onSnapshot: einmal(get)};
  }

  // die echte Datenbank erst fragen, wenn etwas daraus gebraucht wird; ruf baut dort dieselbe Abfrage noch einmal
  let echt = null;
  function datenbank() {
    if (!echt) {
      echt = window.claude.use('db').then(d => { if (!d) throw new Error('Die Datenbank ist gerade nicht erreichbar.'); return d; });
      echt.catch(() => { echt = null; });
    }
    return echt;
  }
  const spaeter = ruf => ({
    orderBy: (...a) => spaeter(d => ruf(d).orderBy(...a)),
    limit: n => spaeter(d => ruf(d).limit(n)),
    get: () => datenbank().then(d => ruf(d).get()),
    set: x => datenbank().then(d => ruf(d).set(x)),
    onSnapshot: (ok, err) => {
      let an = true, ab = null;
      datenbank().then(d => { if (an) ab = ruf(d).onSnapshot(ok, err); }, e => { if (an && err) err(e); });
      return () => { an = false; if (ab) ab(); };
    },
  });

  const db = Object.freeze({
    collection: name => (inDatei(name) ? sammlung(name) : spaeter(d => d.collection(name))),
    doc: pfad => { const [s, ...rest] = pfad.split('/'); return inDatei(s) ? dokument(s, rest.join('/')) : spaeter(d => d.doc(pfad)); },
  });
  window.anlageDb = () => db;
  fetch('daten/stand.json').then(r => (r.ok ? r.json() : null)).then(x => window.anlageStand(x?.daten)).catch(() => {});
})();
