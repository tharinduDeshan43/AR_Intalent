import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.tmp', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BOOTH_BROWSER || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('https:')) errors.push('External request')
  })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const key = (k) => page.keyboard.press(k)
  await page.goto('http://127.0.0.1:4173')
  await page.waitForSelector('.action:enabled')
  await click('Settings')
  await click('Done')
  await page.getByRole('slider', { name: 'Floor snow' }).fill('42')
  await page.getByRole('slider', { name: 'Window snow' }).fill('67')
  await click('Calibrate')
  await click('Freeze frame')
  await click('Before')
  await click('After')
  await page.locator('.setup input[type=checkbox]').check()
  await page.locator('.setup select').selectOption('Window 4')
  await click('Draw new path')
  for (const [x, y] of [
    [225, 336],
    [375, 340],
    [323, 436],
  ])
    await page.locator('svg.guides').click({ position: { x, y } })
  await click('Finish')
  await click('Undo')
  const [file] = await Promise.all([page.waitForEvent('download'), click('Export')])
  await file.saveAs('.tmp/calibration.json')
  await click('Reset all calibration')
  await page.locator('input[type=file]').setInputFiles('.tmp/calibration.json')
  await page.getByText('Calibration imported.', { exact: false }).waitFor()
  await click('Dismiss')
  await click('Done')
  await page.reload()
  await page.waitForSelector('.action:enabled')
  assert.equal(await page.getByRole('slider', { name: 'Floor snow' }).inputValue(), '42')
  assert.equal(await page.getByRole('slider', { name: 'Window snow' }).inputValue(), '67')
  await click('Santa')
  await click('Deer')
  await page.waitForTimeout(800)
  await page.screenshot({ path: '.tmp/mirror.jpg' })
  await click('Santa')
  await click('Deer')
  await click('Fullscreen')
  await page.waitForSelector('.audience')
  await key('p')
  await page.waitForSelector('.count')
  await page.waitForSelector('.audience .guestReview', { timeout: 15000 })
  await page.waitForTimeout(500)
  await key('Escape')
  await page.waitForSelector('.review')
  assert.equal(await page.locator('.review video').count(), 0)
  await click('Retake')
  await page.waitForSelector('.review')
  await click('Discard')
  await page.locator('.time select').selectOption('5')
  await key('v')
  await page.waitForSelector('.review', { timeout: 20000 })
  assert.equal(await page.locator('.review img').count(), 0)
  const video = page.locator('.review video')
  const sample = await video.evaluate(async (v) => {
    await v.play()
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 120
    const ctx = c.getContext('2d', { willReadFrequently: true })
    const get = () => {
      ctx.drawImage(v, 0, 0, 160, 120)
      return ctx.getImageData(0, 0, 160, 120).data
    }
    await new Promise((ok) => setTimeout(ok, 350))
    const first = get()
    await new Promise((ok) => setTimeout(ok, 1400))
    const second = get()
    return { change: first.filter((p, i) => Math.abs(p - second[i]) > 35).length, duration: v.duration }
  })
  console.log('Video-only playback', sample)
  assert(sample.change > 250)
  await click('Next Guest')
  for (const [name, reason] of [
    ['NotAllowedError', 'Camera blocked'],
    ['NotFoundError', 'No matching camera'],
  ]) {
    await page.evaluate((name) => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Simulated', name)
      }
    }, name)
    await click('Start Camera')
    await page.getByText(reason, { exact: false }).waitFor()
    await click('Dismiss')
  }
  await page.evaluate(() => (window.MediaRecorder = undefined))
  await key('v')
  await page.getByText('Recording unavailable', { exact: false }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Controls, calibration, mirror, fullscreen, Photo, Retake, Video, Discard, permission, missing camera and format fallback passed.',
  )
} finally {
  await browser.close()
}
