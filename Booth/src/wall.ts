import { surface, type C } from './art'
import { W, H, type Point, type Key, type Layer } from './calibration'

import { scarves } from './office'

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

// Lock onto a nearby red scarf once per camera connection. Sampling the raw
// feed avoids tracking the mittens themselves or following a guest's motion.
function findScarf(data: Uint8ClampedArray, [x, y]: Point): Point {
  const cx = Math.round(x * 320),
    cy = Math.round(y * 180)
  let best = 2.5,
    result: Point = [x, y]
  for (let row = cy - 4; row <= cy + 11; row++) {
    let start = cx - 14
    for (let col = cx - 14; col <= cx + 14; col++) {
      const i = (row * 320 + col) * 4
      if (
        col < cx + 14 &&
        data[i] > 62 &&
        data[i] > data[i + 1] * 1.45 + 8 &&
        data[i] > data[i + 2] * 1.35 + 8
      )
        continue
      const middle = (col + start) / 2
      const score = col - start - 0.28 * Math.abs(cx - middle) - 0.36 * Math.abs(row - cy)
      if (score > best && Math.abs(cx - middle) <= 10) {
        best = score
        result = [middle / 320, (row + 0.5) / 180]
      }
      start = col + 1
    }
  }
  return result
}

export class Wall {
  private sample = surface(320, 180)
  private tree?: Tree
  private anchors = new Map<Key, Point>()
  private attempts = 0
  private next = 0
  reset() {
    this.tree = undefined
    this.anchors.clear()
    this.attempts = 0
    this.next = 0
  }
  center(key: Key, l: Layer) {
    if (key === 'Wall lights' && this.tree && l.pos[0] === 1540 / 1920 && l.pos[1] === 365 / 1080)
      return this.tree.center
    if (key in scarves) {
      const initial = scarves[key as keyof typeof scarves]
      if (l.pos[0] === initial[0] && l.pos[1] === initial[1]) return this.anchors.get(key) ?? l.pos
    }
    return l.pos
  }
  locate(feed: HTMLCanvasElement, t: number) {
    if (this.tree || t < this.next || this.attempts >= 8) return
    this.next = t + 0.55
    this.attempts++
    this.sample.drawImage(feed, 0, 0, 320, 180)
    const pixels = this.sample.getImageData(0, 0, 320, 180).data
    this.tree = findTree(pixels)
    if (this.tree || this.attempts === 8) {
      for (const key of Object.keys(scarves) as (keyof typeof scarves)[])
        this.anchors.set(key, findScarf(pixels, scarves[key]))
    }
    this.sample.clearRect(0, 0, 320, 180)
  }
  fitLights(c: C) {
    if (this.tree) c.scale((this.tree.width * W) / 224, (this.tree.height * H) / 315)
  }
}
