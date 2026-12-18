import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  p.setDefaultTimeout(15000)
  const errors = []
  p.on('pageerror', (err) => errors.push(String(err)))
  await p.addInitScript(() => {
    const devices = ['HP HD Camera', 'USB Camera'].map((label, i) => ({
      deviceId: 'id' + i,
      label,
      kind: 'videoinput',
    }))
    window.starts = 0
    navigator.mediaDevices.enumerateDevices = async () => (window.starts ? devices : [])
    navigator.mediaDevices.getUserMedia = async ({ video }) => {
      const webcam = document.createElement('canvas')
      webcam.width = 1280
      webcam.height = 720
      const ctx = webcam.getContext('2d'),
        id = video.deviceId?.exact || 'id0'
      window.starts++
      const stream = webcam.captureStream(30)
      const track = stream.getVideoTracks()[0]
      const settings = track.getSettings()
      track.getSettings = () => ({ ...settings, deviceId: id })
      const draw = () => {
        ctx.fillStyle = id === 'id1' ? '#366a80' : '#782240'
        ctx.fillRect(0, 0, 1280, 720)
      }
      draw()
      const timer = setInterval(() => (stream.active ? draw() : clearInterval(timer)), 33)
      return stream
    }
  })
  const button = (name) => p.getByRole('button', { name, exact: true }).first()
  await p.goto('http://127.0.0.1:4173/?view=normal')
  await button('Start Camera').waitFor()
  await button('Start Camera').click()
  await p.getByText('Live · Normal', { exact: true }).waitFor()
  const sel = p.getByLabel('Camera input')
  assert.equal(await sel.inputValue(), 'id1')
  const color = () =>
    p.locator('canvas').evaluate((c) => [...c.getContext('2d').getImageData(640, 360, 1, 1).data])
  await p.waitForTimeout(700)
  const raw = await color()
  console.log('USB auto-selected', raw)
  assert(Math.abs(raw[0] - 54) < 5 && Math.abs(raw[2] - 128) < 5)
  await p.keyboard.press('b')
  assert(!(await p.locator('.count').count()))
  await button('Grid').click()
  await p.waitForTimeout(300)
  assert.notDeepEqual(await color(), raw)
  await p.getByRole('slider').first().fill('38')
  await p.screenshot({ path: '.tmp/normal.jpg', fullPage: true })
  await p.keyboard.press('f').catch(() => {})
  if (!(await p.locator('.audience').count())) await button('Fullscreen').click()
  await p.waitForSelector('.audience')
  assert.equal(await p.locator('.prompt').count(), 0)
  await p.keyboard.press('f')
  assert.equal(await p.locator('.audience').count(), 1)
  await p.keyboard.press('Escape')
  await p.waitForSelector('.audience', { state: 'detached' })
  await p.getByRole('slider').nth(1).fill('1.25')
  await button('Return to AR').click()
  await button('Normal View').click()
  assert.equal(await p.getByRole('slider').nth(1).inputValue(), '1.25')
  assert.equal(await p.getByRole('slider').first().inputValue(), '0')
  assert.equal(await p.evaluate(() => window.starts), 2)
  await button('Full frame').click()
  await sel.selectOption('id0')
  await p.waitForTimeout(600)
  assert.equal(await sel.inputValue(), 'id0')
  await button('Stop Camera').click()
  assert.deepEqual(errors, [])
  console.log('Normal View test passed')
} finally {
  await b.close()
}
