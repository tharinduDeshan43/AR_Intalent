import WorkerPose from './pose.worker?worker'
import type { LM } from './timing'
export class Tracking {
  worker?: Worker
  state = 'Off'
  busy = false
  last = 0
  received = 0
  previous?: ImageData
  matte = document.createElement('canvas')
  points: LM[] = []
  head = { x: 0, y: 0, w: 0, roll: 0, t: -10 }
  start(callback: (a: LM[]) => void) {
    this.stop()
    const worker = (this.worker = new WorkerPose())
    this.state = 'Loading'
    worker.onerror = () => {
      this.stop()
      this.state = 'Manual'
    }
    worker.onmessage = ({ data }) => {
      if (worker !== this.worker) return
      if (data === 'ready') {
        this.state = 'Ready'
        return
      }
      if (data === 'failed') {
        this.stop()
        this.state = 'Manual'
        return
      }
      this.busy = false
      const t = (this.received = performance.now() / 1000)
      this.points = data.a
      const a = this.points
      if (a.length && Math.min(a[2].visibility, a[5].visibility, a[0].visibility) > 0.58) {
        const h = this.head,
          s = t - h.t > 0.4 ? 1 : 0.38
        const l = a[2],
          r = a[5],
          w = Math.max(
            Math.abs(l.x - r.x) * 2.85,
            Math.abs(a[7].x - a[8].x) * 1.22,
            Math.abs(a[11].x - a[12].x) * 0.42,
            0.025,
          )
        h.x += ((l.x + r.x) / 2 - h.x) * s
        h.y += ((l.y + r.y) / 2 - h.y) * s
        h.roll += (Math.max(-0.65, Math.min(0.65, Math.atan2(l.y - r.y, l.x - r.x))) - h.roll) * s
        h.w += (w - h.w) * s
        h.t = t
      }
      if (data.mask) {
        const { width: w, height: h, pixels } = data.mask
        if (this.matte.width !== w || this.matte.height !== h || !this.previous) {
          this.matte.width = w
          this.matte.height = h
          this.previous = new ImageData(w, h)
        }
        const buf = this.previous.data
        for (let i = 0, j = 3; i < pixels.length; i++, j += 4) {
          const next = Math.min(255, Math.max(0, (pixels[i] - 0.16) * 500))
          buf[j] = 0.22 * buf[j] + 0.78 * next
        }
        this.matte.getContext('2d')!.putImageData(this.previous, 0, 0)
      } else this.previous = undefined
      callback(a)
    }
    worker.postMessage('start')
  }
  async sample(video: HTMLVideoElement, t: number, eco: boolean) {
    const worker = this.worker
    if (
      !worker ||
      this.state !== 'Ready' ||
      this.busy ||
      video.readyState < 2 ||
      t - this.last < (eco ? 0.105 : 0.058)
    )
      return
    this.last = t
    this.busy = true
    try {
      const w = eco ? 352 : 576
      const frame = await createImageBitmap(video, {
        resizeWidth: w,
        resizeHeight: Math.round((w * video.videoHeight) / video.videoWidth),
        resizeQuality: 'low',
      })
      if (worker !== this.worker) {
        frame.close()
        return
      }
      worker.postMessage({ frame, t: t * 1000 }, [frame])
    } catch {
      this.busy = false
    }
  }
  stop() {
    this.worker?.terminate()
    this.worker = undefined
    this.busy = false
    this.previous = undefined
    this.points = []
    this.head.t = -10
    this.state = 'Off'
  }
}
