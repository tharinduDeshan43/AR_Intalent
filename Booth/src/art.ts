import { W, H, pixel, type Point } from './calibration'
export type C = CanvasRenderingContext2D
export const tau = Math.PI * 2,
  { sin, cos } = Math
export const rand = (i: number) => {
  const n = sin(i * 546.234 + 12.34) * 67343
  return n - Math.floor(n)
}
export function surface(w = W, h = H) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function dot(c: C, x: number, y: number, r: number, color: string, ry = r) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, r, ry, 0, 0, tau)
  c.fill()
}
export function line(c: C, p: number[][], s: string, w = 1, fill = false) {
  c.beginPath()
  for (const [x, y] of p) c.lineTo(x, y)
  c.lineJoin = c.lineCap = 'round'
  if (fill) {
    c.fillStyle = s
    c.fill()
  } else {
    c.strokeStyle = s
    c.lineWidth = w
    c.stroke()
  }
}
export function polygon(c: C, pts: Point[]) {
  c.beginPath()
  for (const p of pts) c.lineTo(...pixel(p))
  c.closePath()
}
export function glow(c: C, x: number, y: number, r: number, color = '#ff9b2960', h = r) {
  c.save()
  c.translate(x, y)
  c.scale(r, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
