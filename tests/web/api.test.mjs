// lib/api.js mit den beiden Functions: /api/einstellungen (lesen) und /api/admin/einstellungen (lesen, speichern).
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {macheOeffentlich, macheAdmin} from '../../lib/api.js';
import {LEER} from '../../lib/schema.js';
import {onRequest as oeffentlichFn} from '../../functions/api/einstellungen.js';
import {onRequest as adminFn} from '../../functions/api/admin/einstellungen.js';
import {macheSchluessel, testToken, TEST_ENV} from './jwt.mjs';

const k1 = await macheSchluessel('k1');
const holeJwks = async () => ({keys: [k1.jwk]});
const oeffentlich = macheOeffentlich(), admin = macheAdmin({holeJwks});
const URL0 = 'https://seite.example/api/admin/einstellungen';
const speicher = start => {
  let roh = start === undefined ? null : JSON.stringify(start);
  return {get: async (k, typ) => (k !== 'einstellungen' || roh === null ? null : typ === 'json' ? JSON.parse(roh) : roh),
    put: async (k, v) => { assert.equal(k, 'einstellungen'); roh = v; }, roh: () => (roh === null ? null : JSON.parse(roh))};
};
const umgebung = kv => ({...TEST_ENV, ...(kv ? {EINSTELLUNGEN: kv} : {})});
const ctx = (request, env) => ({request, env, params: {}, data: {}, waitUntil() {}, next: async () => new Response('next')});
const put = async (body, {token = true, origin = 'https://seite.example', email = 'admin@example.test'} = {}) => new Request(URL0, {
  method: 'PUT', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: {'Content-Type': 'application/json', ...(origin ? {Origin: origin} : {}), ...(token ? {'Cf-Access-Jwt-Assertion': await testToken(k1, email)} : {})}});
const lies = async r => ({status: r.status, body: await r.json(), cache: r.headers.get('cache-control'), typ: r.headers.get('content-type'), nosniff: r.headers.get('x-content-type-options')});
const gueltig = (mehr = {}) => ({...structuredClone(LEER), meldung: {an: true, titel: 'Neu', text: 'Zinsen steigen', link: '#tagesgeld', bis: ''}, ...mehr});

test('get_ohne_kv', async () => {
  const r = await lies(await oeffentlich(ctx(new Request('https://seite.example/api/einstellungen'), {})));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, LEER);
  assert.equal(r.cache, 'no-store');
  assert.equal(r.nosniff, 'nosniff');
  assert.match(r.typ, /^application\/json/);
});
test('get_mit_kv', async () => {
  const wert = {...gueltig(), v: 3, geaendert: '2026-12-21T10:00:00.000Z'};
  const r = await lies(await oeffentlich(ctx(new Request('https://seite.example/api/einstellungen'), umgebung(speicher(wert)))));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, wert);
});
test('get_kv_kaputt_gibt_leer', async () => {
  const r = await lies(await oeffentlich(ctx(new Request('https://seite.example/api/einstellungen'), umgebung(speicher({meldung: {titel: 5}})))));
  assert.deepEqual(r.body, LEER);
});
test('get_kv_fehler_gibt_leer', async () => {
  const kv = {get: async () => { throw new Error('KV weg'); }};
  const r = await lies(await oeffentlich(ctx(new Request('https://seite.example/api/einstellungen'), umgebung(kv))));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, LEER);
});
test('put_ohne_token', async () => {
  const kv = speicher();
  const r = await lies(await admin(ctx(await put(gueltig(), {token: false}), umgebung(kv))));
  assert.equal(r.status, 401);
  assert.equal(typeof r.body.fehler, 'string');
  assert.equal(kv.roh(), null);
});
test('put_falsche_email', async () => {
  const kv = speicher();
  const r = await lies(await admin(ctx(await put(gueltig(), {email: 'gast@example.test'}), umgebung(kv))));
  assert.equal(r.status, 403);
  assert.equal(kv.roh(), null);
});
test('put_fremde_origin', async () => {
  for (const origin of ['https://boese.example', null]) {
    const kv = speicher();
    const r = await lies(await admin(ctx(await put(gueltig(), {origin}), umgebung(kv))));
    assert.equal(r.status, 403, String(origin));
    assert.equal(kv.roh(), null);
  }
});
test('put_gueltig', async () => {
  const kv = speicher();
  const r = await lies(await admin(ctx(await put(gueltig()), umgebung(kv))));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.wert.v, 1);
  assert.equal(r.body.wert.meldung.titel, 'Neu');
  assert.ok(!Number.isNaN(Date.parse(r.body.wert.geaendert)));
  assert.deepEqual(kv.roh(), r.body.wert);
  assert.equal(r.cache, 'no-store');
  // und gleich weiter mit der neuen Version
  const r2 = await lies(await admin(ctx(await put({...r.body.wert, aussehen: {name: 'Zinsblick', modus: 'hell', thema: 'gruen'}}), umgebung(kv))));
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.equal(kv.roh().v, 2);
  assert.equal(kv.roh().aussehen.name, 'Zinsblick');
});
test('put_veraltet', async () => {
  const alt = {...gueltig(), v: 3, geaendert: '2026-12-21T10:00:00.000Z'};
  const kv = speicher(alt);
  const r = await lies(await admin(ctx(await put({...gueltig(), v: 2}), umgebung(kv))));
  assert.equal(r.status, 409);
  assert.equal(r.body.fehler, 'geaendert');
  assert.deepEqual(r.body.wert, alt);
  assert.deepEqual(kv.roh(), alt);
});
test('put_zu_gross', async () => {
  const kv = speicher();
  const r = await admin(ctx(await put(JSON.stringify(gueltig()) + ' '.repeat(65 * 1024)), umgebung(kv)));
  assert.equal(r.status, 413);
  assert.equal(kv.roh(), null);
});
test('put_ungueltig', async () => {
  const kv = speicher();
  const x = gueltig();
  x.meldung.titel = 'x'.repeat(121);
  x.extra = true;
  const r = await lies(await admin(ctx(await put(x), umgebung(kv))));
  assert.equal(r.status, 400);
  assert.ok(Array.isArray(r.body.fehler) && r.body.fehler.length === 2, JSON.stringify(r.body));
  assert.equal(kv.roh(), null);
  const r2 = await lies(await admin(ctx(await put('{kaputt'), umgebung(kv))));
  assert.equal(r2.status, 400);
  assert.ok(Array.isArray(r2.body.fehler));
});
test('admin_get', async () => {
  const wert = {...gueltig(), v: 7, geaendert: '2026-12-21T10:00:00.000Z'};
  const req = new Request(URL0, {headers: {'Cf-Access-Jwt-Assertion': await testToken(k1, 'admin@example.test')}});
  const r = await lies(await admin(ctx(req, umgebung(speicher(wert)))));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, wert);
  const ohne = await lies(await admin(ctx(new Request(URL0), umgebung(speicher(wert)))));
  assert.equal(ohne.status, 401);
});
test('admin_ohne_env', async () => {
  const kv = speicher();
  const r = await lies(await admin(ctx(await put(gueltig()), {EINSTELLUNGEN: kv, ACCESS_TEAM: TEST_ENV.ACCESS_TEAM, ACCESS_AUD: TEST_ENV.ACCESS_AUD})));
  assert.equal(r.status, 503);
  assert.equal(kv.roh(), null);
});
test('admin_ohne_kv', async () => {
  const r = await lies(await admin(ctx(await put(gueltig()), umgebung(null))));
  assert.equal(r.status, 503);
});
test('admin_andere_methode', async () => {
  const req = new Request(URL0, {method: 'DELETE', headers: {'Cf-Access-Jwt-Assertion': await testToken(k1, 'admin@example.test'), Origin: 'https://seite.example'}});
  assert.equal((await admin(ctx(req, umgebung(speicher())))).status, 405);
});
test('functions_exportieren_onRequest', async () => {
  assert.equal(typeof oeffentlichFn, 'function');
  assert.equal(typeof adminFn, 'function');
  // die echte Admin-Function ohne Einrichtung: 503, nichts wird gespeichert
  const r = await adminFn(ctx(await put(gueltig()), {}));
  assert.equal(r.status, 503);
});

// Testserver (für die Browser-Tests): Token-Ausgabe, Speicher im Arbeitsspeicher, Verzögerung, echte Handler
const freierPort = () => new Promise(ok => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
test('testserver', async () => {
  const pub = fs.mkdtempSync(path.join(os.tmpdir(), 'api-test-'));
  fs.writeFileSync(path.join(pub, 'index.html'), '<!DOCTYPE html><title>x</title>');
  const port = await freierPort(), basis = 'http://127.0.0.1:' + port;
  const srv = spawn(process.execPath, [new URL('./server.mjs', import.meta.url).pathname, '--public', pub, '--port', String(port)], {stdio: ['ignore', 'pipe', 'inherit']});
  try {
    await new Promise((ok, nein) => { srv.stdout.on('data', d => String(d).includes('bereit') && ok()); srv.once('exit', nein); });
    assert.deepEqual(await (await fetch(basis + '/api/einstellungen')).json(), LEER);
    const token = await (await fetch(basis + '/__test/token?email=admin@example.test')).text();
    const r = await fetch(basis + '/api/admin/einstellungen', {method: 'PUT', body: JSON.stringify(gueltig()),
      headers: {'Content-Type': 'application/json', Origin: basis, 'Cf-Access-Jwt-Assertion': token}});
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await (await fetch(basis + '/api/einstellungen')).json()).meldung.titel, 'Neu');
    assert.equal((await (await fetch(basis + '/__test/kv')).json()).v, 1);
    const roh = {...gueltig(), v: 9, geaendert: '2026-12-21T10:00:00.000Z'};
    assert.equal((await fetch(basis + '/__test/kv', {method: 'PUT', body: JSON.stringify(roh)})).status, 204);
    assert.equal((await (await fetch(basis + '/api/einstellungen')).json()).v, 9);
    assert.equal((await fetch(basis + '/__test/verzoegerung?ms=400')).status, 204);
    const t0 = Date.now();
    await (await fetch(basis + '/api/einstellungen')).json();
    assert.ok(Date.now() - t0 >= 380, 'Verzögerung wirkt nicht');
    const fremd = await fetch(basis + '/api/admin/einstellungen', {headers: {'Cf-Access-Jwt-Assertion': await (await fetch(basis + '/__test/token?email=gast@example.test')).text()}});
    assert.equal(fremd.status, 403);
  } finally {
    srv.kill();
    fs.rmSync(pub, {recursive: true, force: true});
  }
});
