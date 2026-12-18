import { surface, type C } from './art'
import { W, H, type Point, type Layer } from './calibration'

type Tree = { center: Point; width: number; height: number }
// Find a tall red outline in the wall area. Join nearby strands of tinsel at
// thumbnail scale. Ignore solid red objects, the window and the snowmen below.
export function findTree(data: Uint8ClampedArray): Tree | undefined {
  const w = 320,
    h = 180,
    red = new Uint8Array(w * h)
  for (let y = 0; y < 118; y++)
    for (let x = 172; x < w; x++) {
      const i = y * w + x,
        r = data[i * 4],
        g = data[i * 4 + 1],
        b = data[i * 4 + 2]
      if (r > 36 && r > g * 1.34 + 7 && r > b * 1.23 + 5) red[i] = 1
    }
  let best: Tree | undefined,
    score = 0
  for (let i = 0; i < red.length; i++) {
    if (!red[i]) continue
    const stack = [i]
    red[i] = 0
    let left = w,
      right = 0,
      top = h,
      bottom = 0,
      count = 0
    while (stack.length) {
      const j = stack.pop()!,
        x = j % w,
        y = Math.floor(j / w)
      count++
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const k = j + dy * w + dx
          if (red[k]) {
            red[k] = 0
            stack.push(k)
          }
        }
    }
    const width = right - left + 1,
      height = bottom - top + 1
    if (
      height < 28 ||
      width < 20 ||
      width / height < 0.38 ||
      width / height > 1.35 ||
      count < width * height * 0.055 ||
      count > width * height * 0.62 ||
      count <= score
    )
      continue
    score = count
    best = {
      center: [(left + width * 0.49) / w, (top + height * 0.63) / h],
      width: width / w,
      height: height / h,
    }
  }
  return best
}
export class Greeting {
  private sample = surface(320, 180)
  private sign = surface(640, 550)
  private tree?: Tree
  private attempts = 0
  private next = 0
  private ready = false
  reset() {
    this.tree = undefined
    this.attempts = 0
    this.next = 0
  }
  async init() {
    await document.fonts.load('64px "Berkshire Swash"').catch(() => {})
    const c = this.sign
    c.translate(320, 275)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    // Keep the holiday greeting warm and give the name a cool blue face.
    for (const [label, y, px, max] of [
      ['Merry', -143, 143, 358],
      ['Christmas', -13, 117, 603],
      ['Intalent', 130, 146, 516],
    ] as const) {
      const blue = label === 'Intalent'
      c.font = px + 'px "Berkshire Swash", Georgia, serif'
      c.save()
      c.shadowColor = 'rgba(41,6,3,.48)'
      c.shadowBlur = 13
      c.shadowOffsetY = 12
      c.strokeStyle = blue ? '#082958' : '#4b0c0a'
      c.lineWidth = 24
      c.strokeText(label, 0, y + 4, max)
      c.restore()
      c.strokeStyle = blue ? '#e6f6ff' : '#90221b'
      c.lineWidth = 16
      c.strokeText(label, 0, y, max)
      const fill = c.createLinearGradient(0, y - px * 0.54, 0, y + px * 0.46)
      fill.addColorStop(0, blue ? '#219fff' : '#fff7d3')
      fill.addColorStop(0.5, blue ? '#0966d4' : '#fffbe3')
      fill.addColorStop(1, blue ? '#003788' : '#efb754')
      c.fillStyle = fill
      c.fillText(label, 0, y, max)
    }
    this.ready = true
  }
  private automatic(l: Layer) {
    return l.pos[0] === 1540 / 1920 && l.pos[1] === 365 / 1080
  }
  center(l: Layer) {
    return this.automatic(l) && this.tree ? this.tree.center : l.pos
  }
  locate(feed: HTMLCanvasElement, t: number) {
    if (!this.tree && t >= this.next && this.attempts < 8) {
      this.next = t + 0.55
      this.attempts++
      this.sample.drawImage(feed, 0, 0, 320, 180)
      this.tree = findTree(this.sample.getImageData(0, 0, 320, 180).data)
    }
  }
  fitLights(c: C) {
    if (this.tree) c.scale((this.tree.width * W) / 224, (this.tree.height * H) / 315)
  }
  draw(c: C, l: Layer, aspect: number, mirror: boolean) {
    if (!this.ready || !l.visible || !l.opacity) return
    const [x, y] = this.center(l)
    const width = this.tree
      ? Math.min((this.tree.width * W * 0.85) / aspect, this.tree.height * H * 0.69)
      : 233
    c.save()
    c.translate(x * W, y * H)
    c.scale(mirror ? -aspect : aspect, 1)
    c.rotate((l.angle * Math.PI) / 180)
    c.scale((l.size * width) / 640, (l.size * width) / 640)
    c.globalAlpha = l.opacity
    c.drawImage(this.sign.canvas, -320, -275)
    c.restore()
  }
}
