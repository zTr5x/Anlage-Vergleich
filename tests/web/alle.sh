#!/bin/bash
# Alle Tests der öffentlichen Seite: Python (Datenstand, Bau), Node-Einheiten (sobald es welche gibt), Browser.
set -e
cd "$(dirname "$0")/../.."
python3 -I -m unittest discover -s tests/web -p 'test_*.py'
if compgen -G 'tests/web/*.test.mjs' >/dev/null; then node --test tests/web/*.test.mjs; fi
for t in tests/web/*.pw.js; do echo "== $t"; node "$t"; done
