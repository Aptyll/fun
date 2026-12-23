#!/bin/sh
# Rebuild every model kit and the interface art. Needs Python 3.13 with `pip install bpy==5.3.1`.
# Usage: PY=/path/to/python tools/blender/build_all.sh [kit ...]
cd "$(dirname "$0")" || exit 1
for k in ${@:-stone cliffs trees machines hero hud}; do
  "${PY:-python3}" "$k.py" || exit 1
done
