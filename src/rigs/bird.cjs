// Crumbshift | The Midnight Matinee. Original vector artwork in 540 x 960 stage units.
const { Path2D } = require('@napi-rs/canvas')
let g
const { sin, cos, PI, min, max, abs, sqrt, exp, pow } = Math,
  T = 2 * PI
const ink = '#231638',
  ivory = '#fff4d3',
  butter = '#ffcc3c',
  flame = '#ff4b3d',
  air = '#8bfff6'

function at(x = 0, y = 0, a = 0, s = 1, h = s) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  g.scale(s, h)
}
function end() {
  g.restore()
}
function draw(p, f, e, w) {
  if (f) {
    g.fillStyle = f
    g.fill(p)
  }
  if (e && w) {
    g.strokeStyle = e
    g.lineWidth = w
    g.stroke(p)
  }
}
function P(d, f, e = ink, w = 4) {
  draw(new Path2D(d), f, e, w)
}
function L(d, e = ink, w = 4) {
  P(d, null, e, w)
}
function R(x, y, w, h, f, r = 0, e = null, l = 4) {
  const p = new Path2D()
  p.roundRect(x, y, w, h, r)
  draw(p, f, e, l)
}
function E(x, y, rx, ry, f, e = null, l = 3, a = 0) {
  const p = new Path2D()
  p.ellipse(x, y, rx, ry, a, 0, T)
  draw(p, f, e, l)
}
function G(x, y, x1, y1, ...cols) {
  let c = g.createLinearGradient(x, y, x1, y1)
  cols.forEach((v, i) => c.addColorStop(i / (cols.length - 1), v))
  return c
}
function glow(x, y, r, col) {
  const c = g.createRadialGradient(x, y, 0, x, y, r)
  c.addColorStop(0, col)
  c.addColorStop(1, col.slice(0, 7) + '00')
  E(x, y, r, r, c)
}
function spark(x, y, r, f = ivory, a = 0) {
  at(x, y, a, r / 10)
  P('M0-15 Q1-2 10 0 Q1 1 0 15 Q-1 1-10 0 Q-1-2 0-15', f, null)
  end()
}
function star(x, y, r, col, e = null) {
  at(x, y, 0, r / 20)
  P('M0-21L7-7L22-5L11 6L14 21L0 14L-14 21L-11 6L-22-5L-7-7Z', col, e, 2.7)
  end()
}
const frac = (n) => n - Math.floor(n),
  hash = (i) => frac(sin(i * 34.6523 + 471.2) * 48395.71)
function theater(t) {
  R(-250, -200, 1100, 1350, G(0, -20, 0, 710, '#101c44', '#126284', '#2bafb8', '#247887'))
  glow(260, 414, 404, '#8affeaac')
  for (let sign of [-1, 1]) {
    at(sign == 1 ? 0 : 540, 0, 0, sign, 1)
    P('M-100-52H181Q176 223-61 383L-107 437Z', '#15375a', null)
    for (let i = 0; i < 4; i++) {
      at(-i * 35, -i * 20)
      L('M154-22 Q140 182-92 342', '#205476', 16)
      end()
    }
    L('M182-22 Q166 205-68 385', '#112441', 20)
    L('M180-22 Q164 205-70 385', '#fa9f40', 5)
    for (let i = 0; i < 7; i++) {
      let p = (i + 0.32) / 8,
        x = 181 - 32 * p - 218 * p * p,
        y = -20 + 453 * p - 48 * p * p
      glow(x, y, 25, '#ffdd90b0')
      E(x, y, 5, 5, '#ffefb0')
    }
    end()
  }
  // Projector, dust motes and velvet seats.
  P('M244 122 L299 122 L730 734 H-222Z', G(0, 126, 0, 557, '#fffcac59', '#f7ffe80a'), null)
  P('M254 126H281L471 617H-74Z', '#fffac715', null)
  R(208, 83, 124, 58, '#123256', 18, '#091d3a', 4)
  R(214, 88, 112, 44, '#091f42', 14)
  for (let i = 0; i < 3; i++) R(225, 99 + i * 9, 17, 4, '#285472', 2)
  E(270, 113, 24, 24, '#4f90a0', '#101f46', 4)
  glow(270, 113, 117, '#fff4acdf')
  E(270, 113, 17.5, 17.5, '#fff9bb')
  E(270, 113, 11, 11, '#fffff5')
  for (let i = 0; i < 58; i++) {
    let x = hash(i) * 610 - 35,
      y = 183 + hash(i + 357) * 415 + sin(t * 0.6283 + i) * 12
    E(x + cos(t * 0.6283 + i) * 7, y, 0.5 + hash(i) * 1.4, 0.5 + hash(i) * 1.4, '#fffcdb73')
  }
  for (let row = 0; row < 3; row++) {
    const w = 107 + row * 58
    for (let j = -4; j < 5; j++) {
      let x = 270 + w * (j + (row % 2 ? 0.5 : 0)),
        y = 392 + row * 71 + abs(x - 270) * 0.08
      at(x, y, 0, w / 160)
      R(-77, -6, 154, 200, G(0, -4, 0, 108, '#297e99', '#135072', '#103458'), 36, '#123f62', 5)
      L('M-68 72V32Q-67 3-38 3H38Q67 3 68 32V72', '#51b4bc', 3)
      for (let f = -2; f <= 2; f++) L('M' + f * 20 + ' 27v76', '#114c6b6b', 3)
      end()
    }
  }
  R(-250, 610, 1100, 600, G(0, 610, 0, 978, '#ee8860', '#ffba6a', '#ff9055', '#bf4e4d'))
  R(-250, 603, 1100, 17, '#833e4f', 0, ink, 4)
  R(-250, 607, 1100, 6, '#ffdd86')
  for (let i = -6; i <= 6; i++) L('M' + (i * 111 + 270) + ' 621 l' + i * 67 + ' 340', '#91344244', 2)
  for (let i = 0; i < 68; i++) {
    let x = hash(541 + i) * 880 - 173,
      y = 633 + hash(737 + i) * 345
    L('M' + x + ' ' + y + 'h' + (32 * hash(i) + 6), i % 2 ? '#863d4930' : '#ffe5a752', 1.7)
  }
  R(-250, 799, 1100, 200, G(0, 799, 0, 975, '#84314a', '#391838', '#171733'), 0, ink, 6)
  R(-250, 799, 1100, 10, '#f88253')
  R(-250, 819, 1100, 6, '#e45746')
  R(-250, 839, 1100, 4, '#ab3849')
  for (let i = -1; i < 7; i++) star(i * 100 + 20, 893, 13, '#be4953')
  at(66, 764, -0.28, 1.1)
  R(-60, -25, 129, 48, '#c46146', 5)
  R(-60, -30, 129, 48, '#ffc848', 5, '#9d4343', 3)
  R(-53, -24, 92, 36, null, 4, '#b24b3c', 2)
  for (let j = -1; j <= 1; j++) star(-7 + j * 25, -7, j ? 7 : 10, '#bf473c')
  for (let i = 0; i < 5; i++) L('M48 ' + (-26 + i * 9) + 'v4', '#a74539', 2)
  for (let i = 0; i < 5; i++) L('M' + (53 + i * 2.4) + ' -19v27', '#a74539', i % 2 ? 1 : 1.8)
  end()
  for (let j of [0, 1, 2, 3, 4, 5]) {
    at(378 + hash(j + 34) * 125, 714 + hash(j + 5) * 67, hash(j) * T, 0.38 + hash(j) * 0.24)
    kernel()
    end()
  }
}
function kernel() {
  P('M-10 5C-21-16 5-18 12-8Q19 2 4 12Q-4 14-10 5Z', '#f79420', '#8a3921', 3)
  E(-2, -4, 9, 6, '#ffd748', null, 0, 0.17)
  E(-6, -5, 3, 2, '#fff9c4')
}
function corn(x, y, s = 1, a = 0, v = 0) {
  at(x, y, a, s * (v % 2 ? -1 : 1), s)
  const d =
    'M-20 5C-33-1-28-16-15-16C-16-30 6-34 11-19C26-25 34-5 22 3C31 17 15 27 5 19C-3 33-21 25-19 15Q-28 13-20 5Z'
  P(d, '#ffbf39', '#642336', 3.8)
  P(
    'M-21 1Q-30-12-13-14C-14-27 6-30 9-16C24-22 31-6 18 2Q23 16 7 15Q-11 29-14 11Q-22 12-21 1Z',
    '#fff2b0',
    null,
  )
  P(
    'M-20-2Q-26-11-12-12Q-10-27 3-22Q11-19 3-10Q1-7-6-7Q-8 3-20-2M10-12Q21-19 22-7Q22-2 14 0Z',
    '#fffde9',
    null,
  )
  P('M-10 0Q-3 3-2-5Q7-8 7 0Q13 8 3 10Q-5 14-10 0', '#ffc132', null)
  L('M-7 1Q-4 8 1 5Q0 1 4-2', '#bc5a1e', 2.9)
  L('M-17-15Q-10-16-9-11M11-17Q8-15 10-12', '#dc8327', 2.3)
  end()
}
function bucket(x, y, a, s, sy) {
  at(x, y, a, s, sy)
  const d = 'M-103-199L-78-15Q-76 2 0 2Q75 2 78-15L103-199Z'
  P(d, G(-98, 0, 97, 0, '#edad77', '#fff8d5', '#fff8d5', '#e68d5b'), ink, 6)
  at()
  g.clip(new Path2D(d))
  for (let j = -3; j < 4; j++) {
    const m = j * 37
    P(
      'M' + (m - 11) + ' -198h22L' + (m + 11) * 0.76 + ' 9h-17Z',
      G(-100, 0, 100, 0, '#bd233b', '#ff503d', '#ed2535', '#ab203b'),
      null,
    )
  }
  P('M-120-178 Q0-151 120-178V-223H-120Z', '#89123654', null)
  P('M-120-44Q34 1 116-62V30H-120Z', '#951b3429', null)
  end()
  L('M-76-18Q-8 5 76-18', ink, 3.6)
  L('M-71-13Q-4 6 69-13', ivory, 3.4)
  E(0, -200, 109, 23, '#fff7d2', ink, 6)
  E(0, -201, 99, 15, '#922338', ink, 3)
  for (let i = -3; i <= 3; i++) corn(i * 24, -202 - 6 * cos(i * 5), 0.57 + 0.13 * hash(i), i, i)
  P('M-108-200 Q-76-178 0-181 Q79-178 108-200 L106-186 Q84-165 0-168 Q-85-165-106-186Z', ivory, ink, 4)
  E(0, -98, 64, 51, '#ae1533', ink, 4)
  E(0, -102, 63, 49, butter, ink, 4)
  E(0, -102, 55, 42, '#ff5434', ivory, 3.5)
  star(-40, -101, 7, ivory)
  star(40, -101, 7, ivory)
  corn(0, -100, 1.12, -0.24)
  end()
}
// Nib. Bottom-anchored pose, separately actuated wings, throat, crest, eye-lines and bill.
function wing(x, y, a, side) {
  at(x, y, a, side, 1)
  P(
    'M-16-15Q-11-36 7-27C33-14 35 24 21 54Q16 61 10 49Q-6 65-7 45Q-24 47-20 32Q-27 10-16-15',
    '#392f70',
    ink,
    5,
  )
  P('M-14-12C-1-36 28-14 21 20Q17 32 9 19Q-2 34-4 19Q-17 27-14-12', '#535196', null)
  L('M2-16Q14-11 14 2', '#8283cd', 4)
  end()
}
function nib(o) {
  const { x, y, a, s, h, eye, lookX, lookY, open, flap, flex, turn, blink } = o
  at(x, y, a, s, h)
  for (let i of [-1, 1]) {
    at(i * 43, -7, i * 0.05 + o.toe * i)
    L('M0-34V-6', ink, 14)
    L('M0-32V-6', '#f28b2d', 7)
    P('M9-13Q19 6 4 6H-25C-35 3-29-8-17-10Q-20-19 0-14Z', '#ffae24', ink, 5)
    L('M-22-3Q-19-6-14-5', '#fff1a8', 3)
    end()
  }
  at(84, -70, -0.3 + flex * 0.35)
  P('M-7-7Q20-28 56-22Q60-11 33 3Q49 2 47 11Q22 30-9 21Z', '#3d3379', ink, 5)
  end()
  wing(-84, -92, flap + 0.35, -1)
  // A double crest follows the head a fraction late.
  at(9, -205, flex)
  P('M-14 3C-12-18-1-51 25-52C45-52 44-33 22-22C58-37 65-12 49-7Q14 0 9 19Z', '#49438b', ink, 6)
  P('M-7-7Q3-47 28-47Q43-46 29-36Q9-28-7-7', '#8984e4', null)
  L('M29-17Q37-22 45-20', '#827dd8', 4)
  end()
  const body = 'M-100-100C-97-178-73-215-8-218Q79-227 98-123C126-24 69-18 5-17C-83-11-119-39-100-100Z'
  P(body, G(-40, -210, 26, -18, '#5e5fa7', '#474083', '#32275c', '#242045'), ink, 6)
  P('M-89-140 Q-73-217 2-212 Q54-217 77-167 Q48-203 11-197Q-63-199-89-140', '#8588d6', null)
  L('M-60-188Q-43-202-16-204', '#b7ceff', 4)
  P('M-76-75Q-56-121-4-98Q41-76 50-32Q-5-9-63-34Q-81-43-76-75', '#c1c2e7', null)
  P('M-68-78Q-52-98-23-92L-10-80L1-83L14-59Q-53-47-68-78', '#f4efff', null)
  // Red knotted scarf with a little butter-coloured star pin.
  at(64, -82, flex * 0.35)
  P('M-14-20Q32-45 68-25L55-8L64 6Q27 6-6-10Q24 0 35 27L14 24L5 35Q-11 20-14-20', '#f53b40', ink, 5)
  L('M25-27L36-13M35-29L47-14', ivory, 4)
  end()
  P('M-91-107Q-36-72 80-109L82-82Q-4-43-86-80Z', '#b32346', ink, 5)
  P('M-87-103Q-12-75 76-104L73-91Q-21-63-86-90Z', flame, null)
  star(49, -83, 13, butter, ink)
  wing(82, -78, -0.22 - flap, 1)
  at(turn, -137, o.faceTilt || 0)
  for (let i of [-1, 1]) {
    const cx = i * 37
    at(cx, 0, i * 0.036)
    if (eye === 'happy' || eye === 'squeeze' || blink > 0.85) {
      E(0, 1, 29, 20, '#31295f')
      if (eye === 'squeeze') L('M' + i * 14 + ' -13L' + -i * 11 + ' 0L' + i * 14 + ' 12', ivory, 6)
      else L(eye === 'happy' ? 'M-17 5Q-2-20 17 5' : 'M-18 0Q-1 12 17 0', ivory, 5.5)
    } else {
      at(0, 0, 0, 1, max(0.1, 1 - blink))
      let big = eye === 'wow',
        rx = big ? 36 : 32,
        ry = big ? 42 : 36
      E(0, 1, rx, ry, '#d9dcf8', ink, 5)
      E(-1, -2, rx - 2, ry - 5, '#fffdf2')
      let r = big ? 8 : eye === 'want' ? 21 : 15,
        px = lookX * (rx - r - 2) - i * 4,
        py = lookY * (ry - r - 4)
      E(px, py, r, r * 1.15, '#1d1537')
      E(px + 1, py + r * 0.575, r * 0.68, r * 0.38, '#403667')
      E(px - 3, py - r * 0.49, r * 0.3, r * 0.31, '#fff')
      if (!big) E(px + 5, py + 3, 2.3, 2.3, '#fff')
      end()
    }
    if (eye === 'wow') L('M-13-47Q0-56 13-47', '#171533', 5)
    if (eye === 'mad') L('M' + -i * 24 + ' -12L' + i * 21 + ' -35', ink, 8)
    E(i * 24, 32, 11, 5, '#ff7c76', null, 0, -i * 0.18)
    end()
  }
  // Two halves of the bill close around the food.
  at(-8, 32, -0.05, 1, 1)
  const gape = open * 34
  if (open > 0.03) {
    E(0, 1, 27 + open * 4, 6 + gape, '#39142a', ink, 4)
    E(2, 3 + gape * 0.63, 11 + open * 4, 3 + gape * 0.26, '#ff7369')
  }
  at(0, gape * 0.92, 0, 1, 1 - 0.3 * open)
  P('M-27-1Q-12 27 10 15Q20 11 25-2Z', '#ff8c22', ink, 4.5)
  end()
  at(0, -gape * 0.86)
  P('M-32 1Q-4-33 27-1Q-2 13-32 1Z', '#ffcb33', ink, 4.5)
  L('M-17-4Q-11-10-5-9', '#fff7b9', 3)
  end()
  end()
  end()
  end()
}
module.exports = (ctx) => {
  g = ctx
  return { nib, theater, corn, bucket, star, spark }
}
