import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(45000)
  const errors = []
  p.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  p.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) console.log(msg.text().slice(0, 250))
  })
  await p.addInitScript(async (data) => {
    const camera = { kind: 'videoinput', label: 'USB Camera', deviceId: 'simulated-usb' }
    navigator.mediaDevices.enumerateDevices = async () => [camera]
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas')
      c.width = 1920
      c.height = 1080
      const im = new Image()
      im.src = 'data:image/jpeg;base64,' + data
      await im.decode()
      const s = c.captureStream(24)
      const paint = () => c.getContext('2d').drawImage(im, 0, 0, 1920, 1080)
      const track = s.getVideoTracks()[0],
        settings = track.getSettings()
      track.getSettings = () => ({ ...settings, deviceId: camera.deviceId })
      paint()
      setInterval(paint, 80)
      return s
    }
  }, readFileSync('01-real-office.jpeg').toString('base64'))
  const btn = (name) => p.getByRole('button', { name, exact: true }).first()
  await p.goto('http://127.0.0.1:4173/')
  await btn('Start Camera').click()
  await p.getByText('Live · USB office', { exact: true }).waitFor()
  const frame = async (name) => {
    const result = await p
      .locator('canvas')
      .first()
      .evaluate((c, name) => {
        const ctx = c.getContext('2d')
        const pane = ctx.getImageData(615, 150, 245, 225).data
        const title = ctx.getImageData(1500, 333, 200, 58).data
        const blue = (arr, i) => arr[i + 2] - arr[i]
        const warm = (x, y, w, h) => {
          const data = ctx.getImageData(x, y, w, h).data
          let bulbs = 0
          for (let i = 0; i < data.length; i += 4)
            if (data[i] > 235 && data[i + 1] > 134 && data[i + 2] < 138) bulbs++
          return bulbs
        }
        const tree = warm(160, 165, 285, 600),
          garland = warm(60, 0, 970, 160),
          cabinet = warm(1260, 695, 640, 210),
          wall = warm(1430, 72, 360, 362)
        const standing = warm(857, 220, 268, 145)
        let frosted = 0,
          flakes = 0,
          letters = 0
        if (name === 'walk') window.arPane = pane
        if (name === 'raw' || name === 'walk2') {
          for (let i = 0; i < pane.length; i += 4) {
            if (blue(window.arPane, i) - blue(pane, i) > 32) frosted++
            if (Math.abs(pane[i] - window.arPane[i]) > 28 && blue(pane, i) > 8) flakes++
          }
        }
        for (let i = 0; i < title.length; i += 4) if (blue(title, i) > 80) letters++
        return [
          c.toDataURL('image/jpeg', 0.91).split(',')[1],
          { frosted, flakes, letters, tree, garland, cabinet, wall, standing },
        ]
      }, name)
    if (process.env.USB_PREVIEWS) writeFileSync('.tmp/usb-' + name + '.jpg', Buffer.from(result[0], 'base64'))
    console.log(name, result[1])
    return result[1]
  }
  // Wait until the first USB frame replaces the smaller demo canvas.
  await p.waitForFunction(() => document.querySelector('canvas')?.width === 1920)
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      ),
  )
  await p.waitForTimeout(1200)
  const ar = await frame('walk')
  await p.waitForTimeout(1500)
  const later = await frame('walk2')
  await btn('Normal View').click()
  await p.waitForTimeout(800)
  const raw = await frame('raw')
  assert(raw.frosted > 3000, 'twilight tint missing from the glass')
  assert(later.flakes > 40, 'snowflakes should move on the lit panes')
  for (const layer of ['tree', 'garland', 'cabinet', 'wall'])
    assert(ar[layer] > raw[layer] + 400, layer + ' lights missing')
  assert(ar.letters <= raw.letters + 12, 'the wall greeting should be gone')
  assert(ar.standing <= raw.standing + 12, 'no pendant should cross the standing guests')
  await btn('Return to AR').click()
  await btn('Calibrate').click()
  for (const label of [
    'Christmas tree',
    'Garland',
    'Cabinet lights',
    'Wall lights',
    'Left snowman',
    'Middle snowman',
    'Right snowman',
  ])
    await p.getByLabel('Layer or path').selectOption({ label })
  await btn('Done').click()
  await btn('Fullscreen').click()
  const capture = btn('Capture Photo')
  await capture.waitFor()
  if (process.env.USB_PREVIEWS) await p.screenshot({ path: '.tmp/guest-usb.png' })
  await capture.click()
  await p.waitForTimeout(3450)
  await frame('pose')
  await p.locator('.audience .guestReview').waitFor()
  const preview = p.getByAltText('Photo preview')
  const pixels = await preview.evaluate(async (img) => {
    await img.decode()
    const out = document.createElement('canvas')
    out.width = 1280
    out.height = 720
    const ctx = out.getContext('2d')
    ctx.drawImage(img, 0, 0, 1280, 720)
    const green = (x, y) => {
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data
      return g > r + 25 && b > r + 20 && g < 95
    }
    const tag = ctx.getImageData(1110, 20, 124, 52).data
    let text = 0
    for (let i = 0; i < tag.length; i += 4) if (tag[i] > 185 && tag[i + 1] > 155) text++
    return { frame: green(455, 13) && green(13, 456) && green(1120, 45), text }
  })
  assert(pixels.frame && pixels.text > 150, 'The saved photo needs the frame and upper-right tag')
  if (process.env.USB_PREVIEWS) {
    const jpg = await preview.evaluate((img) => {
      const c = document.createElement('canvas')
      c.width = 1280
      c.height = 720
      c.getContext('2d').drawImage(img, 0, 0, 1280, 720)
      return c.toDataURL('image/jpeg', 0.95).split(',')[1]
    })
    writeFileSync('.tmp/usb-framed.jpg', Buffer.from(jpg, 'base64'))
  }
  if (process.env.USB_QR) {
    const { default: jsQR } = await import('jsqr')
    const { PNG } = await import('pngjs')
    const code = p.locator('.phoneCode')
    const { data, width, height } = PNG.sync.read(await code.screenshot())
    const result = jsQR(new Uint8ClampedArray(data), width, height)
    assert(result, 'The USB review code should scan.')
    const jpeg = await fetch(result.data)
    assert.equal(jpeg.status, 200)
    const expected = await p.getByAltText('Photo preview').evaluate(async (img) => {
      const blob = await (await fetch(img.src)).blob()
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())))
    })
    assert.deepEqual(
      Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await jpeg.arrayBuffer()))),
      expected,
    )
    await p.screenshot({ path: '.tmp/phone-usb.png' })
    await btn('Next Guest').click()
    await capture.waitFor()
    await p.waitForTimeout(450)
    assert.equal(
      await fetch(result.data, { signal: AbortSignal.timeout(2500) }).then(
        (r) => r.ok,
        () => false,
      ),
      false,
    )
    console.log('USB JPEG verified and link closed')
  }
  assert.deepEqual(errors, [])
  console.log('USB scene passed')
} finally {
  await browser.close()
}
