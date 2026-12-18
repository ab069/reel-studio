// Shared vector drawings, in local rig coordinates. Hip and ankle poses are
// independent of the eyes, head tilt and secondary motion of the knit cap.
const { Path2D } = require('@napi-rs/canvas')
let c
const I = '#151932',
  W = '#fff7dd',
  Y = '#ffcd40',
  O = '#ff6425',
  B = '#238afa',
  A = '#58eff6',
  R = '#ff4256',
  D = '#113987'
const { sin, cos, PI, abs, min, max, pow, sqrt } = Math,
  TAU = PI * 2
function reset(k = 1) {
  c.setTransform(k, 0, 0, k, 0, 0)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.globalAlpha = 1
}
function push(x = 0, y = 0, a = 0, s = 1, sy = s) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(s, sy)
}
function pop() {
  c.restore()
}
function paint(p, f, s, w) {
  if (f) {
    c.fillStyle = f
    c.fill(p)
  }
  if (s && w) {
    c.lineWidth = w
    c.strokeStyle = s
    c.stroke(p)
  }
}
function path(d, f, s = I, w = 5) {
  paint(new Path2D(d), f, s, w)
}
function line(d, s = I, w = 5) {
  path(d, null, s, w)
}
function rect(x, y, w, h, f, r = 0, s = null, l = 4) {
  let p = new Path2D()
  p.roundRect(x, y, w, h, r)
  paint(p, f, s, l)
}
function oval(x, y, a, b, f, s = null, w = 4, rot = 0) {
  let p = new Path2D()
  p.ellipse(x, y, a, b, rot, 0, TAU)
  paint(p, f, s, w)
}
function txt(t, x, y, size, color = I, align = 'center', weight = 900, font = 'Segoe UI,Arial') {
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px ' + font
  c.fillText(t, x, y)
}
function grad(x, y, x2, y2, ...colors) {
  const g = c.createLinearGradient(x, y, x2, y2)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function halo(x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, col.slice(0, 7) + '00')
  oval(x, y, r, r, g)
}
function bolt(x, y, s, a = 0, col = Y, edge = I, w = 5) {
  push(x, y, a, s)
  path('M-4 -27 L16 -27 L4 -6 L20 -6 L-10 28 L-4 6 L-20 6Z', col, edge, w)
  pop()
}
function glint(x, y, r, col = W, a = 0) {
  push(x, y, a, r / 10)
  path('M0-13Q1-1 10 0Q1 1 0 13Q-1 1-10 0Q-1-1 0-13', col, null)
  pop()
}
function head(mood = 'happy', gx = 0, gy = 0, blink = 0, flex = 0, open = 1, turn = 0) {
  const strain = mood === 'strain',
    wow = mood === 'shock',
    focus = mood === 'focus',
    joy = mood === 'joy'
  // Ears and a soft, rounded face with an off-centre three-quarter turn.
  oval(-87, 21, 17, 22, '#ffbd79', I, 6)
  oval(86, 21, 16, 21, '#ffbd79', I, 6)
  path(
    'M-92-24Q-93-76-21-76Q74-83 89-31C94-8 103 40 78 62C58 82-43 87-75 61Q-99 43-92-24Z',
    '#f4ad62',
    I,
    7,
  )
  path('M-84-15Q-91 37-66 53C-40 72 50 74 73 55Q93 36 87-14Z', W, null)
  path('M-85-7Q-83 1-78 12L-67-4L-62 4L-50-10L-81-19Z', I, I, 3)
  push(turn, 0)
  if (typeof mood === 'function') {
    mood(gx, gy, blink, open)
  } else {
    for (const sign of [-1, 1]) {
      const x = sign * 34
      oval(sign * 57, 39, 13, 6, '#ff8968', null, 0, sign * 0.05)
      push(x, 21, 0, 1, max(0.05, 1 - blink))
      if (strain || joy || blink > 0.92) {
        pop()
        push(x, 21)
        if (strain) line('M' + sign * 12 + ' -10L' + -sign * 10 + ' 2L' + sign * 12 + ' 10', I, 6.8)
        else line(joy ? 'M-13 4Q0-15 13 4' : 'M-12 1Q0 6 12 1', I, 6)
      } else {
        const r = wow ? 24 : focus ? 18 : 17
        oval(0, 0, r, wow ? 25 : 21, '#fffef9', I, wow ? 4.6 : 3.6)
        const px = gx * (wow ? 10 : 6),
          py = gy * (wow ? 11 : 7)
        oval(px, py, wow ? 7 : 10, wow ? 10 : 14, I)
        oval(px - 3, py - 5, wow ? 2.6 : 3.7, wow ? 2.6 : 3.7, '#fff')
      }
      pop()
      push(x, 0, 0, sign, 1)
      if (focus || strain) line('M-16 10 Q-1 3 14 -1', I, 7)
      if (wow) line('M-12 -8Q-3 -14 10 -11', I, 4)
      pop()
    }
    if (wow) {
      oval(0, 52, 12, 5 + open * 10, I, I, 3)
      oval(0, 54 + open * 5, 7, 2 + open * 2, '#ff7576')
    } else if (strain) {
      path('M-21 52Q-19 41-7 43L11 44Q23 44 22 57Q8 54-5 57Q-24 62-21 52', '#fff', I, 4.6)
      line('M-18 52L19 50', I, 1.8)
    } else if (joy || mood === 'happy') {
      path('M-19 44Q-4 49 20 42Q17 64 0 64Q-15 64-19 44', I, I, 3.5)
      path('M-10 58Q0 50 11 56Q3 66-10 58', '#ff7063', null)
    } else if (mood === 'puff') {
      oval(7, 48, 8, 6, I)
      line('M-7 41 Q-14 46-8 54', I, 3)
    } else line('M-10 50Q0 52 12 46', I, 5)
  }
  pop()
  // Cap tuft bends behind the head motion.
  push(-16, -109, flex)
  bolt(0, -14, 0.97, 0.24)
  line('M-2-36L7-36', '#fff4a4', 3)
  pop()
  path('M-94-27Q-101-108-19-116Q61-124 84-68L96-32Z', '#e33821', I, 7)
  path('M-91-38C-89-88-64-110-9-112Q56-115 78-54L-8-34Z', O, null)
  line('M-77-74Q-58-105-16-106', '#ffae48', 5)
  for (let i = -2; i <= 2; i++) {
    let x = i * 29
    line('M' + (x - 9) + ' -45Q' + (x - 11) + ' -86 ' + (x * 0.61 - 7) + ' -103', '#ad3026', 3.4)
  }
  path(
    'M-98-44Q-51-57 77-52Q99-52 100-39L102-18Q103-8 91-8Q-18-14-93 0Q-104-1-104-12L-105-31Q-106-40-98-44Z',
    '#de3524',
    I,
    6.5,
  )
  path('M-100-36Q-88-49 83-48Q96-49 96-37L97-19Q9-25-99-9Z', '#ff7725', null)
  line('M-88-36Q-61-44 32-44', '#ffc14c', 4)
  for (const x of [-87, -73, -59, -45, -31, -17, -3, 11, 25, 82])
    line('M' + x + ' -35l2 14', '#d74122', 3)
  push(54, -31, 0.04)
  rect(-22, -20, 44, 40, I, 10, '#ffb94b', 2.5)
  bolt(0, 0, 0.58, 0, Y, null)
  pop()
}
function boot(x, y, a = 0) {
  push(x, y, a)
  path('M-17-28H14L16-21Q39-22 38-4Q37 2 26 2H-16Q-24 0-20-15Z', '#293461', I, 6)
  line('M-16 -6H34', Y, 4.8)
  line('M9-20L15-22M14-15L21-17', W, 3)
  pop()
}
function leg(x, y, kx, ky, fx, fy, tilt) {
  const curve = 'M' + x + ' ' + y + 'L' + kx + ' ' + ky + 'L' + fx + ' ' + (fy - 20)
  line(curve, I, 34)
  line(curve, D, 22)
  boot(fx, fy, tilt)
}
function suit() {
  path('M-56-71Q-48-95 2-94Q49-94 55-70L59 4Q52 22-2 20Q-58 20-57 6Z', D, I, 7)
  path('M-44-62Q-41-82-15-76L43-70L50-11L-44-9Z', B, null)
  path('M-37-74L0-50L39-76L15-84Z', I, I, 4)
  line('M-32-71L0-56L32-71', A, 4)
  rect(-43, -46, 26, 21, '#66c7ff', 5, I, 3)
  line('M-41-39H-20', I, 3)
  line('M5-47V-10', I, 3.8)
  rect(-58, -14, 116, 21, I, 7)
  rect(-11, -15, 32, 22, Y, 4, I, 3)
  rect(-2, -9, 15, 9, I, 2)
  rect(-56, -12, 29, 30, '#fc8127', 6, I, 4)
  line('M-51 -3H-33', I, 3)
}
function mitt(x, y, a = 0, d = 1, hand = 'fist') {
  push(x, y, a, d, 1)
  if (hand === 'wave') {
    path(
      'M-18 16L-31 -7Q-34-18-23-15L-17-10L-20-29Q-19-40-10-34L-5-19L-3-38Q2-48 9-38L9-20L16-32Q24-38 26-25L22-7Q32-15 34-4L21 14Q16 25-6 23Z',
      W,
      I,
      5,
    )
    line('M-15-8Q-5-9-1 0', I, 3.5)
  } else {
    path('M-19 11Q-30-9-15-18Q12-27 19-14Q30-3 18 13Q-6 28-19 11Z', '#fcbd75', I, 5)
    oval(0, -4, 20, 15, W)
    line('M6-16L8-8M-4-16L-2-9', I, 3)
    path('M-20 9Q-31-5-19-11Q-4-13-4-3L-12 0', W, I, 4)
  }
  pop()
}
function arm(x, y, ex, ey, hx, hy, s = 1, wave = false) {
  const stroke = 'M' + x + ' ' + y + 'Q' + ex + ' ' + ey + ' ' + hx + ' ' + hy
  line(stroke, I, 35)
  line(stroke, s > 0 ? B : D, 23)
  let a = Math.atan2(hy - ey, hx - ex)
  push(hx, hy, a)
  rect(-29, -16, 16, 32, Y, 4, I, 4)
  pop()
  mitt(hx, hy, wave ? 0.36 : a + 1.45, s, wave ? 'wave' : 'fist')
}
module.exports = (ctx) => {
  c = ctx
  return { push, pop, head, arm, leg, suit, glint, bolt }
}
