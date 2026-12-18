import { getCache } from '@vercel/functions'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

// Keep requests in a single Vercel region (vercel.json). No photo is written
// to the repo, the deployment filesystem or a publicly listable bucket.
const seconds = 300
const limit = 4_100_000
const chunkSize = 960_000
const digest = (value) => createHash('sha256').update(value).digest()
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const reply = (status, data) => Response.json(data, { status, headers })
const missing = () =>
  new Response('This photo is unavailable. Scan the current QR code at the booth.', {
    status: 410,
    headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' },
  })
const options = { ttl: seconds, name: 'Temporary encrypted booth photo' }
const parts = (count) => Array.from({ length: count }, (_, i) => i)

async function handle(request, cache) {
  const url = new URL(request.url)
  const read = request.method === 'GET' || request.method === 'HEAD'
  let key
  if (read) {
    const token = url.searchParams.get('t')
    if (!token || !/^[\w-]{43}$/.test(token)) return missing()
    key = Buffer.from(token, 'base64url')
  } else {
    if (!['POST', 'DELETE'].includes(request.method)) return reply(405, { error: 'Unsupported method.' })
    const id = request.headers.get('x-booth-photo')
    if (
      request.headers.get('origin') !== url.origin ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id || '')
    ) {
      return reply(403, { error: 'Open the booth on its HTTPS address.' })
    }
    // A fresh UUID is generated in the operator browser for each capture.
    // The QR carries only a derived download key, never the revocation ID.
    key = digest('booth-photo-v1:' + id)
  }

  const slot = 'ar-photo:' + digest(key).toString('hex')
  const piece = (i) => slot + ':' + i
  if (read || request.method === 'DELETE') {
    const meta = await cache.get(slot)
    if (!read) {
      await cache.delete(slot)
      if (meta) await Promise.all(parts(meta.count).map((i) => cache.delete(piece(i))))
      return reply(200, { closed: true })
    }
    if (!meta || Date.now() >= meta.expires) return missing()
    const chunks = await Promise.all(parts(meta.count).map((i) => cache.get(piece(i))))
    if (chunks.some((part) => typeof part !== 'string')) return missing()
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(meta.iv, 'base64'))
    decipher.setAuthTag(Buffer.from(meta.tag, 'base64'))
    const encrypted = Buffer.concat(chunks.map((part) => Buffer.from(part, 'base64')))
    const jpeg = Buffer.concat([decipher.update(encrypted), decipher.final()])
    if (Date.now() >= meta.expires) return missing()
    return new Response(request.method === 'HEAD' ? null : jpeg, {
      headers: {
        ...headers,
        'Content-Type': 'image/jpeg',
        'Content-Length': String(jpeg.length),
        'Content-Disposition': 'attachment; filename="Christmas-' + meta.created + '.jpg"',
      },
    })
  }

  if (
    request.headers.get('content-type') !== 'image/jpeg' ||
    Number(request.headers.get('content-length')) > limit
  ) {
    return reply(413, { error: 'Use a JPEG up to 4 MB.' })
  }
  const jpeg = Buffer.from(await request.arrayBuffer())
  if (
    jpeg.length < 4 ||
    jpeg.length > limit ||
    jpeg.readUInt16BE(0) !== 0xffd8 ||
    jpeg.readUInt16BE(jpeg.length - 2) !== 0xffd9
  ) {
    return reply(400, { error: 'Invalid JPEG photo.' })
  }
  const ip =
    request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for') || 'unknown'
  const created = Date.now()
  const quota = 'booth-uploads:' + Math.floor(created / 60000) + ':' + digest(ip).toString('hex')
  const used = Number(await cache.get(quota)) || 0
  if (used >= 20) return reply(429, { error: 'Too many photos. Please retry in one minute.' })
  if (await cache.get(slot)) return reply(409, { error: 'Please create a new QR code.' })
  await cache.set(quota, used + 1, { ttl: 65, name: 'Booth request count' })

  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(jpeg), cipher.final()])
  const count = Math.ceil(encrypted.length / chunkSize)
  const expires = created + seconds * 1000
  // Base64-encoded pieces stay below the runtime cache item size limit.
  await Promise.all(
    parts(count).map(async (i) => {
      const part = encrypted.subarray(i * chunkSize, (i + 1) * chunkSize).toString('base64')
      await cache.set(piece(i), part, options)
      if ((await cache.get(piece(i))) !== part) throw Error('Photo not cached')
    }),
  )
  await cache.set(
    slot,
    {
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
      created,
      expires,
      count,
    },
    options,
  )
  if ((await cache.get(slot))?.created !== created) throw Error('Photo unavailable')
  return reply(201, { url: url.origin + '/api/photo?t=' + key.toString('base64url'), expires })
}

export default {
  async fetch(request) {
    try {
      return await handle(request, getCache({ namespace: 'intalent-photos-v1' }))
    } catch {
      return reply(503, { error: 'Photo sharing is temporarily unavailable. Please retry.' })
    }
  },
}
