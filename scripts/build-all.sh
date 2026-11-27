#!/usr/bin/env bash
# Builds every module (netlist + schematic + placed PCB, routing disabled).
# Usage: bash scripts/build-all.sh [board-glob]
set -u
cd "$(dirname "$0")/.."
pattern="${1:-*}"
fail=0
for f in boards/${pattern}.circuit.tsx; do
  name=$(basename "$f" .circuit.tsx)
  start=$(date +%s)
  if npx tsci build "$f" --routing-disabled --disable-parts-engine >"dist/$name.log" 2>&1; then
    status=PASS
  else
    status=FAIL; fail=1
  fi
  echo "$status $name ($(( $(date +%s) - start ))s)"
done
exit $fail
