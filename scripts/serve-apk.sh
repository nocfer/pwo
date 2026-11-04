#!/usr/bin/env bash
# Serve an APK over the LAN so a phone on the same Wi-Fi can download it.
# Usage: scripts/serve-apk.sh [path/to/app.apk] [port]
# Default: newest APK under android/app/build/outputs/apk.
set -euo pipefail

apk="${1:-$(ls -t android/app/build/outputs/apk/*/*.apk 2>/dev/null | head -1)}"
port="${2:-8000}"
[ -f "${apk:-}" ] || { echo "No APK found. Build one or pass a path." >&2; exit 1; }

ip="$(ipconfig getifaddr en0 || ipconfig getifaddr en1)"
[ -n "$ip" ] || { echo "No LAN IP on en0/en1 — on Wi-Fi?" >&2; exit 1; }

echo "http://$ip:$port/$(basename "$apk")"
# Only the APK's directory is exposed, not the repo.
exec python3 -m http.server "$port" --bind "$ip" --directory "$(dirname "$apk")"
