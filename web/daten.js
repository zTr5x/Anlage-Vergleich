/* Öffentliche Seite: Stand-in für window.claude. Die Seitenskripte lesen ihre Daten sonst aus der Claude-Datenbank,
   hier kommen sie aus den Dateien unter /daten/ (gebaut von web/bauen.py, jede Nacht neu):
     /daten/<sammlung>.json       {"docs": [{"id", "data"}]}   für db.collection(name)
     /daten/<sammlung>/<id>.json  die Daten eines Dokuments    für db.doc('sammlung/id')
   Nur lesen: set, update und delete werden mit code 'permission-denied' abgelehnt. Die Seite speichert Eigenes
   (Einstellungen, Meine Anlagen) dann wie für Besucher ohne Konto im Browser.
   Wird nur in die öffentliche Seite eingebaut und tut nichts, wenn es window.claude schon gibt (im Artifact). */
(() => {
  'use strict';
  if (window.claude) return;
  const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$/;
  const fehler = (code, text) => Object.assign(new Error(text), {code});
  const nurLesen = () => Promise.reject(fehler('permission-denied', 'Auf dieser Seite kann nichts gespeichert werden.'));

  // eine Anfrage je Adresse; 404 heißt „gibt es nicht“ (null), andere Fehler werden gemeldet und beim nächsten Mal neu versucht
  const vorrat = new Map();
  function hole(url) {
    if (!vorrat.has(url)) {
      vorrat.set(url, fetch(url, {credentials: 'same-origin'}).then(r => {
        if (r.status === 404) return null;
        if (!r.ok) throw fehler('unavailable', 'Die Daten antworten gerade nicht (' + r.status + ').');
        return r.json();
      }).catch(e => {
        vorrat.delete(url);
        throw e && e.code ? e : fehler('unavailable', 'Die Daten antworten gerade nicht.');
      }));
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

  // Lauscher: liefert einmal (die Dateien ändern sich erst mit dem nächsten Bau), nie nach dem Abmelden
  function lauschen(lesen, ok, err) {
    let an = true;
    lesen().then(x => { if (an) ok(x); }, e => { if (an && typeof err === 'function') err(e); });
    return () => { an = false; };
  }

  function abfrage(name, ordnung = [], max = Infinity) {
    const lesen = async () => {
      if (!ID.test(name)) return liste([]);
      const b = await hole(adresse(name));
      let docs = Array.isArray(b?.docs) ? b.docs.filter(d => d && typeof d.id === 'string' && d.data && typeof d.data === 'object') : [];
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
      onSnapshot: (ok, err) => lauschen(lesen, ok, err),
    };
  }

  function verweis(pfad) {
    const teile = String(pfad).split('/');
    const gueltig = teile.length === 2 && teile.every(t => ID.test(t));
    const [s, id] = gueltig ? teile : ['', teile[teile.length - 1] || ''];
    const lesen = async () => dokument(id, gueltig ? await hole(adresse(s, id)) : null);
    return {id, path: String(pfad), get: lesen, onSnapshot: (ok, err) => lauschen(lesen, ok, err), set: nurLesen, update: nurLesen, delete: nurLesen};
  }

  const db = Object.freeze({collection: name => abfrage(String(name)), doc: verweis});
  window.claude = Object.freeze({use: name => Promise.resolve(name === 'db' ? db : null)});
})();
