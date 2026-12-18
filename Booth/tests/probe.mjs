import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--enable-unsafe-swiftshader',
  ],
})
const p = await browser.newPage()
p.on('console', (m) => console.log(m.text().slice(0, 300)))
p.on('pageerror', (e) => console.log(e))
await p.goto('http://127.0.0.1:4173')
await p.waitForSelector('.action:enabled')
console.log(
  await p.evaluate(async () => {
    try {
      const v = document.createElement('video')
      v.muted = true
      v.playsInline = true
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
        audio: false,
      })
      v.srcObject = s
      await v.play()
      const a = s.getVideoTracks()[0].getSettings()
      s.getTracks().forEach((t) => t.stop())
      return a
    } catch (e) {
      return [e.message, e.name]
    }
  }),
)
await p.locator('.gold').first().click()
await p.waitForTimeout(4000)
console.log(await p.locator('body').innerText())
await browser.close()
