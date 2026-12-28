import { report, hit } from './engine.mjs'
import { examples, validationBags } from './examples.mjs'

const $ = (id) => document.getElementById(id)
const set = (id, v) => ($(id).textContent = v)
let zh = false,
  policy = 'robust',
  result,
  custom,
  profile = 0
const back = []
const t = (en, cn) => (zh ? cn : en)
const pct = (n, d = result.den) => {
  if (n === 0 || n === d) return n === 0 ? '0%' : '100%'
  const p = (100 * n) / d
  return p < 0.01 ? '&lt;0.01%' : p > 99.99 ? '&gt;99.99%' : p.toFixed(2) + '%'
}
const names = () => ({
  robust: t('Robust', '抗偏移'),
  nominal: t('Nominal', '无偏移优化'),
  centres: t('Centres', '仅中心'),
})
const descriptions = () => ({
  robust: t(
    'Maximises the worst case across the grid and target centres.',
    '在网格和靶区中心上，使最差情形的成功率最大。',
  ),
  nominal: t(
    'Aims for the highest chance without drift. The worst column tests those same decisions under drift.',
    '按全程无偏移优化。最差列列出同一策略在不利偏移下的表现。',
  ),
  centres: t(
    'Maximises the worst case using only rounded target centres.',
    '仅用取整的靶区中心瞄准，最大化最差情形下的成功率。',
  ),
})
const textSpans = (xs) => xs.map((x) => `<span>${x}</span>`).join('')

function setupBoard() {
  const polar = (a, r) => [Math.sin((a * Math.PI) / 10) * r, -Math.cos((a * Math.PI) / 10) * r]
  let svg =
    '<circle r="204" fill="#0b181a" stroke="#567573" stroke-width="1.5"/><circle r="199" fill="none" stroke="#2d4240"/>'
  for (let i = 0; i < 20; i++) {
    const color = i % 2 ? '#117764' : '#d45739'
    const single = i % 2 ? '#f2e6ca' : '#243032'
    for (const [lo, hi, c] of [
      [15.9, 99, single],
      [99, 107, color],
      [107, 162, single],
      [162, 170, color],
    ]) {
      const a = i - 0.5,
        b = i + 0.5
      svg += `<path fill="${c}" stroke="#adb9ac" stroke-width=".65" d="M${polar(a, lo)}L${polar(a, hi)}A${hi} ${hi} 0 0 1 ${polar(b, hi)}L${polar(b, lo)}A${lo} ${lo} 0 0 0 ${polar(a, lo)}Z"/>`
    }
    const [x, y] = polar(i, 185)
    const { points } = hit(x * 0.75, -y * 0.75)
    svg += `<text x="${x}" y="${y + 6}" fill="#fff6df" font-size="18" font-weight="bold" text-anchor="middle">${points}</text>`
  }
  $('board').innerHTML =
    svg +
    '<g stroke="#adb9ac" stroke-width=".7"><circle r="15.9" fill="#117764"/><circle r="6.35" fill="#d45739"/></g><g id="overlay"/>'
}
function arbitrary(a, k) {
  return (k === 'nominal' ? a.plain : a.worst) === 0
}
function draw() {
  if (arbitrary(result[policy], policy)) {
    $('overlay').replaceChildren()
    $('board').setAttribute('aria-label', t('Board without a recommended aim', '靶面无推荐瞄点'))
    return
  }
  const { x, y, label } = result[policy]
  const dots = $('scatter').checked
    ? result.input.offsets
        .map(([u, v]) =>
          (u + x) ** 2 + (v + y) ** 2 <= 170 ** 2
            ? `<circle cx="${u + x}" cy="${-v - y}" r="2.05"/>`
            : '',
        )
        .join('')
    : ''
  const cross = '<circle r="10"/><path d="M0 -17V-6M0 6V17M-17 0H-6M6 0H17"/>'
  $('overlay').innerHTML =
    `<g fill="#95eeff" stroke="#0b2633" stroke-width=".8" opacity=".82">${dots}</g>
  <g transform="translate(${x} ${-y})" fill="none" stroke-linecap="round"><g stroke="#241b11" stroke-width="4.5">${cross}</g>
  <g stroke="#ffbd45" stroke-width="2.4">${cross}</g><circle r="3" fill="#ffbd45" stroke="#241b11"/></g>`
  $('board').setAttribute(
    'aria-label',
    t('Aim at ', '瞄点 ') + label + ' · x ' + x + ' mm, y ' + y + ' mm',
  )
}
function shift({ dx, dy }) {
  return dx > 0
    ? t('Right', '右')
    : dx < 0
      ? t('Left', '左')
      : dy > 0
        ? t('Up', '上')
        : dy < 0
          ? t('Down', '下')
          : t('None', '无')
}
function display() {
  const r = result,
    a = r[policy]
  draw()
  set('aimtitle', names()[policy] + t(' aim', '瞄点'))
  const none = arbitrary(a, policy)
  set('aim', none ? '—' : a.label)
  set('position', none ? t('No positive optimum', '无有效瞄点') : `x ${a.x} · y ${a.y} mm`)
  $('worst').innerHTML = pct(a.worst)
  set('fraction', a.worst.toLocaleString('en-US') + ' / ' + r.den.toLocaleString('en-US'))
  $('zero').hidden = a.worst !== 0
  set(
    'zero',
    none
      ? t(
          'All aims tie at zero for this objective. Check Nominal for a chance without drift. Replay and branches use DB as a tie example.',
          '当前目标下所有瞄点均为零。可查看无偏移优化。复核和分支以并列的内牛眼为例。',
        )
      : t('A shift can prevent a finish.', '某种偏移会令该策略无法收尾。'),
  )
  for (const [key, name] of Object.entries(names())) {
    const p = r[key]
    $(key).innerHTML = textSpans([
      name,
      arbitrary(p, key) ? '—' : p.label,
      pct(p.worst),
      pct(p.plain),
    ])
    $(key).setAttribute('aria-pressed', String(policy === key))
  }
  const diagonal = !none && Math.abs(a.x) === Math.abs(a.y) && Math.abs(a.x) >= 12
  set(
    'explain',
    descriptions()[policy] +
      (diagonal
        ? t(
            ' Aim on the dividing wire. The label uses the clockwise side.',
            ' 瞄点位于分界线上，标签按顺时针一侧计算。',
          )
        : ''),
  )
  const v = result.validation
  set(
    'trialNote',
    v
      ? t(
          'Same aims at every score, tested on ' +
            result.input.validation.length +
            (profile === 'custom' ? ' separate offsets.' : ' fresh simulated throws.') +
            ' Higher is better. The best strategy can change.',
          '每个比分沿用原瞄点，用 ' +
            result.input.validation.length +
            (profile === 'custom' ? ' 个单独输入的落点' : ' 个新模拟落点') +
            ' 复算。数值越大越好，策略排名可能改变。',
        )
      : t(
          'Add a second set under Edit offsets to test the same aims on other throws.',
          '在编辑误差中添加另一组落点，复核原瞄点。',
        ),
  )
  $('trial').innerHTML = v
    ? Object.entries(names())
        .map(([k, name]) => '<div>' + name + '<b>' + pct(v[k].worst, v.den) + '</b></div>')
        .join('')
    : ''

  const low = a.shifts.find((s) => s.count === a.worst)
  const max = Math.max(1, ...a.shifts.map((s) => s.count))
  $('shifts').innerHTML = a.shifts
    .map(
      (s) =>
        `<div class="${s === low ? 'low' : ''}">${pct(s.count)}<i style="--pct:${(100 * s.count) / max}%"></i><span>${s === low ? '◆ ' : ''}${shift(s)}</span></div>`,
    )
    .join('')
  const states = {
    bust: t('Bust', '爆镖'),
    expired: t('Visit ends', '本轮结束'),
    finish: t('Finish', '收尾成功'),
  }
  const dir = shift(low) + (low.dx || low.dy ? ' ' + r.input.drift + ' mm' : '')
  set(
    'outcome',
    t(
      `First shift · ${dir}. Outcomes across ${r.input.offsets.length} throws. Select a row with an arrow to plan the next dart.`,
      `首镖偏移 · ${dir}。共 ${r.input.offsets.length} 个落点，选择带箭头的行继续规划下一镖。`,
    ),
  )
  $('branches').innerHTML = a.branches
    .map(({ label, n, remaining, status, next }) => {
      const cells = textSpans([
        label,
        n,
        status === 'bust' ? '—' : remaining,
        next ? (arbitrary(next, policy) ? '—' : next.label) : states[status],
        next ? pct(next.worst, next.den) + ' →' : '—',
      ])
      return next
        ? `<button class="branch" data-score="${remaining}">${cells}</button>`
        : `<div class="branch">${cells}</div>`
    })
    .join('')
  $('branches').scrollTop = 0
  $('undo').disabled = !back.length
}
function pattern() {
  return profile === 'custom' ? custom : examples[profile]
}
// Keep only the latest pending input while the worker builds its table.
const worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
let ticket = 0,
  running = false,
  pending,
  broken = false
function send() {
  if (running || !pending || broken) return
  running = true
  worker.postMessage({ id: pending.id, input: pending.input })
  pending = null
}
function failure() {
  set(
    'message',
    t('Calculation failed. Reload or check the input.', '计算失败，请刷新或检查输入。'),
  )
}
worker.onerror = () => {
  broken = true
  failure()
}
let focusAfter
worker.onmessage = ({ data }) => {
  running = false
  if (data.id === ticket) {
    if (data.failed) failure()
    else {
      result = data.result
      display()
      set('message', '')
      $('ready').hidden = false
      $('download').disabled = false
      if (focusAfter) {
        $(policy).focus({ preventScroll: true })
        $('ready').scrollIntoView({ block: 'start' })
      }
    }
  }
  send()
}
function calculate(focus = false) {
  ticket++
  pending = null
  focusAfter = focus
  $('ready').hidden = true
  $('download').disabled = true
  if (!$('score').checkValidity()) {
    set('message', t('Enter a whole score from 2 to 170.', '请输入 2 至 170 的整数分数。'))
    return
  }
  if (broken) return failure()
  set('message', t('Comparing strategies…', '正在比较策略…'))
  pending = {
    id: ticket,
    input: {
      score: Number($('score').value),
      darts: Number($('darts').value),
      drift: Number($('drift').value),
      offsets: pattern().offsets,
      ...(profile === 'custom'
        ? custom.validation
          ? { validation: custom.validation }
          : {}
        : { validation: validationBags[profile] }),
    },
  }
  send()
}
function localise() {
  document.documentElement.lang = t('en', 'zh-Hans')
  document.title = 'FinishWire · ' + t('Checkout planner', '飞镖收尾规划')
  for (const el of document.querySelectorAll('[data-en]'))
    el.textContent = t(el.dataset.en, el.dataset.zh)
  $('lang').lang = t('zh-Hans', 'en')
  set('lang', t('简中', 'EN'))
  $('profile').replaceChildren(...examples.map((ex, i) => new Option(t(ex.en, ex.zh), i)))
  if (custom) $('profile').add(new Option(t('Custom', '自定义'), 'custom'))
  $('profile').value = profile
}
function state(s) {
  $('score').value = s.score
  $('darts').value = s.darts
}
function start() {
  state(pattern())
  $('drift').value = pattern().drift
  back.length = 0
  policy = 'robust'
  calculate()
}
function move(s) {
  state(s)
  calculate(true)
}
for (let d = 0; d <= 12; d++) $('drift').add(new Option(d + ' mm', d))
for (const key of Object.keys(names()))
  $(key).onclick = () => {
    policy = key
    display()
  }
$('scatter').onchange = draw
$('profile').onchange = () => {
  profile = $('profile').value
  start()
}
for (const id of ['score', 'darts', 'drift'])
  $(id).oninput = () => {
    back.length = 0
    calculate()
  }
$('branches').onclick = (e) => {
  const target = e.target.closest('button')
  if (!target) return
  back.push({ ...result.input, policy })
  move({ score: target.dataset.score, darts: result.input.darts - 1 })
}
$('undo').onclick = () => {
  const s = back.pop()
  policy = s.policy
  move(s)
}
$('lang').onclick = () => {
  zh = !zh
  localise()
  calculate()
}
$('guide').onclick = () => $('method').showModal()
for (const b of document.querySelectorAll('[data-close]'))
  b.onclick = () => b.closest('dialog').close()
$('edit').onclick = () => {
  $('offsets').value = pattern()
    .offsets.map((pair) => pair.join(','))
    .join('\n')
  $('fresh').value =
    custom && profile === 'custom' && custom.validation
      ? custom.validation.map((pair) => pair.join(',')).join('\n')
      : ''
  set('error', '')
  $('editor').showModal()
}
function parse(value) {
  if (value.length > 32000) {
    set('error', t('Input too long.', '内容过长。'))
    return
  }
  const rows = value.trim().split(/\r?\n/)
  const offsets = rows.map((line) => line.split(',').map(Number))
  if (
    rows.length > 512 ||
    rows.some(
      (line, i) =>
        !/^\s*[+-]?\d+\s*,\s*[+-]?\d+\s*$/.test(line) || offsets[i].some((u) => Math.abs(u) > 500),
    )
  ) {
    set(
      'error',
      t(
        'Check each x,y pair (−500 to 500), up to 512 lines.',
        '请检查每行 x,y 格式和范围（−500 至 500），最多 512 行。',
      ),
    )
    return
  }
  return offsets
}
$('apply').onclick = () => {
  const offsets = parse($('offsets').value)
  const validation = $('fresh').value.trim() ? parse($('fresh').value) : null
  if (!offsets || validation === undefined) return
  custom = {
    offsets,
    validation,
    score: $('score').checkValidity() ? Number($('score').value) : examples[0].score,
    darts: Number($('darts').value),
    drift: Number($('drift').value),
  }
  profile = 'custom'
  $('editor').close()
  back.length = 0
  localise()
  calculate()
}
$('download').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report(result), null, 2)], { type: 'application/json' }),
  )
  link.download = 'finishwire-' + result.input.score + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
setupBoard()
localise()
start()
