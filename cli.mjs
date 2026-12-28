import { readFileSync, statSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { report, solve } from './engine.mjs'
import { examples, validationBags } from './examples.mjs'
function read(file) {
  if (!file || statSync(file).size > 250000) throw Error('Expected JSON file up to 250000 bytes')
  return JSON.parse(readFileSync(file, 'utf8'))
}
try {
  const args = process.argv.slice(2)
  if (args.length === 2 && args[0] === '--verify') {
    const r = read(args[1])
    if (!isDeepStrictEqual(r, JSON.parse(JSON.stringify(report(solve(r.input))))))
      throw Error('Report mismatch')
    console.log('Verified all three strategies and first-dart branches')
  } else if (args.length < 2) {
    const { en, zh, ...input } = examples[0]
    input.validation = validationBags[0]
    if (args[0] === '--double-one') input.score = 2
    const data = args.length && args[0] !== '--double-one' ? read(args[0]) : input
    console.log(JSON.stringify(report(solve(data)), null, 2))
  } else throw Error('Usage: node cli.mjs [INPUT.json | --double-one | --verify REPORT.json]')
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
