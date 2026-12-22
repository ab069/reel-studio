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
const mixTo = (a, b, k) => a + (b - a) * k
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
// Seconds since each quarter of the script began. Action keeps its speed whatever the line count or length.
function acts(b, t) {
  return [0, 1, 2, 3].map((k) => {
    const j = (k * b.beats.length) / 4,
      i = Math.floor(j),
      from = b.beats[i].at
    return t - from - (j - i) * ((b.beats[i + 1]?.at ?? b.duration) - from)
  })
}
// Each shot is [quarter, seconds into it, centre x, centre y, zoom]. The last one that has begun wins.
function camera(g, s, shots) {
  const [k, after, x, y, zoom] = shots.findLast(([k, after]) => s[k] >= after)
  const z = zoom * (1 + 0.05 * ease((s[k] - after) / 2.5))
  g.translate(270, 458)
  g.scale(z, z)
  g.translate(-x, -y)
}
const pulse = (x) => (x > 0 && x < 1 ? sin(PI * x) : 0)
function story({ g, t, b }) {
  const a = cast(g, t),
    s = acts(b, t),
    [, back, sneeze, out] = s
  const open = ease(out * 5),
    hop = pulse(out / 0.8),
    puff = [0.7, 1.9].map((at) => sneeze - at).find((x) => x > 0 && x < 0.7) ?? -1
  // Posted away to the right, then dropped back from above.
  const sent = back < 0 ? 420 * ease((s[0] - 1.3) * 1.5) : 0
  const fall = back < 0 ? 0 : back < 0.35 ? -430 * (1 - (back / 0.35) ** 2) : -34 * pulse((back - 0.35) / 0.3)
  const shake = sneeze > 0 && out < 0 ? 0.35 + 0.65 * (puff > 0 ? 1 - puff / 0.7 : 0) : 0
  const x = 365 + sent + 7 * shake * sin(t * 47),
    y = 543 + fall - 26 * pulse(puff / 0.3)
  const jolt = pulse((back - 0.3) / 0.5) + pulse(puff / 0.5)
  a.mountainView(17 * t)
  a.carpet(603, '#916499', '#482d61')
  a.lights(254)
  const man =
    back < 0
      ? { m: 'joy', lean: sent > 0 ? 24 * (1 - ease((s[0] - 1.6) * 3)) : 20, right: s[0] > 1.65 ? [234 + 9 * sin(t * 11), 404] : [270, 520] }
      : back < 0.9
        ? { m: 'shock', lean: -18, right: [226, 430], left: [84, 430] }
        : sneeze < 0
          ? { m: 'mad', lean: 16 + 5 * sin(t * 9), right: [246, 500 + 9 * sin(t * 13)], left: [120, 540] }
          : out < 0
            ? { m: 'fear', lean: 22 - 44 * jolt, crouch: 26, right: [216, 520], left: [130, 480] }
            : out < 1.2
              ? { m: 'shock', lean: -26, right: [214, 400], left: [74, 410] }
              : { m: 'joy', lean: 6 * sin(t * 6), right: [244 + 9 * sin(t * 10), 404], left: [48 - 9 * sin(t * 10), 408], lift: 16 * Math.abs(sin(t * 6)) }
  a.performer(146 - 14 * jolt, 622, { s: 1.02, aim: 1, ...man })
  a.ground(x, 625, 108)
  if (open > 0) {
    a.smudge(368, 540 - 120 * hop - 22 * open, 0.86, {
      m: out > 0.9 ? 'happy' : 'peek',
      tilt: 0.2 * sin(t * 6),
      aim: -1,
      shade: false,
      arms: out > 0.9 ? [[318, 408 + 18 * sin(t * 12)], [420, 408 - 18 * sin(t * 12)]] : [],
    })
  }
  a.carton(x, y, 0.94, Math.max(open, 0.3 * pulse(puff / 0.4)), '')
  box(g, x - 38, y - 10, 76, 44, 6, milk, navy)
  words(g, back < 0.2 ? 'CAT' : 'RETURN', x, y + 14, 66, 25, navy, 1)
  if (puff > 0)
    for (let i = 0; i < 6; i++)
      dot(g, x + (i - 2.5) * 34 * (0.6 + puff), y - 70 - 80 * puff - (i % 2) * 22, 17 * (1 - puff / 0.7), milk)
  if (back > 0.35 && back < 0.8)
    for (const d of [-1, 1]) dot(g, x + d * (96 + 90 * (back - 0.35)), 618, 20 * (1 - (back - 0.35) / 0.45), '#e8d3ea')
  a.flecks(362, 440, t - out + 0.12, 115, [b.accent, teal, milk, '#fc5730'])
}
story.shots = [
  [0, 0, 270, 458, 1.02], [0, 1.9, 160, 440, 1.6],
  [1, 0, 280, 462, 1.08], [1, 0.9, 175, 440, 1.7],
  [2, 0, 350, 510, 1.55], [2, 1.7, 262, 470, 1.15],
  [3, 0, 290, 462, 1.1], [3, 1, 366, 450, 1.65], [3, 2, 270, 458, 1.02],
]
function match({ g, t, b }) {
  const a = bird(g),
    s = acts(b, t),
    [intro, look, ask, win] = s
  const won = win > 0.75,
    fly = ease((win - 0.15) / 0.6)
  const tile = (x, y, n, { size = 1, lit, ring, turn = 0 } = {}) => {
    if (size <= 0) return
    g.save()
    g.translate(x, y)
    g.rotate(turn)
    g.scale(size, size)
    if (ring) box(g, -74, -74, 148, 148, 32, b.accent, navy)
    box(g, -62, -62, 124, 124, 24, lit ? teal : milk, navy)
    a.star(0, 0, 49, b.accent, navy)
    for (let j = 0; j < n; j++) box(g, -18, -3 + (j - (n - 1) / 2) * 10, 36, 6, 3, navy)
    g.restore()
  }
  // The search light visits each choice in turn, so it gives nothing away.
  const pick = ask > 0 && win < 0 ? Math.floor(ask / 0.65) % 3 : -1
  const watch = won ? 0.7 : pick >= 0 ? pick * 0.5 - 0.3 : 0.7
  a.nib({
    x: 158 + 10 * sin(t * 2),
    y: 469 - (won ? Math.abs(sin(8 * t)) * 26 : 0),
    a: won ? sin(8 * t) * 0.1 : look > 0 && ask < 0 ? 0.13 : sin(3 * t) * 0.06,
    s: 0.77,
    h: 0.77 * (1 - 0.06 * pulse(intro / 0.4)),
    eye: won ? 'happy' : intro < 0.9 || (look > 0 && look < 0.7) || (win > 0 && !won) ? 'wow' : 'want',
    lookX: watch,
    lookY: pick >= 0 ? 0.9 : 0,
    open: won ? 0.75 : 0.22 + 0.18 * cos(6 * t),
    flap: won ? 1.1 + 0.6 * sin(16 * t) : 0.3 * sin(7 * t),
    toe: 0,
    flex: 0.12 * sin(5 * t),
    turn: 4 + 8 * watch,
    faceTilt: ask > 0 && win < 0 ? 0.13 * sin(ask * 4.8) : 0,
    blink: t % 3 < 0.13 ? 1 : 0,
  })
  const grow = (x) => ease(x * 4) * (1 + 0.2 * pulse(x * 2.5))
  tile(359, 372, 2, { lit: won, size: 1 + 0.1 * pulse(look / 0.5) })
  for (const i of [0, 2]) {
    const drop = Math.max(0, win - 0.1 - i * 0.05)
    tile(112 + i * 158, 566 + 900 * drop ** 2, i + 1, { size: grow(intro - 0.25 - i * 0.2), ring: pick === i, turn: (i - 1) * drop * 1.5 })
  }
  // The twin lands on the example to prove they are the same.
  tile(270 + 89 * fly, 566 - 194 * fly - 50 * pulse(fly), 2, {
    size: grow(intro - 0.45) * (1 + 0.22 * pulse(fly) + 0.12 * pulse((win - 0.75) / 0.4)),
    ring: pick === 1,
    lit: won,
  })
  if (won)
    for (let i = 0; i < 8; i++)
      a.spark(359 + 104 * cos((i * PI) / 4 + t), 372 + 100 * sin((i * PI) / 4 + t), 10 + sin(8 * t + i) * 4, milk)
}
match.shots = [
  [0, 0, 270, 458, 1.02], [0, 1.6, 165, 400, 1.6],
  [1, 0, 345, 385, 1.7], [1, 1.5, 270, 470, 1.1],
  [2, 0, 270, 500, 1.03],
  [3, 0, 270, 470, 1.05], [3, 0.95, 350, 385, 1.6], [3, 1.9, 270, 415, 1.12],
]
function count({ g, t, b }) {
  const a = worker(g),
    s = acts(b, t),
    win = s[3],
    lit = win > 0.25
  // When each bolt lands. The throw starts 0.45 s earlier.
  const since = [0, 1, 2].map((i) => s[i] - 0.75)
  const busy = since.findLast((x) => x > -0.7) ?? -9
  const wind = busy < -0.45 ? ease((busy + 0.7) * 4) : 0,
    toss = busy >= -0.45 && busy < 0.35 ? 1 - ease((busy + 0.05) * 2.5) : 0
  if (lit) {
    // A slow colour change, not a flash.
    g.globalAlpha = ease((win - 0.25) * 2)
    box(g, -300, -100, 1140, 1100, 0, '#e98a3c')
    g.globalAlpha = 1
  }
  box(g, 64, 274, 398, 122, 25, navy, milk)
  const slot = (i) => 143 + i * 127
  // Count along while the question is on screen.
  const turn = s[2] > 1.2 && win < 0 ? Math.floor((s[2] - 1.2) / 0.5) % 3 : -1
  for (let i = 0; i < 3; i++) {
    const u = since[i]
    dot(g, slot(i), 335, 45, u > 0 ? '#5a5fa0' : '#30385b')
    if (u > 0) {
      const size = 1.25 + 0.5 * pulse(u / 0.4) + (turn === i ? 0.3 : 0) + (lit ? 0.12 * sin(8 * t + i) : 0)
      a.bolt(slot(i), 335, size, 0.4 * pulse(u / 0.4), lit ? teal : b.accent, milk, 2.5)
    }
  }
  const hop = lit ? 36 * Math.abs(sin(6 * win)) : 26 * pulse((busy + 0.45) / 0.45)
  const lean = lit ? 0.09 * sin(6 * win) : -0.14 * wind + 0.12 * toss
  const [hx, hy] = lit ? [104, -196] : [mixTo(112, 150, wind) - 70 * toss, mixTo(-100, -20, wind) - 130 * toss]
  a.push(265, 576 - hop, lean, 0.56)
  a.leg(-31, 4, -36, 43, -49, 91 + hop * 0.5, 0)
  a.leg(27, 5, 39, 44, 48, 91 + hop * 0.5, 0)
  const left = lit ? [-112, -120, -104, -196] : turn >= 0 ? [-105, -60, -96, -130] : [-105, -13, -53, -17]
  a.arm(-41, -63, ...left, -1, lit)
  a.suit()
  a.push(0, -151, 0.07 * sin(4 * t) + 0.1 * wind)
  a.head(lit ? 'joy' : wind || toss ? 'focus' : busy > 0 && busy < 0.8 ? 'shock' : 'happy', turn >= 0 ? turn - 1 : 0.2, -0.7, t % 3 > 0.12 ? 0 : 1, 0.1 * sin(3 * t), 0.65, 5)
  a.pop()
  a.arm(43, -57, 112, -39, hx + (lit ? 0 : 9 * sin(t * 6)), hy, 1, true)
  a.pop()
  since.forEach((u, i) => {
    if (u <= -0.45 || u > 0) return
    const k = 1 + u / 0.45
    a.bolt(mixTo(310, slot(i), k), mixTo(450, 335, k) - 60 * pulse(k), 0.7 + 0.6 * k, 7 * k, b.accent, milk, 2.5)
  })
  if (lit)
    for (let j = 0; j < 10; j++)
      a.glint(268 + 204 * cos((j * PI) / 5 + t * 0.4), 452 + 140 * sin((j * PI) / 5 + t * 0.4), 9 + 5 * cos(t * 8 + j))
}
count.shots = [
  [0, 0, 265, 458, 1.02], [0, 1.6, 265, 500, 1.65],
  [1, 0, 265, 440, 1.18], [1, 1.6, 265, 372, 1.2],
  [2, 0, 265, 458, 1.02], [2, 1.2, 265, 400, 1.2],
  [3, 0, 265, 458, 1.02], [3, 1, 265, 490, 1.6], [3, 2, 265, 458, 1.02],
]
function puzzle({ g, t, b }) {
  const a = station(g, t),
    s = acts(b, t),
    [, look, leave, proof] = s
  box(g, 18, 256, 504, 302, 34, milk, navy)
  // Both test dots share this drawing and size. Only the surroundings change.
  const orange = (x) => dot(g, x, 405, 29, '#f45b22')
  for (let i = 0; i < 2; i++) {
    const x = i ? 390 : 150
    for (let j = 0; j < 8; j++) {
      const gone = ease((leave - 0.3 - j * 0.16) * 2.6)
      if (gone >= 1) continue
      const theta = (j * PI) / 4,
        ring = (i ? 56 : 81) + 150 * gone
      dot(g, x + cos(theta) * ring, 405 + sin(theta) * ring, (i ? 10 : 28) * (1 - gone), '#2667ad')
    }
  }
  const slide = ease((proof - 0.5) * 1.6) - ease((proof - 2.1) * 1.8)
  if (proof > 0)
    for (const y of [376, 434]) box(g, 103, y - 1, 334 * ease(proof * 3), 2, 1, navy)
  orange(390)
  orange(150 + 240 * slide)
  if (slide > 0.99) {
    g.beginPath()
    g.arc(390, 405, 40 + 5 * sin(t * 8), 0, 2 * PI)
    g.lineWidth = 6
    g.strokeStyle = '#208b8b'
    g.stroke()
  }
  const side = look > 0 && leave < 0 ? (Math.floor(look / 0.7) % 2 ? 1 : -1) : 0
  const mood = proof > 1.1 ? 'wave' : leave > 0.3 ? 'wow' : 'idle'
  const hop = proof > 1.1 ? 14 * Math.abs(sin(7 * t)) : 0
  a.inspector(270 + 26 * side, 657 - hop, 0.55, t, side * 0.9, mood, 0.055 * sin(t * 3) + 0.09 * side)
  if (proof > 1.1) a.rays(338, 576 - hop, 23, -0.42)
}
puzzle.shots = [
  [0, 0, 270, 458, 1.02],
  [1, 0, 270, 458, 1.02], [1, 1.2, 270, 560, 1.7],
  [2, 0, 270, 425, 1.1], [2, 2, 270, 560, 1.6],
  [3, 0, 270, 420, 1.1], [3, 1.2, 372, 420, 1.7], [3, 2, 270, 458, 1.02],
]
function explainer({ g, beat, u, i, b, t }) {
  const a = cast(g, t),
    s = t - beat.at,
    span = (b.beats[i + 1]?.at ?? b.duration) - beat.at
  // Each line gets its own colours and star pattern. The view steps closer halfway.
  const [back, card, inkColor, spark] = [
    ['#a14473', milk, navy, teal],
    [b.accent, navy, milk, '#fc6843'],
    ['#234a86', teal, navy, milk],
    ['#fff0c4', '#fc6843', milk, navy],
  ][i % 4]
  const late = Math.max(0, s - span * 0.55),
    zoom = late ? 1.13 + 0.04 * ease(late) : 0.98 + 0.03 * ease(s)
  box(g, 0, 220, 540, 480, 0, back)
  g.save()
  g.translate(270, 458)
  g.scale(zoom, zoom)
  for (let j = 0; j < 12; j++) {
    const theta = (j * PI) / 6 + t * 0.5,
      burst = i ? 0.35 + 0.65 * ease(s * 2.5) : 1
    const [x, y] = [
      [cos(theta) * 205, sin(theta) * 190],
      [((j * 95 + t * 90) % 600) - 300, j % 2 ? -178 : 178],
      [cos(theta * 2) * 218, sin(theta) * 192],
      [(j % 2 ? 1 : -1) * 232, ((j * 80 + t * 80) % 500) - 250],
    ][i % 4]
    a.star(x * burst, y * burst, 0.26 + 0.09 * sin(theta * 3), spark, theta)
  }
  // Alternate the side each card arrives from.
  const land = i ? 1 - ease((s + 0.09) * 3.4) : 0,
    from = [[0, 1], [1, 0], [0, -1], [-1, 0]][i % 4]
  g.translate(from[0] * 520 * land, from[1] * 460 * land + 6 * sin(3 * t))
  g.rotate((i % 2 ? 1 : -1) * (0.03 + 0.2 * land) + 0.012 * sin(2 * t))
  const pop = 1 + 0.06 * pulse((s - 0.28) / 0.3)
  g.scale(pop, pop)
  box(g, -194, -115, 401, 247, 28, '#17193255')
  box(g, -202, -124, 401, 247, 28, card, navy)
  dot(g, 0, -125, 36 * (1 + 0.25 * pulse(late / 0.4)), i % 4 === 1 ? '#fc6843' : b.accent, navy)
  words(g, String(i + 1), 0, -122, 55, 31, navy)
  words(g, beat.caption, 0, 8, 348, 44, inkColor, 3)
  box(g, -122, 90, 244 * unit(u * 1.6 + 0.02), 8, 4, i % 4 === 3 ? milk : '#fc6843')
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
    if (!prepared) require('../orbit/backend.cjs').paint(canvas, t, i + u)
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
  if (draw.shots) camera(g, acts(b, t), draw.shots)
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
module.exports = { frame, scenes, acts }
