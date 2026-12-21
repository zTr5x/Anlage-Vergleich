#!/usr/bin/env bash
# Veröffentlicht die gebaute Seite: legt functions/, lib/ und stand/ neben AUSGABE/public, macht daraus ein
# frisches Git-Projekt mit genau einem Commit auf dem Zweig "seite" und schiebt es mit --force nach origin.
# Cloudflare Pages baut den Zweig "seite" (Ausgabeordner public, Functions aus functions/); der nächste
# Nachtlauf holt seinen Datenstand aus stand/ dieses Zweigs.
#
# Aufruf: bash web/veroeffentlichen.sh AUSGABE
#   AUSGABE darf nur public/ enthalten (und functions/, lib/, stand/, .git von einem früheren Lauf).
#   GITHUB_TOKEN gesetzt (GitHub Actions): git meldet sich damit an, Autor ist github-actions[bot].
#   Sonst gelten Zugangsdaten und Name aus der git-Umgebung. STAND ersetzt den Datenstand (Standard: stand/).
set -euo pipefail

AUSGABE=${1:?Aufruf: bash web/veroeffentlichen.sh AUSGABE}
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
STAND=${STAND:-$REPO/stand}

[ -d "$AUSGABE" ] || { echo "Ordner fehlt: $AUSGABE" >&2; exit 1; }
ZIEL=$(cd "$AUSGABE" && pwd -P)
# Hier wird gelöscht: nur in einem Ordner, der nichts anderes enthält als das, was dieses Skript anlegt
for f in "$ZIEL"/* "$ZIEL"/.[!.]* "$ZIEL"/..?*; do
  [ -e "$f" ] || [ -L "$f" ] || continue
  case "${f##*/}" in
    public | functions | lib | stand | .git) ;;
    *) echo "AUSGABE enthält fremde Dateien (${f##*/}), erwartet wird nur public/: $ZIEL" >&2; exit 1 ;;
  esac
done
[ -d "$ZIEL/public" ] || { echo "Ordner fehlt: $ZIEL/public (zuerst web/bauen.py)" >&2; exit 1; }
[ -d "$STAND" ] || { echo "Datenstand fehlt: $STAND" >&2; exit 1; }
ORIGIN=$(git -C "$REPO" remote get-url origin)

for d in functions lib; do
  rm -rf "${ZIEL:?}/$d"
  cp -R "$REPO/$d" "$ZIEL/$d"
done
rm -rf "${ZIEL:?}/stand" "${ZIEL:?}/.git"
cp -R "$STAND" "$ZIEL/stand"

git -C "$ZIEL" init -q -b seite
if [ "${GITHUB_ACTIONS:-}" = "true" ]; then
  git -C "$ZIEL" config user.name "github-actions[bot]"
  git -C "$ZIEL" config user.email "41898282+github-actions[bot]@users.noreply.github.com"
fi
git -C "$ZIEL" add -A
git -C "$ZIEL" -c commit.gpgsign=false commit -q -m "Seite $(date -u +%Y-%m-%dT%H:%M:%SZ)"

if [ -n "${GITHUB_TOKEN:-}" ]; then
  AUTH=$(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 | tr -d '\n')
  git -C "$ZIEL" -c http.extraheader="AUTHORIZATION: basic $AUTH" push -q --force "$ORIGIN" seite:seite
else
  git -C "$ZIEL" push -q --force "$ORIGIN" seite:seite
fi
echo "Zweig seite veröffentlicht: $(git -C "$ZIEL" rev-parse --short HEAD)"
