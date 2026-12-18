import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { photoService } from './phone.mjs'
const photos = photoService()
const dir = fileURLToPath(new URL('./dist/', import.meta.url))
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.task': 'application/octet-stream',
}
const url = 'http://127.0.0.1:4173'
const open = () => {
  if (process.argv.includes('--open'))
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true })
}
const server = createServer(async (req, res) => {
  try {
    if (!['127.0.0.1:4173', 'localhost:4173'].includes(req.headers.host)) throw Error()
    if (req.url.startsWith('/api/photo/')) return await photos.handle(req, res)
    const path = new URL(req.url, url).pathname
    const file = resolve(dir, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(dir)) throw Error()
    const data = await readFile(file)
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Permissions-Policy': 'microphone=()',
      'X-Booth': 'Evergreen',
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
server.on('error', async (err) => {
  if (
    err.code === 'EADDRINUSE' &&
    (await fetch(url).catch(() => null))?.headers.get('x-booth') === 'Evergreen'
  ) {
    open()
    return
  }
  console.error('Port 4173 is unavailable. Close other servers and try again.', err.message)
  process.exitCode = 1
})
server.listen(4173, '127.0.0.1', () => {
  console.log('Christmas AR Photo Booth is running at ' + url + '. Keep this window open.')
  open()
})
