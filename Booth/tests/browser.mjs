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
    await page.locator('.review img').evaluate(async (i) => i.decode())
    await page.locator('.review img').screenshot({ path: '.tmp/winter-render.jpg' })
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
    await page.locator('.setup select').selectOption('Deer')
    await page.locator('.guides').click({ position: { x: 200, y: 200 } })
    await click('Undo')
    await click('Done')
    const [popup] = await Promise.all([page.waitForEvent('popup'), click('TV Display')])
    await popup.waitForSelector('#hint:not(:empty)')
    console.log('Public prompt', await popup.locator('#hint').textContent())
    await popup.close()
    await page.bringToFront()
    await click('Dismiss')
    if (process.argv.includes('--demo')) {
      await browser.close()
      process.exit(0)
    }
    await click('Start Camera')
    const tracking = page.getByText('Tracking', { exact: true })
    for (let i = 0; i < 2; i++) {
      const lost = page.getByText(/Camera disconnected|Camera unavailable/)
      await tracking.or(lost).first().waitFor({ timeout: 20000 })
      if (await tracking.count()) break
      console.log('Simulated camera unavailable. Exercising reconnect')
      await click('Start Camera')
    }
    await tracking.waitFor()
    await page.waitForTimeout(600)
    console.log(await page.locator('body').innerText())
    await page.screenshot({ path: '.tmp/camera.jpg' })
    await click('Stop Camera')
  }
} finally {
  await browser.close()
}
