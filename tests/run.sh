#!/bin/sh
set -eu
scratch=$(mktemp -d)
node cli.mjs evidence/input.json > "$scratch/report.json"
cmp evidence/report.json "$scratch/report.json"
node cli.mjs --verify "$scratch/report.json"
if node cli.mjs --verify evidence/damaged.json 2>"$scratch/error";then exit 1;fi
grep 'Report mismatch' "$scratch/error"
node cli.mjs --double-one > "$scratch/d1.json"
node cli.mjs --verify "$scratch/d1.json"
node tests/edge.mjs
node tests/oracle.mjs
if [ "${BENCH:-0}" = 1 ];then
 node tests/stress.mjs
 node tests/bench.mjs > "$scratch/study.json"
 node --input-type=module - "$scratch/study.json" <<'JS'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const cases=file=>JSON.parse(readFileSync(file)).cases
assert.deepEqual(cases(process.argv[2]),cases('evidence/study.json'))
console.log('All training and holdout results matched.')
JS
fi
if [ "${BROWSER:-0}" = 1 ];then
 sh build.sh "$scratch/finishwire"
 export CAPTURE=${CAPTURE:-$scratch/screens}
 STATIC_ROOT="$scratch/finishwire" node tests/browser.mjs
 for f in "$CAPTURE"/*.json;do node cli.mjs --verify "$f";done
fi
echo 'Checks passed'
