// Test-only oracle. Find sectors by vector projection. Enumerate the raw throws,
// including repetitions, at each possible aim. A negative score denotes a double.
import assert from 'node:assert/strict'
import { hit, table } from '../engine.mjs'

const axes = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].map(
  (sector, i) => ({
    sector,
    u: Math.cos(((5 - i) * Math.PI) / 10),
    v: Math.sin(((5 - i) * Math.PI) / 10),
  }),
)
function landing(x, y) {
  const r2 = x * x + y * y
  if (r2 > 28900) return ['M', 0]
  if (r2 < 6.35 ** 2) return ['DB', -50]
  if (r2 < 15.9 ** 2) return ['SB', 25]
  let best = -Infinity
  let number
  for (const { sector, u, v } of axes) {
    const projection = x * u + y * v
    // A diagonal lies exactly halfway between adjacent spokes. The higher
    // clockwise index owns it. The 19-to-0 seam contains no integer hits here.
    if (projection >= best - 1e-10) {
      best = projection
      number = sector
    }
  }
  if (r2 >= 26244) return ['D' + number, -2 * number]
  if (r2 >= 9801 && r2 < 11449) return ['T' + number, 3 * number]
  return ['S' + number, number]
}

let checked = 0
for (let y = -171; y <= 171; y++) {
  for (let x = -171; x <= 171; x++) {
    const [label, signed] = landing(x, y)
    const actual = hit(x, y)
    assert.deepEqual(
      [actual.label, actual.points, actual.double],
      [label, Math.abs(signed), signed < 0],
      'geometry ' + [x, y],
    )
    checked++
  }
}
console.log('Integer board points incl. wires and misses', checked)

const actions = [[0, 0]]
for (const { u, v } of axes) {
  for (const radius of [11, 57, 103, 135, 166]) {
    actions.push([Math.round(radius * u) + 0, Math.round(radius * v) + 0])
  }
}
const centreCount = actions.length
for (let y = -168; y <= 168; y += 4) {
  for (let x = -168; x <= 168; x += 4) {
    if (x * x + y * y <= 28900) actions.push([x, y])
  }
}

// Test all actions, taking the minimum *after* summing the random successors.
// Use a separate backwards pass per policy with no cross-policy pruning.
function optimise(outcomes, n, policy) {
  const values = [new Int32Array(171)]
  const choices = [null]
  const limit = policy === 'centres' ? centreCount : actions.length
  for (let d = 1; d <= 3; d++) {
    const previous = values[d - 1]
    const best = new Int32Array(171)
    const choice = new Int32Array(171)
    const pad = n ** (d - 1)
    for (let a = 0; a < limit; a++) {
      const shifts = outcomes[a]
      const shiftCount = policy === 'nominal' ? 1 : shifts.length
      for (let left = 2; left <= 170; left++) {
        let least = Infinity
        for (let s = 0; s < shiftCount; s++) {
          const draws = shifts[s]
          let total = 0
          for (let i = 0; i < n; i++) {
            const points = draws[i]
            if (points === -left) total += pad
            else if (Math.abs(points) <= left - 2) total += previous[left - Math.abs(points)]
          }
          least = Math.min(least, total)
        }
        if (least > best[left]) {
          best[left] = least
          choice[left] = a
        }
      }
    }
    values.push(best)
    choices.push(choice)
  }
  return { values, choices }
}

// Recursive evaluation of a frozen feedback policy on the uncompressed tree.
// A shift may be selected afresh for each branch after observing the hit.
function replay(bag, shifts, choices, d, left) {
  if (!d) return 0
  const [x, y] = actions[choices[d][left]]
  return Math.min(
    ...shifts.map(([sx, sy]) => {
      let wins = 0
      for (const [ex, ey] of bag) {
        const [, points] = landing(x + sx + ex, y + sy + ey)
        const after = left - Math.abs(points)
        if (after === 0 && points < 0) wins += bag.length ** (d - 1)
        if (after >= 2) wins += replay(bag, shifts, choices, d - 1, after)
      }
      return wins
    }),
  )
}
function check(bag, drift) {
  const noDrift = [[0, 0]]
  const shifts = drift ? [...noDrift, [drift, 0], [-drift, 0], [0, drift], [0, -drift]] : noDrift
  const outcomes = actions.map(([x, y]) =>
    shifts.map(([sx, sy]) => bag.map(([ex, ey]) => landing(x + sx + ex, y + sy + ey)[1])),
  )
  const result = table(bag, drift)
  for (const policy of ['nominal', 'robust', 'centres']) {
    const { values, choices } = optimise(outcomes, bag.length, policy)
    for (let d = 1; d <= 3; d++) {
      for (let left = 2; left <= 170; left++) {
        const { x, y, worst, plain } = result[policy][d][left]
        const context = JSON.stringify({ bag, drift, policy, d, left })
        assert.deepEqual([x + 0, y + 0], actions[choices[d][left]], context)
        assert.equal(policy === 'nominal' ? plain : worst, values[d][left], context)
        assert.equal(plain, replay(bag, noDrift, choices, d, left), context)
        assert.equal(worst, replay(bag, shifts, choices, d, left), context)
      }
    }
  }
  console.log('Independent optimum, first aim and both policy replays × 507 states × 3 policies', {
    bag,
    drift,
  })
  return result
}

const perfect = check([[0, 0]], 0)
const bogeys = []
for (let left = 2; left <= 170; left++) {
  if (!perfect.robust[3][left].worst) bogeys.push(left)
}
assert.deepEqual(bogeys, [159, 162, 163, 165, 166, 168, 169])
assert.equal(perfect.robust[3][170].worst, 1)
check(
  [
    [3, -1],
    [3, -1],
    [-8, 6],
    [12, 8],
    [-5, -3],
  ],
  3,
)
check(
  [
    [-29, 7],
    [7, 0],
    [0, 0],
    [17, 19],
  ],
  12,
)
