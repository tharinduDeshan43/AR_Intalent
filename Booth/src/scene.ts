import office from '../01-real-office.jpeg'
import { W, H, type Config, type Key, pixel, project } from './calibration'
import { type C, glow, dot, surface, polygon, rand } from './art'
import { Tracking } from './tracking'
import { snowField } from './snow'
import { Walk } from './walk'
import { fitGlass, officeConfig } from './office'
import { Festive, wallLights, wave } from './festive'
import { Wall } from './wall'

// Render the powder once. A feathered, irregular leading edge keeps the floor
// visible between patches. The camera's floor and furniture masks clip it later.
function dusting(texture: HTMLImageElement, office = false) {
  const bed = surface(),
    edge = surface()
  const patches = office
    ? [
        [15, 906, 155, 48],
        [134, 865, 106, 38],
        [229, 877, 108, 25],
        [311, 883, 95, 29],
        [386, 892, 133, 29],
        [515, 916, 160, 37],
        [685, 958, 174, 22],
        [835, 901, 76, 28],
        [913, 918, 99, 32],
        [989, 932, 111, 27],
        [1085, 947, 132, 31],
        [1242, 953, 125, 28],
      ]
    : [
        [32, 915, 156, 40],
        [152, 878, 110, 21],
        [261, 824, 94, 18],
        [423, 683, 29, 5],
        [487, 670, 25, 5],
        [753, 659, 52, 9],
        [905, 764, 75, 14],
        [992, 813, 53, 10],
        [1108, 887, 114, 23],
        [1210, 927, 114, 32],
        [520, 957, 180, 13],
        [823, 949, 105, 16],
      ]
  if (office) {
    for (let x = 0; x < W; x++) {
      const top =
        908 +
        18 * Math.sin(x * 0.018) +
        6 * Math.sin(x * 0.072) +
        3 * Math.sin(x * 0.153) +
        23 * Math.sin((x - 380) * 0.005) +
        Math.max(0, x - 935) * 0.17 +
        rand(x) * 5
      const fade = edge.createLinearGradient(0, top - 15, 0, top + 32)
      fade.addColorStop(0, '#ffffff00')
      fade.addColorStop(0.55, '#ffffffdf')
      fade.addColorStop(1, '#ffffff')
      edge.fillStyle = fade
      edge.fillRect(x, top - 15, 1, H - top + 16)
    }
  }
  for (const [x, y, width, height] of patches) {
    edge.save()
    edge.translate(x, y)
    if (office) edge.rotate((rand(y) - 0.5) * 0.22)
    else if (x > 850) edge.rotate(0.39)
    else if (x < 340) edge.rotate(-0.3)
    glow(edge, 0, 0, width, '#ffffffbd', height)
    for (let i = 0; i < Math.min(155, width * 1.4); i++) {
      const u = (rand(i + x) - 0.5) * 2
      const v = (rand(i + y) - 0.5) * 2 * (1 - 0.72 * u * u)
      const size = 0.3 + rand(i * 3 + y) ** 4 * Math.min(9, height * 0.65)
      glow(edge, u * width, v * height, size * 2, '#ffffffee', size)
      dot(edge, u * width, v * height, rand(i) * 1.5, '#ffffffba', rand(i) * 0.9)
    }
    edge.restore()
  }
  if (office) {
    // Taper the snow before it reaches the edges of the furniture cutouts.
    const { paths } = officeConfig()
    edge.globalCompositeOperation = 'destination-out'
    edge.filter = 'blur(12px)'
    edge.lineWidth = 40
    edge.strokeStyle = edge.fillStyle = '#fff'
    for (const shape of [paths.Chair, paths.Cabinet]) {
      polygon(edge, shape)
      edge.fill()
      edge.stroke()
    }
    polygon(edge, paths.Floor)
    edge.globalCompositeOperation = 'destination-in'
    edge.fill()
  }
  bed.drawImage(texture, 0, 539, W, 424)
  bed.globalCompositeOperation = 'destination-in'
  bed.drawImage(edge.canvas, 0, 0)
  return bed.canvas
}
export class Scene {
  texture = new Image()
  demo = new Image()
  santa = new Image()
  deer = new Image()
  stroll = new Walk()
  tracking = new Tracking()
  feed = surface()
  person = surface()
  snow = snowField()
  floor?: HTMLCanvasElement
  officeFloor?: HTMLCanvasElement
  readonly wall = new Wall()
  private festive = new Festive()
  private usb = false
  get office() {
    return this.usb
  }
  set office(active: boolean) {
    this.usb = active
    this.regenerated = -1
    this.sourcePaths = this.fittedPaths = undefined
    if (active) {
      this.stroll.resetUSB()
      void this.stroll.loadStag()?.catch((e) => console.error('Deer artwork failed to load', e))
    }
    this.wall.reset()
  }
  // Reuse a reduced brightness mask to keep flakes behind the hanging ornaments.
  private glass = surface(480, 270)
  private flakes = surface(1280, 720)
  private regenerated = -1
  private sourcePaths?: Config['paths']
  private fittedPaths?: Config['paths']
  private updateGlass(t: number, paths: Config['paths']) {
    if (t - this.regenerated <= 0.13 && paths === this.sourcePaths) return false
    const glass = this.glass
    this.regenerated = t
    glass.drawImage(this.feed.canvas, 0, 0, 480, 270)
    const matte = glass.getImageData(0, 0, 480, 270),
      d = matte.data
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = (Math.min(d[i], d[i + 1], d[i + 2]) - 133) * 4
    }
    if (paths !== this.sourcePaths) {
      this.sourcePaths = paths
      this.fittedPaths = fitGlass(paths, d)
    }
    glass.putImageData(matte, 0, 0)
    return true
  }
  private windowSnow(c: C, t: number, l: Config['layers']['Window snow']) {
    const glass = this.glass,
      flakes = this.flakes
    flakes.clearRect(0, 0, 1280, 720)
    // Transform just the flakes. The brightness mask stays in camera coordinates.
    flakes.save()
    flakes.scale(1280 / W, 720 / H)
    flakes.translate(...pixel(l.pos))
    flakes.rotate((l.angle * Math.PI) / 180)
    flakes.scale(l.size, l.size)
    flakes.translate(-398, -299)
    flakes.scale(W / 1280, H / 720)
    // Distant specks and six-armed crystals share the same occlusion mask.
    flakes.lineCap = 'round'
    for (let i = 0; i < (this.eco ? 160 : 240); i++) {
      const depth = rand(2 * i + 516)
      const x = rand(i) * 1280 + Math.sin(i + t * 0.45) * (5 + 7 * depth)
      const y = ((rand(i + 321) * 752 + t * (15 + depth * 18)) % 752) - 16
      if (i % 3 !== 0) {
        dot(flakes, x, y, 0.9 + depth * 1.35, '#d7f4ffed')
        continue
      }
      const r = 4.6 + depth * 4
      flakes.save()
      flakes.translate(x, y)
      flakes.rotate(i + t * (i % 2 ? 0.18 : -0.14))
      flakes.strokeStyle = i % 2 ? '#9fdbffed' : '#ddf6ffef'
      flakes.lineWidth = 0.95 + depth * 0.42
      flakes.beginPath()
      for (let arm = 0; arm < 6; arm++) {
        flakes.moveTo(0, 0)
        flakes.lineTo(0, -r)
        flakes.moveTo(-r * 0.27, -r * 0.77)
        flakes.lineTo(0, -r * 0.51)
        flakes.lineTo(r * 0.27, -r * 0.77)
        flakes.rotate(Math.PI / 3)
      }
      flakes.stroke()
      flakes.restore()
    }
    flakes.restore()
    flakes.globalCompositeOperation = 'destination-in'
    flakes.drawImage(glass.canvas, 0, 0, 1280, 720)
    flakes.globalCompositeOperation = 'source-over'
    c.drawImage(flakes.canvas, 0, 0, W, H)
  }
  eco = false
  before = false
  freeze = false
  live = false
  async init() {
    this.texture.src = '/snow.png'
    this.demo.src = office
    this.santa.src = '/santa-walk.png'
    this.deer.src = '/deer-walk.png'
    await Promise.all([
      this.festive.init(),
      ...[this.texture, this.demo, this.santa, this.deer].map((i) => i.decode()),
    ])
    this.floor = dusting(this.texture)
    this.officeFloor = dusting(this.texture, true)
  }
  draw(c: C, src: HTMLVideoElement, cfg: Config, t: number, portrait = false) {
    const { feed, tracking: tr } = this
    const w = c.canvas.width,
      h = c.canvas.height
    if (feed.canvas.width !== w || feed.canvas.height !== h) {
      feed.canvas.width = w
      feed.canvas.height = h
      this.freeze = false
    }
    if (!this.freeze) feed.drawImage(this.live ? src : this.demo, 0, 0, w, h)
    const [x, y] = project(cfg, [0, 0]),
      mx = cfg.mirror ? -1 : 1
    c.save()
    c.translate(x * w, y * h)
    c.scale(((mx * w) / W) * cfg.zoom, (h / H) * cfg.zoom)
    c.drawImage(feed.canvas, 0, 0, W, H)
    if (this.before) {
      c.restore()
      return
    }
    const layer = (key: Key, paint: () => void) => {
      const l = cfg.layers[key]
      if (!l?.visible || !l.opacity) return
      c.save()
      c.translate(...pixel(this.wall.center(key, l)))
      c.rotate((l.angle * Math.PI) / 180)
      c.scale(l.size, l.size)
      c.globalAlpha = l.opacity
      paint()
      c.restore()
    }
    const aspect = (W * h) / (H * w)
    if (!portrait) this.stroll.update(t, this.freeze)
    const winter = cfg.layers['Window snow']
    if (winter.visible && winter.opacity) {
      const changed = this.office && this.updateGlass(t, cfg.paths)
      this.festive.twilight(
        c,
        this.fittedPaths ?? cfg.paths,
        winter.opacity,
        this.office ? this.glass.canvas : undefined,
        changed,
      )
    }
    c.save()
    c.beginPath()
    for (const [name, pts] of Object.entries(this.fittedPaths ?? cfg.paths)) {
      if (!name.startsWith('Window')) continue
      c.moveTo(...pixel(pts[0]))
      for (const pt of pts.slice(1)) c.lineTo(...pixel(pt))
      c.closePath()
    }
    c.clip()
    if (this.office) {
      if (winter.visible && winter.opacity) {
        c.globalAlpha = winter.opacity
        this.windowSnow(c, t, winter)
      }
    } else
      layer('Window snow', () => {
        c.translate(-398, -299)
        if (this.snow && !this.eco) c.drawImage(this.snow(t, [-2, -2, 0], false, false), 0, 0, W, H)
        for (let i = 0; i < (this.eco ? 320 : 650); i++) {
          const size = 0.85 + rand(i + 91) ** 2 * 2.7
          const u = rand(i) * W + Math.sin(t * 0.61 + i) * 17,
            v = (rand(i + 35) * H + t * (size * 18 + 16)) % H
          c.save()
          c.translate(u, v)
          c.scale(aspect, 1)
          if (size > 2.6 && !this.eco) glow(c, 0, 0, size * 2.8, '#ffffff77')
          dot(c, 0, 0, size, '#fffffffa')
          c.restore()
        }
      })
    c.restore()
    c.save()
    polygon(c, cfg.paths.Floor)
    c.clip()
    layer('Floor snow', () => c.drawImage(this.office ? this.officeFloor! : this.floor!, -600, -765))
    c.restore()
    layer('Garland', () => this.festive.garland(c, t))
    layer('Christmas tree', () => {
      c.scale(aspect, 1)
      this.festive.tree(c, t)
    })
    if (!this.office) layer('Deer', () => this.stroll.draw(c, this.deer, 'Deer', aspect))
    for (const shape of [cfg.paths.Chair, cfg.paths.Cabinet]) {
      c.save()
      polygon(c, shape)
      c.clip()
      // The USB chair mask protects the seat from floor snow. Its bounding
      // polygon also crosses the lower pane, which already has a glass mask.
      if (this.office && shape === cfg.paths.Chair) {
        polygon(c, cfg.paths.Floor)
        c.clip()
      }
      c.drawImage(feed.canvas, 0, 0, W, H)
      c.restore()
    }
    if (this.office) this.wall.locate(feed.canvas, t)
    layer('Wall lights', () => {
      if (this.office) this.wall.fitLights(c)
      wallLights(c, t)
    })
    const snowmen = ['Left snowman', 'Middle snowman', 'Right snowman'] as const
    snowmen.forEach((key, index) =>
      layer(key, () => {
        c.scale(aspect, 1)
        wave(c, t, index)
      }),
    )
    layer('Cabinet lights', () => {
      if (this.office) c.scale(0.93, 0.74)
      this.festive.cabinet(c, t)
    })
    if (this.office) {
      layer('Deer', () => this.stroll.graze(c, aspect, portrait))
    }
    if (this.live && !this.freeze) {
      const p = this.person
      if (p.canvas.width !== w || p.canvas.height !== h) {
        p.canvas.width = w
        p.canvas.height = h
      }
      p.clearRect(0, 0, w, h)
      if (tr.previous && t - tr.received < 0.48) {
        p.drawImage(tr.matte, 0, 0, w, h)
        // Fill small holes in the mask across the face and hair.
        const head = tr.head
        if (t - head.t < 0.5) glow(p, head.x * w, head.y * h, head.w * w * 0.85, '#ffffffff', head.w * w)
      } else if (!this.office) {
        const zone = cfg.paths['Chair zone'].map(pixel)
        const cx = zone.reduce((s, p) => s + p[0], 0) / zone.length
        const top = Math.min(...zone.map((p) => p[1])) - 66
        const wide = Math.max(...zone.map((pt) => Math.abs(pt[0] - cx))) + 15
        p.save()
        p.scale(w / W, h / H)
        p.filter = 'blur(13px)'
        p.fillStyle = 'white'
        p.fillRect(cx - wide, top, wide * 2, 480)
        p.restore()
      }
      p.globalCompositeOperation = 'source-in'
      p.drawImage(feed.canvas, 0, 0)
      p.globalCompositeOperation = 'source-over'
      c.drawImage(p.canvas, 0, 0, W, H)
    }
    // Santa walks in front of the furniture and the tracked guest. The still
    // uses his separate portrait mark beside the chair.
    layer('Santa', () => {
      if (this.office) this.stroll.floorSanta(c, this.santa, aspect, cfg.layers.Santa, portrait)
      else this.stroll.draw(c, this.santa, 'Santa', aspect)
    })
    c.restore()
  }
}
