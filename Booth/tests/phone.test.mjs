import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { localAdapter, photoService } from '../phone.mjs'

const adapter = () => ({ address: '127.0.0.1', netmask: '255.0.0.0' })
test('Wi-Fi is preferred and virtual adapters never appear in a QR', () => {
  const data = {
    'vEthernet (WSL)': [adapter()],
    Ethernet: [{ ...adapter(), address: '10.0.0.4' }],
    'Wi-Fi': [{ ...adapter(), address: '192.168.1.5' }],
  }
  assert.equal(localAdapter(data).address, '192.168.1.5')
  assert.equal(localAdapter({ vpn: [{ ...adapter(), address: '10.0.0.3' }] }), undefined)
})

test('local registration, isolated phone download, revoke and timeout', async (t) => {
  const app = photoService({ adapter, lifetime: 1200 })
  const server = createServer(app.handle)
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  t.after(() => {
    app.close()
    server.close()
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  const path = origin + '/api/photo/' + randomUUID()
  const headers = { origin, 'x-booth-photo': '1', 'content-type': 'image/jpeg' }
  const body = Buffer.from([255, 216, 31, 32, 33, 34, 255, 217])
  const post = (h = headers, data = body) => fetch(path, { method: 'POST', headers: h, body: data })
  assert.equal((await post({ ...headers, origin: 'http://example.invalid' })).status, 403)
  assert.equal((await post(headers, Buffer.from('no jpeg'))).status, 400)
  const res = await post()
  assert.equal(res.status, 201)
  const { url } = await res.json()
  assert.equal((await fetch(new URL('/', url))).status, 404)
  assert.equal((await fetch(url + 'x')).status, 404)
  assert.equal((await fetch(url, { method: 'POST' })).status, 404)
  const download = await fetch(url)
  assert.equal(download.headers.get('content-type'), 'image/jpeg')
  assert.match(download.headers.get('content-disposition'), /^attachment;.*jpg"/)
  assert.match(download.headers.get('cache-control'), /no-store/)
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), body)
  await fetch(path, { method: 'DELETE', headers })
  const closed = async (url) =>
    assert.equal(
      await fetch(url).then(
        (r) => r.ok,
        () => false,
      ),
      false,
    )
  await closed(url)
  const next = await (await post()).json()
  assert.notEqual(next.url, url)
  await new Promise((resolve) => setTimeout(resolve, 1300))
  await closed(next.url)
})
