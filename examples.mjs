// A deterministic practice bag. The covariance fits are published estimates,
// not raw throws. Round only after applying the Cholesky factor.
export function sample([xx, xy, yy], seed, n) {
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) + 0.5) / 4294967296
  const a = Math.sqrt(xx),
    b = xy / a,
    c = Math.sqrt(yy - b * b)
  return Array.from({ length: n }, () => {
    const r = Math.sqrt(-2 * Math.log(rand())),
      theta = 2 * Math.PI * rand()
    const u = r * Math.cos(theta),
      v = r * Math.sin(theta)
    return [Math.round(a * u) || 0, Math.round(b * u + c * v) || 0]
  })
}
export const models = [
  [320.5, -154.2, 1530.9],
  [1820.6, -471.1, 4702.2],
  [81, 12, 121],
]
export const examples = [
  { en: 'Tall · simulated', zh: '纵向散布 · 模拟', score: 62, darts: 3, drift: 4 },
  { en: 'Wide · simulated', zh: '大范围散布 · 模拟', score: 40, darts: 2, drift: 6 },
  { en: 'Tight · simulated', zh: '密集落点 · 模拟', score: 81, darts: 3, drift: 4 },
].map((ex, i) => ({ ...ex, offsets: sample(models[i], 35100 + i, 256) }))

export const validationBags = models.map((model, i) => sample(model, 90210 + i * 100, 512))
