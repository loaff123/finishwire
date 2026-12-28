#!/bin/sh
set -eu
out=${1:-dist/finishwire}
mkdir -p "$(dirname "$out")"
mkdir "$out"
cp .nojekyll LICENSE index.html style.css app.mjs engine.mjs worker.mjs examples.mjs "$out/"
