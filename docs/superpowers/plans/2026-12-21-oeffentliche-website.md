# Öffentliche Website (Variante a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Anlage-Vergleich runs without a Claude account on its own address (Cloudflare Pages), behind Cloudflare Access (e-mail code, invite list), with nightly data from GitHub Actions and an owner-only admin at `/admin`.

**Architecture:** One codebase, two targets. The artifact files stay as they are; `web/bauen.py` turns them plus a data store (`stand/<sammlung>/<id>.json`) into `public/` and inserts `web/daten.js`, a read-only stand-in for `window.claude.use('db')` that reads `/daten/…` JSON. Admin settings live in Cloudflare KV behind two Pages Functions; the admin Function verifies the Access token itself. A GitHub Actions workflow on `main` runs the existing update scripts, applies their ops to the store with `web/anwenden.py`, builds, and force-pushes a one-commit orphan branch `seite` that Cloudflare Pages deploys.

**Tech Stack:** Plain HTML/CSS/JS (no framework, no build tool), Python 3 stdlib, Node 22 (`node:test`, Web Crypto), Playwright/Chromium, Cloudflare Pages Functions + KV + Access, GitHub Actions.

**Spec:** `/home/user/tagesgeld/docs/2026-12-20-oeffentliche-website-design.md`

## Global Constraints

- The artifact must behave exactly as before. Web-only behaviour hangs on `:root[data-ort=web]` (CSS) or on `window.anlageSteuerung` / `window.anlageVorgabenWert` (JS), which only `web/daten.js` defines; `daten.js` is inserted by the build only and returns at once if `window.claude` exists. The p1 suite stays green after every task that touches page files.
- No request to another host while any page loads: `_headers` sets `Content-Security-Policy: default-src 'self'` (inline scripts allowed by sha256 hash only, computed at build).
- The owner's e-mail, the Access team domain and the AUD tag exist only as Cloudflare variables `OWNER_EMAIL`, `ACCESS_TEAM`, `ACCESS_AUD`; KV binding `EINSTELLUNGEN`, key `einstellungen`. Never in the repo, never in a commit.
- Text from settings is written with `textContent` only. Links: `https://…` or `#<bereich>`.
- Bereiche (exact): `start, meine, tagesgeld, festgeld, bauspar, fonds, aktien, anleihen, aa, edelmetalle, darlehen`. Steuerung only for `tagesgeld, festgeld, fonds`. Themes `blau, gruen, orange, tuerkis, violett, pink`; Modi `auto, hell, dunkel`.
- Limits: `meldung.titel` ≤ 120, `meldung.text` ≤ 300, links ≤ 300, `texte.bereiche.*.titel` ≤ 80, `.intro` ≤ 300, `texte.fuss` ≤ 300, `aussehen.name` ≤ 40, impressum fields ≤ 120 (`telefon` ≤ 40), ≤ 500 steered ids per Bereich, request body ≤ 64 KiB.
- Hidden on the web: the Konto section of the settings dialog, `#pruefbox` and `#pruefen`, the start-page Markt-News (`section.snews`), the fonds Markt-News (`section[aria-labelledby=mnh]`). `marktnews` is never built into `/daten`.
- Badges „Angeheftet“ and „Hervorgehoben“. Pinning only reorders the list: hero/best offer and rank numbers stay objective.
- Python: stdlib only, run with `python3 -I`. Functions: Web APIs only, no npm packages.
- Nightly: cron `23 2 * * *` (UTC), job timeout 100 min, per-command timeout 15 min (fonds `holen` 25 min).
- Data age limits in days: `meta/status.stand` 4, `festgeld/liste.stand` 4, `darlehen/liste.stand` 4, `aktienanleihen/liste.stand` 6, `edelmetalle/liste.stand` 6, `maerkte/movers.stand` 6, `maerkte/anleihen.stand` 6, newest `fonds/*.aktualisiert` 6, `meta/bauspar.geprueft` 10. Last success of a part older than 48 h (bauspar 8 days) → alarm.
- `log` and `news` keep their newest 300 documents.
- Commits: `git -c commit.gpgsign=false commit`, author `Claude <noreply@anthropic.com>`, trailer lines from the session's attribution reminder. Work on branch `oeffentlich`.
- UI copy in German, du-Form, short.

## Review Focus

1. Settings with HTML, `javascript:` links or oversized text → stored only if valid, always shown as plain text. Tests in Task 4 (`schema`) and Task 5 (`meldung_html_als_text`).
2. Access set up wrongly (no token, token of the site app, missing variables) → admin API answers 401/403/503 and never writes. Tests in Task 4.
3. `/api/einstellungen` slow or down → the page still shows data within 4 s with built-in defaults. Test in Task 5 (`api_langsam`).
4. A source blocks GitHub's runners or a script breaks → the other parts still update, old data stays, the report names it, the run fails (e-mail) after 48 h or when data passes its age limit. Tests in Task 8.
5. Returning visitor: own settings beat admin defaults; an offer the admin hides after it was saved in „Meine Anlagen“ still renders there without errors. Tests in Task 5.

## Test setup (used by every task)

- Fixture store `tests/web/fixture/stand/` (made in Task 1 from `scratchpad/live-export-neu`).
- Python: `python3 -I -m unittest discover -s tests/web -p 'test_*.py'`.
- Node units: `node --test tests/web/*.test.mjs`.
- Browser: `node tests/web/seite.pw.js`, `node tests/web/admin.pw.js` — each builds the fixture into a temp dir, starts `tests/web/server.mjs` on a free port, prints `OK <check>` / `FAIL <check>: <detail>`, exits 1 on any FAIL, page error, CSP violation or request to a host other than 127.0.0.1.
- Artifact: the p1 procedure (`node tests/p1/sync.js`, temporary `python3 -m http.server 8777` started inside the test command, all `tests/p1/*.test.js`).

---

### Task 1: Data store and op applier

**Files:**
- Create: `web/anwenden.py`
- Create: `tests/web/test_anwenden.py`
- Create: `tests/web/fixture/stand/**` (generated)
- Modify: `.gitignore` (whitelist `web/`, `lib/`, `functions/`, `.github/`, `package.json`, `package-lock.json`)

**Interfaces:**
- Produces: `wende_an(stand: Path, eintraege: list[dict]) -> int`; `importiere(stand: Path, datei: Path, sammlung: str) -> int`; `kuerze(stand: Path, sammlung: str, behalte: int) -> int`; `class Fehler(Exception)`. CLI: `anwenden.py dateien --stand S PLAN.json`, `anwenden.py import --stand S --sammlung X DATEI`, `anwenden.py kuerzen --stand S --sammlung X --behalte N`.
- Store format: `stand/<sammlung>/<id>.json` holds the document data only (the scripts' `load_docs` reads such folders with version `None`).

- [ ] **Step 1: Write the failing tests** in `tests/web/test_anwenden.py` (import `web/anwenden.py` via `sys.path` from `Path(__file__).parents[2] / 'web'`):
  - `test_set_schreibt_dokument`: entry `{op: set, collection: angebote, doc_id: x, file_path: f}` → `stand/angebote/x.json` equals the file's JSON.
  - `test_update_ersetzt_obere_felder`: existing `{"a":1,"b":{"x":1}}` + update `{"b":{"y":2}}` → `{"a":1,"b":{"y":2}}`.
  - `test_merge_tief`: existing `{"a":1,"b":{"x":1}}` + merge `{"b":{"y":2}}` → `{"a":1,"b":{"x":1,"y":2}}`; merge on a missing doc creates it.
  - `test_ungueltige_id`: doc ids `../x`, `a/b`, `.git`, `` and collection `x/y` raise `Fehler`; nothing written.
  - `test_unbekannte_op`: op `delete` raises `Fehler`.
  - `test_import_jsonl`: line `{"notice":"…","id":"x","data":{"k":1},"version":"v1"}` → `stand/c/x.json == {"k":1}`.
  - `test_kuerzen_behaelt_neueste`: five docs with `datum` 2026-12-01…05, `behalte=3` → 03, 04, 05 remain.
  - `test_skripte_lesen_stand`: `update_tvn.load_docs(stand/'angebote')` returns `{id: (data, None)}` for an imported store.
- [ ] **Step 2: Run** `python3 -I -m unittest tests/web/test_anwenden.py` (from repo root, with `-s`-style path setup in the test). Expected: FAIL, `No module named 'anwenden'`.
- [ ] **Step 3: Implement `web/anwenden.py`.** Ids match `^[A-Za-z0-9][A-Za-z0-9._-]{0,149}$`; ops `set` (replace), `update` (top-level assign, missing doc → `{}`), `merge` (recursive dict merge, creates). Atomic writes (temp file + `os.replace`), `json.dump(ensure_ascii=False, separators=(',',':'), sort_keys=True)`. Refuse documents over 5 MB. `kuerze` sorts by `(data.datum or '', id)`.
- [ ] **Step 4: Run the tests.** Expected: 8 passed.
- [ ] **Step 5: Make the fixture** with a throwaway script in `scratchpad/exs/` that imports from `scratchpad/live-export-neu` and trims: `angebote` 12 docs (incl. ≥ 2 with `aktion`, ≥ 1 Filialbank), `meta` both, `news` 6, `log` 4, `fonds` 6 (+ their `fondsinfo`, `kurse`), `festgeld/liste` with 20 `angebote` (all `orte`), `darlehen/liste` whole, `aktienanleihen/liste` 20 `items`, `bauspar` 6, `maerkte/movers` whole, `maerkte/anleihen` 25 `bund` + 25 `firmen`, `edelmetalle/liste` whole, `emkurse` 3, and one `marktnews` doc (to prove it is never built). Add `tests/web/fixture/stand/bericht.json` with one `hinweise.tagesgeld` entry.
- [ ] **Step 6: Commit** `web/anwenden.py`, tests, fixture, `.gitignore`: „Datenstand für die öffentliche Seite: Ops anwenden, Export einlesen, kürzen“.

### Task 2: Build of the public site

**Files:**
- Create: `web/bauen.py`, `web/_headers`, `web/robots.txt`
- Modify: `index.html` (markers only)
- Create: `tests/web/test_bauen.py`

**Interfaces:**
- Consumes: store format from Task 1.
- Produces: `baue(stand: Path, aus: Path, quelle: Path = REPO) -> dict`, `class BauFehler(Exception)`; CLI `bauen.py --stand S --aus DIR`. Output layout: `DIR/index.html` (+ page scripts, `logos/`, `karte/`), `DIR/daten/<sammlung>.json` = `{"docs":[{"id","data"}]}` sorted by id (not for `kurse`, `fondsinfo`, `emkurse`), `DIR/daten/<sammlung>/<id>.json` = data for every doc, `DIR/admin/bericht.json` (copy of `stand/bericht.json` if present), `DIR/version.json` `{"gebaut": ISO}`, `DIR/_headers`, `DIR/robots.txt`, plus every file under `web/` listed in `WEB` (later tasks add entries).
- Constants: `SEITE = ["index.html","aa.js","aktien.js","anleihen.js","bauspar.js","darlehen.js","edelmetall.js","festgeld.js","fonds.js","meine.js","rahmen.js","start.js","steuer.js"]`, dirs `logos`, `karte`; `SAMMLUNGEN = ("angebote","meta","news","log","fonds","fondsinfo","kurse","aktienanleihen","bauspar","maerkte","edelmetalle","emkurse","festgeld","darlehen")`.

- [ ] **Step 1: Write the failing tests** (build `tests/web/fixture/stand` into a temp dir in `setUpClass`):
  - `test_seitendateien`: every `SEITE` file, `logos/`, `karte/welt.json` exist; no `update_tvn.py`, `tests/`, `docs/`.
  - `test_manifest_deckt_skripte`: every `<script src="X">` in the source `index.html` is in `SEITE`.
  - `test_index_umgebaut`: built `index.html` contains `<html lang="de" data-ort="web">`, `<script src="/daten.js"></script>` inside `<head>`, `/schrift/inter.css`; contains neither `fonts.googleapis` nor `fonts.gstatic`.
  - `test_fehlende_marke`: a source copy without `<!--web:kopf-->` → `BauFehler`.
  - `test_daten`: `daten/angebote.json` has as many docs as `stand/angebote/`; `daten/kurse.json` absent, `daten/kurse/<isin>.json` present; nothing named `marktnews` under `daten/`.
  - `test_csp`: for every inline `<script>` of the built `index.html`, its `'sha256-…'` (base64 of SHA-256 of the exact body) appears in `_headers`; the `script-src` has no `'unsafe-inline'`.
  - `test_ziel_geschuetzt`: `aus` equal to the repo root, or containing `.git`, → `BauFehler`.
- [ ] **Step 2: Run** `python3 -I -m unittest tests/web/test_bauen.py`. Expected: FAIL (module missing).
- [ ] **Step 3: Add markers to `index.html`:** `<!--web:kopf-->` on its own line right after the viewport `<meta>`; `<!--web:schrift-->` before and `<!--/web:schrift-->` after the three Google Fonts `<link>` lines. Nothing else changes.
- [ ] **Step 4: Implement `web/bauen.py`** (wipe `aus`, copy, transform with exact-match replacements that raise `BauFehler` when a marker or `<html lang="de">` is missing, write data, hash inline scripts with regex `<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>` DOTALL, fill `{SKRIPT_HASHES}` in `web/_headers`). `web/_headers`:
  ```
  /*
    Content-Security-Policy: default-src 'self'; script-src 'self' {SKRIPT_HASHES}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
    X-Content-Type-Options: nosniff
    Referrer-Policy: same-origin
    Permissions-Policy: camera=(), microphone=(), geolocation=()
    X-Robots-Tag: noindex, nofollow
  /admin/*
    Cache-Control: no-store
  ```
  `web/robots.txt`: `User-agent: *` / `Disallow: /`.
- [ ] **Step 5: Run the tests.** Expected: 7 passed. Then run the p1 suite. Expected: all files `alle OK` (markers are comments).
- [ ] **Step 6: Commit** „Bau der öffentlichen Seite: Dateien, Daten, Sicherheitsregeln“.

### Task 3: Read-only data stand-in and web-only page parts

**Files:**
- Create: `web/daten.js`, `tests/web/server.mjs`, `tests/web/hilfe.js`, `tests/web/seite.pw.js`, `tests/p1/web.test.js`
- Modify: `index.html` (classes, CSS, footer), `rahmen.js` (`kontoZeigen`/`konto` on the web), `web/bauen.py` (`WEB` += `daten.js`)

**Interfaces:**
- Consumes: `/daten/<sammlung>.json` and `/daten/<sammlung>/<id>.json` from Task 2.
- Produces: `window.claude = {use(name) → Promise<db|null>}` (only `'db'` gives a value); `db.collection(name)` → query with `orderBy(feld, richtung = 'asc')`, `limit(n)`, `onSnapshot(ok, err) → unsubscribe`, `get() → Promise<Snap>`; `db.doc('sammlung/id')` → ref with `get()`, `onSnapshot(ok, err) → unsubscribe`, `set/update/delete` → rejected `Error` with `code = 'permission-denied'`. Snap: `{docs, empty, size, metadata: {fromCache: false}, forEach}`; doc snapshot `{id, exists, data()}` (fresh `structuredClone` per delivery). Collection 404 → empty snap; doc 404 → `exists: false`; other failures → `err`.
- Produces: `tests/web/server.mjs --public DIR --port N` (static files with the rules from `DIR/_headers`; Task 4 adds the API); `tests/web/hilfe.js` exports `bauen()`, `starten()`, `oeffnen(opts)`, `pruefe(name, fn)`, `ende()`.

- [ ] **Step 1: Write the failing browser test** `tests/web/seite.pw.js` with checks:
  - `abschnitte_laden`: for each of `start, tagesgeld, festgeld, bauspar, fonds, aktien, anleihen, aa, edelmetalle, darlehen, meine` open `#<view>`; within 10 s its `.stand` (where present) no longer contains „geladen“ and contains a digit.
  - `fonds_kurse_bei_bedarf`: open the first fund in `#fliste` → a request to `/daten/kurse/<isin>.json` happens and the chart is drawn.
  - `claude_teile_versteckt`: Konto section, `#pruefbox`, `#pruefen`, `section.snews`, `section[aria-labelledby=mnh]` have computed `display: none`.
  - `recht_links`: footer shows links to `/impressum.html` and `/datenschutz.html`.
  - `meine_anlagen_lokal`: „Merken“ on a Tagesgeld offer → listed in `#meine`; after reload still listed.
  - `schreiben_abgelehnt`: `(await claude.use('db')).doc('angebote/x').set({})` rejects with `code === 'permission-denied'`.
  - Global: no page error, no console message containing „Content Security Policy“, every request to 127.0.0.1.
- [ ] **Step 2: Write `tests/p1/web.test.js`** for the artifact harness: `.nur-web` elements `display: none`; the Konto section visible; `window.anlageSteuerung === undefined`.
- [ ] **Step 3: Run** `node tests/web/seite.pw.js`. Expected: FAIL (`daten.js` 404, sections stay „geladen“).
- [ ] **Step 4: Implement `web/daten.js`, `tests/web/server.mjs`, `tests/web/hilfe.js`.** In `index.html`: add class `nur-claude` to the Konto `<section aria-labelledby="ekh">`, `#pruefbox`, `#pruefen`, `section.snews`, `section[aria-labelledby=mnh]`; CSS `:root[data-ort=web] .nur-claude{display:none!important}` and `:root:not([data-ort=web]) .nur-web{display:none!important}`; in the footer `<p class="nur-web fussweb"><a href="/impressum.html">Impressum</a> · <a href="/datenschutz.html">Datenschutz</a></p>`. In `rahmen.js`: on `root.dataset.ort === 'web'` `kontoZeigen(null)` shows „Einstellungen“ / „Darstellung und Steuern“ and `konto()` returns before `use('user')`.
- [ ] **Step 5: Run** `node tests/web/seite.pw.js` and the p1 suite incl. `web.test.js`. Expected: `alle OK` everywhere.
- [ ] **Step 6: Commit** „Öffentliche Seite liest Daten aus Dateien; Claude-Teile ausgeblendet“.

### Task 4: Settings API with Access check

**Files:**
- Create: `lib/zugang.js`, `lib/schema.js`, `lib/package.json`, `functions/api/einstellungen.js`, `functions/api/admin/einstellungen.js`, `functions/package.json` (both `{"type":"module"}`)
- Create: `tests/web/zugang.test.mjs`, `tests/web/schema.test.mjs`, `tests/web/api.test.mjs`
- Modify: `tests/web/server.mjs` (API routes, memory KV, test keys)

**Interfaces:**
- Produces: `pruefeZugang(request, env, {jetzt = Date.now(), holeJwks} = {}) → Promise<{ok: true, email} | {ok: false, status: 401|403|503, grund}>` — RS256 only, key by `kid` from `https://${ACCESS_TEAM}/cdn-cgi/access/certs` (cached 10 min, one refetch on unknown `kid`), `iss === 'https://' + ACCESS_TEAM`, `aud` contains `ACCESS_AUD`, `exp`/`nbf` with 60 s leeway, lower-cased trimmed `email === OWNER_EMAIL`.
- Produces: `LEER` (default settings), `BEREICHE`, `THEMEN`, `saeubere(roh) → {ok: true, wert} | {ok: false, fehler: string[]}` (strict: unknown keys are errors; steering entries with all flags false are dropped). Shape:
  `{v, geaendert, meldung: {an, titel, text, link, bis}, steuerung: {tagesgeld|festgeld|fonds: {<id>: {weg?, hoch?, pin?}}}, texte: {bereiche: {<bereich>: {titel, intro}}, fuss}, aussehen: {name, modus, thema}, impressum: {name, strasse, ort, email, telefon}}`; ids `^[A-Za-z0-9._-]{1,80}$`; `bis` `YYYY-MM-DD` (real date) or `""`; `modus`/`thema` may be `""` (= no default).
- Produces: `GET /api/einstellungen` → 200 stored value or `LEER`, `Cache-Control: no-store` (KV missing → `LEER`). `GET /api/admin/einstellungen` → 200 value; `PUT /api/admin/einstellungen` body `{v, …}` → 200 `{wert}` (v+1, `geaendert` set) | 400 `{fehler}` | 401/403 `{fehler}` | 409 `{fehler: 'geaendert', wert}` | 413 | 503. PUT requires `Origin` equal to the request's origin (else 403).
- Test server: `/__test/token?email=E` returns a JWT signed with the server's test key (`ACCESS_TEAM=test.cloudflareaccess.com`, `ACCESS_AUD=test-aud`, `OWNER_EMAIL=admin@example.test`); `/__test/kv` GET/PUT the raw value; `/__test/verzoegerung?ms=N` delays `/api/einstellungen`.

- [ ] **Step 1: Write the failing unit tests.**
  - `zugang.test.mjs` (keys from `crypto.subtle.generateKey` RSASSA-PKCS1-v1_5/SHA-256, JWKS with `kid: 'k1'`): `gueltig` → ok with lower-cased email; `falsche_aud`, `falscher_iss`, `abgelaufen` (exp 120 s ago), `nbf_zukunft` (+120 s), `falsche_email`, `fremder_schluessel` (signed by another key, same kid), `alg_none`, `unbekannte_kid` (refetched once, then 403) → 403; `kein_header` → 401; `env_fehlt` → 503.
  - `schema.test.mjs`: `leer_gueltig`; `unbekannter_schluessel`; `titel_121`; `link_javascript` (error), `link_https` (ok), `link_bereich` `#tagesgeld` ok / `#xyz` error; `thema_unbekannt`; `id_ungueltig` `<x>`; `flags_false_entfernt`; `bis_ungueltig` `2026-13-40`; `html_ist_text` (`<b>x</b>` accepted unchanged).
  - `api.test.mjs` (handlers called directly, memory KV, stub `holeJwks` via test key): `get_ohne_kv` → `LEER`; `get_mit_kv`; `put_ohne_token` 401; `put_fremde_origin` 403; `put_gueltig` 200, KV updated, v+1; `put_veraltet` 409; `put_zu_gross` 413; `put_ungueltig` 400 with list; `admin_ohne_env` 503.
- [ ] **Step 2: Run** `node --test tests/web/*.test.mjs`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `lib/zugang.js`, `lib/schema.js`, both Functions (import from `../../lib/…` / `../../../lib/…`), and the test-server routes. Responses: JSON, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.
- [ ] **Step 4: Run the unit tests.** Expected: all pass.
- [ ] **Step 5: Compile check** in a temp dir holding `functions/` and `lib/`: `npx --yes wrangler@4 pages functions build --outdir <tmp>/out`. Expected: exit 0. If npm cannot install wrangler here, ledger a ruling and rely on the first Cloudflare build log (Task 9).
- [ ] **Step 6: Commit** „Einstellungen über Cloudflare KV, Admin nur mit geprüfter Access-Anmeldung“.

### Task 5: Admin settings on the page

**Files:**
- Modify: `web/daten.js`, `rahmen.js`, `index.html` (head script, Tagesgeld `render`/`rowHtml`/`renderList`, CSS badges, `#fusstext`), `festgeld.js` (`liste`, `zeile`), `fonds.js` (`liste`, `zeile`)
- Modify: `tests/web/seite.pw.js`

**Interfaces:**
- Consumes: `GET /api/einstellungen` (Task 4), the data stand-in (Task 3).
- Produces (daten.js, web only): `window.anlageVorgaben: Promise<object|null>` (2 s timeout, client-side type checks); `window.anlageVorgabenWert`; event `anlage-vorgaben` on `document` with `detail` = value; `localStorage.anlageVorgaben = {"modus","thema"}`; `window.anlageSteuerung = {weg(bereich, id) → bool, vorn(bereich, liste, idVon) → array (pinned first, stable), marken(bereich, id) → '' | badge HTML}`. Snapshots of `angebote`, `fonds` and `festgeld/liste` wait for the settings (≤ 2 s) and drop hidden ids (`festgeld`: entries of `data.angebote`). Name and texts applied after `DOMContentLoaded` to `document.title`, `.sbbrand .sbtx`, `.brand`, `#v-<bereich> h1`, `#v-<bereich> .lead`, `#fusstext` (unhidden when set).
- Produces (rahmen.js): admin message first in `eilWaehlen()` while `an` and (no `bis` or today ≤ `bis`), key `'a-' + hash(titel|text|link)`; on `anlage-vorgaben` the valid `aussehen.modus`/`thema` become `GRUND` values and, if `Et === 0`, `E` values (then `anwenden()`), then `eilZeigen()`.
- Head script: without an own choice it uses `localStorage.anlageVorgaben` for modus/thema, else `dunkel`/`blau` as today.

- [ ] **Step 1: Add failing checks to `tests/web/seite.pw.js`** (seed KV via `/__test/kv` per check, fresh browser context):
  - `meldung_ersetzt_automatik`: `meldung {an: true, titel: 'Hinweis vom Betreiber', link: '#festgeld'}` → `#eilkopf` text equals it; click → `#v-festgeld` visible.
  - `meldung_abgelaufen`: same with `bis` = yesterday → `#eilkopf` never shows the title.
  - `meldung_html_als_text`: titel `<img src=x onerror=alert(1)>` → shown verbatim, `#eil img` count 0, no dialog.
  - `ausblenden_ueberall`: hide one Tagesgeld id → absent from `#liste`, from the bank combobox options and from the sidebar search results for its bank name.
  - `anheften_echter_rang`: pin the offer ranked 5th → first `li` of `#liste`, its `.rk` reads `5`, it carries „Angeheftet“; the Rechner still shows the objective best offer.
  - `hervorheben_festgeld_fonds`: „Hervorgehoben“ on the steered Festgeld row and fund row; pinned ISIN first in `#fliste` (sort Volumen).
  - `texte_und_name`: `texte.bereiche.tagesgeld.titel = 'Zinsen im Überblick'`, `aussehen.name = 'Meine Zinsseite'`, `texte.fuss = 'Betrieben von Test'` → `#v-tagesgeld h1`, `document.title`, `.brand`, `#fusstext` show them.
  - `aussehen_neuer_besucher`: `aussehen {modus: 'hell', thema: 'gruen'}` → `html[data-modus=hell][data-thema=gruen]`; on reload these attributes are already set when the first page script runs (init script records them).
  - `aussehen_eigene_wahl_bleibt`: `anlageEinst {v:2, modus:'dunkel', thema:'pink', t:5}` → stays dunkel/pink.
  - `api_langsam`: `/__test/verzoegerung?ms=6000` → Tagesgeld rows visible within 4 s.
  - `ausgeblendet_in_meine_anlagen`: save an offer, then hide it, reload `#meine` → still listed, no page error.
- [ ] **Step 2: Run** `node tests/web/seite.pw.js`. Expected: the new checks FAIL, the old ones pass.
- [ ] **Step 3: Implement** the daten.js and rahmen.js parts and the head-script fallback. Tagesgeld: in `render()` keep `ok` objective, build `rang = new Map(ok.map((x, i) => [x, i + 1]))`, pass `St ? St.vorn('tagesgeld', ok, x => x.o.id) : ok` to `renderList`; `rowHtml` takes the rank from `rang` and appends `St?.marken('tagesgeld', o.id) || ''` after the product name; class `hoch` on highlighted rows. Same pattern in `festgeld.js` (`gut` → display order, ranks objective) and `fonds.js` (not when sort is `kvg`). CSS: `.st` small pill, `.st-hoch` accent tint, `.st-pin` neutral; `.hoch` 3 px accent edge.
- [ ] **Step 4: Run** `node tests/web/seite.pw.js` and the p1 suite. Expected: all `alle OK`.
- [ ] **Step 5: Commit** „Admin-Vorgaben auf der Seite: Meldung, Texte, Aussehen, Angebote steuern“.

### Task 6: Own font, Impressum and Datenschutz

**Files:**
- Create: `web/schrift/InterVariable.woff2`, `web/schrift/OFL.txt`, `web/schrift/inter.css`, `web/impressum.html`, `web/datenschutz.html`, `web/recht.js`
- Modify: `web/bauen.py` (`WEB` entries), `tests/web/test_bauen.py`, `tests/web/seite.pw.js`

**Interfaces:**
- Consumes: `impressum` from `GET /api/einstellungen`.
- Produces: `recht.js` fills `[data-feld=name|strasse|ort|telefon]` with `textContent`, `[data-feld=email]` as `mailto:` link; without data it shows „Angaben folgen.“.

- [ ] **Step 1: Failing tests.** `test_bauen.test_schrift`: `schrift/InterVariable.woff2` starts with `wOF2`, `schrift/inter.css` names `/schrift/InterVariable.woff2` with `font-weight: 100 900`, `OFL.txt` present. `seite.pw.js`: `impressum_ohne_angaben` („Angaben folgen.“), `impressum_mit_angaben` (seeded name/street/town/e-mail visible, e-mail link `mailto:`), `datenschutz_verantwortlich` (seeded name appears), `schrift_lokal` (`document.fonts.check('16px Inter')` true after load, font request to 127.0.0.1).
- [ ] **Step 2: Run** both suites. Expected: the new checks FAIL.
- [ ] **Step 3: Get Inter 4.1** (OFL-1.1): download `https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip` into a new empty dir in the scratchpad, take `web/InterVariable.woff2` and `LICENSE.txt` (→ `OFL.txt`). Write `inter.css` (`font-display: swap`). Write both pages in the site's look (Inter, light/dark via `prefers-color-scheme`, link back to `/`). Impressum: „Angaben gemäß § 5 DDG“, name, address, contact; note that the site gives no investment advice and names its data sources. Datenschutz: Verantwortlicher; hosting and delivery by Cloudflare (server logs with IP address, time, page, browser for delivery and security, Art. 6 Abs. 1 lit. f DSGVO; Cloudflare is certified under the EU-U.S. Data Privacy Framework); login with Cloudflare Access (e-mail address for the one-time code, cookie `CF_Authorization`, technically necessary); settings and „Meine Anlagen“ stay in the browser (localStorage) and are not sent; no tracking, no ads, no third-party content, font stored on the site; external links; rights (Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch, Beschwerde bei einer Aufsichtsbehörde).
- [ ] **Step 4: Run** both suites. Expected: all pass.
- [ ] **Step 5: Commit** „Eigene Schrift, Impressum und Datenschutz“.

### Task 7: Admin page

**Files:**
- Create: `web/admin/index.html`, `web/admin/admin.js`, `web/admin/admin.css`, `tests/web/admin.pw.js`
- Modify: `web/bauen.py` (`WEB` entries)

**Interfaces:**
- Consumes: `GET/PUT /api/admin/einstellungen` (Task 4), `/daten/angebote.json`, `/daten/festgeld/liste.json`, `/daten/fonds.json`, `/admin/bericht.json`, `/version.json`, `/index.html` (default texts read with `DOMParser` as placeholders).
- Produces: sections „Stand und Hinweise“, „Meldung oben“, „Angebote steuern“ (tabs Tagesgeld/Festgeld/Fonds, search, „nur gesteuerte“, ≤ 50 rows, checkboxes Ausblenden/Hervorheben/Oben anheften), „Texte“, „Aussehen“, „Impressum“; one „Speichern“ button. Messages: 401/403 „Kein Zugriff. Bitte über die Anmeldung öffnen.“, 503 „Der Admin ist noch nicht fertig eingerichtet.“, 409 „Inzwischen woanders geändert. Bitte neu laden.“, 400 the server's list, 200 „Gespeichert. Auf der Seite in etwa einer Minute sichtbar.“

- [ ] **Step 1: Write the failing test `tests/web/admin.pw.js`** (token from `/__test/token`, sent as header `Cf-Access-Jwt-Assertion`): `ohne_token_kein_zugriff`; `meldung_speichern` (KV has it; `/` shows it); `steuerung_speichern` (search a bank, tick Ausblenden → `steuerung.tagesgeld[id].weg === true`); `ungueltiger_link` (`javascript:alert(1)` → error shown, KV unchanged); `konflikt` (KV `v` changed behind the scenes → 409 message); `texte_aussehen` (name + theme saved; `/` shows the name); `impressum_speichern` (`/impressum.html` shows it); `hinweise` (fixture `bericht.json` entry visible); plus the global checks (no page error, no CSP violation, only 127.0.0.1).
- [ ] **Step 2: Run** `node tests/web/admin.pw.js`. Expected: FAIL (404).
- [ ] **Step 3: Implement** the page (no inline scripts; same visual language as the site; all text via `textContent`).
- [ ] **Step 4: Run** `node tests/web/admin.pw.js` and `node tests/web/seite.pw.js`. Expected: `alle OK`.
- [ ] **Step 5: Commit** „Admin-Seite“.

### Task 8: Nightly run and GitHub workflow

**Files:**
- Create: `web/nacht.py`, `web/veroeffentlichen.sh`, `.github/workflows/seite.yml`, `package.json`, `package-lock.json`, `tests/web/test_nacht.py`

**Interfaces:**
- Consumes: `wende_an`, `kuerze` (Task 1), `baue` (Task 2), the update scripts' CLIs as documented in their headers.
- Produces: `nacht.py holen --stand S --arbeit A [--teile alle|a,b] [--skripte DIR] [--heute JJJJ-MM-TT] [--zeitlimit SEK]` → runs the parts in order `tagesgeld, festgeld_darlehen, maerkte, edelmetalle, aktienanleihen, fonds, bauspar`, applies each plan's `dateien`, prunes `log`/`news`, writes `S/bericht.json`, prints a short German Markdown summary, exit 0. `nacht.py pruefe --stand S [--jetzt ISO]` → exit 1 with one German line per problem (age limits from Global Constraints, last success older than 48 h / bauspar 8 days), else exit 0.
- Part rules: success = every command exit 0, last stdout line(s) parse as JSON, and not (`fehler` non-empty and `dateien` empty), and applying worked; script `fehler` entries become `warnungen` (first 5). `bauspar` runs on Sundays (Europe/Berlin) or when `meta/bauspar.geprueft` is older than 7 days; if `pruefen` reports `geaendert` or `neu`, `plan` is skipped and they go to `hinweise.bauspar`. `hinweise.tagesgeld` = `[{bank, grund, quelle}]` from the tvn plan's `pruefen`.
- `bericht.json`: `{"lauf": ISO, "teile": {<teil>: {"ok", "start", "dauer", "ops", "warnungen", "fehler", "letzterErfolg"}}, "hinweise": {"tagesgeld": [...], "bauspar": [...]}}`; `letzterErfolg` is carried over when a part fails or does not run.
- `veroeffentlichen.sh AUSGABE`: copies `functions/`, `lib/`, `stand/` next to `AUSGABE/public`, makes a fresh repo on branch `seite` with one commit, force-pushes to `origin` (with `GITHUB_TOKEN` header when set).

- [ ] **Step 1: Write the failing tests** `tests/web/test_nacht.py` with a fake `--skripte` dir (tiny Python/Node stand-ins that print canned JSON and op files): `test_teil_ok_wendet_an`, `test_teil_fehler_isoliert` (fonds exits 1: others applied, fonds `ok` false, `letzterErfolg` kept), `test_zeitlimit` (sleeping script killed with `--zeitlimit 2`), `test_bauspar_nur_sonntags`, `test_bauspar_aenderung_nur_hinweis`, `test_fehler_ohne_dateien`, `test_kuerzt_log_news`, `test_pruefe_ok`, `test_pruefe_alter_teil`, `test_pruefe_alte_daten`.
- [ ] **Step 2: Run** `python3 -I -m unittest tests/web/test_nacht.py`. Expected: FAIL.
- [ ] **Step 3: Implement** `web/nacht.py` and `web/veroeffentlichen.sh`; `package.json` `{"private": true, "devDependencies": {"playwright": "1.63.0"}}` with lock file from `npm install --package-lock-only`.
- [ ] **Step 4: Write `.github/workflows/seite.yml`:** triggers `schedule` (cron above), `workflow_dispatch` (input `holen`, boolean, default true), `push` to `main` ignoring `docs/**`; `permissions: contents: write`; `concurrency: {group: seite, cancel-in-progress: false}`; job on `ubuntu-24.04`, `timeout-minutes: 100`. Steps: checkout; setup-node 22 (npm cache); setup-python 3.12; `npm ci`; `npx playwright install --with-deps chromium`; on fetch runs `sudo apt-get install -y poppler-utils`; restore `stand/` with `git fetch --depth=1 origin seite` + `git archive FETCH_HEAD stand | tar -x`; tests (Python, Node units, both `.pw.js`); fetch runs only: `nacht.py holen … >> $GITHUB_STEP_SUMMARY`; `bauen.py --stand stand --aus ausgabe/public`; `bash web/veroeffentlichen.sh ausgabe`; fetch runs only: `nacht.py pruefe --stand stand`. Fetch run = `schedule`, or `workflow_dispatch` with `holen`.
- [ ] **Step 5: Run the tests.** Expected: 10 passed.
- [ ] **Step 6: Real run here** on a copy of the seeded store (Task 9 Step 1 makes it; do that step now if needed): `python3 -I web/nacht.py holen --stand <copy> --arbeit <dir>`. Expected: every part `ok` (bauspar may be skipped), a summary, no traceback.
- [ ] **Step 7: Commit** „Nächtliche Aktualisierung über GitHub Actions“.

### Task 9: First deployment, guide and permission template

**Files:**
- Create: `docs/anleitung-cloudflare.md`, `docs/vorlage-erlaubnis.md`

- [ ] **Step 1: Seed the store** in the scratchpad: `anwenden.py import` every public collection from `scratchpad/live-export-neu` (not `marktnews`), then refresh it with the real run from Task 8 Step 6.
- [ ] **Step 2: Build and publish branch `seite`:** `bauen.py --stand <stand> --aus <aus>/public`, then `web/veroeffentlichen.sh <aus>`. Expected: `git ls-remote origin seite` shows the new commit; it contains `public/index.html`, `functions/`, `lib/`, `stand/`.
- [ ] **Step 3: Write `docs/anleitung-cloudflare.md`** (German, numbered, one action per step, where to click): Cloudflare account; buy or add the domain; Pages → connect the GitHub project, production branch `seite`, no build command, output `public`, preview branches off; KV namespace and binding `EINSTELLUNGEN`; variables `OWNER_EMAIL` (as secret), `ACCESS_TEAM`, `ACCESS_AUD`; custom domain `www…`; Zero Trust (Free, team name, One-time PIN); Access app „Admin“ for `www…/admin`, `www…/api/admin` and the same paths on `…pages.dev`, policy = own e-mail, copy its AUD tag into `ACCESS_AUD`; Access app „Seite“ for `www…` and `…pages.dev`, policy = invite list; GitHub notification setting for failed workflows; how to switch to „für alle“ later; where to see the nightly report. Note that the legal texts are a template, not legal advice.
- [ ] **Step 4: Write `docs/vorlage-erlaubnis.md`**: short polite request to biallo.de, tagesgeldvergleich.net, finanzfluss.de and comdirect.de (non-commercial, invite-only use in consultations, source named, no ads, removal on request).
- [ ] **Step 5: Update the artifact** (it shares `index.html`, `rahmen.js`, `festgeld.js`, `fonds.js`): p1 suite green, check the look in the viewer (light and dark), `list_files`, then `publish_files` with the changed files only.
- [ ] **Step 6: Commit** the docs, then finish the branch (merge into `main`, push). Expected: the push run of the workflow replaces branch `seite` with a commit by `github-actions[bot]` (check with `git fetch origin seite && git log -1 --format='%an %s' FETCH_HEAD`).
