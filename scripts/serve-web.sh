#!/usr/bin/env bash
# Build the web app and serve it over the LAN for a phone on the same Wi-Fi.
# Usage: scripts/serve-web.sh [port]
set -euo pipefail

port="${1:-8000}"
ip="$(ipconfig getifaddr en0 || ipconfig getifaddr en1)"
[ -n "$ip" ] || { echo "No LAN IP on en0/en1 — on Wi-Fi?" >&2; exit 1; }

npx expo export -p web

# app.json sets experiments.baseUrl=/pwo (GitHub Pages), so mount dist at /pwo.
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
ln -s "$PWD/dist" "$root/pwo"

echo
echo "http://$ip:$port/pwo/"
echo "Plain http on a LAN IP is not a secure context, so web SQLite (OPFS) fails."
echo "On the phone: chrome://flags/#unsafely-treat-insecure-origin-as-secure -> add http://$ip:$port"
# ponytail: http.server doesn't map /pwo/library -> library.html, so reloading a deep
# route 404s; in-app navigation is fine. Use a real static server if that bites.
python3 -m http.server "$port" --bind "$ip" --directory "$root"
