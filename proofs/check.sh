#!/bin/sh
# Compiles the proofs with the local Mathlib and lists the axioms they use.
# Plain `lean` is used because `lake` crashes on this version of macOS; the separate kernel replay is therefore not run.
set -e
here=$(cd "$(dirname "$0")" && pwd); math=${MATHLIB:-$HOME/mathlib4}; out=$(mktemp -d)
lean=$HOME/.elan/toolchains/$(sed 's|/|--|; s|:|---|' "$math/lean-toolchain")/bin/lean
LEAN_PATH=$(ls -d "$math"/.lake/build/lib/lean "$math"/.lake/packages/*/.lake/build/lib/lean | paste -sd: -):$out; export LEAN_PATH
"$lean" --root="$here" -o "$out/Flows.olean" "$here/Flows.lean"
{ echo 'import Flows'; sed -n 's/^theorem \([a-z_]*\).*/#print axioms SmokeTunnel.\1/p' "$here/Flows.lean"; } > "$out/Audit.lean"
"$lean" "$out/Audit.lean"
