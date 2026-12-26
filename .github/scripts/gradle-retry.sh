#!/usr/bin/env bash
# Menjalankan ./gradlew dan mengulang HANYA bila unduhan dependensi gagal (mis. HTTP 429 dari Maven).
# Uji atau kompilasi yang gagal tidak diulang, supaya masalah sungguhan tetap terlihat.
set -uo pipefail

log="$(mktemp)"
trap 'rm -f "$log"' EXIT
waits=(${GRADLE_RETRY_WAITS:-30 60 120})
network='Could not (GET|HEAD|download) |Received status code (429|5[0-9][0-9]) '

for ((attempt = 0; ; attempt++)); do
  ./gradlew "$@" 2>&1 | tee "$log"
  code=${PIPESTATUS[0]}
  [ "$code" -eq 0 ] && exit 0
  if [ "$attempt" -ge "${#waits[@]}" ] || ! grep -qE "$network" "$log"; then
    exit "$code"
  fi
  echo "::warning::Unduhan dependensi gagal. Mencoba lagi dalam ${waits[$attempt]} detik."
  sleep "${waits[$attempt]}"
done
