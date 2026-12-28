import { solve } from './engine.mjs'

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ id: data.id, result: solve(data.input) })
  } catch {
    self.postMessage({ id: data.id, failed: true })
  }
}
