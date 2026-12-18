// Christmas artwork and lighting from the original booth, in camera coordinates.
import { type C, surface, dot, line, glow, rand, tau, sin, cos } from './art'
import { type Config, H, W, pixel } from './calibration'

const bulb = surface(80, 80)
glow(bulb, 40, 40, 40, '#ff801885')
glow(bulb, 40, 40, 17, '#ffb223')
glow(bulb, 40, 40, 8, '#fff794')
dot(bulb, 40, 40, 3.8, '#fffde4')
function light(c: C, x: number, y: number, r: number) {
  c.drawImage(bulb.canvas, x - r, y - r, 2 * r, 2 * r)
}
// Rasterize the glowing outline once. Per-frame animation changes its
// intensity, so the camera loop never has to blur dozens of light sources.
function makeStar() {
  const c = surface(192, 192),
    r = 62
  c.translate(96, 96)
  c.shadowColor = '#ffb02d'
  c.shadowBlur = 18
  const path = Array.from({ length: 11 }, (_, i) => {
    const k = i % 2 ? 0.42 * r : r
    return [sin((i * tau) / 10) * k, -cos((i * tau) / 10) * k]
  })
  line(c, path, '#ffa52c', r * 0.14)
  line(c, path, '#fff2ad', r * 0.065)
  line(
    c,
    path.map((a) => a.map((v) => v * 0.72)),
    '#fff7c9',
    1,
  )
  for (const p of path) light(c, p[0], p[1], r * 0.46)
  return c.canvas
}
const starArt = makeStar()
function star(c: C, x: number, y: number, r: number, bright = 1) {
  const d = (r * 96) / 62
  c.save()
  c.globalAlpha *= Math.min(1, bright)
  c.drawImage(starArt, x - d, y - d, 2 * d, 2 * d)
  c.restore()
}
function flake(c: C, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  for (let j = 0; j < 6; j++) {
    c.rotate(tau / 6)
    line(
      c,
      [
        [0, 0],
        [0, r],
      ],
      '#fff8e1df',
      1.5,
    )
    line(
      c,
      [
        [-r * 0.26, r * 0.78],
        [0, r * 0.52],
        [r * 0.26, r * 0.78],
      ],
      '#fff8e1ef',
      1.3,
    )
  }
  c.restore()
}
function sprite(c: C, a: CanvasImageSource, rect: number[], x: number, y: number, w: number, h: number) {
  c.drawImage(a, rect[0], rect[1], rect[2], rect[3], x, y, w, h)
}
const fir = [0, 0, 534, 1024],
  lamp = [1091, 555, 195, 442],
  pine = [1292, 534, 244, 476],
  presents = [537, 466, 519, 540]
function garland(a: HTMLImageElement) {
  const c = surface(960, 180)
  c.translate(35, 87)
  for (let j = 0; j < 140; j++) {
    const x = j * 6.35,
      y = rand(j) * 42 - 22
    const angle = rand(j + 200) * tau
    const l = 25 + rand(j * 3) * 38
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    line(
      c,
      [
        [0, 0],
        [l, 0],
      ],
      '#332819',
      2,
    )
    for (let k = 0; k < 80; k++) {
      const d = rand(j * 100 + k) * l,
        shade = Math.round(23 + rand(k * 13 + j) * 47)
      line(
        c,
        [
          [d, 0],
          [d + 8 + rand(k) * 13, (k % 2 ? 1 : -1) * (l - d) * 0.28],
        ],
        'rgb(' + shade * 0.6 + ',' + shade + ',' + shade * 0.63 + ')',
        1.1,
      )
    }
    c.restore()
  }
  for (let i = 0; i < 68; i++) {
    const x = i * 13,
      y = rand(i) * 54 - 27,
      r = rand(i * 7) * 8 + 4
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r)
    const red = i % 3 === 0
    g.addColorStop(0, '#fff8df')
    g.addColorStop(0.24, red ? '#c72a29' : '#f3ba54')
    g.addColorStop(0.8, red ? '#680907' : '#895210')
    g.addColorStop(1, '#3c220e')
    c.fillStyle = g
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fill()
  }
  for (const x of [78, 348, 646, 845]) {
    c.save()
    c.translate(x, 9)
    c.rotate(-0.09)
    c.beginPath()
    c.moveTo(-48, -25)
    c.lineTo(48, -27)
    c.lineTo(46, 5)
    c.lineTo(18, 12)
    c.lineTo(9, 72)
    c.lineTo(-10, 48)
    c.lineTo(-23, 70)
    c.lineTo(-39, 48)
    c.lineTo(-16, 8)
    c.lineTo(-49, 5)
    c.clip()
    sprite(c, a, [299, 691, 156, 168], -49, -29, 98, 104)
    c.restore()
  }
  return c.canvas
}
function frost(paths: Config['paths']) {
  const c = surface()
  c.beginPath()
  for (const [k, v] of Object.entries(paths))
    if (k.startsWith('Window')) {
      const pts = v.map(pixel)
      c.moveTo(...pts[0])
      pts.forEach((p) => c.lineTo(...p))
      c.closePath()
    }
  c.clip()
  const g = c.createLinearGradient(0, 0, 0, Math.max(...paths['Window 5'].map((p) => p[1] * H)))
  g.addColorStop(0, '#153059')
  g.addColorStop(0.5, '#6589a9')
  g.addColorStop(0.85, '#a4bfd5')
  g.addColorStop(1, '#577594')
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  for (let i = 0; i < 7200; i++) {
    const y = rand(i + 810) * H,
      x = rand(i) * W
    dot(c, x, y, rand(i * 2) * 1.5 + 0.2, '#f3fcff45')
  }
  for (const [k, v] of Object.entries(paths))
    if (k.startsWith('Window')) {
      const pts = v.map(pixel)
      pts.forEach(([x, y], j) => {
        const [u, b] = pts[(j + 1) % pts.length]
        // Joined panes share a boundary. Don't paint a white stripe on both sides.
        if (
          Object.entries(paths).some(
            ([name, other]) =>
              name.startsWith('Window') &&
              name !== k &&
              other.some((p, n) => {
                const [ax, ay] = pixel(p),
                  [bx, by] = pixel(other[(n + 1) % other.length])
                return ax === u && ay === b && bx === x && by === y
              }),
          )
        )
          return
        for (let i = 0; i < 700; i++) {
          const f = rand(i + u),
            s = rand(i * j + 123 + i) ** 3 * 25
          dot(c, x + (u - x) * f + s * sin(i), y + (b - y) * f + s * cos(i), 0.3 + rand(i) * 2, '#fffeff55')
        }
      })
    }
  return c.canvas
}

function lantern(c: C, a: HTMLImageElement, t: number, x: number, y: number, s: number) {
  glow(c, x, y - 4, 113 * s, '#ffad37c9', 55 * s)
  glow(c, x, y - 50 * s, s * 100, '#ffb5487f')
  glow(c, x, y, s * 43, '#3f1a12', s * 9)
  sprite(c, a, lamp, x - 23 * s, y - 101 * s, s * 46, s * 102)
  light(c, x, y - s * 29, (39 + 3 * sin(t * 6 + x) + sin(t * 13) * 4) * s)
}

// Carry the spacing across corners so the whole string twinkles as one.
function stringLights(c: C, path: number[][], t: number, bulbScale = 1) {
  let offset = 0,
    bulbIndex = 0
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      dx = path[i][0] - x,
      dy = path[i][1] - y,
      len = Math.hypot(dx, dy)
    while (offset < len) {
      const phase = bulbIndex++
      light(
        c,
        x + (dx * offset) / len,
        y + (dy * offset) / len,
        bulbScale * (18 + 4 * sin(t * 1.9 + phase) + 12 * Math.max(0, cos(t * 1.35 - phase * 0.17)) ** 16),
      )
      offset += 13
    }
    offset -= len
  }
}

const outline = [
  [1058, 84],
  [1039, 110],
  [1012, 174],
  [1023, 196],
  [986, 272],
  [983, 314],
  [1022, 293],
  [966, 359],
  [980, 375],
  [1015, 381],
  [1085, 382],
  [1134, 370],
  [1174, 348],
  [1117, 322],
  [1070, 288],
  [1127, 262],
  [1132, 237],
  [1082, 211],
  [1069, 180],
  [1095, 147],
  [1085, 110],
  [1058, 84],
].map(([x, y]) => [x - 1068, y - 271])

export function wallLights(c: C, t: number) {
  glow(c, 0, 0, 310, '#ff96282d')
  // Keep the string on the real tinsel as the individual bulbs get smaller.
  stringLights(c, outline, t, 0.8)
  glow(c, -8, -204, 80, '#ff952184')
  star(c, -8, -204, 31, 1 + 0.18 * sin(t * 2))
}

export class Festive {
  private atlas = new Image()
  private bough!: HTMLCanvasElement
  private pane?: HTMLCanvasElement
  private paths?: Config['paths']
  private maskedPane = surface()
  async init() {
    this.atlas.src = '/atlas.png'
    await this.atlas.decode()
    this.bough = garland(this.atlas)
  }

  twilight(c: C, paths: Config['paths'], opacity: number, glass?: HTMLCanvasElement, changed = false) {
    if (!this.pane || paths !== this.paths) {
      this.paths = paths
      this.pane = frost(paths)
      changed = true
    }
    if (glass && changed) {
      const mask = this.maskedPane
      mask.clearRect(0, 0, W, H)
      mask.drawImage(this.pane, 0, 0)
      mask.globalCompositeOperation = 'destination-in'
      mask.drawImage(glass, 0, 0, W, H)
      mask.globalCompositeOperation = 'source-over'
    }
    const pane = glass ? this.maskedPane.canvas : this.pane
    c.save()
    c.globalAlpha = opacity
    c.globalCompositeOperation = 'multiply'
    c.drawImage(pane, 0, 0)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = opacity * 0.19
    c.drawImage(pane, 0, 0)
    c.restore()
  }

  garland(c: C, t: number) {
    c.rotate(0.14)
    for (const [i, u] of [-278, -203, -38, 119, 259, 353, 476, 561].entries()) {
      // Keep the standing portrait area clear even before tracking starts.
      if (u >= 119 && u <= 353) continue
      c.save()
      const len = [197, 83, 152, 120, 163, 91, 165, 120][i]
      c.translate(u, u > 385 ? -164 : -4)
      c.rotate(-0.14 + 0.033 * sin(t * 0.95 + i))
      line(
        c,
        [
          [0, 0],
          [0, len],
        ],
        '#af8447',
        1.1,
      )
      for (let b = 9; b < len; b += 16) light(c, 1, b, 13 + 6 * sin(i + b + t * 2))
      if (i % 3 === 1) flake(c, 0, len + 17, 20)
      else star(c, 0, len + 19, i % 2 === 0 ? 26 : 17)
      c.restore()
    }
    c.drawImage(this.bough, -378, -79, 761, 143)
    for (let i = 0; i < 65; i++) light(c, -352 + i * 11, rand(i) * 54 - 23, 16 + 8 * sin(i + t * 1.65))
  }

  tree(c: C, t: number) {
    // Scale about the bottom of the gifts so they stay on the floor.
    const scale = 0.88
    c.translate(0, 106 * (1 - scale))
    c.scale(scale, scale)
    const a = this.atlas
    glow(c, 0, 4, 187, '#22170edb', 31)
    c.save()
    c.beginPath()
    c.moveTo(-130, -446)
    c.lineTo(42, -446)
    c.lineTo(75, -306)
    c.lineTo(75, -232)
    c.lineTo(115, -225)
    c.lineTo(115, 21)
    c.lineTo(-130, 21)
    c.clip()
    sprite(c, a, fir, -130, -446, 244, 465)
    c.restore()
    for (let i = 0; i < 122; i++) {
      const p = rand(i)
      light(c, sin(i * 1.7) * (20 + p * 86), -432 + p * 432, 11 + rand(i + 4) * 7 + 6 * sin(i + t * 1.65))
    }
    const power = 1 + 0.14 * sin(t * 1.6)
    glow(c, 0, -447, 80 * power, '#ffb02b75')
    star(c, 0, -447, 34, power)
    glow(c, -5, 100, 152, '#221403d6', 23)
    sprite(c, a, presents, -103, -66, 183, 172)
    lantern(c, a, t, 144, 52, 0.91)
  }

  cabinet(c: C, t: number) {
    const a = this.atlas
    for (const [x, y, s] of [
      [-202, -45, 0.95],
      [-128, -25, 0.62],
      [-29, 3, 0.68],
      [51, 18, 1.08],
      [107, 35, 0.63],
      [214, 63, 1.1],
    ]) {
      glow(c, x, y, 46, '#ffb346a8', 16)
      sprite(c, a, pine, x - 29 * s, y - 117 * s, 59 * s, 120 * s)
      for (let j = 0; j < 9; j++)
        light(c, x + sin(j * 14) * j * 1.7 * s, y - (87 - j * 9) * s, 10 + 5 * sin(t * 3 + j))
    }
    lantern(c, a, t, -168, -35, 0.8)
    lantern(c, a, t, 12, 9, 0.76)
    lantern(c, a, t, 162, 50, 0.95)

    stringLights(
      c,
      [
        [-233, -53],
        [-97, -22],
        [80, 24],
        [238, 65],
      ],
      t * 0.8,
    )
  }
}

// The real snowmen stay in the camera feed. Only a twig and its mitten
// are drawn, with the shoulder fixed just below the scarf.
function makeMitten() {
  const c = surface(96, 108)
  c.scale(3, 3)
  c.translate(16, 29)
  const wool = c.createLinearGradient(-10, 0, 10, 0)
  wool.addColorStop(0, '#86142a')
  wool.addColorStop(0.45, '#ee3548')
  wool.addColorStop(1, '#990b23')
  c.fillStyle = wool
  c.beginPath()
  c.moveTo(-7, 0)
  c.lineTo(-9, -7)
  c.bezierCurveTo(-19, -16, -12, -21, -8, -15)
  c.bezierCurveTo(-10, -30, 9, -30, 9, -16)
  c.quadraticCurveTo(10, -6, 6, 0)
  c.closePath()
  c.fill()
  c.strokeStyle = '#861021'
  c.lineWidth = 0.8
  c.stroke()
  flake(c, 1, -14, 5)
  dot(c, 0, 0, 9, '#bfb9af', 3.5)
  for (let i = 0; i < 9; i++) dot(c, i * 1.8 - 7.2, rand(i) - 1, 2.5, '#fff9e6', 3)
  return c.canvas
}
const mitten = makeMitten()
export function wave(c: C, t: number, index: number) {
  const side = index === 0 ? -1 : 1
  const scale = [0.83, 0.98, 1.03][index]
  c.scale(side * scale, scale)
  // Stagger two relaxed waves and a short rest.
  const phase = (t + index * 1.24) % 4.8
  const lift = 0.5 - 0.5 * cos(Math.PI * Math.min(1, phase / 0.58, (4.8 - phase) / 0.74))
  const swing = sin(phase * tau * 0.86) * lift
  // The left figure wears its scarf down its opposite side.
  const shoulder = [
    [36, 14],
    [28, 14],
    [22, 14],
  ][index]
  const elbow = [index === 0 ? 59 : 50, 29 - lift * 14]
  const joint = (shoulder[0] + elbow[0]) / 2
  c.shadowColor = '#351d164d'
  c.shadowOffsetY = 2
  c.shadowBlur = 2
  line(c, [shoulder, [joint, elbow[1] + 1], elbow], '#472c23', 6.2)
  c.shadowColor = 'transparent'
  line(c, [shoulder, [joint, elbow[1] - 1], elbow], '#95623d', 2.4)
  c.translate(elbow[0], elbow[1])
  c.rotate(1.38 - 1.02 * lift + 0.4 * swing)
  line(
    c,
    [
      [0, 0],
      [-1, -13],
      [1, -27],
    ],
    '#49291b',
    5.6,
  )
  line(
    c,
    [
      [-1, 0],
      [-2, -13],
      [0, -27],
    ],
    '#986043',
    2,
  )
  c.translate(1, -27)
  c.rotate(0.18 * swing)
  c.drawImage(mitten, -16, -29, 32, 36)
}
