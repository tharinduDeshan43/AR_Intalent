import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage()
  let uploads = 0
  const deleted = [],
    keys = [],
    pictures = []
  await p.route('https://booth.test/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (path !== '/api/photo') {
      const resp = await fetch('http://127.0.0.1:4173' + path)
      return route.fulfill({
        status: resp.status,
        contentType: resp.headers.get('content-type') || 'application/octet-stream',
        body: Buffer.from(await resp.arrayBuffer()),
      })
    }
    const id = req.headers()['x-booth-photo']
    if (req.method() === 'DELETE') {
      deleted.push(id)
      return route.fulfill({ json: { closed: true } })
    }
    keys.push(id)
    pictures.push(req.postDataBuffer())
    uploads++
    if (uploads !== 2) return route.fulfill({ status: 503, json: { error: 'temporary' } })
    await route.fulfill({
      status: 201,
      json: { url: 'https://booth.test/download', expires: Date.now() + 300000 },
    })
  })
  await p.goto('https://booth.test/')
  await p.waitForSelector('.action:enabled')
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  await click('Fullscreen')
  await click('Capture Photo')
  await p.waitForSelector('.phoneCode')
  assert.equal(uploads, 2)
  assert.notEqual(keys[0], keys[1])
  assert(pictures[0].equals(pictures[1]))
  assert(deleted.includes(keys[0]))
  await click('Retake')
  await p.waitForResponse((r) => r.status() === 503)
  await click('Next Guest')
  await p.waitForTimeout(2000)
  assert.equal(uploads, 3)
  assert(deleted.includes(keys[1]))
  assert.equal(await p.locator('.phoneCode').count(), 0)
  console.log('503 retried with identical JPEG and new key. Next Guest cancels pending retry.')
} finally {
  await browser.close()
}
