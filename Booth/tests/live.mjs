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
    await click('Start Camera')
    await page.getByText('Tracking', { exact: true }).waitFor({ timeout: 25000 })
    await page.screenshot({ path: '.tmp/live.jpg' })
    await click('Dismiss')
    console.log('Camera live at', await page.locator('.viewerBar').innerText())

    await page.locator('[aria-label="Video duration"]').selectOption('10')
    await page.keyboard.press('b')
    await page.waitForSelector('.review', { timeout: 38000 })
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
    assert(info[0] === 1920 && info[2] > 0)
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
    await click('Stop Camera')
    await page.getByText('Demo mode').waitFor()
  }
} finally {
  await browser.close()
}
