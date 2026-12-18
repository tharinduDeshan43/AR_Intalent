// Optional inference smoke test. Provide Google's mediapipe-assets/pose.jpg as .tmp/pose.jpg.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.on('console', (m) => console.log(m.text().slice(0, 160)))
  p.on('pageerror', (e) => console.log(e))
  await p.addInitScript(
    ({ sample, empty }) => {
      let count = 0
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas')
        const c = canvas.getContext('2d')
        canvas.width = 1280
        canvas.height = 962
        const image = new Image()
        image.src = 'data:image/jpeg;base64,' + (count++ === 0 ? empty : sample)
        await image.decode()
        const draw = () => c.drawImage(image, count === 1 ? 0 : -263, 0, count === 1 ? 1280 : 1443, 962)
        draw()
        const stream = canvas.captureStream(20)
        const id = setInterval(() => {
          if (stream.active) draw()
          else clearInterval(id)
        }, 50)
        return stream
      }
    },
    {
      sample: fs.readFileSync('.tmp/pose.jpg', 'base64'),
      empty: fs.readFileSync('01-real-office.jpeg', 'base64'),
    },
  )
  await p.goto('http://127.0.0.1:4173')
  await p.waitForSelector('.action:enabled')
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  await click('Start Camera')
  await p.getByText('Tracking', { exact: true }).waitFor()
  await p.waitForTimeout(3600)
  assert.equal(await p.getByText('Seated').count(), 0)
  await click('Stop Camera')
  await click('Start Camera')
  await p.waitForTimeout(4300)
  console.log(await p.locator('body').innerText())
  await p.screenshot({ path: '.tmp/pose-check.jpg' })
  await p.getByText('Seated').waitFor({ timeout: 5000 })
  await click('Deer')
  await p.waitForTimeout(500)
  await p.screenshot({ path: '.tmp/hat.jpg' })
  await click('Stop Camera')
} finally {
  await browser.close()
}
