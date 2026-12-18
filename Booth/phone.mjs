import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { randomBytes } from 'node:crypto'
import { isIPv4 } from 'node:net'

const maxBytes = 20 * 1024 * 1024
const privateIP = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/
export function localAdapter(interfaces = networkInterfaces()) {
  // Prefer a physical Wi-Fi adapter over Ethernet, never a container or VPN.
  return Object.entries(interfaces)
    .filter(
      ([name]) =>
        !/virtual|vethernet|vmware|docker|wsl|loopback|vpn|wireguard|tailscale|tunnel|zerotier|^utun|^tun\d|^br-/i.test(
          name,
        ),
    )
    .flatMap(([name, items]) =>
      (items || [])
        .filter((i) => !i.internal && isIPv4(i.address) && privateIP.test(i.address) && isIPv4(i.netmask))
        .map((i) => ({ ...i, name })),
    )
    .sort(
      (a, b) => Number(/wi-?fi|wireless|^wl/i.test(b.name)) - Number(/wi-?fi|wireless|^wl/i.test(a.name)),
    )[0]
}
const bits = (ip) => ip.split('.').reduce((n, v) => (n << 8) | Number(v), 0)

function reply(res, status, data) {
  res.writeHead(status, { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' })
  res.end(JSON.stringify(data))
}

// The phone never receives the operator UI or access to any static files.
// One short-lived listener per photo also allows dev and production to coexist.
export function photoService({ adapter = localAdapter, lifetime = 300000 } = {}) {
  const entries = new Map()
  function remove(id) {
    const entry = entries.get(id)
    if (!entry) return
    entries.delete(id)
    clearTimeout(entry.timer)
    entry.bytes = undefined
    entry.server?.close()
  }
  async function handle(req, res) {
    const id = /^\/api\/photo\/([a-f0-9-]{36})$/.exec(req.url)?.[1]
    const host = req.headers.host
    if (
      !id ||
      !/^(?:localhost|127\.0\.0\.1):\d+$/.test(host) ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
      req.headers.origin !== 'http://' + host ||
      req.headers['x-booth-photo'] !== '1'
    )
      return reply(res, 403, { error: 'Use the local booth to share photos.' })
    if (req.method === 'DELETE') {
      remove(id)
      return reply(res, 200, { closed: true })
    }
    const length = Number(req.headers['content-length'])
    if (
      req.method !== 'POST' ||
      req.headers['content-type'] !== 'image/jpeg' ||
      !Number.isInteger(length) ||
      length < 4 ||
      length > maxBytes
    )
      return reply(res, 400, { error: 'Expected a JPEG photo up to 20 MB.' })
    if (entries.size >= 4 || entries.has(id))
      return reply(res, 409, { error: 'Close other booth reviews and try again.' })
    const wifi = adapter()
    if (!wifi) return reply(res, 503, { error: 'Connect the booth to Wi-Fi, then try again.' })
    const entry = { timer: setTimeout(() => remove(id), lifetime) }
    entry.timer.unref()
    entries.set(id, entry)
    try {
      const chunks = []
      for await (const part of req) chunks.push(part)
      if (entries.get(id) !== entry) return reply(res, 410, { error: 'Photo closed.' })
      const jpeg = Buffer.concat(chunks)
      if (
        jpeg.length !== length ||
        jpeg.readUInt16BE(0) !== 0xffd8 ||
        jpeg.readUInt16BE(length - 2) !== 0xffd9
      ) {
        remove(id)
        return reply(res, 400, { error: 'Invalid photo.' })
      }
      entry.bytes = jpeg
      const path = '/p/' + randomBytes(24).toString('base64url') + '.jpg'
      const filename = 'Christmas-' + new Date().toISOString().replace(/[:.]/g, '-') + '.jpg'
      const expires = Date.now() + lifetime
      const mask = bits(wifi.netmask)
      const server = (entry.server = createServer(
        { headersTimeout: 5000, requestTimeout: 10000 },
        (phone, out) => {
          const remote = phone.socket.remoteAddress
          out.setHeader('Cache-Control', 'private, no-store')
          out.setHeader('X-Content-Type-Options', 'nosniff')
          out.setHeader('Referrer-Policy', 'no-referrer')
          out.setHeader('Connection', 'close')
          if (
            !entry.bytes ||
            Date.now() >= expires ||
            !isIPv4(remote) ||
            (bits(remote) & mask) !== (bits(wifi.address) & mask) ||
            phone.url !== path ||
            !['GET', 'HEAD'].includes(phone.method)
          ) {
            out.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            return out.end('Photo unavailable. Scan the current QR code at the booth.')
          }
          out.writeHead(200, {
            'Content-Type': 'image/jpeg',
            'Content-Length': entry.bytes.length,
            'Content-Disposition': 'attachment; filename="' + filename + '"',
          })
          out.end(phone.method === 'GET' ? entry.bytes : undefined)
        },
      ))
      server.maxConnections = 12
      server.setTimeout(15000)
      await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, wifi.address, resolve)
      })
      if (entries.get(id) !== entry) {
        server.close()
        return reply(res, 410, { error: 'Photo closed.' })
      }
      clearTimeout(entry.timer)
      entry.timer = setTimeout(() => remove(id), Math.max(0, expires - Date.now()))
      entry.timer.unref()
      reply(res, 201, { url: 'http://' + wifi.address + ':' + server.address().port + path, expires })
    } catch {
      remove(id)
      if (!res.destroyed) reply(res, 503, { error: 'Check the booth Wi-Fi connection and try again.' })
    }
  }
  return {
    handle,
    close() {
      for (const id of entries.keys()) remove(id)
    },
  }
}
