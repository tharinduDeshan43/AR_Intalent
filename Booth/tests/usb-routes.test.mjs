import test from 'node:test'
import assert from 'node:assert/strict'
import { fitGlass, officeConfig } from '../src/office.ts'
import { W, H, parse } from '../src/calibration.ts'
import { santaRoute, grazingFrame } from '../src/route.ts'

test('USB upgrade keeps crop, masks, camera mirroring and visibility', () => {
  const preset = officeConfig(),
    old = officeConfig()
  const decorations = [
    'Christmas tree',
    'Garland',
    'Cabinet lights',
    'Wall lights',
    'Left snowman',
    'Middle snowman',
    'Right snowman',
  ]
  for (const name of decorations) delete old.layers[name]
  delete old.floorVersion
  old.layers.Santa.pos = [515 / 1920, 713 / 1080]
  old.layers.Santa.visible = false
  old.layers.Deer.size = 1.17
  old.layers['Floor snow'].opacity = 0.4
  old.paths['Window 1'][0] = [0.19, 0.23]
  old.mirror = true
  old.zoom = 1.2
  const updated = parse(JSON.stringify(old), preset)
  assert.deepEqual(updated.paths, old.paths)
  assert.equal(updated.zoom, 1.2)
  assert(updated.mirror)
  assert(!updated.layers.Santa.visible)
  assert(updated.layers.Santa.pos[1] > 0.86)
  assert(updated.layers.Deer.size > 1.7)
  assert.equal(updated.layers['Floor snow'].opacity, preset.layers['Floor snow'].opacity)
  assert(!('Greeting' in updated.layers))
  for (const name of decorations) assert.deepEqual(updated.layers[name], preset.layers[name])
  updated.layers['Christmas tree'].pos = [0.19, 0.78]
  updated.layers['Garland'].visible = false
  updated.layers['Left snowman'].pos = [0.72, 0.49]
  assert.deepEqual(parse(JSON.stringify(updated), preset), updated)
})

test('stock panes upgrade without gaps or replacing manually traced panes', () => {
  const preset = officeConfig(),
    saved = officeConfig()
  saved.layers.Greeting = saved.layers.Santa
  saved.paths['Window 1'] = [
    [164, 0],
    [548, 0],
    [548, 201],
    [164, 143],
  ].map(([x, y]) => [x / 1920, y / 1080])
  saved.paths['Window 6'][0] = [0.3, 0.42]
  const updated = parse(JSON.stringify(saved), preset)
  assert(!('Greeting' in updated.layers))
  assert.deepEqual(updated.paths['Window 1'], preset.paths['Window 1'])
  assert.deepEqual(updated.paths['Window 6'], saved.paths['Window 6'])
  for (const [a, b] of [
    [1, 3],
    [2, 4],
    [3, 5],
    [4, 6],
  ]) {
    assert.deepEqual(preset.paths['Window ' + a].slice(2).reverse(), preset.paths['Window ' + b].slice(0, 2))
  }
  for (const [a, b] of [
    [1, 2],
    [3, 4],
    [5, 6],
  ]) {
    assert.deepEqual(preset.paths['Window ' + a][1], preset.paths['Window ' + b][0])
    assert.deepEqual(preset.paths['Window ' + a][2], preset.paths['Window ' + b][3])
  }
})

test('glass alignment follows repeated frame edges and leaves manual masks intact', () => {
  const { paths } = officeConfig()
  const data = new Uint8ClampedArray(480 * 270 * 4)
  assert.equal(fitGlass(paths, data), paths)
  for (let y = 0; y < 170; y++) for (let x = 31; x < 244; x++) data[(480 * y + x) * 4 + 3] = 255
  const aligned = fitGlass(paths, data)
  assert(aligned['Window 1'][0][0] > paths['Window 1'][0][0])
  assert(aligned['Window 2'][1][0] > paths['Window 2'][1][0] + 0.02)
  paths['Window 2'][0][0] = 0.24
  assert.equal(fitGlass(paths, data), paths)
})

test('USB drifts extend below Santa and migrate only the old default floor', () => {
  const preset = officeConfig()
  const old = officeConfig()
  delete old.floorVersion
  old.layers['Floor snow'].opacity = 0
  old.paths.Floor = [
    [880, 925],
    [903, 911],
    [930, 983],
    [1175, 962],
    [1220, 958],
    [1260, 986],
    [1582, 1079],
    [872, 1079],
  ].map(([x, y]) => [x / 1920, y / 1080])
  const next = parse(JSON.stringify(old), preset)
  assert(next.layers['Floor snow'].opacity > 0.5)
  assert.deepEqual(next.paths.Floor, preset.paths.Floor)
  assert(next.paths.Floor.some(([x]) => x < next.layers.Santa.pos[0]))
  next.layers['Floor snow'].opacity = 0
  assert.deepEqual(parse(JSON.stringify(next), preset), next)
  old.paths.Floor[1] = [0.52, 0.86]
  assert.deepEqual(parse(JSON.stringify(old), preset).paths.Floor, old.paths.Floor)
})

test('Santa still walks right slowly and returns from the left', () => {
  const layer = officeConfig().layers.Santa
  const aspect = ((W / H) * 9) / 16
  const stops = new Set()
  let prev = santaRoute(0, layer, aspect),
    wraps = 0
  for (let i = 1; i <= 15000; i++) {
    const t = i / 100,
      next = santaRoute(t, layer, aspect)
    if (next.lap !== prev.lap) {
      assert(prev.x > W + 120 && next.x < -120)
      wraps++
    } else {
      const delta = next.x - prev.x
      assert(delta >= -1e-7 && delta < 0.84)
      if (next.action !== 'walk' && prev.action === next.action) {
        assert.equal(next.x, prev.x)
        assert.equal(next.pace, 0)
        stops.add(next.action)
      }
    }
    prev = next
  }
  assert(wraps >= 4)
  assert.deepEqual([...stops].sort(), ['bow', 'gift', 'wave'])
})
test('Santa crosses closer to the camera at the chair and keeps his portrait mark', () => {
  const layer = officeConfig().layers.Santa
  const aspect = ((W / H) * 9) / 16
  const pass = santaRoute(13.35, layer, aspect)
  assert(pass.x > W * 0.49 && pass.x < W * 0.63)
  assert(pass.y > 40 && layer.pos[1] * H + pass.y < H - 20)
  assert(santaRoute(13.35, layer, aspect, true).y === 0)
  assert(santaRoute(13.35, { ...layer, pos: [0.25, 0.99] }, aspect).y <= 0)
})
test('portrait holds the deer alert and poses Santa independently', () => {
  const layer = officeConfig().layers.Santa
  const aspect = ((W / H) * 9) / 16
  for (const t of [0, 2, 3.9, 14, 21, 29, 33, 61, 105]) {
    const normal = santaRoute(t, layer, aspect)
    const pose = santaRoute(t, layer, aspect, true)
    assert.equal(pose.x, layer.pos[0] * W)
    assert.equal(pose.action, 'portrait')
    assert.deepEqual(santaRoute(t, layer, aspect), normal)
    assert.deepEqual(grazingFrame(t, true), grazingFrame(7.6))
  }
})
test('grazing animation visits all 240 frames and loops at 16 seconds', () => {
  const frames = new Set()
  for (let i = 0; i < 240; i++) {
    const f = grazingFrame((i + 0.1) / 15)
    assert(f.sheet >= 0 && f.sheet < 8 && f.sx >= 0 && f.sx <= 2000 && f.sy >= 0 && f.sy <= 1400)
    frames.add(JSON.stringify(f))
  }
  assert.equal(frames.size, 240)
  assert.deepEqual(grazingFrame(0), grazingFrame(16))
})
