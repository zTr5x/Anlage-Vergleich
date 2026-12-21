// lib/zugang.js: die Admin-Function prüft das Access-Token selbst (Signatur, Aussteller, Zielgruppe, Zeit, E-Mail).
import test from 'node:test';
import assert from 'node:assert/strict';
import {pruefeZugang} from '../../lib/zugang.js';
import {macheSchluessel, signiere, testToken, sek, TEST_ENV as ENV} from './jwt.mjs';

const k1 = await macheSchluessel('k1');
const fremd = await macheSchluessel('k1');  // anderer Schlüssel, gleiche kid
const JWKS = {keys: [k1.jwk]};
const jetzt = Date.UTC(2026, 11, 21, 10, 0, 0);
const anfrage = (token, wie = 'kopf') => new Request('https://seite.example/api/admin/einstellungen',
  {headers: !token ? {} : wie === 'kopf' ? {'Cf-Access-Jwt-Assertion': token} : {Cookie: 'a=b; CF_Authorization=' + token}});
const holer = (jwks = JWKS) => { const f = async team => { f.n++; f.team = team; return jwks; }; f.n = 0; return f; };
const pruefe = (token, {env = ENV, holeJwks = holer(), zeit = jetzt, wie} = {}) => pruefeZugang(anfrage(token, wie), env, {jetzt: zeit, holeJwks});
const token = (mehr = {}, kopf = {}) => signiere(k1.privat, {alg: 'RS256', kid: 'k1', typ: 'JWT', ...kopf},
  {iss: 'https://' + ENV.ACCESS_TEAM, aud: [ENV.ACCESS_AUD], email: 'Admin@Example.test ', iat: sek(jetzt), nbf: sek(jetzt), exp: sek(jetzt) + 3600, type: 'app', ...mehr});

test('gueltig', async () => {
  const h = holer();
  assert.deepEqual(await pruefe(await token(), {holeJwks: h}), {ok: true, email: 'admin@example.test'});
  assert.equal(h.team, 'test.cloudflareaccess.com');
});
test('gueltig_als_cookie', async () => {
  assert.equal((await pruefe(await token(), {wie: 'cookie'})).ok, true);
});
test('team_mit_https_und_schraegstrich', async () => {
  const h = holer();
  assert.equal((await pruefe(await token(), {env: {...ENV, ACCESS_TEAM: ' https://test.cloudflareaccess.com/ '}, holeJwks: h})).ok, true);
  assert.equal(h.team, 'test.cloudflareaccess.com');
});
const abgelehnt = (name, mach, status = 403, opts = {}) => test(name, async () => {
  const r = await pruefe(await mach(), opts);
  assert.equal(r.ok, false);
  assert.equal(r.status, status, JSON.stringify(r));
  assert.equal(typeof r.grund, 'string');
});
abgelehnt('falsche_aud', () => token({aud: ['andere-app']}));
abgelehnt('falscher_iss', () => token({iss: 'https://boese.cloudflareaccess.com'}));
abgelehnt('abgelaufen', () => token({exp: sek(jetzt) - 120}));
abgelehnt('nbf_zukunft', () => token({nbf: sek(jetzt) + 120}));
abgelehnt('ohne_exp', () => token({exp: undefined}));
abgelehnt('falsche_email', () => token({email: 'jemand@example.test'}));
abgelehnt('fremder_schluessel', () => signiere(fremd.privat, {alg: 'RS256', kid: 'k1'}, {iss: 'https://' + ENV.ACCESS_TEAM, aud: [ENV.ACCESS_AUD], email: 'admin@example.test', exp: sek(jetzt) + 3600}));
abgelehnt('alg_none', () => signiere(null, {alg: 'none', kid: 'k1'}, {iss: 'https://' + ENV.ACCESS_TEAM, aud: [ENV.ACCESS_AUD], email: 'admin@example.test', exp: sek(jetzt) + 3600}));
abgelehnt('alg_hs256', () => token({}, {alg: 'HS256'}));
abgelehnt('kaputt', async () => 'abc.def');
abgelehnt('kein_header', async () => '', 401);
for (const weg of ['OWNER_EMAIL', 'ACCESS_TEAM', 'ACCESS_AUD']) abgelehnt('env_fehlt_' + weg, () => token(), 503, {env: {...ENV, [weg]: ''}});
abgelehnt('team_kein_access', () => token(), 503, {env: {...ENV, ACCESS_TEAM: 'boese.example.com'}});
abgelehnt('schluessel_nicht_erreichbar', () => token(), 503, {holeJwks: async () => { throw new Error('offline'); }});

test('unbekannte_kid', async () => {
  const h = holer();
  assert.equal((await pruefe(await token(), {holeJwks: h})).ok, true);
  assert.equal(h.n, 1);
  // eine Minute später: unbekannte kid → die Schlüssel werden einmal neu geholt, dann abgelehnt
  const spaeter = jetzt + 60000;
  const t9 = await token({}, {kid: 'k9'});
  const r = await pruefe(t9, {holeJwks: h, zeit: spaeter});
  assert.equal(r.status, 403);
  assert.equal(h.n, 2);
  // gleich danach noch einmal: nicht schon wieder holen
  assert.equal((await pruefe(t9, {holeJwks: h, zeit: spaeter})).status, 403);
  assert.equal(h.n, 2);
  // der vorhandene Schlüssel gilt weiter; mehr als 10 Minuten nach dem letzten Holen wird neu geholt
  assert.equal((await pruefe(await token(), {holeJwks: h, zeit: jetzt + 10 * 60000})).ok, true);
  assert.equal(h.n, 2);
  assert.equal((await pruefe(await token(), {holeJwks: h, zeit: jetzt + 12 * 60000})).ok, true);
  assert.equal(h.n, 3);
});
test('neuer_schluessel_nach_wechsel', async () => {
  const k2 = await macheSchluessel('k2');
  let jwks = JWKS;
  const h = async () => { h.n++; return jwks; };
  h.n = 0;
  assert.equal((await pruefe(await token(), {holeJwks: h})).ok, true);
  jwks = {keys: [k1.jwk, k2.jwk]};
  const t2 = await testToken(k2, 'admin@example.test', jetzt + 60000);
  assert.equal((await pruefe(t2, {holeJwks: h, zeit: jetzt + 60000})).ok, true);
  assert.equal(h.n, 2);
});
