import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { host: '127.0.0.1', port: 5193, open: false, hmr: false },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => console.error(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text())
  })
  await p.route('**/sample.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await p.goto(server.resolvedUrls.local[0] + 'sample.html')
  await p.evaluate(async () => {
    await import('/node_modules/@fontsource/berkshire-swash/latin-400.css')
    const { Scene } = await import('/src/scene.ts')
    const { officeConfig } = await import('/src/office.ts')
    const s = new Scene()
    await s.init()
    await document.fonts.ready
    s.office = true
    await s.stroll.loadStag()
    const cfg = officeConfig()
    const c = document.createElement('canvas')
    c.width = 1280
    c.height = 720
    const ctx = c.getContext('2d')
    s.draw(ctx, null, cfg, 0)
    s.freeze = true
    window.renderUSB = (t, portrait = false) => {
      s.stroll.usbTime = t
      s.draw(ctx, null, cfg, t, portrait)
      return c
    }
  })
  // Compare just the stationary hoof prints against the actively grazing head.
  const [feet, head] = await p.evaluate(() => {
    function pixels(t, x, y, w, h) {
      return window.renderUSB(t).getContext('2d').getImageData(x, y, w, h).data
    }
    function difference(x, y, w, h) {
      const a = pixels(2.4, x, y, w, h),
        b = pixels(7.6, x, y, w, h)
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length
    }
    return [difference(938, 654, 183, 42), difference(788, 369, 199, 251)]
  })
  console.log({ feet, head })
  assert(feet < 1 && head > 1)
  for (const [name, t] of [
    ['carry', 3.05],
    ['throw', 4.07],
    ['land', 5.37],
    ['wave', 17.9],
    ['graze', 2.62],
    ['look', 7.4],
    ['portrait', 0],
    ['bow', 53.2],
  ]) {
    const picture = await p.evaluate(
      ([name, t]) =>
        window
          .renderUSB(t, name === 'portrait')
          .toDataURL('image/jpeg', 0.91)
          .split(',')[1],
      [name, t],
    )
    assert(picture.length > 50000)
    writeFileSync('.tmp/motion-' + name + '.jpg', Buffer.from(picture, 'base64'))
    console.log(name)
  }
  if (process.env.USB_VIDEO) {
    const [url, frames] = await p.evaluate(async () => {
      const { record } = await import('/src/capture.ts')
      const c = window.renderUSB(0)
      const finish = record(c)
      await finish.started
      const start = performance.now()
      let frames = 0
      while (performance.now() - start < 16000) {
        await new Promise(requestAnimationFrame)
        window.renderUSB((performance.now() - start) / 1000)
        frames++
      }
      const blob = await finish()
      const video = document.createElement('video')
      video.muted = true
      video.src = URL.createObjectURL(blob)
      await video.play()
      await new Promise((resolve) => video.requestVideoFrameCallback(resolve))
      if (video.videoWidth !== 1280 || video.videoHeight !== 720) throw Error('Preview decode error')
      video.pause()
      URL.revokeObjectURL(video.src)
      const reader = new FileReader()
      const done = new Promise((resolve) => (reader.onload = () => resolve(reader.result)))
      reader.readAsDataURL(blob)
      return [await done, frames]
    })
    const ext = url.startsWith('data:video/mp4') ? 'mp4' : 'webm'
    writeFileSync('.tmp/motion.' + ext, Buffer.from(url.split(',')[1], 'base64'))
    console.log(ext, frames)
  }
} finally {
  await browser.close()
  await server.close()
}
