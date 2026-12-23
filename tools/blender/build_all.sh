#!/bin/sh
# Rebuild every model kit. Needs Python 3.13 with `pip install bpy==5.3.1 scikit-image`.
# Usage: PY=/path/to/python tools/blender/build_all.sh [kit ...]
cd "$(dirname "$0")" || exit 1
for k in ${@:-stone paving cliffs canyon trees machines props hero weapons garden wear reach skyship gatewarden snuffer ansel hester tamsin umber errands waterworks peaks}; do
  "${PY:-python3}" "$k.py" || exit 1
done
