import { isOfficeCamera, officeConfig } from './office'
import { christmasFrame } from './frame'
import { Camera } from './camera'
import { Scene } from './scene'
import { Audience } from './display'
import { Gestures } from './timing'
import { now, photo, pause, record, clear, type Take, type Mode } from './capture'
import { defaults, read, type Config } from './calibration'
export class Engine {
  scene = new Scene()
  camera = new Camera()
  publicScreen = new Audience()
  gestures = new Gestures()
  id = 'evergreen-demo-v1'
  preset = defaults()
  cfg = read(this.id)
  canvas!: HTMLCanvasElement
  duration = 10
  fps = 0
  ready = false
  loading = false
  devices: MediaDeviceInfo[] = []
  device = ''
  working = ''
  count = ''
  prompt = ''
  message = ''
  take?: Take
  normal = new URLSearchParams(location.search).get('view') === 'normal'
  grid = false
  reference = 0
  setNormal(value: boolean) {
    if (this.calibrating || this.lock || this.loading || this.take) return
    this.normal = value
    this.grid = false
    this.reference = 0
    this.prompt = ''
    this.message = ''
    this.gestures = new Gestures()
    this.scene.stroll.resume()
    this.publicScreen.blank()
    const url = new URL(location.href)
    if (value) url.searchParams.set('view', 'normal')
    else url.searchParams.delete('view')
    history.replaceState(null, '', url)
    this.notify()
  }
  calibrating = false
  lock = false
  slow = 0
  tick = 0
  sample = 0
  frames = 0
  mounted = true
  lastStatus = ''
  notify = () => {}
  alert(s: string) {
    this.message = s
    this.notify()
  }
  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    void document.fonts.load('34px "Great Vibes"').catch(() => {})
    this.scene
      .init()
      .then(() => {
        this.ready = true
        this.run()
        this.notify()
      })
      .catch((e) => this.alert('Artwork could not load. Restart the booth. ' + e))
    window.addEventListener('pagehide', () => {
      this.mounted = false
      this.camera.stop()
      this.scene.tracking.stop()
      this.publicScreen.close()
      clear(this.take)
    })
  }
  run = () => {
    if (!this.mounted) return
    requestAnimationFrame(this.run)
    const t = now()
    if (t - this.tick < 0.029) return
    this.tick = t
    const s = this.scene,
      c = this.canvas,
      v = this.camera.video
    if (s.live && v.readyState < 2) return
    const w = s.live ? v.videoWidth : 1280,
      h = s.live ? v.videoHeight : 963
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
      this.notify()
    }
    if (!this.normal && s.live && !s.freeze) {
      void s.tracking.sample(v, t, s.eco)
      if (this.gestures.occupied && t - s.tracking.received > 3.5)
        this.gestures.update([], this.cfg.paths['Chair zone'], t)
    }
    const ctx = c.getContext('2d', { alpha: false })!
    if (this.normal) {
      const { zoom, panX, panY, mirror } = this.cfg
      ctx.save()
      if (mirror) {
        ctx.translate(w, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(
        s.live ? v : s.demo,
        (w * (1 - zoom) * (1 + panX)) / 2,
        (h * (1 - zoom) * (1 + panY)) / 2,
        w * zoom,
        h * zoom,
      )
      if (s.live && this.reference > 0) {
        const scale = Math.min(w / s.demo.width, h / s.demo.height)
        const rw = s.demo.width * scale,
          rh = s.demo.height * scale
        ctx.globalAlpha = this.reference / 100
        ctx.drawImage(s.demo, (w - rw) / 2, (h - rh) / 2, rw, rh)
      }
      ctx.restore()
      if (this.grid) {
        ctx.save()
        ctx.lineWidth = Math.max(1, w / 1050)
        ctx.shadowColor = '#000'
        ctx.shadowBlur = 4
        ctx.strokeStyle = '#ffffffad'
        ctx.beginPath()
        for (const i of [1, 2]) {
          ctx.moveTo((w * i) / 3, 0)
          ctx.lineTo((w * i) / 3, h)
          ctx.moveTo(0, (h * i) / 3)
          ctx.lineTo(w, (h * i) / 3)
        }
        ctx.moveTo(w / 2 - 18, h / 2)
        ctx.lineTo(w / 2 + 18, h / 2)
        ctx.moveTo(w / 2, h / 2 - 18)
        ctx.lineTo(w / 2, h / 2 + 18)
        ctx.stroke()
        ctx.restore()
      }
    } else s.draw(ctx, v, this.cfg, t)
    this.frames++
    if (!this.sample) {
      this.sample = t
      this.frames = 0
    }
    if (t - this.sample >= 1.5) {
      this.fps = Math.round(this.frames / (t - this.sample))
      this.frames = 0
      this.sample = t
      this.slow = this.fps < 21 && !document.hidden ? this.slow + 1 : 0
      if (this.slow >= 2) s.eco = true
      this.notify()
    }
    const msg =
      this.lock || this.calibrating || this.normal
        ? ''
        : this.gestures.occupied
          ? ''
          : 'Take a seat in the green chair.'
    if (msg !== this.prompt || s.tracking.state !== this.lastStatus) {
      this.prompt = msg
      this.lastStatus = s.tracking.state
      this.notify()
    }
    if (!this.calibrating && !this.normal) this.publicScreen.paint(c, msg, this.count)
  }
  update(config: Config) {
    this.cfg = config
    try {
      localStorage.setItem(this.id, JSON.stringify(config))
    } catch {
      this.message = 'Storage full. Export calibration before closing.'
    }
    this.notify()
  }
  stop() {
    this.reference = 0
    this.scene.live = false
    this.scene.tracking.stop()
    this.camera.stop()
    this.gestures = new Gestures()
    this.scene.freeze = false
    this.scene.before = false
    this.calibrating = false
    this.scene.office = false
    this.preset = defaults()
    this.id = 'evergreen-demo-v1'
    this.cfg = read(this.id)
    this.notify()
  }
  async connect() {
    if (this.lock || this.loading || !this.ready) return
    this.loading = true
    this.message = ''
    this.stop()
    try {
      const lost = () => {
        this.stop()
        this.alert('Camera disconnected. Check the cable and start again.')
      }
      const usb = (d: MediaDeviceInfo) => d.kind === 'videoinput' && /\bUSB\b/i.test(d.label)
      const visible = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) || []
      const preferred = !this.device ? visible.find(usb)?.deviceId : undefined
      this.devices = await this.camera.start(this.device || preferred || '', lost)
      // Chrome can withhold labels until the first permission grant.
      const external = this.devices.find(usb)
      if (!this.device && external && external.deviceId !== this.camera.settings.deviceId)
        this.devices = await this.camera.start(external.deviceId, lost)
      const v = this.camera.video
      this.id = 'evergreen-' + this.camera.settings.deviceId + '-' + v.videoWidth + 'x' + v.videoHeight
      const label = [
        this.devices.find((d) => d.deviceId === this.camera.settings.deviceId)?.label,
        this.camera.stream?.getVideoTracks()[0]?.label,
      ].join(' ')
      this.scene.office = isOfficeCamera(label, v.videoWidth, v.videoHeight)
      if (this.scene.office) {
        this.id += '-office-usb-v1'
        this.preset = officeConfig()
      }
      this.cfg = read(this.id, this.preset)
      this.scene.live = true
      this.message =
        this.normal || this.scene.office
          ? ''
          : 'Check chair, window and floor alignment in Calibrate before the first guest.'
      this.scene.tracking.start((a) => {
        if (this.calibrating || this.normal) return
        this.gestures.update(a, this.cfg.paths['Chair zone'], now())
      })
    } catch (err) {
      this.message = (err as Error).message
    }
    this.loading = false
    this.notify()
  }
  reset() {
    clear(this.take)
    this.take = undefined
    this.scene.stroll.resume()
    this.gestures = new Gestures()
    this.notify()
  }
  // A separate USB still preserves the two portrait marks without making the
  // walkers sprint, reverse direction or jump in the live view or recorded clip.
  private stillPhoto() {
    const still = document.createElement('canvas')
    still.width = this.canvas.width
    still.height = this.canvas.height
    const c = still.getContext('2d', { alpha: false })!
    if (this.scene.office) this.scene.draw(c, this.camera.video, this.cfg, now(), true)
    else c.drawImage(this.canvas, 0, 0)
    christmasFrame(c)
    return photo(still)
  }
  async shoot(mode: Mode) {
    if (this.lock || this.loading || !this.ready || this.calibrating || this.normal || this.take) return
    const id = this.id
    this.lock = true
    this.message = ''
    let still: Promise<Blob> | undefined,
      clip: Blob | undefined,
      finish: ReturnType<typeof record> | undefined
    try {
      if (!this.scene.office && mode === 'Photo') this.scene.stroll.portrait(now(), 3.2)
      for (let i = 3; i > 0; i--) {
        this.working = 'Get ready'
        this.count = String(i)
        this.notify()
        await pause(1000)
      }
      this.count = ''
      if (id !== this.id) throw Error('Camera disconnected. Reconnect and retake.')
      let clipStart = now()
      if (mode === 'Photo') {
        this.working = 'Hold still'

        this.notify()
        await pause(475)
        still = this.stillPhoto()
        await pause(100)
      } else {
        this.working = 'Starting video'
        this.notify()
        finish = record(this.canvas)
        await finish.started
        clipStart = now()
        if (!this.scene.office && mode === 'Both') this.scene.stroll.portrait(clipStart, this.duration * 0.9)
        while (now() - clipStart < this.duration) {
          const elapsed = now() - clipStart
          if (!still && mode === 'Both' && elapsed >= this.duration * 0.9) still = this.stillPhoto()
          const label = 'Recording • ' + Math.ceil(this.duration - elapsed) + 's'
          if (label !== this.working) {
            this.working = label
            this.notify()
          }
          await pause(22)
        }
        if (!still && mode === 'Both') still = this.stillPhoto()
        this.working = 'Preparing preview'
        this.notify()
        const result = finish()
        finish = undefined
        clip = await result
      }
      const jpeg = await still
      if (id !== this.id) throw Error('Camera disconnected. Reconnect and retake.')
      this.take = {
        mode,
        name: 'Christmas-' + new Date().toISOString().replace(/[:.]/g, '-'),
        jpeg,
        photo: jpeg && URL.createObjectURL(jpeg),
        video: clip && URL.createObjectURL(clip),
        ext: clip?.type.includes('mp4') ? 'mp4' : 'webm',
      }
    } catch (e) {
      this.message = (e as Error).message
    } finally {
      if (finish) finish().catch(() => {})
      this.lock = false
      this.working = ''
      this.count = ''
      this.scene.stroll.resume()
      this.notify()
    }
  }
}
