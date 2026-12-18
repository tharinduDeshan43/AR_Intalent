import test from 'node:test'
import assert from 'node:assert/strict'
import { officeConfig } from '../src/office.ts'
import { W, H, parse } from '../src/calibration.ts'
import { santaRoute, grazingFrame } from '../src/route.ts'

test('USB upgrade keeps crop, masks, camera mirroring and visibility', () => {
  const preset = officeConfig(),
    old = officeConfig()
  const decorations = ['Christmas tree', 'Garland', 'Cabinet lights', 'Wall lights']
  for (const name of decorations) delete old.layers[name]
  delete old.layers.Greeting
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
  assert.deepEqual(updated.layers.Greeting, preset.layers.Greeting)
  for (const name of decorations) assert.deepEqual(updated.layers[name], preset.layers[name])
  updated.layers['Christmas tree'].pos = [0.19, 0.78]
  updated.layers['Garland'].visible = false
  updated.layers.Greeting.pos = [0.77, 0.36]
  assert.deepEqual(parse(JSON.stringify(updated), preset), updated)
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
