import { W, H, type Layer } from './calibration.ts'

export const smooth = (x: number) => {
  const p = Math.max(0, Math.min(1, x))
  return p * p * (3 - 2 * p)
}
export type Action = 'walk' | 'gift' | 'wave' | 'bow' | 'portrait'
export type Motion = {
  x: number
  y: number
  step: number
  pace: number
  action: Action
  age: number
  duration: number
  lap: number
}
type Stop = [number, Action, number]
const variation = (n: number) => (n * 0.61803398875) % 1

// Santa travels right, leaving the frame completely between passes.
export function santaRoute(seconds: number, l: Layer, aspect: number, portrait = false): Motion {
  const unit = l.size * aspect
  const margin = 91 * unit
  const span = W + 2 * margin
  const period = 36
  const clock = seconds + 6.3
  const lap = Math.floor(clock / period),
    t = clock % period
  const v = variation(lap),
    b = variation(lap * 3)
  const stops: Stop[] = [
    [0.302 + 0.068 * v, 'gift', 4.8],
    [0.635 + 0.07 * b, v > 0.5 ? 'bow' : 'wave', 3.5],
    ...(v > 0.32 ? [[0.79, 'wave', 2.2] as Stop] : []),
  ]
  const moving = period - stops.reduce((sum, s) => sum + s[2], 0)
  // Integrate a linear speed ramp before/after every rest. No acceleration
  // during capture, and no hard stops or reset frames while in view.
  const ramp = 0.65,
    cruise = moving - ramp * stops.length
  let time = t,
    wait = 0,
    pace = 1,
    action: Action = 'walk',
    age = 0,
    duration = 0
  for (const [at, kind, hold] of stops) {
    const mark = at * cruise
    const delta = t - (mark + ramp / 2 + wait)
    if (delta < -ramp) break
    if (delta < 0) {
      pace = -delta / ramp
      time = mark - (delta * delta) / (2 * ramp)
      break
    }
    if (delta < hold) {
      time = mark
      action = kind
      age = delta
      duration = hold
      pace = 0
      break
    }
    if (delta < hold + ramp) {
      pace = (delta - hold) / ramp
      time = mark + (delta - hold) ** 2 / (2 * ramp)
      break
    }
    wait += hold + ramp
    time -= hold + ramp
  }
  const ratio = time / cruise
  const distance = ratio * span
  const x = distance - margin
  // Curve toward the camera as the boots cross the seat, then return to
  // the original floor line. Keep the path still during a gesture.
  const front = smooth((x / W - 0.32) / 0.17) * smooth((0.79 - x / W) / 0.16)
  const room = Math.max(0, H - 24 - l.pos[1] * H)
  const y = front * Math.min(56, room) - (1 - front) * 12 * (1 + Math.sin(ratio * Math.PI * 2 + lap * 2.14))
  const step = distance / (63 * unit)
  if (portrait)
    return {
      x: l.pos[0] * W,
      y: 0,
      step: 0,
      pace: 0,
      action: 'portrait',
      age: 0,
      duration: 0,
      lap,
    }
  return { x, y, step, pace, action, age, duration, lap }
}

export function gesture(m: Motion) {
  return smooth(m.age / 0.62) * smooth((m.duration - m.age) / 0.62)
}

// Each frame has identical camera coordinates. Only the neck, head, jaw,
// ears and tail animate. A photo holds the alert, upright pose.
export function grazingFrame(t: number, portrait = false) {
  const frame = portrait ? 114 : Math.floor(15 * t) % 240
  const index = frame % 30
  return { sheet: Math.floor(frame / 30), sx: (index % 6) * 400, sy: Math.floor(index / 6) * 350 }
}
