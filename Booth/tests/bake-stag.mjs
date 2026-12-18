import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const server = await createServer({
  server: { host: '127.0.0.1', port: 5194, open: false, hmr: false },
  logLevel: 'error',
})
await server.listen()
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage()
  p.on('pageerror', (error) => console.error(error))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 260))
  })
  await p.route('**/stag.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await p.goto(server.resolvedUrls.local[0] + 'stag.html')
  await p.evaluate(async () => {
    const { makeStag } = await import('/src/stag-model.ts')
    window.stag = makeStag()
  })
  const sample = await p.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 1440
    c.height = 840
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#878078'
    ctx.fillRect(0, 0, c.width, c.height)
    ;[0, 1.08, 2.24, 4, 5.72, 7.6].forEach((t, i) =>
      ctx.drawImage(window.stag(t), (i % 3) * 480, Math.floor(i / 3) * 420, 480, 420),
    )
    return c.toDataURL('image/png').split(',')[1]
  })
  mkdirSync('.tmp', { recursive: true })
  writeFileSync('.tmp/stag-check.png', Buffer.from(sample, 'base64'))
  console.log('Stag poses ready')
  if (process.argv.includes('--bake')) {
    mkdirSync('public/stag', { recursive: true })
    for (let strip = 0; strip < 8; strip++) {
      const data = await p.evaluate((index) => {
        const c = document.createElement('canvas')
        c.width = 400 * 6
        c.height = 350 * 5
        const ctx = c.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        for (let i = 0; i < 30; i++)
          ctx.drawImage(window.stag(index * 2 + i / 15), 400 * (i % 6), 350 * Math.floor(i / 6), 400, 350)
        return c.toDataURL('image/webp', 0.91)
      }, strip)
      if (!data.startsWith('data:image/webp')) throw Error('No WebP encoder')
      writeFileSync('public/stag/' + strip + '.webp', Buffer.from(data.split(',')[1], 'base64'))
      console.log('Baked', strip)
    }
  }
} finally {
  await b.close()
  await server.close()
}
