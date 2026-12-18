import fs from 'node:fs'
function edit(file,fn){fs.writeFileSync(file,fn(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')))}
edit('src/calibration.ts',s=>s.replace(/    !\['Virtual'.*?\n/,'').replace('402, 529','409, 539').replace('660, 690','640, 689').replace('opacity: 0.54','opacity: 0.44'))
edit('src/walk.ts',s=>s.replace('santa ? 185 : 89','santa ? 164 : 64').replace('const dir = Math.sin(angle) * speed >= 0 ? 1 : -1','const dir = (this.easing && this.time===this.to) || Math.abs(Math.sin(angle))<.001 && side<0 || Math.sin(angle) * speed >= 0 ? 1 : -1').replace('santa ? 212 : 187','santa ? 200 : 172').replace('184 : 148','150 : 112'))
edit('src/scene.ts',s=>s.replace('[415, 672, 44, 8]','[423, 683, 29, 5]').replace('[490, 663, 33, 7]','[487, 670, 25, 5]').replace('for (let i = 0; i < 155; i++)','for (let i = 0; i < Math.min(155,width*1.4); i++)').replace('** 4 * 9','** 4 * Math.min(9,height*.65)'))
edit('tests/logic.test.mjs',s=>s+`
test('existing decorated camera profiles keep their calibrated alignment in the winter scene',()=>{
const saved=defaults()
saved.zoom=1.3;saved.panY=.37;saved.mirror=true
saved.layers={Fir:{}};saved.train='Virtual'
const c=parse(JSON.stringify(saved))
assert.equal(c.zoom,1.3);assert.equal(c.panY,.37);assert(c.mirror)
assert.deepEqual(c.paths.Chair,saved.paths.Chair)
assert.deepEqual(Object.keys(c.layers),['Santa','Deer','Window snow','Floor snow'])
})
`)
edit('tests/browser.mjs',s=>s.replace("    await click('Start Camera')\n    const tracking", "    if(process.argv.includes('--demo')){await browser.close();process.exit(0)}\n    await click('Start Camera')\n    const tracking"))