// Die beiden Einstellungs-Functions als Fabriken, damit Tests und der Testserver den Schlüssel-Abruf von
// Cloudflare Access ersetzen können. functions/api/… exportieren nur onRequest = macheOeffentlich() / macheAdmin().
// KV-Bindung EINSTELLUNGEN, Schlüssel 'einstellungen'. Antworten: JSON, nie zwischengespeichert.
import {pruefeZugang} from './zugang.js';
import {saeubere, LEER} from './schema.js';

const SCHLUESSEL = 'einstellungen';
const MAX_KOERPER = 64 * 1024;
const KOPF = {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
const antwort = (status, daten, mehr = {}) => new Response(JSON.stringify(daten), {status, headers: {...KOPF, ...mehr}});

// gespeicherter Wert, nur wenn er (noch) gültig ist; sonst LEER
async function lies(kv) {
  const roh = await kv.get(SCHLUESSEL, 'json');
  if (!roh) return LEER;
  const s = saeubere(roh);
  return s.ok ? s.wert : LEER;
}

export function macheOeffentlich() {
  return async ({env}) => {
    let wert = LEER;
    try { if (env?.EINSTELLUNGEN) wert = await lies(env.EINSTELLUNGEN); } catch { wert = LEER; }
    return antwort(200, wert);
  };
}

export function macheAdmin({holeJwks, jetzt} = {}) {
  return async ({request, env}) => {
    const z = await pruefeZugang(request, env, {...(holeJwks ? {holeJwks} : {}), jetzt: jetzt ? jetzt() : Date.now()});
    if (!z.ok) return antwort(z.status, {fehler: z.grund});
    const kv = env.EINSTELLUNGEN;
    if (!kv) return antwort(503, {fehler: 'Der Speicher (KV-Bindung EINSTELLUNGEN) ist nicht verbunden.'});

    if (request.method === 'GET' || request.method === 'HEAD') {
      try { return antwort(200, await lies(kv)); } catch { return antwort(503, {fehler: 'Der Speicher antwortet gerade nicht.'}); }
    }
    if (request.method !== 'PUT') return antwort(405, {fehler: 'Nur GET und PUT.'}, {Allow: 'GET, PUT'});

    // nur von der eigenen Seite aus (Schutz gegen Anfragen von fremden Seiten mit der Anmeldung des Besitzers)
    if (request.headers.get('Origin') !== new URL(request.url).origin) return antwort(403, {fehler: 'Speichern nur von der eigenen Seite aus.'});
    const laenge = Number(request.headers.get('Content-Length'));
    if (laenge > MAX_KOERPER) return antwort(413, {fehler: 'Zu groß (höchstens 64 KB).'});
    const koerper = await request.text();
    if (new TextEncoder().encode(koerper).length > MAX_KOERPER) return antwort(413, {fehler: 'Zu groß (höchstens 64 KB).'});
    let roh;
    try { roh = JSON.parse(koerper); } catch { return antwort(400, {fehler: ['Kein gültiges JSON.']}); }
    const s = saeubere(roh);
    if (!s.ok) return antwort(400, {fehler: s.fehler});

    let alt;
    try { alt = await lies(kv); } catch { return antwort(503, {fehler: 'Der Speicher antwortet gerade nicht.'}); }
    if (s.wert.v !== alt.v) return antwort(409, {fehler: 'geaendert', wert: alt});
    const neu = {...s.wert, v: alt.v + 1, geaendert: new Date(jetzt ? jetzt() : Date.now()).toISOString()};
    try { await kv.put(SCHLUESSEL, JSON.stringify(neu)); } catch { return antwort(503, {fehler: 'Speichern ist gerade nicht möglich.'}); }
    return antwort(200, {wert: neu});
  };
}
