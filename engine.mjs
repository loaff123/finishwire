const sectors = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
// Geometry kept distinct from numeric score. D10 and S20 differ at zero.
function region(x, y) {
  const rr = x * x + y * y
  if (rr > 28900) return 0
  if (rr < 6.35 ** 2) return 81
  if (rr < 15.9 ** 2) return 82
  // Integer diagonal wire hits go clockwise even with atan2 roundoff.
  const sector =
    sectors[
      (Math.floor(
        (Math.atan2(x, y) * 10) / Math.PI + 0.5 + (Math.abs(x) === Math.abs(y) ? 1e-12 : 0),
      ) +
        20) %
        20
    ]
  return sector + (rr >= 162 ** 2 ? 60 : rr >= 107 ** 2 ? 40 : rr >= 99 ** 2 ? 20 : 0)
}
const faces = Array.from({ length: 83 }, (_, i) => {
  const ring =
    i > 80 ? (i === 81 ? 'DB' : 'SB') : i > 60 ? 'D' : i > 40 ? 'S' : i > 20 ? 'T' : i ? 'S' : 'M'
  const num = i && i < 81 ? ((i - 1) % 20) + 1 : 0
  return {
    label: ring + (num || ''),
    points: i === 81 ? 50 : i === 82 ? 25 : num * (ring === 'T' ? 3 : ring === 'D' ? 2 : 1),
    double: ring.startsWith('D'),
  }
})
export function hit(x, y) {
  return { ...faces[region(x, y)] }
}
const targets = [[0, 0]]
for (let i = 0; i < 20; i++) {
  const a = (i * Math.PI) / 10
  for (const r of [11, 57, 103, 135, 166])
    targets.push([Math.round(r * Math.sin(a)) || 0, Math.round(r * Math.cos(a)) || 0])
}
const centres = targets.length
for (let y = -168; y <= 168; y += 4)
  for (let x = -168; x <= 168; x += 4) if (x * x + y * y <= 28900) targets.push([x, y])
export const actions = targets.length
const strategies = ['robust', 'nominal', 'centres']
const shifts = (d) =>
  d
    ? [
        [0, 0],
        [d, 0],
        [-d, 0],
        [0, d],
        [0, -d],
      ]
    : [[0, 0]]
function check(offsets, drift) {
  if (!Number.isInteger(drift) || drift < 0 || drift > 12)
    throw Error('Expected integer drift 0–12 mm')
  if (!Array.isArray(offsets) || !offsets.length || offsets.length > 512)
    throw Error('Expected 1–512 offsets')
  for (const pair of offsets)
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      !Number.isInteger(pair[0]) ||
      !Number.isInteger(pair[1]) ||
      Math.max(Math.abs(pair[0]), Math.abs(pair[1])) > 500
    )
      throw Error('Each offset must be [right, up] in integer mm within ±500')
}
function validate(input) {
  if (
    !input ||
    Object.keys(input)
      .filter((k) => k !== 'validation')
      .sort()
      .join('|') !== 'darts|drift|offsets|score'
  )
    throw Error('Expected score, darts, drift, offsets and optional validation')
  const { score, darts, drift, offsets } = input
  if (
    !Number.isInteger(score) ||
    score < 2 ||
    score > 170 ||
    !Number.isInteger(darts) ||
    darts < 1 ||
    darts > 3
  )
    throw Error('Score 2–170 and darts 1–3 must be integers')
  check(offsets, drift)
  if ('validation' in input) check(input.validation, drift)
}
// Cache integer points on the board. A row aggregates by score, with a
// parallel double histogram to correct the exact-finish term.
const board = new Uint8Array(341 * 341)
for (let y = -170; y <= 170; y++)
  for (let x = -170; x <= 170; x++) board[(y + 170) * 341 + x + 170] = region(x, y)
function kernel(offsets, d, aims) {
  const moves = shifts(d),
    width = moves.length,
    slots = aims.length * width
  const row = new Uint32Array(slots),
    index = new Map(),
    freq = new Uint16Array(61)
  const ends = new Uint32Array(slots + 1),
    key = new Uint8Array(slots * 61),
    count = new Uint16Array(slots * 61),
    doubles = new Uint16Array(slots * 51)
  let slot = 0,
    end = 0
  for (const [x, y] of aims)
    for (const [u, v] of moves) {
      const a = x + u,
        b = y + v,
        id = (b + 200) * 400 + a
      if (index.has(id)) {
        row[slot++] = index.get(id)
        continue
      }
      const j = index.size
      index.set(id, j)
      row[slot++] = j
      for (let t = 0; t < offsets.length; t++) {
        const X = a + offsets[t][0],
          Y = b + offsets[t][1]
        const face = Math.abs(X) > 170 || Math.abs(Y) > 170 ? 0 : board[(Y + 170) * 341 + X + 170]
        const p = faces[face].points
        freq[p]++
        if (face >= 61 && face <= 81) doubles[j * 51 + p]++
      }
      for (let p = 0; p <= 60; p++)
        if (freq[p]) {
          key[end] = p
          count[end++] = freq[p]
          freq[p] = 0
        }
      ends[j + 1] = end
    }
  const size = index.size,
    values = new Uint32Array(size)
  // Fill a row vector for a given continuation payoff.
  function fill(score, scale, pay, limit = size) {
    for (let j = 0; j < limit; j++) {
      let v = score <= 50 ? doubles[51 * j + score] * scale : 0
      if (pay !== null) {
        for (let t = ends[j]; t < ends[j + 1]; t++) v += count[t] * pay[key[t]]
      }
      values[j] = v
    }
  }
  function at(i, worst) {
    let v = values[row[i * width]]
    if (worst) for (let t = 1; t < width && v; t++) v = Math.min(v, values[row[i * width + t]])
    return v
  }
  return { fill, at }
}
function payoff(previous, s, field) {
  if (!previous) return null
  const p = new Uint32Array(61)
  for (let j = 0; j <= Math.min(60, s - 2); j++) p[j] = previous[s - j][field]
  return p
}
function replayAt(x, y, moves, bag, s, scale, pay) {
  return moves.map(([dx, dy]) => {
    let count = 0
    for (const [u, v] of bag) {
      const f = faces[region(x + dx + u, y + dy + v)]
      count += f.points === s && f.double ? scale : (pay?.[f.points] ?? 0)
    }
    return { dx, dy, count }
  })
}
export function table(offsets, drift) {
  check(offsets, drift)
  const { fill, at } = kernel(offsets, drift, targets),
    out = {},
    moves = shifts(drift)
  for (const strategy of strategies) {
    const worst = strategy !== 'nominal',
      primary = worst ? 'worst' : 'plain',
      other = worst ? 'plain' : 'worst'
    const limit = strategy === 'centres' ? centres : actions
    const layers = (out[strategy] = [null])
    for (let t = 1; t <= 3; t++) {
      const scale = offsets.length ** (t - 1),
        prev = layers[t - 1],
        layer = [null, null]
      for (let s = 2; s <= 170; s++) {
        let top = -1,
          best = 0
        if (s <= 50 + 60 * (t - 1)) {
          fill(
            s,
            scale,
            payoff(prev, s, primary),
            limit === centres ? centres * moves.length : undefined,
          )
          for (let i = 0; i < limit; i++) {
            const v = at(i, worst)
            if (v > top) {
              top = v
              best = i
            }
          }
        } else top = 0
        const [x, y] = targets[best]
        const alt = replayAt(
          x,
          y,
          worst ? [[0, 0]] : moves,
          offsets,
          s,
          scale,
          payoff(prev, s, other),
        )
        layer.push({ x, y, [primary]: top, [other]: Math.min(...alt.map((a) => a.count)) })
      }
      layers.push(layer)
    }
  }
  return out
}
// Evaluate a frozen policy on an independent bag, including previously
// unvisited states. No new aiming decisions are fitted on the test bag.
export function evaluate(layers, offsets, drift) {
  check(offsets, drift)
  const result = [null]
  for (let t = 1; t <= 3; t++) {
    const prev = result[t - 1],
      scale = offsets.length ** (t - 1),
      layer = [null, null]
    for (let s = 2; s <= 170; s++) {
      const { x, y } = layers[t][s]
      const a = replayAt(x, y, shifts(drift), offsets, s, scale, payoff(prev, s, 'worst'))
      const b = replayAt(x, y, [[0, 0]], offsets, s, scale, payoff(prev, s, 'plain'))
      layer.push({ x, y, worst: Math.min(...a.map((a) => a.count)), plain: b[0].count })
    }
    result.push(layer)
  }
  return result
}
let cached, last, replayKey, replay
export function solve(input) {
  validate(input)
  const { score: s, darts: t, offsets, drift } = input
  const k = JSON.stringify([offsets, drift])
  if (k !== last) {
    cached = table(offsets, drift)
    last = k
  }
  const scale = offsets.length ** (t - 1),
    result = { input: structuredClone(input), den: scale * offsets.length }
  for (const strategy of strategies) {
    const layers = cached[strategy],
      choice = layers[t][s],
      { x, y } = choice,
      prev = layers[t - 1]
    const rows = replayAt(x, y, shifts(drift), offsets, s, scale, payoff(prev, s, 'worst'))
    const { dx, dy } = rows.find((a) => a.count === choice.worst)
    const bins = new Map()
    for (const [u, v] of offsets) {
      const { label, points, double } = hit(x + dx + u, y + dy + v)
      const remaining = s - points
      const status =
        remaining === 0 && double ? 'finish' : remaining < 2 ? 'bust' : t === 1 ? 'expired' : 'play'
      const aim = status === 'play' ? prev[remaining] : null
      const next = aim ? { ...aim, label: hit(aim.x, aim.y).label, den: scale } : null
      if (!bins.has(label)) bins.set(label, { label, points, n: 0, remaining, status, next })
      bins.get(label).n++
    }
    result[strategy] = {
      ...choice,
      label: hit(x, y).label,
      shifts: rows,
      branches: [...bins.values()].sort((a, b) => b.n - a.n || b.points - a.points),
    }
  }
  if (input.validation) {
    const testKey = JSON.stringify([k, input.validation])
    if (testKey !== replayKey) {
      const next = {}
      for (const strategy of strategies)
        next[strategy] = evaluate(cached[strategy], input.validation, drift)
      replay = next
      replayKey = testKey
    }
    result.validation = { den: input.validation.length ** t }
    for (const strategy of strategies) result.validation[strategy] = { ...replay[strategy][t][s] }
  }
  return result
}
export const report = (r) => ({ format: 'finishwire-1', ...r })
