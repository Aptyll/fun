#!/bin/sh
# Rebuild every model kit. Needs Python 3.13 with `pip install bpy==5.3.1 scikit-image`.
# Usage: PY=/path/to/python tools/blender/build_all.sh [kit ...]
cd "$(dirname "$0")" || exit 1
for k in ${@:-stone paving cliffs canyon trees machines props hero weapons garden waterworks wear reach skyship gatewarden snuffer bellwether peaks ansel hester tamsin umber}; do
  "${PY:-python3}" "$k.py" || exit 1
done

# Gear on the hero's body fits the skeleton in hero.py. It builds last when no kit is named, or by name like the others.
[ $# -gt 0 ] || "${PY:-python3}" worn.py || exit 1
