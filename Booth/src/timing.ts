import { inside, type Point } from './calibration.ts'
export type LM = { x: number; y: number; visibility: number }
export type EventName = 'wave' | 'gift' | 'welcome'
export class Gestures {
  occupied = false
  since = -1
  last = -100
  both = -1
  cool = 0
  hand: Point = [0.43, 0.4]
  motion: { x: number; t: number; side: number }[] = []
  update(a: LM[], zone: Point[], t: number): EventName | undefined {
    const l = a[11],
      r = a[12]
    if (
      !l ||
      !r ||
      Math.min(l.visibility, r.visibility) < 0.65 ||
      Math.abs(l.x - r.x) < 0.054 ||
      !inside([(l.x + r.x) / 2, (l.y + r.y) / 2], zone)
    ) {
      this.since = this.both = -1
      this.motion = []
      if (t - this.last > 3.5) this.occupied = false
      return
    }
    this.last = t
    if (this.since < 0) this.since = t
    if (!this.occupied) {
      if (t - this.since >= 1) {
        this.occupied = true
        return 'welcome'
      }
      return
    }
    const raised = (i: number) => a[i]?.visibility > 0.65 && a[i].y < a[i - 4].y - 0.022
    const left = raised(15),
      right = raised(16)
    if (t < this.cool) {
      this.motion = []
      this.both = -1
      return
    }
    if (left && right) {
      this.motion = []
      if (this.both < 0) this.both = t
      if (t - this.both > 0.34) {
        this.cool = t + 3
        this.both = -1
        return 'gift'
      }
      return
    }
    this.both = -1
    if (!left && !right) {
      this.motion = []
      return
    }
    const side = left ? 15 : 16,
      w = a[side]
    this.hand = [w.x, w.y]
    this.motion = this.motion.filter((p) => p.t > t - 1.2 && p.side === side)
    this.motion.push({ x: w.x, t, side })
    const first = this.motion[0],
      threshold = Math.max(0.024, Math.abs(l.x - r.x) * 0.21)
    if (
      t - first.t > 0.32 &&
      this.motion.some(
        (p) =>
          Math.abs(p.x - first.x) > threshold &&
          (p.x - first.x) * (p.x - w.x) > 0 &&
          Math.abs(p.x - w.x) > threshold * 0.65,
      )
    ) {
      this.motion = []
      this.cool = t + 3
      return 'wave'
    }
  }
}
export class Show {
  time = { wave: -100, gift: -100, welcome: -100, bow: -100 }
  used = new Set<string>()
  clip = -1
  duration = 10
  still = -100
  fire(k: EventName, t: number) {
    if (this.clip >= 0) {
      if (this.used.has(k)) return
      this.used.add(k)
    }
    this.time[k] = t
    if (k === 'welcome' && this.clip < 0) this.time.bow = t
  }
  begin(t: number, d: number) {
    this.clip = t
    this.duration = d
    this.used.clear()
    this.time = { welcome: t, wave: -100, bow: -100, gift: -100 }
    this.used.add('welcome')
  }
  frame(t: number) {
    const rate = this.clip >= 0 ? 10 / this.duration : 1
    const p = this.clip >= 0 ? (t - this.clip) * rate : -1
    if (p >= 2 && this.time.bow < 0) this.time.bow = t
    if (p >= 2.35) this.fire('wave', t)
    if (p >= 5) this.fire('gift', t)
    return {
      p,
      pose: p >= 8 || t - this.still < 0.62,
      wave: (t - this.time.wave) * rate,
      gift: (t - this.time.gift) * rate,
      bow: (t - this.time.bow) * rate,
      wake: (t - this.time.welcome) * rate,
    }
  }
  end() {
    this.clip = -1
    this.time = { welcome: -100, bow: -100, gift: -100, wave: -100 }
  }
}
