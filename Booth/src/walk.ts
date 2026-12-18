import { type C, glow } from './art'
import { type Layer, W } from './calibration'
import { santaRoute, grazingFrame, smooth, type Motion } from './route'
import { createSanta } from './santa'

// Art is arranged as two rows of four distinct footfall phases.
// Phase is measured in distance travelled, keeping the gait tied to ground speed.
const tau = 2 * Math.PI
const santaOrder = [0, 1, 2, 3, 4, 5, 6, 7]
const deerOrder = [0, 1, 2, 3, 4, 5, 6, 7]
export class Walk {
  private time = 0
  private usbTime = 0
  resetUSB() {
    this.usbTime = 0
  }
  private santa?: ReturnType<typeof createSanta>
  private initialized = false
  private last = 0
  private start = 0
  private finish = 0
  private from = 0
  private to = 0
  private easing = false
  // Complete the approach during the countdown, then hold a clear portrait position.
  portrait(now: number, seconds: number) {
    this.start = now
    this.finish = now + Math.max(1.8, seconds - 0.3)
    this.from = this.time
    this.to = Math.ceil((this.time + 1.2) / 14) * 14
    if (seconds < 5 && this.to - this.time > 7) this.to -= 14
    if (seconds >= 5 && this.to - this.time < seconds * 0.48) this.to += 14
    this.easing = true
  }
  resume() {
    this.easing = false
  }
  update(t: number, frozen: boolean) {
    const dt = Math.min(0.09, Math.max(0, t - this.last))
    this.last = t
    if (frozen) return
    this.usbTime += dt
    if (!this.easing) {
      this.time += dt * 1.35
      return
    }
    const p = Math.max(0, Math.min(1, (t - this.start) / (this.finish - this.start)))
    this.time = p === 1 ? this.to : this.from + (this.to - this.from) * p * p * (3 - 2 * p)
  }
  floorSanta(c: C, image: HTMLImageElement, aspect: number, l: Layer, portrait: boolean) {
    if (!this.initialized) {
      this.initialized = true
      try {
        this.santa = createSanta()
      } catch (err) {
        console.warn('Using the local Santa artwork', err)
      }
    }
    const m = santaRoute(this.usbTime, l, aspect, portrait)
    c.translate((m.x - l.pos[0] * W) / l.size, m.y / l.size)
    c.scale(aspect, 1)
    glow(c, 10, -1, 78, '#25191085', 13)
    glow(c, 0, 0, 44, '#160e0a99', 6)
    if (!this.santa?.(c, m)) {
      const frame = Math.round(m.step * 8) % 8,
        sw = image.width / 4,
        sh = image.height / 2
      const k = 200 / 480
      c.drawImage(image, (frame % 4) * sw, (frame >> 2) * sh, sw, sh, -sw * k * 0.5, -489 * k, sw * k, sh * k)
      if (m.action === 'gift') fallbackGift(c, m)
    }
  }
  private stagSheets: HTMLImageElement[] = []
  private stagReady?: Promise<void>
  loadStag() {
    if (this.stagSheets.length) return this.stagReady
    this.stagSheets = Array.from({ length: 8 }, (_, i) => {
      const sheet = new Image()
      sheet.src = '/stag/' + i + '.webp'
      return sheet
    })
    this.stagReady = Promise.all(this.stagSheets.map((sheet) => sheet.decode())).then(() => {})
    return this.stagReady
  }
  graze(c: C, aspect: number, portrait: boolean) {
    const { sheet, sx, sy } = grazingFrame(this.usbTime, portrait)
    const image = this.stagSheets[sheet]
    if (!image?.naturalWidth) return
    c.scale(aspect, 1)
    glow(c, 8, -1, 109, '#21150e77', 13)
    glow(c, -102, 0, 57, '#141605ae', 9)
    for (const [x, y] of [
      [-43, -1.6],
      [-32, 1.4],
      [62, -1.6],
      [51, 1.4],
    ]) {
      glow(c, x, y, 12, '#150e0bcb', 3.3)
    }
    // The baked camera spans 2.88 m horizontally. The hoof line and
    // grass roots share the layer origin in every frame.
    c.drawImage(image, sx, sy, 400, 350, -183, -234, 288, 252)
  }
  draw(c: C, image: HTMLImageElement, who: 'Santa' | 'Deer', aspect: number) {
    const santa = who === 'Santa'
    const speed = this.easing && this.to < this.from ? -1 : 1
    const angle = (this.time / 14) * tau
    const side = -Math.cos(angle)
    const range = santa ? 164 : 64
    const x = range * side * (santa ? 1 : -1)
    const distance = (1 + side) * range
    const phase = distance / ((santa ? 150 : 112) * aspect)
    const frame = (santa ? santaOrder : deerOrder)[Math.round(phase * 8) % 8]
    const dir =
      (this.easing && this.time === this.to) ||
      (Math.abs(Math.sin(angle)) < 0.001 && side < 0) ||
      Math.sin(angle) * speed >= 0
        ? 1
        : -1
    const col = frame % 4,
      row = frame >> 2
    const sw = image.width / 4,
      sh = image.height / 2
    const height = santa ? 200 : 172
    const k = height / (santa ? 480 : 373)
    const y = santa ? -x * 0.055 : Math.sin(angle) * 3
    c.save()
    c.translate(x, y)
    c.scale(aspect, 1)
    if (santa) glow(c, 0, -1, 68, '#241509aa', 9)
    else {
      glow(c, 0, -1, 112, '#1a121095', 15)
      glow(c, 18, -1, 83, '#1b101062', 7)
    }
    c.scale(dir * k, k)
    // Keep the heels at a stable baseline for all eight poses.
    c.drawImage(image, col * sw, row * sh, sw, sh, -sw * 0.5, santa ? -489 : -392, sw, sh)
    c.restore()
  }
}

// A smaller canvas gift for installations without WebGL 2.
function fallbackGift(c: C, m: Motion) {
  const t = Math.max(0, Math.min(1, m.age - 1.72))
  const size = smooth((m.age - 0.5) / 0.4) * smooth((4.18 - m.age) / 0.48)
  if (!size) return
  c.translate(54 + 143 * t, -117 + 102 * t - 435 * t * (1 - t))
  c.rotate(-0.4 * Math.sin(t * tau))
  c.scale(size, size)
  c.fillStyle = '#106348'
  c.fillRect(-16, -15, 32, 30)
  c.fillStyle = '#f7c75c'
  c.fillRect(-3, -15, 6, 30)
  c.fillRect(-16, -6, 32, 5)
  c.lineWidth = 3
  c.strokeStyle = '#f7c75c'
  for (const d of [-1, 1]) {
    c.beginPath()
    c.ellipse(d * 6, -19, 7, 3.5, -d * 0.45, 0, tau)
    c.stroke()
  }
}
