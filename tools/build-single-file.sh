#!/bin/sh
# Genera dist/cosmobot.html: una sola página autocontenida (CSS y JS incrustados).
# Equivalente a tools/build-single-file.ps1 para macOS / Linux / Git Bash.
# Uso (desde cualquier carpeta):  sh tools/build-single-file.sh
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/cosmobot.html"

awk -v root="$ROOT" '
  function emit(path,   line) {
    while ((getline line < path) > 0) print line
    close(path)
  }
  /<link rel="stylesheet" href="[^"]+"/ {
    match($0, /href="[^"]+"/); f = substr($0, RSTART + 6, RLENGTH - 7)
    print "<style>"; print "/* " f " */"; emit(root "/" f); print "</style>"; next
  }
  /<script src="[^"]+"><\/script>/ {
    match($0, /src="[^"]+"/); f = substr($0, RSTART + 5, RLENGTH - 6)
    print "<script>"; print "/* ---- " f " ---- */"; emit(root "/" f); print "</script>"; n++; next
  }
  { print }
  END { printf "OK: %d scripts incrustados\n", n > "/dev/stderr" }
' "$ROOT/index.html" > "$OUT"
echo "Generado: $OUT"
