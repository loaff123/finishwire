import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { examples } from '../examples.mjs'
const path = process.env.CAPTURE
mkdirSync(path, { recursive: true })
const root = process.env.STATIC_ROOT
const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript' }
const files = ['index.html', 'app.mjs', 'style.css', 'engine.mjs', 'examples.mjs', 'worker.mjs']
const server = createServer((req, res) => {
  const name = req.url === '/finishwire/' ? 'index.html' : req.url.slice('/finishwire/'.length)
  if (!req.url.startsWith('/finishwire/') || !files.includes(name)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'content-type': types[name.split('.').at(-1)] + '; charset=utf-8' })
  res.end(readFileSync(root + '/' + name))
})
if (!process.argv[2]) await new Promise((done) => server.listen(0, '127.0.0.1', done))
const url = process.argv[2] ?? 'http://127.0.0.1:' + server.address().port + '/finishwire/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
})
console.log('Chromium', browser.version(), url)
try {
  for (const width of [1280, 390, 320]) {
    const mobile = width < 500
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(15000)
    const errors = [],
      seen = new Set()
    page.on('requestfailed', (r) => errors.push(r.url()))
    page.on('response', (r) => {
      if (r.status() >= 400 || !r.url().startsWith(url)) errors.push(r.url())
      seen.add(r.url().slice(url.length) || 'index.html')
    })
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    const el = (s) => page.locator(s)
    const txt = (s) => el(s).innerText()
    const hit = (s) => (mobile ? el(s).tap() : el(s).click())
    const snap = async (name) => {
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width + ' ' + name,
      )
      await page.screenshot({ path: path + '/' + width + '-' + name + '.png', fullPage: true })
    }
    const axe = async () => {
      const violations = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((v) => [
          v.id,
          v.impact,
          v.nodes.map((n) => n.target),
        ]),
      )
      if (violations.length) console.log(width, JSON.stringify(violations))
      assert.deepEqual(
        violations.filter((v) => ['serious', 'critical'].includes(v[1])),
        [],
      )
    }
    const save = async (name) => {
      const [d] = await Promise.all([page.waitForEvent('download'), hit('#download')])
      const f = path + '/' + width + '-' + name + '.json'
      await d.saveAs(f)
      return JSON.parse(readFileSync(f))
    }
    await page.goto(url)
    await el('#ready').waitFor()
    assert.deepEqual([...seen].sort(), [...files].sort())
    await page.reload()
    await el('#ready').waitFor()
    assert.equal(await el('html').getAttribute('lang'), 'en')
    assert.equal(await txt('#aim'), 'S12')
    assert.equal(await txt('#worst'), '5.71%')
    assert.match(await txt('#trial'), /4.11%/)
    await snap('demo')
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    await axe()
    await page.keyboard.press('Tab')
    assert(await el('#guide').evaluate((e) => e === document.activeElement))
    await page.keyboard.press('Enter')
    await el('#method').waitFor()
    await page.keyboard.press('Escape')
    assert.deepEqual((await save('demo')).input.offsets, examples[0].offsets)
    await hit('#nominal')
    assert.equal(await txt('#aim'), 'S9')
    await hit('#centres')
    assert.equal(await txt('#aim'), 'T7')
    await hit('#robust')
    await hit('#scatter')
    assert.equal(await el('#overlay circle').count(), 3)
    await hit('#branches button:first-of-type')
    assert.equal(await el('#darts').inputValue(), '2')
    await hit('#undo')
    assert.equal(await el('#score').inputValue(), '62')
    await el('#score').fill('0')
    assert(await el('#download').isDisabled())
    await el('#score').fill('2')
    await hit('#lang')
    assert.equal(await el('html').getAttribute('lang'), 'zh-Hans')
    assert.equal((await save('two')).robust.worst, 2126976)
    await snap('zh')
    await axe()
    await hit('#edit')
    await el('#offsets').fill('2,')
    await hit('#apply')
    assert.match(await txt('#error'), /512/)
    await el('#offsets').fill('0,0')
    await el('#fresh').fill('501,0')
    await hit('#apply')
    assert(await el('#editor').isVisible())
    await el('#fresh').fill('0,0\n500,500')
    await hit('#apply')
    await el('#darts').selectOption('1')
    await el('#drift').selectOption('0')
    await el('#ready').waitFor()
    assert.equal(await txt('#worst'), '100%')
    assert.equal((await save('custom')).validation.robust.worst, 1)
    await hit('#lang')
    await el('#profile').selectOption('2')
    assert.equal(await el('#score').inputValue(), '81')
    await el('#ready').waitFor()
    assert.equal(await txt('#aim'), 'T15')
    await snap('restored')
    await el('#profile').selectOption('1')
    await el('#score').fill('159')
    await el('#darts').selectOption('3')
    await el('#ready').waitFor()
    assert.equal(await txt('#worst'), '0%')
    assert(await el('#zero').isVisible())
    assert.equal(await txt('#aim'), '—')
    assert.equal(await el('#overlay circle').count(), 0)
    assert.equal((await save('bogey')).input.score, 159)
    assert.deepEqual(errors, [])
    console.log(
      width,
      'OK reload, all assets, keyboard, shifts, branch, undo, validation, editor, two axe runs, four exports',
    )
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
