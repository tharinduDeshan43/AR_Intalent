import fs from 'node:fs'
function edit(f,fn){fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')))}
edit('tests/controls.mjs',s=>s.replaceAll("getByLabel('Floor snow')","getByRole('slider',{name:'Floor snow'})").replaceAll("getByLabel('Window snow')","getByRole('slider',{name:'Window snow'})"))
edit('src/capture.ts',s=>s.replace(`new Promise<void>((ok) => {
      r.onstart = () => ok()
      setTimeout(ok, 1600)
    })`,`new Promise<void>((ok,fail) => {
      const id=setTimeout(()=>fail(Error('Video did not start. Close other camera apps and try again.')),9000)
      r.onstart = () => { clearTimeout(id);ok() }
    })`))
edit('src/engine.ts',s=>s.replace('        finish = record(this.canvas)',"        this.working='Starting video';this.notify()\n        finish = record(this.canvas)"))
edit('src/walk.ts',s=>s.replace('this.time += dt','this.time += dt*1.35').replace('    this.time = this.from +','    this.time = p===1?this.to:this.from +'))
edit('src/styles.css',s=>s.replace(/\.tiles,\n\.selector/,' .selector').replace(/\.tiles[^{]*\{[^}]*\}/g,''))
edit('tests/browser.mjs',s=>s.replace("    assert(info[0] === 1280",`    await page.locator('.review img').evaluate(async i=>i.decode())
    await page.locator('.review img').screenshot({path:'.tmp/winter-render.jpg'})
    assert(info[0] === 1280`))