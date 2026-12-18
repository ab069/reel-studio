// Copy to projects/ID/scene.cjs, then use --custom for proof and render.
// The parcel floats up as a balloon unwinds its string.
module.exports = function lift({ g, t, p, cast, box, dot, b }) {
  const a = cast(g, t)
  a.mountainView(t * 22)
  a.carpet(625)
  const x = 375 + 16 * Math.sin(3 * t)
  const h = Math.max(0, Math.min(1, (p - 0.25) / 0.55))
  const y = 565 - 138 * h * h * (3 - 2 * h)
  a.ground(375, 634, 78 - 53 * h)
  a.performer(152, 631, { aim: 1, m: p < 0.5 ? 'soft' : 'shock', lean: 15, tilt: -0.25 * h })
  g.strokeStyle = '#19253b'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(x, y - 19)
  g.quadraticCurveTo(x - 16, y - 55, x, y - 85)
  g.stroke()
  dot(g, x, y - 100, 38, b.accent, '#19253b')
  dot(g, x - 11, y - 115, 9, '#ffffffbc')
  a.carton(x, y, 0.72, 0, '')
  box(g, x - 26, y - 8, 52, 34, 6, '#fffbe3', '#19253b')
  a.star(x, y + 8, 0.25, '#ff6755')
}
