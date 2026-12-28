import assert from 'node:assert/strict'
import { hit, solve } from '../engine.mjs'
import { examples, validationBags } from '../examples.mjs'
const ok = { score: 40, darts: 1, drift: 0, offsets: [[0, 0]] }
for (const invalid of [
  { x: 0 },
  { score: '40' },
  { score: 171 },
  { score: 1 },
  { darts: 1.2 },
  { darts: 4 },
  { drift: 13 },
  { drift: -1 },
  { offsets: [] },
  { offsets: [[500, 501]] },
  { validation: [[1, 2, 3]] },
  { offsets: Array(513).fill([0, 0]) },
  { offsets: [[NaN, 1]] },
  { offsets: [,] },
  { offsets: [[, 0]] },
])
  assert.throws(() => solve({ ...ok, ...invalid }))
for (const [y, expected] of [
  [6, 'DB'],
  [7, 'SB'],
  [15, 'SB'],
  [16, 'S20'],
  [99, 'T20'],
  [107, 'S20'],
  [162, 'D20'],
  [170, 'D20'],
  [171, 'M'],
])
  assert.equal(hit(0, y).label, expected)
assert.equal(hit(120, -120).label, 'D2')
const p = solve({
  ...ok,
  validation: [
    [0, 0],
    [500, 500],
  ],
})
assert.equal(p.robust.worst, 1)
assert.equal(p.validation.den, 2)
assert.equal(p.validation.robust.worst, 1)
const early = solve({ ...ok, darts: 3, offsets: Array(512).fill([0, 0]) })
assert.equal(early.robust.worst, 134217728)
assert.equal(
  early.robust.branches.reduce((x, y) => x + y.n, 0),
  512,
)
const bad = solve({ ...ok, offsets: [[500, -500]] })
assert.equal(bad.robust.worst, 0)
assert.equal(bad.robust.branches[0].status, 'expired')
const { en, zh, ...input } = examples[0]
const a = solve({ ...input, validation: validationBags[0] })
assert(a.robust.worst > a.nominal.worst && a.robust.worst > a.centres.worst)
for (const s of [2, 3, 20, 39, 50, 62, 81, 159, 170])
  for (const darts of [1, 2, 3]) {
    const r = solve({ ...input, darts, score: s })
    for (const k of ['robust', 'nominal', 'centres']) {
      const q = r[k]
      assert.equal(q.worst, Math.min(...q.shifts.map((h) => h.count)))
      assert.equal(
        q.worst,
        q.branches.reduce(
          (v, b) =>
            v + b.n * (b.status === 'finish' ? r.den / input.offsets.length : (b.next?.worst ?? 0)),
          0,
        ),
      )
    }
  }
const reversed = solve({ ...input, offsets: [...input.offsets].reverse() })
assert.equal(reversed.robust.worst, a.robust.worst)
assert.equal(reversed.nominal.plain, a.nominal.plain)
console.log(
  'Limits, board, branches, wire regression, padding, held-out misses and malformed inputs passed',
)
const tie = solve({ ...ok, drift: 5 })
assert.equal(tie.robust.worst, 0)
assert.equal(tie.nominal.plain, 1)
assert.equal(tie.nominal.label, 'D20')
