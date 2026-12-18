import { chromium } from 'playwright-core'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { localAdapter } from '../phone.mjs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4173/')
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const code = page.locator('.phoneCode')
  async function readQR() {
    const pixels = PNG.sync.read(await code.screenshot())
    const scan = jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height)
    assert(scan, 'QR did not scan')
    const url = new URL(scan.data)
    assert.equal(url.hostname, localAdapter().address)
    return url.href
  }
  async function verifyFile(link) {
    const data = await page.getByAltText('Photo preview').evaluate(async (el) => {
      const blob = await (await fetch(el.src)).blob()
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())))
    })
    const phone = await browser.newPage({
      isMobile: true,
      viewport: { width: 390, height: 844 },
      acceptDownloads: true,
    })
    const event = phone.waitForEvent('download')
    await phone.goto(link).catch((e) => {
      if (!/Download is starting|ERR_ABORTED/.test(e.message)) throw e
    })
    const file = await event
    assert.match(file.suggestedFilename(), /^Christmas-.*\.jpg$/)
    const saved = readFileSync(await file.path())
    assert.deepEqual(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', saved))), data)
    console.log('Mobile download matched the original JPEG', saved.length)
    await phone.close()
  }
  async function revoked(link) {
    await page.waitForTimeout(400)
    assert.equal(
      await fetch(link, { signal: AbortSignal.timeout(3000) }).then(
        (r) => r.ok,
        () => false,
      ),
      false,
    )
  }
  await page.waitForSelector('.action:enabled')
  await page.keyboard.press('p')
  const link = await readQR()
  await page.screenshot({ path: '.tmp/phone-review.png' })
  await verifyFile(link)
  await click('Retake')
  await revoked(link)
  const again = await readQR()
  assert.notEqual(again, link)
  await click('Discard')
  await revoked(again)
  await page.locator('.time select').selectOption('5')
  await click('Fullscreen')
  const stage = page.locator('.stage.audience')
  const capture = stage.getByRole('button', { name: 'Capture Photo' })
  await capture.waitFor()
  assert.notEqual(await capture.evaluate((b) => getComputedStyle(b).cursor), 'none')
  await page.screenshot({ path: '.tmp/guest-capture.png' })
  await page.keyboard.press('f')
  await capture.dblclick()
  await stage.locator('.count').waitFor()
  const first = await readQR()
  await page.screenshot({ path: '.tmp/guest-review.png' })
  await verifyFile(first)
  await click('Retake')
  await stage.locator('.count').waitFor()
  await revoked(first)
  const second = await readQR()
  assert.notEqual(first, second)
  await click('Next Guest')
  await capture.waitFor()
  assert.equal(await code.count(), 0)
  await revoked(second)
  console.log('Mouse capture, retake and next guest stayed fullscreen')
  await page.keyboard.press('b')
  const full = await readQR()
  await page.keyboard.press('f')
  assert.equal(await stage.locator('.guestReview').count(), 1)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.review')
  assert.equal(full, await readQR())
  await page.screenshot({ path: '.tmp/phone-both.png' })
  await verifyFile(full)
  await click('Next Guest')
  await revoked(full)
  assert.deepEqual(errors, [])
  console.log('Photo, Both, fullscreen, retake, discard and next guest passed')
} finally {
  await browser.close()
}
