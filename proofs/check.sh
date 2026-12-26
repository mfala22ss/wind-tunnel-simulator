#!/bin/sh
# Compiles the proofs with the local Mathlib and lists the axioms they use. Both files are compiled at the same time.
# Plain `lean` is used because `lake` crashes on this version of macOS; the separate kernel replay is therefore not run.
here=$(cd "$(dirname "$0")" && pwd); math=${MATHLIB:-$HOME/mathlib4}
lean=$HOME/.elan/toolchains/$(sed 's|/|--|; s|:|---|' "$math/lean-toolchain")/bin/lean
paths=$(ls -d "$math"/.lake/build/lib/lean "$math"/.lake/packages/*/.lake/build/lib/lean | paste -sd: -)
check() { # one file: compile it, then ask Lean which axioms every theorem in it rests on
  out=$(mktemp -d); export LEAN_PATH="$paths:$out"
  "$lean" --root="$here" -o "$out/$1.olean" "$here/$1.lean" || return 1
  { echo "import $1"; sed -n 's/^theorem \([a-z_]*\).*/#print axioms SmokeTunnel.\1/p' "$here/$1.lean"; } > "$out/Audit.lean"
  "$lean" "$out/Audit.lean"
}
files=${*:-Flows Gases}; jobs=""; for f in $files; do check "$f" & jobs="$jobs $!"; done
bad=0; for j in $jobs; do wait "$j" || bad=1; done; exit $bad
