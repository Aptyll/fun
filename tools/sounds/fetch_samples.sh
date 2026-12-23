#!/usr/bin/env bash
# Downloads the recordings the sound effects are built from (about 70 MB, kept outside the repository).
#   earshot by Leon Lin: MIT, partly made from public domain recordings (credits in public/sounds/CREDITS.txt)
#   Impact Sounds, RPG Audio, Casino Audio and Interface Sounds by Kenney (kenney.nl): CC0
set -euo pipefail
OUT="${SOUND_SAMPLES:-$HOME/.cache/fun-sounds}"
get() { mkdir -p "$OUT/$3"; curl -fsSL "https://registry.npmjs.org/$1/-/$(basename "$1")-$2.tgz" | tar xz -C "$OUT/$3" --no-same-owner --strip-components=1; }
get @storytype/sounds-earshot 1.6.1 earshot
get media-cut-workbench-sounds-sfx 0.1.0 kenney
echo "Samples ready in $OUT"
