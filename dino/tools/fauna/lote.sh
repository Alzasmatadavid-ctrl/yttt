#!/bin/bash
# Esculpe en paralelo. uso: lote.sh <python> <especie…|familia:n|todas>  (salida en models/fauna)
cd "$(dirname "$0")/.."; PY=$1; shift; L=$($PY - "$@" <<'P'
import sys; sys.path.insert(0,'fauna'); sys.path.insert(0,'.'); import catalogo; T=catalogo.TODO; o=[]
for a in sys.argv[1:]: o += list(T) if a=='todas' else [n for n in T if T[n][0]==a[8:]] if a.startswith('familia:') else [a]
print('\n'.join(o))
P
); printf '%s\n' "$L" | xargs -P 4 -n 6 $PY fauna/motor.py ../models/fauna
