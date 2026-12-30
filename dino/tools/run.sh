#!/bin/sh
# uso: run.sh <linaje> <salida> [calidad]; necesita un Python con bpy, scikit-image, scipy y pillow (variable PY)
exec "${PY:-python3}" "$(dirname "$0")/dragon.py" "$@"
