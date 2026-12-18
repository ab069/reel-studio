const { Path2D } = require('@napi-rs/canvas')
// Stage units are 540 by 960. Draw once at any output scale.
let g, t
const I = '#18182e',
  PUR = '#5540c4',
  NIGHT = '#292747',
  O = '#ff893b',
  Y = '#ffcb35',
  M = '#65f2d0',
  F = '#fff9e9',
  R = '#ff4a47',
  W = '#ffffff',
  PI = Math.PI
const { cos, sin, abs, round, floor, pow, max, min, sqrt } = Math
const sat = (x) => max(0, min(1, x)),
  mix = (a, b, u) => a + (b - a) * u
function q(a, b, s = t) {
  return sat((s - a) / (b - a))
}
function e(a, b, s = t) {
  let u = q(a, b, s)
  return u * u * (3 - 2 * u)
}
function k(...a) {
  for (let i = 2; i < a.length; i += 2) if (t < a[i]) return mix(a[i - 1], a[i + 1], e(a[i - 2], a[i]))
  return a.at(-1)
}
function kick(at, d = 0.4) {
  let u = q(at, at + d)
  return sin(PI * u) * pow(1 - u, 1.7) * 2
}
function push(x = 0, y = 0, s = 1, angle = 0, sy = s) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(s, sy)
}
function pop() {
  g.restore()
}
function paint(c, l = 0, b = I) {
  if (c) {
    g.fillStyle = c
    g.fill()
  }
  if (l) {
    g.strokeStyle = b
    g.lineWidth = l
    g.stroke()
  }
}
function rect(x, y, w, h, c, r = 0, l = 0, b = I) {
  g.beginPath()
  if (!r) g.rect(x, y, w, h)
  else g.roundRect(x, y, w, h, r)
  paint(c, l, b)
}
function oval(x, y, w, h, c, l = 0, b = I) {
  g.beginPath()
  g.ellipse(x, y, w, h, 0, 0, PI * 2)
  paint(c, l, b)
}
function dot(x, y, r, c, l = 0, b = I) {
  oval(x, y, r, r, c, l, b)
}
function path(d, c = null, l = 0, b = I) {
  const p = new Path2D(d)
  if (c) {
    g.fillStyle = c
    g.fill(p)
  }
  if (l) {
    g.strokeStyle = b
    g.lineWidth = l
    g.stroke(p)
  }
}
function line(c, l, ...pts) {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let j = 2; j < pts.length; j += 2) g.lineTo(pts[j], pts[j + 1])
  paint(null, l, c)
}
function quad(c, w, x, y, x1, y1, x2, y2) {
  g.beginPath()
  g.moveTo(x, y)
  g.quadraticCurveTo(x1, y1, x2, y2)
  paint(null, w, c)
}
function grad(y, h, ...colors) {
  let gr = g.createLinearGradient(0, y, 0, h)
  colors.forEach((s, j) => gr.addColorStop(j / (colors.length - 1), s))
  return gr
}
function type(words, x, y, size, fill = F, border = 0, stroke = I, width = 1e4, font = 'Boldface') {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = size + 'px ' + font
  push(x, y, min(1, width / g.measureText(words).width), 0, 1)
  if (border) {
    g.lineWidth = border
    g.strokeStyle = stroke
    g.strokeText(words, 0, 0)
  }
  g.fillStyle = fill
  g.fillText(words, 0, 0)
  pop()
}
function sparkle(x, y, r, c = F, a = 0) {
  push(x, y, r / 10, a)
  path('M0 -13 Q1 -2 9 0 Q1 1 0 13 Q-1 2 -9 0 Q-1 -2 0 -13', c)
  pop()
}
function ticks(x, y, sc = 1, a = 0, c = Y) {
  push(x, y, sc, a)
  for (let i = -1; i < 2; i++) {
    push(0, 0, 1, i * 0.59)
    line(I, 9, 0, -10, 0, i ? -25 : -33)
    line(c, 4, 0, -10, 0, i ? -25 : -33)
    pop()
  }
  pop()
}
function burst(x, y, r, u, c = F, n = 10) {
  if (!u || u >= 1) return
  push(x, y, 1, u * 0.3)
  for (let j = 0; j < n; j++) {
    g.rotate((PI * 2) / n)
    let d = r * (1 - (1 - u) ** 3) * (1 + 0.14 * sin(j * 5))
    line(c, 5 * (1 - u), 0, d, 0, d + 30 * (1 - u))
  }
  pop()
}
function rays(x, y, r, color, N = 19) {
  push(x, y)
  for (let i = 0; i < N; i++) {
    g.rotate((PI * 2) / N)
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(r, -0.075 * r)
    g.lineTo(r, 0.06 * r)
    paint(color)
  }
  pop()
}
function heart(x, y, s) {
  push(x, y, s)
  path('M0 15 Q-25 -1 -14 -11 Q-7 -17 0 -8 Q9 -17 15 -10 Q24 0 0 15Z', R, 3)
  quad(F, 2, -12, -5, -11, -9, -7, -9)
  pop()
}

// The original builder silhouette with a stripe, a knotted scarf and hand-inked expressions.
function hat() {
  path('M-55 -14 C-60 -96 48 -95 54 -21 L54 -11 Z', Y, 5)
  path('M-52 -21 Q-52 -47 -33 -55 Q-44 -28 -21 -24 L46 -25 L48 -17Z', O)
  path('M-33 -41 Q-31 -51 -21 -55', null, 5, '#fff5b6')
  path('M-7 -38 L-8 -67 Q1 -73 13 -68 L15 -39', Y, 4)
  line('#fff8ba', 3, -3, -62, -2, -44)
  for (let j = 0; j < 3; j++) line(I, 3.5, -44 + j * 8, -31, -44 + j * 8, -26)
  rect(-61, -22, 125, 14, Y, 7, 5)
  line('#fff0a5', 3, -51, -17, 54, -17)
}
function scarf(flap = 0) {
  push(-13, 58, 1, flap)
  path('M10 0 Q-31 -15 -58 -2 L-45 6 L-56 16 Q-25 4 6 13Z', R, 4)
  line('#ff9979', 3, -22, 1, -43, 3)
  pop()
  path('M-21 49 Q-6 55 20 49 L15 66 Q6 69 -1 75 Q-15 65 -21 65Z', R, 4)
  dot(-19, 58, 9, R, 3.5)
}
function head(mood = 'smile', look = 1, tilt = 0, eyes = 1, old = 0, helmet = true) {
  push(0, 0, 1, tilt)
  dot(0, 0, 53, '#ffdcbc', 5)
  oval(3, -3, 48, 49, F)
  if (old > 0) {
    push(0, 31, 1, 0, old)
    path(
      'M-49 -37 Q-45 8 -26 0 Q-9 -6 0 3 Q14 -8 27 1 Q47 6 49 -35 L54 24 Q59 67 42 62 Q44 102 20 90 Q8 113 -8 103 Q-47 99 -42 67 Q-59 67 -55 33Z',
      '#dce7f1',
      5,
    )
    path(
      'M-46 28 Q-45 58 -29 48 Q-24 87 0 73 Q31 84 32 50 Q51 51 47 13 Q39 57 16 41 Q-6 59 -21 41 Q-43 46 -46 28',
      W,
    )
    pop()
  }
  push(look * 9, 3)
  for (let h of [-1, 1]) {
    let x = h * 19
    if (mood === 'sleep' || eyes < 0.18 || (mood === 'wink' && h === 1))
      quad(I, 4, x - 7, 8, x, 14, x + 7, 7)
    else if (mood === 'joy') quad(I, 4, x - 7, 10, x, 0, x + 7, 10)
    else if (mood === 'blank') line(I, 4, x - 7, 9, x + 7, 9)
    else if (mood === 'shock' || mood === 'fear') {
      oval(x, 9, 12, 14 * eyes, W, 3)
      oval(x + look * 4, 9, 4, 6 * eyes, I)
    } else {
      oval(x, 9, 5.5, 9 * eyes, I)
      dot(x + 1, 5, 1.65, W)
    }
    if (mood === 'mad') line(I, 4, x - 9 * h, 3, x + 9 * h, -4)
    if (mood === 'sad' || mood === 'fear') line(I, 3, x - 8 * h, -4, x + 8 * h, 1)
    if (look * h < 0.95) oval(31 * h, 22, 7, 3, '#ff9e83')
  }
  if (['smile', 'wink', 'joy'].includes(mood)) {
    path('M-11 22 Q0 27 15 18 Q12 39 0 36 Q-6 35 -11 22Z', I, 2)
    path('M-4 32 Q1 27 8 29 Q4 37 -4 32', '#ff756e')
  } else if (mood === 'shock' || mood === 'sleep')
    oval(0, 31, mood === 'sleep' ? 4 : 8, mood === 'sleep' ? 3 + 1.1 * sin(t * 4) : 10, I)
  else if (mood === 'fear' || mood === 'mad') rect(-14, 24, 28, 11, F, 5, 3)
  else if (mood === 'sad') quad(I, 3.5, -7, 31, 1, 24, 10, 31)
  else if (mood === 'soft') quad(I, 4, -7, 26, 1, 34, 12, 24)
  else line(I, 3.5, -7, 29, 9, 29)
  pop()
  if (helmet) hat()
  else {
    path(
      'M-49 -16 Q-77 -48 -29 -50 Q-60 -75 8 -57 Q46 -75 48 -24 L31 -30 Q17 -11 -2 -18 L7 -35 Q-33 -13 -49 -16Z',
      old > 0.5 ? '#dce7f1' : I,
      4,
    )
  }
  pop()
}
function hand(x, y) {
  dot(x, y, 8, I)
}
function boot(x, y, d = 1) {
  push(x, y, d, 0, 1)
  path('M-5 -9 Q7 -12 15 -5 L18 1 L-6 1Z', I, 4)
  pop()
}
// x,y denote the centre of Kip's head. Poses are given in local coordinates.
function kip(x, y, p = {}) {
  const {
    s = 1,
    angle = 0,
    lean = 0,
    bob = 0,
    m = 'smile',
    look = 1,
    tilt = 0,
    L = [-38, 126],
    B = [35, 123],
    footL = [-29, 223],
    footR = [30, 223],
    kneeL = [-21, 181],
    kneeR = [23, 181],
    bendL = -12,
    bendR = 12,
    eyes = 1,
    old = 0,
    helmet = true,
  } = p
  push(x, y, s, angle)
  const hip = 141 + bob
  for (let [k, f] of [
    [kneeL, footL],
    [kneeR, footR],
  ]) {
    line(I, 10, lean, hip, ...k, ...f)
    boot(...f)
  }
  line(I, 11, 0, 41, lean, hip)
  const arm = (a, v) => {
    quad(I, 9, lean * 0.2, 73, a[0] / 2 + v, (73 + a[1]) / 2 + 13, ...a)
    hand(...a)
  }
  arm(L, bendL)
  arm(B, bendR)
  scarf(0.06 * sin(t * 5) + angle * 0.4)
  head(m, look, tilt, eyes, old, helmet)
  pop()
}
function catFace(mood = 'peek', look = -1, blink = 1, fur = NIGHT, alt = M) {
  path(
    'M-45 -1 L-45 -42 Q-44 -50 -37 -47 L-17 -32 Q0 -38 19 -32 L39 -47 Q45 -51 45 -39 L44 -1 Q56 35 1 38 Q-54 36 -45 -1Z',
    fur,
    4.7,
  )
  path('M-39 -37 L-26 -27 L-38 -21 Z M38 -38 L27 -27 L39 -22 Z', '#ff9685')
  path('M-18 -30 L-12 -17 L-7 -32 L0 -18 L6 -32 L12 -19 L17 -31 Q2 -35 -18 -30', '#444060')
  for (let d of [-1, 1]) {
    const x = 19 * d
    if (mood === 'sleep' || mood === 'happy' || blink < 0.12)
      quad(alt, 3.8, x - 8, 4, x, mood === 'happy' ? -7 : 13, x + 8, 4)
    else {
      oval(x, 2, 11, 13 * blink, alt)
      oval(x + look * 3, 2, 5.7, 10 * blink, I)
      dot(x + look * 3 + 2, -2, 2.4, W)
      if (mood === 'sly') line(fur, 6, x - 10 * d, -6, x + 10 * d, -12)
    }
    for (let i = 0; i < 2; i++) line(I, 2.4, 35 * d, 13 + i * 5, 55 * d, 8 + i * 15)
  }
  path('M-5 10 Q0 7 5 10 L0 15Z', '#ffaba3')
  path('M-10 17 Q-7 23 0 16 Q7 23 10 16', null, 2.2, F)
  if (mood === 'lick') {
    oval(4, 19, 5.2, 6, '#ff8c93')
    line('#c85465', 1.2, 4, 17, 4, 21)
  }
}
function cat(x, y, s = 1, m = 'peek', look = -1, a = 0, blink = 1, fur = NIGHT, collar = true) {
  push(x, y, s)
  quad(I, 17, 18, 82, 76, 92, 59 + 10 * sin(4 * t), 36 + 9 * cos(5 * t))
  quad(fur, 9, 18, 82, 76, 92, 59 + 10 * sin(4 * t), 36 + 9 * cos(5 * t))
  oval(0, 55, 31, 38, fur, 4)
  oval(-17, 88, 16, 8, fur, 4)
  oval(17, 88, 15, 8, fur, 4)
  if (collar) {
    rect(-27, 29, 54, 14, R, 7, 3)
    dot(0, 44, 8, Y, 3)
    dot(-2, 42, 2, F)
  }
  push(0, 0, 1, a)
  catFace(m, look, blink, fur)
  pop()
  pop()
}
function paw(x, y, s = 1, a = 0) {
  push(x, y, s, a)
  oval(0, 0, 15, 12, NIGHT, 4)
  line(I, 2, -5, 5, -5, 9)
  line(I, 2, 2, 6, 2, 11)
  pop()
}
function reach(x, y, cx, cy, ex, ey, s = 1) {
  quad(I, 21 * s, x, y, cx, cy, ex, ey)
  quad(NIGHT, 13 * s, x, y, cx, cy, ex, ey)
  paw(ex, ey, s)
}
function blink(...times) {
  let v = 1
  for (let a of times) v = min(v, min(1, abs(t - a) * 13))
  return v
}
function caption(ep) {
  for (let [index, [a, b, voice, copy]] of ep.lines.entries()) {
    if (t < (index === 0 ? 0 : a) || t >= b) continue
    let row = copy.split('|'),
      delay = row.length === 2 ? (index === 10 ? 0.89 : (b - a) * 0.36) : 0
    const isEnd = index === ep.lines.length - 1
    for (let j = 0; j < row.length; j++) {
      let at = a + (j ? delay : 0)
      if (j && t < at) continue
      let y = 185 + 47 * j - (row.length === 2 ? 23 : 0)
      push(254, y, 1 + 0.048 * kick(at, 0.29), -0.022)
      let c = j || isEnd || (row.length === 1 && index % 2 === 1) ? Y : W
      type(row[j], 0, 4, 40, I, 11, I, 382)
      type(row[j], 0, 0, 40, c, 9, I, 382)
      pop()
    }
  }
}
// Cinematography and recurring props. Every cut can track either axis.
const films = {}
function shoot(keys) {
  let i = 0
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++
  const [at, x, y, z, v = z + 0.21, ex = x, ey = y, angle = 0] = keys[i],
    stop = keys[i + 1]?.[0] ?? at + 2.2,
    u = e(at, stop)
  cuts = keys.slice(1).map(([a], j) => [a, (-1) ** j * 121])
  camera(mix(x, ex, u), mix(y, ey, u), mix(z, v, u), 259, 484, angle * (1 - 2 * u))
}
function sky(c1 = '#6ecdf5', c2 = '#ffe2a5', shift = 0) {
  rect(-1300, -1300, 3200, 3100, grad(55, 664, c1, c2))
  for (let i = 0; i < 13; i++) {
    let x = ((((i * 171 + t * 16 - shift) % 1340) + 1340) % 1340) - 342,
      y = 120 + ((i * 53) % 357)
    push(x, y, 0.55 + (i % 3) * 0.23)
    oval(0, 0, 59, 8, '#fffefa97')
    oval(13, -7, 26, 10, '#ffffff77')
    pop()
  }
}
function street(h = 650, shift = 0) {
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 18; i++) {
      let x = ((((i * 84 - shift * (1 + j)) % 1512) + 1512) % 1512) - 410,
        y = h - 140 + 70 * j - ((i * 49) % 185)
      push(x, y)
      rect(0, 0, 86, h - y, j ? '#6a679e' : '#867aba', 0, 2, '#504578')
      rect(9, -10, 30, 10, '#635797')
      for (let n = 0; n < 3; n++)
        for (let a = 0; a < 5; a++)
          rect(10 + n * 24, 10 + a * 32, 12, 18, (a + i + n) % 4 ? '#38376459' : '#ffe7a5', 2)
      pop()
    }
  rect(-1100, h - 34, 2800, 1100, grad(h, h + 313, '#ffbf9a', '#b86b87'), 0, 5)
  for (let i = -7; i < 11; i++)
    line('#b861735f', 4, i * 111 - (shift % 111), h - 31, i * 183 - (shift % 111), h + 376)
  line('#934668', 5, -850, h + 39, 1620, h + 39)
}
function tiles(color, shade, base = '#af95b7', y = 648) {
  rect(-1100, -1160, 2820, 2750, grad(61, 627, color, shade))
  for (let i = -5; i <= 10; i++)
    for (let j = -2; j < 7; j++)
      rect(i * 114 - 53, j * 108 + 3, 109, 103, '#fff8d914', 9, 2, '#513d7821')
  rect(-960, y - 32, 2690, 55, shade, 2, 5)
  rect(-960, y, 2690, 900, grad(y, 947, base, color), 0, 5)
  for (let j = 0; j < 6; j++) line('#18182e30', 2, -690, y + 50 + j * j * 30, 1280, y + 50 + j * j * 30)
}
function label(x, y, w, h, txt, c = Y, size = 25, ink = I) {
  rect(x - w / 2 + 2, y - h / 2 + 5, w, h, I, 7)
  rect(x - w / 2, y - h / 2, w, h, c, 7, 4)
  type(txt, x, y + 1, size, ink, 0, I, w - 14)
}
function ground(x, y, w) {
  oval(x, y, w, w * 0.16, '#3116414d')
}
function hero(x, y, m = 'soft', p = {}) {
  let s = p.s ?? 1,
    b = 3 * sin(t * 4),
    u = sin(3 * t)
  ground(x, y + 224 * s, 61 * s)
  kip(x, y + b, {
    m,
    tilt: 0.081 * u,
    eyes: blink(1.72, 3.22, 4.8, 7.56, 10.6, 12.4, 14.83, 16.9, 18.45, 21.33),
    L: [-39 - 4 * u, 119 + 3 * u],
    B: [37 + 3 * u, 124 - 5 * u],
    footL: [-29, 223 - b / s],
    footR: [35, 223 - b / s],
    ...p,
  })
}
function buddy(x, y, s = 1, m = 'peek', look = -1) {
  ground(x, y + 94 * s, s * 56)
  cat(
    x,
    y + 3 * sin(t * 5),
    s,
    m,
    look,
    0.09 * sin(t * 3),
    blink(1.1, 2.92, 5.81, 8.27, 11.15, 13.08, 15.65, 17.05, 19.09, 21.2),
  )
}
function runPose(x, y, s = 1, m = 'fear', opts = {}) {
  let a = t * 14,
    c = cos(a),
    v = sin(a)
  ground(x, y + 223 * s, 60 * s)
  kip(x, y - 10 * abs(c), {
    s,
    m,
    angle: 0.06,
    lean: -16,
    tilt: 0.09 * v,
    L: [-66 * c - 12, 108 + 15 * v],
    B: [69 * c - 10, 91 - 15 * v],
    kneeL: [-8 - 45 * c, 171 - 14 * v],
    kneeR: [-8 + 45 * c, 171 + 14 * v],
    footL: [-34 - 61 * c, 222 - 32 * max(0, -v)],
    footR: [-34 + 61 * c, 222 - 32 * max(0, v)],
    ...opts,
  })
}
function sun(x, y, r) {
  push(x, y, r / 60, t * 0.13)
  for (let i = 0; i < 12; i++) {
    g.rotate(PI / 6)
    line(I, 10, 0, 49, 0, 61)
    line(Y, 5, 0, 49, 0, 61)
  }
  dot(0, 0, 40, Y, 4)
  pop()
}
function umbrella(x, y, s = 1, a = 0, holes = false, c = R) {
  push(x, y, s, a)
  path('M0 -112 V39 Q0 73 22 59 Q29 54 26 43', null, 8)
  path(
    'M-128 -24 Q-108 -109 0 -102 Q106 -106 128 -24 Q100 -51 70 -24 Q36 -52 0 -24 Q-33 -55 -70 -24 Q-95 -53 -128 -24Z',
    c,
    5,
  )
  path('M-70 -25 Q-59 -97 0 -102 Q57 -96 70 -25 Q32 -53 0 -25 Q-34 -53 -70 -25Z', Y, 4)
  if (holes)
    for (let [u, v] of [
      [-81, -52],
      [17, -61],
      [76, -48],
      [-29, -74],
    ])
      oval(u, v, 11, 8, '#7aa8d8', 3)
  dot(0, -105, 6, I)
  pop()
}
function carton(x, y, s = 1, open = 0, mark = '?') {
  push(x, y, s)
  rect(-95, -37, 190, 112, '#ec914b', 4, 5)
  rect(-17, -34, 34, 105, '#ffd78c')
  rect(-92, -32, 183, 16, '#75414251')
  for (let h of [-1, 1]) {
    push(95 * h, -41, -h, -h * open * 2, 1)
    rect(-4, -9, 99, 22, '#ffbe6f', 3, 4)
    pop()
  }
  if (mark) label(0, 15, 94, 50, mark, F, 30)
  pop()
}
function star(x, y, s, c = Y, a = 0, face = false) {
  push(x, y, s, a)
  g.beginPath()
  for (let j = 0; j < 10; j++) {
    let d = (j * PI) / 5 - PI / 2,
      r = j % 2 ? 27 : 54
    g.lineTo(r * cos(d), r * sin(d))
  }
  g.closePath()
  paint(c, 4)
  if (face) {
    oval(-10, -3, 3, 5, I)
    oval(10, -3, 3, 5, I)
    quad(I, 3, -6, 6, 0, 12, 6, 6)
  }
  pop()
}
function checkers(x, y, r, angle) {
  push(x, y, r / 50, angle)
  dot(0, 0, 48, I)
  dot(0, 0, 37, '#87a4bf')
  for (let i = 0; i < 6; i++) {
    g.rotate(PI / 3)
    line(I, 4, 0, 0, 0, 37)
  }
  dot(0, 0, 12, Y, 4)
  pop()
}
function stars(n = 73) {
  rect(-900, -1050, 2500, 2600, grad(55, 790, '#141736', '#45318c', '#df7b9c'))
  for (let j = 0; j < n; j++)
    sparkle(((j * 157) % 947) - 168, ((j * 227) % 1149) - 100, 2.7 + 1.7 * sin(2 * t + j), F, 0.25)
}
function bubble(x, y, words, u = 1) {
  if (u <= 0) return
  push(x, y, u, 0.03)
  path('M-67 -9 L-79 54 L-27 14', F, 4)
  rect(-121, -34, 242, 64, F, 21, 4)
  type(words, 0, 0, 28, I, 0, I, 220)
  pop()
}
// Foot-space animation rig. Contact points stay in set coordinates during torso shifts.
const TAU = PI * 2,
  mod = (x, m) => ((x % m) + m) % m
const arc = (a, b) => {
  let u = q(a, b)
  return 4 * u * (1 - u)
}
function pulse(a, b, c, d) {
  return e(a, b) - e(c, d)
}
function damp(a, s = 0.8) {
  let u = q(a, a + s)
  return sin(u * 13) * (1 - u) ** 2
}
function gaze(times) {
  return min(...times.map((v) => min(1, abs(t - v) * 12)))
}
function arch(x, y, r, c) {
  const gl = g.createRadialGradient(x, y, 1, x, y, r)
  gl.addColorStop(0, c)
  gl.addColorStop(1, c.slice(0, 7) + '00')
  rect(x - r, y - r, r * 2, r * 2, gl)
}
function toonText(str, x, y, pt = 26, c = F, w = 260) {
  type(str, x, y + 3, pt, I, 7, I, w)
  type(str, x, y, pt, c, 5, I, w)
}
function clipRound(x, y, w, h, r) {
  push()
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.clip()
}
function ribbon(x1, y1, x2, y2, x3, y3, x4, y4, w, c) {
  g.beginPath()
  g.moveTo(x1, y1)
  g.bezierCurveTo(x2, y2, x3, y3, x4, y4)
  paint(null, w, c)
}
function flecks(x, y, at, range = 114, paint = [Y, M, F, R], life = 1.25, count = 26) {
  let u = q(at, at + life)
  if (u <= 0 || u >= 1) return
  for (let j = 0; j < count; j++) {
    let a = j * 2.4,
      s = (0.38 + 0.6 * abs(sin(j * 13))) * range,
      sp = 1 - (1 - u) ** 2
    push(
      x + cos(a) * s * sp,
      y + sin(a) * s * sp - range * 0.76 * sp + 1.93 * range * u * u,
      max(0.001, 1 - u * u),
      a + u * j,
    )
    rect(-3, -7, 6, 13, paint[j % paint.length], 2)
    pop()
  }
}
function dash(h = 0, speed = 631, c = '#fff7d982') {
  for (let j = 0; j < 16; j++) {
    let x = mod(81 * j - t * speed * (1 + (j % 3) * 0.27), 838) - 149,
      y = h + 128 + ((j * 167) % 714)
    line(c, (j % 3) + 1, x, y, x + 19 + j * 4, y)
  }
}
// Analytic two-bone solve. Bend direction is in screen space.
function bone(a, b, len, sign, thick) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    d = max(0.01, Math.hypot(x, y)),
    h = min(len * 0.8, sqrt(max(0, len * len - (d * d) / 4))) * sign
  line(I, thick, ...a, a[0] + x * 0.5 - (y * h) / d, a[1] + y * 0.5 + (x * h) / d, ...b)
}
function performer(x, y, p = {}) {
  const {
    s = 1,
    d = 1,
    m = 'soft',
    run = 0,
    ph = t * 14,
    lean = 0,
    crouch = 0,
    lift = 0,
    twist = 0,
    wind = 0,
    old = 0,
    helmet = true,
    aim = 1,
    tilt = 0,
    left,
    right,
    fl = 0,
    fr = 0,
    eyes = gaze([1.56, 3.67, 5.56, 7.22, 9.81, 12.63, 14.74, 17.46, 19.75, 22.82]),
    shade = true,
  } = p
  if (shade) ground(x, y, 64 * s * max(0.3, 1 - lift / 329))
  push(x, y, s * d, 0, s)
  let wave = sin(ph),
    bob = run * 12 * abs(wave),
    breath = 2.7 * sin(4.1 * t + x * 0.02)
  const hip = [-7 * run, -88 + crouch * 0.48 - lift - bob * 0.56]
  const shoulder = [lean + run * 24, -157 + crouch * 0.88 - lift - bob + breath]
  const neck = [shoulder[0] + lean * 0.22 + 5 * run, shoulder[1] - 68 + crouch * 0.12]
  for (let h of [-1, 1]) {
    const a = ph + (h < 0 ? 0 : PI),
      u = mod(a, TAU) / TAU,
      swing = u < 0.47 ? mix(1, -1, u / 0.47) : mix(-1, 1, e(0.47, 1, u))
    const f = [
      mix(31 * h, 57 * swing, run) + h * lift * 0.11,
      (h < 0 ? fl : fr) - lift - (u < 0.47 ? 0 : sin((PI * (u - 0.47)) / 0.53)) * run * 45,
    ]
    bone(hip, f, 47.3, -1, 10)
    push(...f, 1, run * 0.42 * sin(a))
    boot(0, -2, run ? 1 : h)
    pop()
  }
  quad(I, 11, ...hip, lean * 0.2 - 8, -124 + crouch * 0.77 - lift - bob, ...neck)
  const arm = (h, target) => {
    let z = target
      ? [(target[0] - x) / (s * d), (target[1] - y) / s]
      : [
          shoulder[0] + h * (43 + 5 * sin(t * 4 + h)) * (1 - run) + run * h * 74 * cos(ph),
          shoulder[1] + 61 + sin(t * 5 + h) * 5 - run * (50 + h * 21 * sin(ph)),
        ]
    bone(shoulder, z, 45, h < 0 ? 1 : -1, 9)
    hand(...z)
  }
  arm(-1, d === 1 ? left : right)
  push(...neck, 1, twist)
  scarf(0.18 * sin(t * 5) + wind * 0.5 + run * (0.28 + 0.29 * sin(ph - 0.5)))
  let squash = 1 - 0.0018 * crouch + sin(t * 4) * 0.008
  push(0, 0, 1 / squash, 0, squash)
  head(m, aim, tilt + run * (0.16 + 0.08 * wave) + 0.038 * sin(4 * t - 0.55), eyes, old, helmet)
  pop()
  pop()
  arm(1, d === 1 ? right : left)
  pop()
}
// Smudge's paws land in alternating pairs. The tail tip follows the hips with a delay.
function smudge(x, y, s = 1, o = {}) {
  const {
    d = 1,
    m = 'peek',
    run = 0,
    lift = 0,
    curl = 0,
    lean = 0,
    aim = 1,
    tilt = 0,
    fur = NIGHT,
    shade = true,
    arms = [],
    blinkAt = [0.71, 3.26, 5.18, 8.64, 11.71, 14.13, 16.75, 19.53, 22.21],
  } = o
  const r = t * 16,
    w = sin(r),
    hop = abs(w) * run * 13
  if (shade) ground(x, y, 57 * s * max(0.3, 1 - lift / 220))
  push(x, y, s * d, 0, s)
  let torso = -43 - lift - hop + curl * 0.53,
    hy = torso - 52 + 3 * sin(4.1 * t) + curl * 0.51 + run * 21,
    hx = run * 38 + lean
  for (let [th, c] of [
    [17, I],
    [10, fur],
  ])
    ribbon(
      -14,
      torso + 16,
      -106 - run * 11,
      torso + 68 - 42 * run,
      -54 + 25 * sin(t * 4),
      torso - 64,
      -88 + 10 * cos(t * 5),
      torso - 39 + 22 * cos(t * 4 - 0.7),
      th,
      c,
    )
  oval(0, torso, 32 + run * 19 + curl * 0.25, 39 - curl * 0.31, fur, 4)
  for (let h of [-1, 1]) {
    let a = r + (h < 0 ? PI : 0),
      ex = h * 20 + run * 41 * sin(a),
      ey = -10 - lift - run * max(0, cos(a)) * 24
    line(I, 15, h * 18, torso + 15, ex, ey)
    line(fur, 9, h * 18, torso + 15, ex, ey)
    paw(ex, ey, 0.86, 0.09 * sin(a))
  }
  push(hx * 0.63, hy + 32, 1, tilt * 0.65)
  rect(-25, -4, 50, 14, R, 7, 3)
  dot(-4 * sin(r) * run, 12, 7, Y, 3)
  pop()
  push(hx, hy, 1 + curl * 0.004, tilt + sin(t * 4) * 0.06, 1 - curl * 0.005)
  catFace(m, aim, gaze(blinkAt), fur)
  pop()
  arms.forEach((pt, i) => {
    let ax = (pt[0] - x) / (s * d),
      ay = (pt[1] - y) / s
    reach(13 * (i ? -1 : 1), torso, ax * 0.62, torso + 18, ax, ay, 0.91)
  })
  pop()
}
function setShot(keys, shake = 0) {
  let i = 0
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++
  const [a, x, y, s, v = s + 0.2, tx = x, ty = y, ang = 0] = keys[i],
    end = keys[i + 1]?.[0] ?? a + 2.4
  const u = q(a, end),
    z = 0.3 * u + 0.7 * e(0, 1, u),
    r = shake * 6
  const pan =
    i % 3 === 1
      ? 0
      : (i % 2 ? 1 : -1) * 58 * (Math.pow(1 - q(a, a + 0.125), 3) - Math.pow(q(end - 0.105, end), 3))
  push(
    254 + pan + r * cos(t * 67),
    492 + r * sin(t * 63),
    mix(s, v, z),
    ang * (1 - 2 * z) + 0.006 * shake,
  )
  g.translate(-mix(x, tx, z), -mix(y, ty, z))
}
function carpet(y = 677, base = '#5b448f', low = '#36235a') {
  rect(-1220, y, 2980, 1600, grad(y, y + 390, base, low), 0, 5)
  for (let j = -9; j < 10; j++) line('#ffe8a32e', 3, 271 + j * 71, y, 271 + j * 193, y + 424)
  for (let j of [25, 72, 146, 249, 393]) line('#fff3e433', 3, -900, y + j, 1300, y + j)
}
function lights(y, c = Y) {
  for (let j = -7; j <= 18; j++) {
    let x = j * 45 + 9
    dot(x, y, 10, I)
    dot(x, y, 7, mod(j + floor(5 * t), 3) === 0 ? W : c)
    dot(x - 2, y - 2, 2, W)
  }
}
function billow(x, y, s, c = '#fffce0') {
  push(x, y, s)
  oval(0, 0, 82, 14, c)
  dot(-23, -11, 22, c)
  dot(13, -18, 33, c)
  dot(47, -6, 19, c)
  pop()
}
function mountainView(offset = 0, winter = false) {
  sky(winter ? '#486194' : '#318ad7', winter ? '#f0c0ca' : '#ffdeae', offset * 0.1)
  dot(342, 321, 82, '#fff4bec9')
  for (let j = 0; j < 3; j++) {
    let w = 240 - 31 * j
    for (let i = -2; i <= 5; i++) {
      let x = i * w - mod(offset * (j + 1) * 0.17, w),
        y = 413 + j * 82 + 49 * sin(i * 3.61)
      push(x, y)
      path(
        'M-196 330 Q-24 -34 0 0 Q28 -24 198 330Z',
        [winter ? '#8384ad' : '#7f93c1', winter ? '#646b99' : '#447ca0', winter ? '#46456a' : '#295c7b'][
          j
        ],
      )
      if (j === 0 || winter) path('M-58 81 Q-13 -10 0 0 Q15 -12 58 76 L23 54 L1 85 L-17 56Z', '#fff6e6')
      pop()
    }
  }
}
module.exports = function cast(ctx, sec) {
  g = ctx
  t = sec
  return {
    performer,
    smudge,
    carton,
    star,
    mountainView,
    lights,
    tiles,
    flecks,
    ground,
    carpet,
    street,
    sky,
    umbrella,
    dash,
    stars,
    billow,
  }
}
