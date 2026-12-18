import { type C, dot, line, rand, tau } from './art'

const pine = '#05382f'
const foil = '#ffdf96'

// All decoration stays in output coordinates so the type is upright even
// with a mirrored camera. Dimensions are relative to the short edge.
function star(c: C, x: number, y: number, r: number) {
  c.fillStyle = '#fff3bf'
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      d = i % 2 ? r * 0.23 : r
    c.lineTo(x + Math.cos(a) * d * 0.77, y + Math.sin(a) * d)
  }
  c.fill()
}

function sprig(c: C, x: number, y: number, angle: number, length: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  line(
    c,
    [
      [0, 0],
      [length, 0],
    ],
    '#ad8652',
    1.8,
  )
  for (let i = 0; i < length; i += 1.65) {
    const n = 1 - i / length
    for (const side of [-1, 1]) {
      const width = (7 + rand(i + side) * 9) * Math.sqrt(n)
      const color = ['#074438', '#197153', '#448267', '#90ad81'][Math.floor(rand(i * side) * 4)]
      line(
        c,
        [
          [i, 0],
          [i + Math.min(length - i, width * 1.35), side * width],
        ],
        color,
        1.6,
      )
    }
  }
  c.restore()
}

function bauble(c: C, x: number, y: number, r: number, gold = false) {
  const paint = c.createRadialGradient(x - r * 0.39, y - r * 0.52, 0, x, y, r)
  const colors = gold
    ? ['#fffdeb', '#ffdb87', '#c3852a', '#7e4318']
    : ['#ffc9a6', '#fa3a40', '#bc0026', '#670622']
  ;[0, 0.26, 0.76, 1].forEach((p, i) => paint.addColorStop(p, colors[i]))
  c.fillStyle = paint
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
  dot(c, x - 0.38 * r, y - 0.48 * r, r * 0.16, '#ffffffab')
}

function corner(c: C, x: number, y: number, sx: number, sy: number) {
  c.save()
  c.translate(x, y)
  c.scale(sx, sy)
  sprig(c, 0, 7, 0.09, 127)
  sprig(c, 6, 4, 1.51, 93)
  sprig(c, 8, 10, 0.45, 75)
  sprig(c, 7, 5, 1.04, 64)
  sprig(c, 28, 14, 0.16, 65)
  for (const [a, b, r] of [
    [20, 34, 6],
    [33, 22, 6],
    [34, 34, 5],
    [45, 26, 4],
  ])
    bauble(c, a, b, r)
  star(c, 57, 17, 6)
  star(c, 15, 54, 4)
  c.restore()
}

export function christmasFrame(c: C) {
  const scale = Math.min(c.canvas.width / 960, c.canvas.height / 720)
  const w = c.canvas.width / scale,
    h = c.canvas.height / scale
  c.save()
  c.scale(scale, scale)
  c.strokeStyle = pine
  c.lineWidth = 35
  c.strokeRect(0, 0, w, h)
  const gold = c.createLinearGradient(0, 0, w, 0)
  ;['#c99851', '#ffebaf', '#d5a459', '#fff2bc', '#d19c4a'].forEach((col, i) => gold.addColorStop(i / 4, col))
  c.strokeStyle = gold
  c.lineWidth = 2.8
  c.strokeRect(16, 16, w - 32, h - 32)
  c.lineWidth = 1.25
  c.strokeRect(22, 22, w - 44, h - 44)
  for (const cy of [8, h - 8]) {
    star(c, w / 2, cy, 5)
    for (const d of [-1, 1]) {
      dot(c, w / 2 + d * 12, cy, 1.4, foil)
      line(
        c,
        [
          [w / 2 + d * 18, cy],
          [w / 2 + d * 60, cy],
        ],
        foil,
        0.8,
      )
    }
  }
  for (const [x, y, r] of [
    [49, 95, 15],
    [87, 68, 11],
    [116, 46, 6],
  ]) {
    line(
      c,
      [
        [x, 9],
        [x, y - r],
      ],
      foil,
      1.25,
    )
    c.fillStyle = foil
    c.fillRect(x - r * 0.24, y - r - 3, r * 0.48, 6)
    bauble(c, x, y, r, x === 87)
    if (r > 12) star(c, x + 1, y + 2, 7)
  }
  corner(c, 0, 0, 1, 1)
  corner(c, 0, h, 1, -1)
  corner(c, w, h, -1, -1)

  // Small foil-edged gift tag in the upper right.
  c.translate(w - 107, 0)
  c.shadowColor = '#05150c66'
  c.shadowOffsetY = 3 * scale
  c.shadowBlur = 7 * scale
  line(
    c,
    [
      [-76, 0],
      [76, 0],
      [76, 78],
      [0, 92],
      [-76, 78],
    ],
    pine,
    1,
    true,
  )
  c.shadowColor = 'transparent'
  line(
    c,
    [
      [-72, 0],
      [-72, 75],
      [0, 88],
      [72, 75],
      [72, 0],
    ],
    foil,
    1.2,
  )
  star(c, 0, 14, 7)
  for (const d of [-1, 1])
    line(
      c,
      [
        [d * 10, 14],
        [d * 31, 14],
      ],
      foil,
      0.8,
    )
  c.textAlign = 'center'
  c.fillStyle = '#fffdf1'
  c.font = '700 14px "DM Sans Variable", sans-serif'
  c.letterSpacing = '3px'
  c.fillText('INTALENT', 1.5, 36, 117)
  c.letterSpacing = '0px'
  c.font = '34px "Great Vibes", Georgia, serif'
  c.fillStyle = foil
  c.fillText('Christmas', 0, 67, 122)
  c.restore()
}
