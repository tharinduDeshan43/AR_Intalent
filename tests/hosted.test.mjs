import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import api from '../api/photo.js'

const origin = 'https://test.example'
const endpoint = origin + '/api/photo'
const send = (method, id, body, from = origin) =>
  api.fetch(
    new Request(endpoint, {
      method,
      headers: { origin: from, 'content-type': 'image/jpeg', 'x-booth-photo': id },
      body,
    }),
  )
const read = (url, method = 'GET') => api.fetch(new Request(url, { method }))

test('hosted QR supports encrypted multi-part JPEG download and revocation', async () => {
  const data = Buffer.alloc(2410555, 0x43)
  data.writeUInt16BE(0xffd8, 0)
  data.writeUInt16BE(0xffd9, data.length - 2)
  const id = randomUUID()
  assert.equal((await send('POST', id, data, 'https://other.example')).status, 403)
  assert.equal((await send('POST', id, 'not an image')).status, 400)
  const post = await send('POST', id, data)
  assert.equal(post.status, 201)
  const { url, expires } = await post.json()
  assert.equal(new URL(url).origin, origin)
  assert(!url.includes(id))
  assert(expires > Date.now() + 290000 && expires <= Date.now() + 300000)
  assert.equal((await read(url + 'x')).status, 410)
  assert.equal((await read(url, 'HEAD')).status, 200)
  const file = await read(url)
  assert.match(file.headers.get('content-disposition'), /^attachment;/)
  assert.match(file.headers.get('cache-control'), /no-store/)
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), data)
  await send('DELETE', id)
  assert.equal((await read(url)).status, 410)
})
