const { Path2D } = require('@napi-rs/canvas')
// Perception Junction • shared ink, characters and luggage.
// Camera coordinates are always 1280 x 720. Poses are a pure function of seconds.
const ink = '#10303c',
  deep = '#174655',
  teal = '#23737d',
  aqua = '#7dd7c2',
  pale = '#c7f2dc',
  red = '#f15a42',
  wine = '#9e3734',
  sun = '#ffce45',
  gold = '#d4842b',
  milk = '#fff7dc',
  paper = '#fffdf4',
  sky = '#7ed0cd',
  blue = '#4681ac'
const { PI, sin, cos, abs, floor, min, max, pow } = Math,
  T = 2 * PI
const clamp = (x) => min(1, max(0, x)),
  pct = (t, a, b) => clamp((t - a) / (b - a)),
  smooth = (x) => x * x * (3 - 2 * x),
  ease = (t, a, b) => smooth(pct(t, a, b)),
  mix = (a, b, r) => a + (b - a) * r,
  pop = (t, a, d = 0.46) => {
    let x = pct(t, a, a + d) - 1
    return 1 + 2.5 * x * x * x + 1.5 * x * x
  }
let g, time, pose
function push(x = 0, y = 0, s = 1, r = 0, sy = s) {
  g.save()
  g.translate(x, y)
  g.rotate(r)
  g.scale(s, sy)
}
function out() {
  g.restore()
}
function finish(c, l, w = 4, p) {
  if (c) {
    g.fillStyle = c
    p ? g.fill(p) : g.fill()
  }
  if (l) {
    g.strokeStyle = l
    g.lineWidth = w
    p ? g.stroke(p) : g.stroke()
  }
}
function rect(x, y, w, h, c, r = 0, l = null, z = 4) {
  if (!r && !l) {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
    return
  }
  g.beginPath()
  if (r) g.roundRect(x, y, w, h, r)
  else g.rect(x, y, w, h)
  finish(c, l, z)
}
function oval(x, y, w, h, c, l = null, z = 4, r = 0) {
  g.beginPath()
  g.ellipse(x, y, w, h, r, 0, T)
  finish(c, l, z)
}
function dot(x, y, r, c, l = null, w = 4) {
  oval(x, y, r, r, c, l, w)
}
function line(x, y, X, Y, c = ink, w = 5) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(X, Y)
  finish(null, c, w)
}
const pathCache = new Map()
function path(d, c = null, l = null, w = 4) {
  let p = pathCache.get(d)
  if (!p) {
    p = new Path2D(d)
    pathCache.set(d, p)
  }
  finish(c, l, w, p)
}
function clip(x, y, w, h, r = 0) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.clip()
}
function label(s, x, y, size, c = ink, limit = 1200, align = 'center', face = 'Station') {
  g.font = (face === 'Station' ? '900 ' : 'bold ') + size + 'px "' + face + '",Arial,sans-serif'
  g.fillStyle = c
  g.textAlign = align
  g.textBaseline = 'alphabetic'
  const m = g.measureText(s),
    w = m.width
  push(x, y, min(1, limit / max(w, 1)), 0, 1)
  g.fillText(s, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  out()
}
function sub(s, x, y, sz = 35, c = ink, width = 1060, al = 'center') {
  label(s, x, y, sz, c, width, al, 'Station Text')
}
function star(x, y, r, c = sun, edge = ink, w = 4) {
  g.beginPath()
  for (let j = 0; j < 10; j++) {
    let a = (j * PI) / 5 - PI / 2,
      q = j % 2 ? r * 0.48 : r
    g.lineTo(x + cos(a) * q, y + sin(a) * q)
  }
  g.closePath()
  finish(c, edge, w)
}
function gleam(x, y, r, c = milk) {
  push(x, y, r / 30)
  path('M0 -30 Q3 -3 22 0 Q3 3 0 30 Q-3 3 -22 0 Q-3 -3 0 -30Z', c)
  out()
}
function rays(x, y, r, a = 0) {
  for (let j = 0; j < 3; j++) {
    let ang = a + (j - 1) * 0.54
    line(x + r * cos(ang), y + r * sin(ang), x + r * 1.45 * cos(ang), y + r * 1.45 * sin(ang), sun, 8)
  }
}
function gradient(y, h, ...cs) {
  let grad = g.createLinearGradient(0, y, 0, y + h)
  cs.forEach((c, i) => grad.addColorStop(i / (cs.length - 1), c))
  return grad
}
function plane(c) {
  rect(-4, -4, 1288, 728, c)
}
function luggage(x, y, s, c, style = 0, rot = 0, tag = false) {
  push(x, y, s, rot)
  for (let i of [-1, 1]) {
    dot(i * 56, -5, 10, ink)
    dot(i * 56, -5, 4, '#638183')
  }
  rect(-32, -140, 64, 41, ink, 12)
  rect(-21, -129, 42, 24, milk, 6)
  rect(-86, -115, 172, 106, c, 19, ink, 6)
  push()
  clip(-83, -112, 166, 100, 16)
  rect(-84, -35, 168, 30, '#45212529')
  rect(-84, -114, 168, 14, '#ffffff35')
  for (let i of [-1, 1]) {
    rect(i * 56 - 7, -118, 14, 115, style === 1 ? milk : ink)
    rect(i * 56 - 10, -77, 20, 22, sun, 5, ink, 4)
    line(i * 56 - 4, -67, i * 56 + 4, -67, ink, 3)
  }
  for (let i of [-1, 1]) for (let j of [-1, 1]) dot(i * 85, -62 + 54 * j, 21, ink)
  out()
  if (tag) {
    rect(-36, -84, 72, 44, '#979797', 2)
  } else if (style === 1) {
    star(0, -63, 25, milk, ink, 3)
  } else if (style === 2) {
    push(4, -62, 1, -0.2)
    rect(-25, -16, 50, 32, milk, 3, ink, 3)
    line(-15, -6, 12, -6, red, 4)
    line(-15, 4, 2, 4, ink, 4)
    out()
  } else {
    for (let i = -1; i <= 1; i++) rect(i * 19 - 3, -88, 6, 56, '#071f3529', 3)
  }
  out()
}
// The station inspector. A short brim, two brass buttons and a moving tail.
function inspector(x, y, s, t, look = 0, mood = 'idle', tilt = 0) {
  push(x, y, s, tilt)
  const bob = 2 * sin(3 * t),
    blink = t % 3.67 < 0.13 && t > 0.5
  push(54, -33, 1, 0.15 * sin(3 * t))
  path('M0 0 C96 17 103 -53 66 -61 C44 -65 45 -35 65 -36', null, ink, 26)
  path('M66 -61 C44 -65 45 -35 65 -36', null, milk, 13)
  out()
  for (let d of [-1, 1]) {
    oval(d * 32, -8, 28, 14, ink)
    oval(d * 38, -5, 15, 7, milk)
  }
  path('M-55 -126 Q-93 -27 -52 -18 Q1 -8 55 -18 Q92 -27 57 -126Z', teal, ink, 6)
  path('M-51 -111 L-24 -62 L0 -78 L25 -62 L54 -111', aqua, ink, 4)
  for (let Y of [-57, -33]) dot(0, Y, 6, sun, ink, 2)
  for (let d of [-1, 1]) {
    push(d * 57, -88, d, mood === 'wave' && d > 0 ? -2.25 + 0.28 * sin(8 * t) : -0.28, 1)
    rect(-13, -10, 30, 65, deep, 15, ink, 5)
    rect(-12, 27, 27, 8, sun)
    oval(2, 53, 17, 15, milk, ink, 5)
    out()
  }
  push(0, -161 + bob, 1, 0.045 * sin(t * 2) + look * 0.04)
  path(
    'M-90 -5 L-84 -84 Q-83 -97 -73 -91 L-32 -63 Q0 -71 31 -64 L74 -91 Q83 -96 84 -85 L91 -7 Q99 63 0 63 Q-99 63 -90 -5Z',
    ink,
    ink,
  )
  for (let d of [-1, 1]) {
    push(0, 0, d, 0, 1)
    path('M58 -57 L75 -74 L79 -36Z', '#eb8268')
    if (blink || mood === 'happy') path('M18 -4 Q34 -25 51 -4', null, milk, 6)
    else {
      oval(36, -6, 21, 25, milk)
      oval(36 + look * d * 9, -5, 10, 17, ink)
      dot(33 + look * d * 9, -13, 4, milk)
    }
    for (let i of [-1, 1]) line(62, 21 + i * 5, 106, 22 + i * 13, ink, 4)
    oval(16, 24, 23, 16, milk)
    out()
  }
  path('M-9 12 Q0 8 9 12 L1 21Z', red, ink, 2)
  if (mood === 'wow') oval(0, 32, 8, 10, ink)
  else path('M0 20 Q-1 32 -13 28 M0 20 Q3 32 14 27', null, ink, 3)
  push(-7, -66, 1, -0.09)
  path('M-58 1 L-76 -29 Q-30 -61 62 -39 L63 -12 L51 3Z', teal, ink, 6)
  path('M-59 -14 Q-11 -25 60 -16 L55 1 L-59 6Z', sun, ink, 4)
  path('M-58 3 Q10 -7 63 -1 Q104 8 53 13 Q-21 10 -58 3Z', deep, ink, 5)
  dot(0, -22, 14, gold, ink, 3)
  star(0, -23, 11, milk, null)
  out()
  out()
  push(0, -103)
  path('M-42 3 L-27 46 L-5 24 L-13 0Z', red, ink, 4)
  rect(-59, -8, 118, 20, red, 9, ink, 5)
  out()
  out()
}
function fish(x, y, s, t, facing = 1, board = true) {
  push(x, y, s * facing, 0, s)
  if (board) {
    for (let i of [-1, 1]) {
      dot(57 * i, -10, 13, ink)
      dot(57 * i, -10, 7, sun)
      push(57 * i, -10, 1, t * 14)
      line(-3, 0, 3, 0, ink, 3)
      out()
    }
    path(
      'M-103 -39 Q-98 -20 -75 -20 H78 Q97 -21 103 -39 Q98 -45 88 -40 L70 -34 H-71 L-94 -43Z',
      red,
      ink,
      5,
    )
  }
  push(0, board ? -103 : -70, 1, 0.026 * sin(t * 5))
  path('M-49 -53 Q-107 7 -44 63 H44 Q107 7 49 -53Z', '#d7fff4', ink, 5)
  path('M-63 -27 Q-40 -35 -5 -26 T64 -26 Q84 23 43 60 H-43 Q-87 19 -63 -27Z', '#6dcfc7')
  rect(-57, -63, 114, 14, milk, 6, ink, 4)
  rect(-48, 57, 96, 11, aqua, 5, ink, 4)
  for (let j = 0; j < 3; j++) {
    let a = (t * 0.56 + j / 3) % 1
    dot(44 + 4 * sin(9 * a), 17 - a * 39, 2 + 3 * a, milk)
  }
  push(2, 14 + sin(5 * t) * 4, 1, -0.08 + 0.07 * sin(3 * t))
  push(-25, 0, 0.93 + 0.15 * sin(12 * t), 0.15 * sin(t * 8), 1)
  path('M3 0 Q-39 -37 -29 0 Q-39 38 3 0Z', red, ink, 3)
  out()
  path('M-22 -11 Q-20 -40 6 -20Z', sun, ink, 3)
  oval(1, 0, 33, 21, '#ff803b', ink, 3)
  path('M-9 -18 Q-17 0 -9 18', null, milk, 7)
  dot(18, -4, 11, milk, ink, 2)
  dot(22, -4, 5, ink)
  oval(-3, 7, 11, 6, red, ink, 2, 0.3 * sin(8 * t))
  oval(31, 6, 4, 3 + sin(t * 9), wine)
  out()
  path('M-47 -41 Q-62 -23 -60 -7', null, paper, 7)
  dot(-57, 4, 4, paper)
  out()
  out()
}
function dial(x, y, s, h = 11, m = 53, moon = false) {
  push(x, y, s)
  dot(0, 6, 95, ink)
  dot(0, 0, 93, gold, ink, 6)
  dot(0, 0, 83, sun)
  dot(0, 0, 76, milk, ink, 4)
  if (moon) {
    for (const [x1, y1, r] of [
      [-35, -31, 17],
      [-20, -5, 7],
      [27, 36, 15],
      [46, 17, 7],
      [35, -33, 9],
      [-43, 26, 8],
    ])
      dot(x1, y1, r, '#edcf87')
  } else {
    for (let i = 0; i < 60; i++) {
      push(0, 0, 1, (i * T) / 60)
      line(0, -68, 0, i % 5 ? -64 : -56, ink, i % 5 ? 1.8 : 4)
      out()
    }
    push(0, 0, 1, (T * (h + m / 60)) / 12)
    line(0, 7, 0, -41, ink, 9)
    out()
    push(0, 0, 1, (T * m) / 60)
    line(0, 9, 0, -56, ink, 6)
    out()
    dot(0, 0, 8, red, ink, 3)
  }
  out()
}

module.exports = (ctx, sec) => {
  g = ctx
  time = sec
  return { inspector, dial, luggage, rays, gleam, star }
}
module.exports.kit = {
  // prettier-ignore
  ink, deep, teal, aqua, red, sun, gold, milk, paper, clamp, smooth, mix,
  // prettier-ignore
  push, out, finish, rect, oval, dot, line, path, star,
}
