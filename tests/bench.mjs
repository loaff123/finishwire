import assert from 'node:assert/strict'
import { cpus, arch, platform } from 'node:os'
import { actions, table, evaluate } from '../engine.mjs'
import { sample, models, examples } from '../examples.mjs'
const methods = ['robust', 'nominal', 'centres']
function compare(tab, n) {
  const scores = [[], []]
  for (let t = 1; t <= 3; t++)
    for (let s = 2; s <= 170; s++) {
      const [r, b, c] = methods.map((k) => tab[k][t][s])
      for (const a of [r, b, c]) assert(a.worst >= 0 && a.worst <= a.plain && a.plain <= n ** t)
      for (const [i, alt] of [b, c].entries())
        scores[i].push({ s, t, pp: (100 * (r.worst - alt.worst)) / n ** t })
    }
  return scores.map((list) => ({
    win: list.filter((v) => v.pp > 0).length,
    loss: list.filter((v) => v.pp < 0).length,
    meanPP: list.reduce((a, b) => a + b.pp, 0) / list.length,
    smallest: list.sort((a, b) => a.pp - b.pp)[0],
    largest: list.at(-1),
  }))
}
const cases = []
for (const [i, { score, darts, drift, offsets }] of examples.entries()) {
  const fitted = table(offsets, drift)
  const train = compare(fitted, offsets.length)
  for (const a of train) assert(a.loss === 0 && a.win > 0)
  for (const k of methods) assert.deepEqual(evaluate(fitted[k], offsets, drift), fitted[k])
  const tests = []
  for (let j = 0; j < 8; j++) {
    const seed = 90210 + i * 100 + j
    const fresh = sample(models[i], seed, 512)
    const replay = Object.fromEntries(methods.map((k) => [k, evaluate(fitted[k], fresh, drift)]))
    tests.push({
      seed,
      comparison: compare(replay, fresh.length),
      demo: methods.map((k) => replay[k][darts][score].worst / fresh.length ** darts),
    })
  }
  cases.push({ i, score, darts, drift, train, tests })
}
console.log(
  JSON.stringify(
    {
      node: process.version,
      cpu: cpus()[0].model,
      arch: arch(),
      os: platform(),
      actions,
      methods,
      cases,
    },
    null,
    2,
  ),
)
