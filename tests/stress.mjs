import { table } from '../engine.mjs'
import { models, sample } from '../examples.mjs'
import assert from 'node:assert/strict'
const start = performance.now()
const out = table(sample(models[1], 5120, 512), 7)
const ms = performance.now() - start,
  MiB = process.resourceUsage().maxRSS / 1024
for (let d = 1; d <= 3; d++)
  for (let s = 2; s <= 170; s++) {
    const a = out.robust[d][s],
      b = out.nominal[d][s],
      c = out.centres[d][s]
    assert(a.worst >= b.worst && a.worst >= c.worst && a.plain <= b.plain && a.plain >= a.worst)
  }
console.log({ node: process.version, ms, MiB })
assert(process.platform !== 'linux' || MiB < 256)
assert(ms < 10000)
