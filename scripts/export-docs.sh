#!/usr/bin/env bash
# Export schematic PDFs and KiCad projects from the built circuit.json files.
#   docs/schematics/<board>.pdf
#   docs/kicad/<board>/<board>.kicad_{pro,sch,pcb}  (+ one <sheet>.kicad_sch per schematic sheet)
#   docs/kicad/3dmodels/   (shared STEP models, referenced as ${KIPRJMOD}/../3dmodels)
# Run `bash scripts/build-all.sh` first. Optional arg: board glob (default "*").
set -u
cd "$(dirname "$0")/.."
ROOT="$(pwd -W 2>/dev/null || pwd)"
pattern="${1:-*}"
tmp="$(mktemp -d)"
mkdir -p docs/schematics docs/kicad/3dmodels

for dir in dist/boards/$pattern/; do
  name="$(basename "$dir")"
  json="$dir/circuit.json"
  [ -f "$json" ] || { echo "SKIP $name (no circuit.json, run build-all.sh)"; continue; }

  npx tsci export "$json" -f schematic-pdf -o "$ROOT/docs/schematics/$name.pdf" >/dev/null 2>&1 \
    && echo "PDF   $name" || echo "FAIL  $name schematic-pdf"

  zip="$tmp/$name.zip"
  if npx tsci export "$json" -f kicad_zip -o "$zip" >/dev/null 2>&1 && [ -f "$zip" ]; then
    out="docs/kicad/$name"
    rm -rf "$out" "$tmp/x" && mkdir -p "$out" "$tmp/x"
    unzip -q "$zip" -d "$tmp/x"
    [ -d "$tmp/x/3dmodels" ] && cp -rn "$tmp/x/3dmodels/." docs/kicad/3dmodels/
    for ext in kicad_pro kicad_sch kicad_pcb; do
      sed -e 's#${KIPRJMOD}/3dmodels/#${KIPRJMOD}/../3dmodels/#g' \
          -e "s#\"project_name\": \"circuit\"#\"project_name\": \"$name\"#" \
          "$tmp/x/circuit.$ext" > "$out/$name.$ext"
    done
    # hierarchical sub-sheets (one per <schematicsheet>), referenced by filename from the root sheet
    for sub in "$tmp"/x/*.kicad_sch; do
      [ "$(basename "$sub")" = "circuit.kicad_sch" ] || cp "$sub" "$out/"
    done
    echo "KICAD $name"
  else
    echo "FAIL  $name kicad_zip"
  fi
done
rm -rf "$tmp"
