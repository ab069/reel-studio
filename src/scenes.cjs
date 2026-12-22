const cast = require('./rigs/cast.cjs')
const bird = require('./rigs/bird.cjs')
const worker = require('./rigs/worker.cjs')
const station = require('./rigs/station.cjs')
const acting = require('./rigs/acting.cjs')
const { direct } = require('./direct.cjs')
const { isCookie } = require('./brief.cjs')
const { levelAt, chatter } = require('./sound.cjs')
const { sin, cos, PI } = Math
const navy = '#171932',
  milk = '#fff7dd',
  teal = '#82edd0'
const unit = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => unit(x) ** 2 * (3 - 2 * unit(x))
function box(g, x, y, w, h, r, color, stroke) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = color
  g.fill()
  if (stroke) {
    g.lineWidth = 5
    g.strokeStyle = stroke
    g.stroke()
  }
}
function dot(g, x, y, r, color, stroke) {
  g.beginPath()
  g.arc(x, y, Math.max(0.01, r), 0, 2 * PI)
  g.fillStyle = color
  g.fill()
  if (stroke) {
    g.lineWidth = 4
    g.strokeStyle = stroke
    g.stroke()
  }
}
function words(g, copy, x, y, width, pt, color, rows = 2, face = 'StudioBlack') {
  const tokens = copy.split(/\s+/)
  let lines = []
  for (; pt >= 9; pt--) {
    g.font = pt + 'px ' + face
    lines = ['']
    for (const token of tokens) {
      const line = (lines.at(-1) + ' ' + token).trim()
      if (g.measureText(line).width > width && lines.at(-1)) lines.push(token)
      else lines[lines.length - 1] = line
    }
    if (lines.length <= rows && lines.every((l) => g.measureText(l).width <= width)) break
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = color
  lines.forEach((s, i) => g.fillText(s, x, y + (i - (lines.length - 1) / 2) * pt * 1.13, width))
}
function story({ g, t, p, b }) {
  const a = cast(g, t),
    open = ease((p - 0.54) * 6),
    hop = Math.sin(PI * ease((p - 0.56) * 3.6))
  const worry = p < 0.27 ? 'shock' : p < 0.55 ? 'mad' : p < 0.8 ? 'fear' : 'blank'
  const shake = (1 - open) * Math.max(0, sin(t * 4)) ** 8
  a.mountainView(17 * t)
  a.carpet(603, '#916499', '#482d61')
  a.lights(254)
  a.performer(146, 622, {
    s: 1.02,
    m: worry,
    aim: 1,
    lean: 17 - 32 * hop,
    crouch: 15 * shake,
    twist: -hop * 0.2,
    right: p > 0.3 && p < 0.55 ? [235, 491] : undefined,
  })
  a.ground(373, 625, 108)
  a.carton(365 + 8 * shake * sin(t * 47), 543, 0.94, open, '')
  if (open > 0.02) {
    a.smudge(368, 537 - 105 * hop, 0.86 * open, {
      m: p > 0.81 ? 'happy' : 'peek',
      tilt: 0.17 * cos(t * 5),
      aim: -1,
    })
    a.flecks(362, 440, b.duration * 0.59, 115, [b.accent, teal, milk, '#fc5730'])
  }
  box(g, 329, 533, 76, 44, 6, milk, navy)
  words(g, p > 0.77 ? 'RETURN' : '?', 367, 557, 66, 25, navy, 1)
}
function match({ g, t, p, b }) {
  const a = bird(g),
    won = p >= 0.75
  const tile = (x, y, n, correct) => {
    box(g, x - 62, y - 62, 124, 124, 24, correct && won ? teal : milk, navy)
    a.star(x, y, 49, b.accent, navy)
    for (let j = 0; j < n; j++) box(g, x - 18, y - 3 + (j - (n - 1) / 2) * 10, 36, 6, 3, navy)
  }
  const jump = won ? Math.abs(sin(8 * t)) * 13 : 0
  a.nib({
    x: 158,
    y: 469 - jump,
    a: sin(3 * t) * 0.06,
    s: 0.77,
    h: 0.77,
    eye: won ? 'happy' : 'want',
    lookX: 0.55,
    lookY: 0.25,
    open: 0.22 + 0.18 * cos(6 * t),
    flap: 0.3 * sin(7 * t),
    toe: 0,
    flex: 0.12 * sin(5 * t),
    turn: 4,
    blink: t % 3 < 0.13 ? 1 : 0,
  })
  tile(359, 372, 2, false)
  ;[1, 2, 3].forEach((n, i) => tile(112 + i * 158, 566, n, i === 1))
  if (won)
    for (let i = 0; i < 6; i++)
      a.spark(
        270 + 87 * cos((i * PI) / 3),
        566 + 83 * sin((i * PI) / 3),
        8 + sin(8 * t + i) * 3,
        milk,
      )
}
function count({ g, t, p, b }) {
  const a = worker(g),
    win = ease((p - 0.74) * 12)
  box(g, 64, 274, 398, 122, 25, navy, milk)
  for (let i = 0; i < 3; i++) {
    const x = 143 + i * 127,
      k = ease((p - i * 0.21 + 0.035) * 11)
    dot(g, x, 335, 45, '#30385b')
    if (k > 0)
      a.bolt(x, 335, 1.25 * k, 0.13 * cos(4 * t + i) * (1 - k), win ? teal : b.accent, milk, 2.5)
  }
  a.push(265, 576, 0, 0.56)
  a.leg(-31, 4, -36, 43, -49, 91, 0)
  a.leg(27, 5, 39, 44, 48, 91, 0)
  a.arm(-41, -63, -105, -13, -53, -17, -1)
  a.suit()
  a.push(0, -151, 0.07 * sin(4 * t))
  a.head(win ? 'joy' : 'happy', 0.2, -0.5, t % 3 > 0.12 ? 0 : 1, 0.1 * sin(3 * t), 0.65, 5)
  a.pop()
  a.arm(43, -57, 112, -39, 132 + 15 * sin(t * 6), -113 - 32 * win, 1, true)
  a.pop()
  if (win)
    for (let j = 0; j < 10; j++)
      a.glint(268 + 204 * cos((j * PI) / 5), 452 + 140 * sin((j * PI) / 5), 8 + 4 * cos(t * 8 + j))
}
function puzzle({ g, t, p, b }) {
  const a = station(g, t),
    hide = ease((p - 0.52) * 5)
  box(g, 18, 256, 504, 302, 34, milk, navy)
  for (let i = 0; i < 2; i++) {
    const x = i ? 390 : 150,
      y = 405
    if (hide < 1)
      for (let j = 0; j < 8; j++) {
        const theta = (j * PI) / 4,
          ring = i ? 56 : 81
        dot(g, x + cos(theta) * ring, y + sin(theta) * ring, (i ? 10 : 28) * (1 - hide), '#2667ad')
      }
    dot(g, x, y, 29, '#f45b22')
  }
  if (hide > 0.99)
    for (let y of [376, 434]) box(g, 103, y - 1, 334 * ease((p - 0.69) * 8), 2, 1, navy)
  a.inspector(270, 657, 0.55, t, 0, p > 0.74 ? 'wave' : 'idle', 0.055 * sin(t * 3))
  if (p > 0.74) a.rays(338, 576, 23, -0.42)
}
function explainer({ g, beat, u, i, b, t }) {
  const a = cast(g, t)
  for (let j = 0; j < 9; j++) {
    const theta = (j * PI) / 4.5 + t * 0.32
    const r = 175 + 13 * sin(3 * t + j)
    a.star(
      270 + r * cos(theta),
      457 + r * sin(theta),
      0.21 + 0.09 * sin(theta + t),
      j % 2 ? teal : b.accent,
      theta,
    )
  }
  g.save()
  g.translate(270, 456 + 8 * sin(3 * t))
  g.rotate((i % 2 ? 1 : -1) * (0.04 + 0.13 * (1 - ease(u * 4))))
  box(g, -194, -115, 401, 247, 28, navy)
  box(g, -202, -124, 401, 247, 28, milk, navy)
  dot(g, 0, -125, 36, b.accent, navy)
  words(g, String(i + 1), 0, -122, 55, 31, navy)
  words(g, beat.caption, 0, 8, 348, 44, navy, 3)
  box(g, -122, 90, 244 * unit(u * 2 + 0.02), 8, 4, '#fc6843')
  g.restore()
}
// Pip finds a bite in the last cookie. Vale has crumbs on the chin and something behind her back.
function cookie(g, x, y, r, bite) {
  g.save()
  g.translate(x, y)
  g.beginPath()
  if (bite) {
    g.arc(0, 0, r, -0.15, 2 * PI - 1.25)
    for (const [a, q] of [[-1.05, 0.62], [-0.7, 0.5], [-0.35, 0.62]]) g.arc(r * q * cos(a) * 1.25, r * q * sin(a) * 1.25, r * 0.24, a - 1.4, a + 1.4, true)
    g.closePath()
  } else g.arc(0, 0, r, 0, 2 * PI)
  g.fillStyle = '#e2a052'
  g.fill()
  g.lineWidth = 5
  g.strokeStyle = '#10303c'
  g.stroke()
  for (const [a, q] of [[2.6, 0.55], [1.5, 0.6], [3.9, 0.55], [0.6, 0.55], [0, 0.05]])
    dot(g, r * q * cos(a), r * q * sin(a), r * 0.13, '#5b2f2b')
  if (!bite) for (const a of [-1.9, -0.9]) dot(g, r * 0.6 * cos(a), r * 0.6 * sin(a), r * 0.13, '#5b2f2b')
  g.restore()
}
function kitchen(g) {
  box(g, -200, 100, 940, 508, 0, '#ffd9a0')
  for (let i = 0; i < 12; i++) box(g, -180 + i * 80, 100, 36, 508, 0, '#ffcf8c')
  box(g, 196, 262, 148, 128, 14, '#8fdcf0', '#10303c')
  dot(g, 306, 298, 15, '#fff7dc')
  box(g, 266, 262, 7, 128, 0, '#10303c')
  box(g, -200, 468, 940, 140, 0, '#e07a52')
  box(g, -200, 460, 940, 16, 0, '#10303c')
  for (let i = 0; i < 8; i++) box(g, -160 + i * 112, 494, 88, 92, 10, '#cd6643')
  box(g, -200, 608, 940, 200, 0, '#7f4a4d')
  box(g, -200, 604, 940, 8, 0, '#10303c')
}
function duo({ g, t, b, talk, acting }) {
  if (!isCookie(b.beats)) return dialogue({ g, t, b, talk, acting })
  const { actor, HANDS } = acting(g, t)
  const at = (i, dt = 0) => (i < b.beats.length ? b.beats[i].at + dt : b.duration + 1)
  const reveal = at(4, 0.35),
    given = ease((t - reveal) * 3.2)
  // Cut on each line. Wide to see both, close for the lie and the confession.
  const [cx, cy, zoom] =
    t < at(1) ? [270 - 8 * ease(t / 2), 458, 1.02 + 0.1 * ease(t / 2)]
    : t < at(2) ? [385, 440, 1.72 + 0.05 * (t - at(1))]
    : t < at(3) ? (t < at(2, 0.7) ? [160, 440, 1.75] : [282, 452, 1.18])
    : t < at(4) ? [385, 446, 1.6 + 0.05 * (t - at(3))]
    : [270, 456, 1.02 + 0.08 * ease((t - at(4)) / 2)]
  g.save()
  g.translate(270, 458)
  g.scale(zoom, zoom)
  g.translate(-cx, -cy)
  kitchen(g)
  if (given <= 0) cookie(g, 464, 560, 43)
  const crumbs = (x, y) => {
    for (const [dx, dy, r] of [[-30, -3, 5], [27, 4, 6], [-22, 9, 4], [33, -9, 4]])
      dot(g, x + dx, y + dy, r, '#b8702f', '#10303c')
  }
  const pip = [
    [0, { x: 148, y: 642, s: 0.98, e: 'shock', turn: 0.5, px: 0.7, py: 0.2, lean: -0.08, R: [70, -98], rh: 'grip', L: [-84, -150], lh: 'open' }],
    [at(0, 0.7), { e: 'angry', lean: 0.1, R: [76, -112], L: [-58, -66], lh: 'grip', px: 0.9, py: 0 }],
    [at(1, 0.4), { e: 'confused', px: 0.4, py: 0.5, ht: 0.1, lean: 0 }],
    [at(2), { e: 'confused', px: 0.9, py: 0.1, turn: 0.6, lean: 0.1 }],
    [at(2, 0.7), { e: 'angry', R: [34, -34], L: [122, -132], lh: 'point', body: 0.7, lean: 0.17, px: 1, ht: -0.04 }],
    [at(3, 0.5), { e: 'sad', L: [-40, -30], lh: 'rest', body: 0.2, lean: 0, ht: 0.12, py: 0.4 }],
    [at(4, 0.1), { e: 'worried', R: [70, -90], ht: 0, py: 0.1, px: 0.8 }],
    [reveal + 0.2, { e: 'shock', lean: -0.12, L: [-84, -160], lh: 'open' }],
    [reveal + 0.85, { e: 'happy', ...HANDS.cheer, R: [70, -170], rh: 'grip', lean: 0.04, px: 0.9, py: 0.2 }, { hop: 26 }],
  ]
  const vale = [
    [0, { x: 392, y: 642, s: 0.98, face: -1, e: 'calm', turn: 0.4, px: 0.5, L: [-66, -56], lh: 'grip', R: [46, -60], rh: 'rest', mark: crumbs }],
    [at(0, 0.8), { e: 'worried', px: 0.8, lean: -0.05 }],
    [at(1), { e: 'sly', turn: 0.3, px: -0.7, py: -0.4, ht: -0.08, R: [96, -84], rh: 'flat' }],
    [at(1, 1.1), { px: 0.8, py: 0, e: 'happy' }],
    [at(2, 0.75), { e: 'shock', lean: -0.14, R: [70, -40], rh: 'open', px: 0.5, py: 0.6 }],
    [at(3), { e: 'sad', turn: 0.2, px: 0.1, py: 0.9, ht: 0.14, R: [38, -40], rh: 'rest', lean: 0.04 }],
    [at(3, 1), { e: 'worried', px: 0.8, py: 0, ht: 0.02 }],
    [at(4), { e: 'sly', turn: 0.5, px: 0.9, lean: 0.05 }],
    [reveal, { e: 'happy', L: [60, -96], lh: 'grip', R: [112, -100], rh: 'grip', body: 0.5, lean: 0.12 }],
    [reveal + 1, { e: 'proud', lean: 0.04 }],
  ]
  actor('vale', vale, talk('vale'), given > 0 ? (l, r) => cookie(g, (l[0] + r[0]) / 2 + 4, (l[1] + r[1]) / 2 - 12, 43) : null)
  actor('pip', pip, talk('pip'), (l, r) => cookie(g, r[0] + 8, r[1] - 20, 27, true))
  if (t > at(2, 0.75) && t < at(2, 1.5)) {
    g.strokeStyle = '#fff7dc'
    g.lineWidth = 5
    for (const a of [-0.6, 0, 0.6]) {
      g.beginPath()
      g.moveTo(330 - 20 * cos(a), 520 + 30 * sin(a))
      g.lineTo(330 - 42 * cos(a), 520 + 52 * sin(a))
      g.stroke()
    }
  }
  g.restore()
}
// Any other duo script. The moods in brief.json choose the poses and the cuts.
function dialogue({ g, t, b, talk, acting }) {
  const { actor } = acting(g, t),
    { keys, shots } = direct(b)
  const [from, shot] = shots.findLast(([at]) => t >= at)
  const [cx, cy, zoom] = { two: [270, 456, 1.02], pip: [165, 440, 1.6], vale: [380, 440, 1.6] }[shot]
  const push = zoom + 0.05 * ease((t - from) / 2.4)
  g.save()
  g.translate(270, 458)
  g.scale(push, push)
  g.translate(-cx, -cy)
  kitchen(g)
  // Whoever speaks stands in front, so a pointing arm is never hidden.
  const who = b.beats.findLast((x) => t >= x.at).who
  for (const name of who === 'vale' ? ['pip', 'vale'] : ['vale', 'pip']) actor(name, keys[name], talk(name))
  g.restore()
}
const scenes = { duo, story, match, count, puzzle, explainer }

// Shared stage uses 540 by 960 units, with action between y=250 and y=660.
function frame(canvas, b, t, custom, prepared = false, levels = null) {
  const g = canvas.getContext('2d'),
    wide = b.format === 'wide',
    width = wide ? 960 : 540
  const p = t / b.duration,
    i = b.beats.findLastIndex((row) => t >= row.at),
    beat = b.beats[i]
  const u = (t - beat.at) / ((b.beats[i + 1]?.at ?? b.duration) - beat.at)
  g.save()
  g.scale(canvas.width / width, canvas.width / width)
  g.lineJoin = g.lineCap = 'round'
  if (b.type === 'orbit' && !custom) {
    const h = wide ? 540 : 960
    if (!prepared) require('../orbit/backend.cjs').paint(canvas, t)
    const shade = g.createLinearGradient(0, 0, 0, h)
    for (const [pos, color] of [
      [0, '#040921cd'],
      [0.3, '#04092100'],
      [0.65, '#04092100'],
      [1, '#040921f0'],
    ])
      shade.addColorStop(pos, color)
    g.fillStyle = shade
    g.fillRect(0, 0, width, h)
    g.shadowColor = '#030619'
    g.shadowBlur = 8
    words(g, b.title, width / 2, h * 0.12, width * 0.84, wide ? 32 : 41, 'white')
    words(
      g,
      beat.caption,
      width / 2,
      h * 0.83,
      width * 0.83,
      wide ? 26 : 30,
      'white',
      3,
      'StudioBold',
    )
    box(g, width * 0.14, h * 0.935, width * 0.72, 4, 2, '#ffffff48')
    box(g, width * 0.14, h * 0.935, width * 0.72 * p, 4, 2, b.accent)
    g.restore()
    return
  }
  const bg = g.createLinearGradient(0, 0, width, wide ? 540 : 960)
  const colors = {
    duo: ['#7b3b5e', '#2c2350'],
    orbit: ['#111827', '#060b20'],
    story: ['#663592', '#45275f'],
    match: ['#1f999b', '#06476a'],
    count: ['#304fba', '#191f59'],
    puzzle: ['#208b8b', '#103749'],
    explainer: ['#a14473', '#443077'],
  }
  colors[b.type].forEach((c, j) => bg.addColorStop(j, c))
  g.fillStyle = bg
  g.fillRect(0, 0, width, 960)
  for (let j = 0; j < 36; j++)
    dot(
      g,
      ((j * 91 + t * 6) % (width + 60)) - 30,
      (j * 137) % 960,
      2 + ((j * 23) % 13),
      '#ffffff14',
    )
  g.save()
  if (wide) g.translate(390, -187)
  g.beginPath()
  g.roundRect(14, 234, 512, 448, 38)
  g.clip()
  const draw = custom || scenes[b.type]
  // Mouth opening for a speaker, from voice.wav when there is one.
  const talk = (who) => (beat.who === who ? (levels ? levelAt(levels, t) : chatter(beat, t)) : 0)
  draw({ g, t, b, p, u, i, beat, cast, bird, worker, station, acting, talk, words, dot, box, scenes })
  g.restore()
  const cx = wide ? 210 : 270
  const textColor = milk
  words(g, b.title, cx, wide ? 147 : 146, wide ? 350 : 448, wide ? 36 : 44, textColor, 2)
  if (b.type !== 'explainer' || custom)
    words(
      g,
      beat.caption,
      cx,
      (wide ? 292 : 765) + 4 * (1 - ease(u * 6)),
      wide ? 340 : 442,
      wide ? 29 : 34,
      { pip: '#ffc79a', vale: '#a8ecd8' }[beat.who] || textColor,
      3,
      'StudioBold',
    )
  const count = b.beats.length,
    span = Math.min(wide ? 255 : 315, count * 56)
  const size = span / count
  for (let n = 0; n < count; n++)
    box(
      g,
      cx - span / 2 + n * size,
      wide ? 425 : 861,
      size * 0.83,
      8,
      4,
      n <= i ? b.accent : '#ffffff38',
    )
  g.restore()
}
module.exports = { frame, scenes }
