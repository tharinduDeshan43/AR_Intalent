import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--no-first-run',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(14000)
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  page.on('console', (m) => console.log(m.type(), m.text().slice(0, 350)))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = async (name) => btn(name).click()
  page.on('crash', () => console.log('Page crashed'))
  await page.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (...args) => {
      const s = await get(...args)
      const t = s.getTracks()[0]
      ;['ended', 'mute', 'unmute'].forEach((k) =>
        t.addEventListener(k, () => console.log('Track', k, t.readyState)),
      )
      return s
    }
  })
  await page.goto('http://127.0.0.1:4173')
  await page.waitForSelector('.action:enabled')
  await page.waitForTimeout(2400)
  console.log(await page.locator('body').innerText())
  await page.screenshot({ path: '.tmp/desktop.jpg', quality: 94, fullPage: true })
  if (!process.argv.includes('--shot')) {
    await page.locator('[aria-label="Video duration"]').selectOption('5')
    await page.keyboard.press('b')
    await page.waitForSelector('.review', { timeout: 22000 })
    const vid = page.locator('video')
    await vid.evaluate((v) => v.play())
    await page.waitForTimeout(1100)
    const info = await vid.evaluate((v) => [
      v.videoWidth,
      v.videoHeight,
      v.currentTime,
      v.duration,
      v.error?.message,
    ])
    console.log('Video', info)
    assert(info[0] === 1280 && info[2] > 0 && Math.abs(info[3] - 5) < 0.65)
    console.log(
      'Photo',
      await page.locator('.review img').evaluate((i) => [i.naturalWidth, i.naturalHeight]),
    )
    for (const kind of ['Photo', 'Video']) {
      const [file] = await Promise.all([page.waitForEvent('download'), click('Save ' + kind)])
      console.log(file.suggestedFilename())
      await file.saveAs('.tmp/' + file.suggestedFilename())
    }
    await click('Next Guest')
    assert.equal(await page.locator('.review').count(), 0)
    await click('Calibrate')
    await page.locator('.setup select').selectOption('Fir')
    await page.locator('.guides').click({ position: { x: 200, y: 200 } })
    await click('Undo')
    await click('Done')
    const [popup] = await Promise.all([page.waitForEvent('popup'), click('TV Display')])
    await popup.waitForSelector('#hint:not(:empty)')
    console.log('Public prompt', await popup.locator('#hint').textContent())
    await popup.close()
    await page.bringToFront()
    await click('Dismiss')
    await click('Start Camera')
    for (let i = 0; i < 14; i++) {
      await page.waitForTimeout(1000)
      console.log(
        i,
        await page.locator('.viewerBar').innerText(),
        await page.locator('.toast').allInnerTexts(),
      )
    }
    await page.waitForTimeout(600)
    console.log(await page.locator('body').innerText())
    await page.screenshot({ path: '.tmp/camera.jpg' })
    await click('Stop Camera')
  }
} finally {
  await browser.close()
}
