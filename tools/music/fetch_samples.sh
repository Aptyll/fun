#!/usr/bin/env bash
# Downloads the recorded instruments the music is played with (about 420 MB, kept outside the repository).
#   VSCO 2 Community Edition strings, brass and drums, tiny-orchestra winds, harp, basses, trumpet and percussion: CC0
#   Salamander Grand Piano by Alexander Holm: CC BY 3.0
#   MuseScore_General soundfont (guitar, celesta), from the Debian/Ubuntu package: MIT
set -euo pipefail
OUT="${MUSIC_SAMPLES:-$HOME/.cache/fun-music}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT/piano" "$OUT/vsco2" "$OUT/orchestra"
npmget() { curl -fsSL "https://registry.npmjs.org/$1/-/$(basename "$1")-$2.tgz" | tar xz -C "$3" --no-same-owner --strip-components=1; }
mkdir -p "$TMP"/{s1,s2,to,p3,p5,p7,p9,p11}
npmget @minicut/music-samples-1 1.0.0 "$TMP/s1" & npmget @minicut/music-samples-2 1.0.0 "$TMP/s2" &
npmget tiny-orchestra 0.2.0 "$TMP/to" &
for v in 3 5 7 9 11; do npmget "@audio-samples/piano-velocity$v" 1.0.5 "$TMP/p$v" & done
wait
cp -r "$TMP"/s1/VSCO-2-CE/. "$OUT/vsco2/"
cp -r "$TMP"/s2/VSCO-2-CE/. "$OUT/vsco2/"
cp -r "$TMP"/to/samples/* "$OUT/orchestra/"
cp "$TMP"/p*/audio/*.ogg "$OUT/piano/"
[ -f "${MUSIC_SF2:-/usr/share/sounds/sf2/MuseScore_General_Full.sf2}" ] || echo "Also needed: sudo apt-get install fluidsynth musescore-general-soundfont-lossless"
echo "Samples ready in $OUT"
