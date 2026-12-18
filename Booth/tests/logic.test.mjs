import test from 'node:test'
import assert from 'node:assert/strict'
import { Gestures, Show } from '../src/timing.ts'
import { defaults, parse, project } from '../src/calibration.ts'
const zone = defaults().paths['Chair zone']
function person(x = 0.33) {
  const a = Array.from({ length: 33 }, () => ({ visibility: 0.95, x, y: 0.48 }))
  a[11].x = x + 0.05
  a[12].x = x - 0.05
  return a
}
test('empty room, passing shoulders, weak detections remain idle', () => {
  const g = new Gestures()
  for (const a of [[], person(0.83), person(0.14), person().map((p) => ({ ...p, visibility: 0.3 }))]) {
    for (let i = 0; i < 65; i++) assert.equal(g.update(a, zone, i / 15), undefined)
    assert(!g.occupied)
  }
})
function seated() {
  const g = new Gestures(),
    a = person()
  assert.equal(g.update(a, zone, 0), undefined)
  assert.equal(g.update(a, zone, 0.8), undefined)
  assert.equal(g.update(a, zone, 1.1), 'welcome')
  assert(g.occupied)
  return { g, a }
}
test('one real reversal, then three seconds of cooldown and empty timeout', () => {
  const { g, a } = seated()
  a[15].y = 0.27
  assert.equal(g.update(a, zone, 1.2), undefined)
  a[15].x = 0.45
  assert.equal(g.update(a, zone, 1.4), undefined)
  a[15].x = 0.345
  assert.equal(g.update(a, zone, 1.6), 'wave')
  a[16].y = 0.28
  for (let j = 17; j < 46; j++) assert.equal(g.update(a, zone, j / 10), undefined)
  g.update([], zone, 6)
  assert(g.occupied)
  g.update([], zone, 9)
  assert(!g.occupied)
})
test('both hands get priority, require hold and open gift once', () => {
  const { g, a } = seated()
  a[15].y = 0.23
  g.update(a, zone, 1.2)
  a[15].x = 0.45
  g.update(a, zone, 1.45)
  a[15].x = 0.33
  a[16].y = 0.25
  assert.equal(g.update(a, zone, 1.65), undefined)
  assert.equal(g.update(a, zone, 2.1), 'gift')
  assert.equal(g.update(a, zone, 2.6), undefined)
})
test('clip scales automatically, manual reactions deduplicated, final pose held', () => {
  for (const duration of [5, 10, 15]) {
    const s = new Show()
    s.begin(10, duration)
    s.fire('wave', 10.2)
    assert(s.frame(10 + duration * 0.32).wave > 0)
    assert.equal(s.time.wave, 10.2)
    assert.equal(s.frame(10 + duration * 0.55).gift, 0)
    s.fire('gift', 10 + duration * 0.6)
    assert(s.frame(10 + duration * 0.9).pose)
    assert.equal(s.time.gift, 10 + duration * 0.55)
    s.end()
    assert.equal(s.frame(90).p, -1)
  }
})
test('mask coordinates round trip through zoom, pan, mirror and JSON', () => {
  const c = defaults()
  Object.assign(c, { zoom: 1.43, mirror: true, panX: 0.15, panY: -0.3 })
  assert.deepEqual(parse(JSON.stringify(c)), c)
  for (const p of Object.values(c.paths).flat()) {
    const [x, y] = project(c, project(c, p), true)
    assert(Math.abs(p[0] - x) + Math.abs(p[1] - y) < 1e-12)
  }
  c.paths.Chair = []
  assert.throws(() => parse(JSON.stringify(c)))
})

test('existing decorated camera profiles keep their calibrated alignment in the winter scene',()=>{
const saved=defaults()
saved.zoom=1.3;saved.panY=.37;saved.mirror=true
saved.layers={Fir:{}};saved.train='Virtual'
const c=parse(JSON.stringify(saved))
assert.equal(c.zoom,1.3);assert.equal(c.panY,.37);assert(c.mirror)
assert.deepEqual(c.paths.Chair,saved.paths.Chair)
assert.deepEqual(Object.keys(c.layers),['Santa','Deer','Window snow','Floor snow'])
})

import {isOfficeCamera,officeConfig} from '../src/office.ts'
test('USB portrait positions clear the chair and fit inside the frame',()=>{
 assert(isOfficeCamera('USB Camera (0c45:6366)',1920,1080))
 assert(isOfficeCamera('USB Camera',1280,720))
 assert(!isOfficeCamera('HP HD Camera',1920,1080))
 assert(!isOfficeCamera('USB Camera',1280,960))
 const c=officeConfig()
 assert.deepEqual(parse(JSON.stringify(c)),c)
 const deer=c.layers.Deer,santa=c.layers.Santa
 const zone=c.paths['Chair zone'].map(p=>p[0])
 const left=deer.pos[0]*1920-deer.size*112*1080/963
 const right=santa.pos[0]*1920+santa.size*96*1080/963
 assert(left>Math.max(...zone)*1920)
 assert(right<Math.min(...zone)*1920)
 assert(deer.pos[1]*1080+deer.size*5*1080/963<1080)
 assert(deer.pos[0]*1920+deer.size*112*1080/963<1920)
})
