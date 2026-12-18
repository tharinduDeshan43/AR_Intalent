import fs from 'node:fs'
function edit(f,fn){
 const a=fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
 let b=fn(a);if(a===b)throw Error(f)
 fs.writeFileSync(f,b)
}
edit('src/calibration.ts',s=>s.replace('function read(id: string)', 'function read(id: string, fallback:Config=defaults())').replace("    return defaults()\n  }\n}\nexport function project","    return structuredClone(fallback)\n  }\n}\nexport function project"))
edit('src/engine.ts',s=>"import {isOfficeCamera,officeConfig} from './office'\n"+s.replace('import { read, type Config }','import { defaults,read, type Config }')
 .replace('  cfg = read(this.id)','  preset=defaults()\n  cfg = read(this.id)')
 .replace("    this.id = 'evergreen-demo-v1'","    this.scene.office=false\n    this.preset=defaults()\n    this.id = 'evergreen-demo-v1'")
 .replace("      this.cfg = read(this.id)\n      this.scene.live",`      const label=this.camera.stream?.getVideoTracks()[0]?.label || this.devices.find(d=>d.deviceId===this.camera.settings.deviceId)?.label||''
      this.scene.office=isOfficeCamera(label,v.videoWidth,v.videoHeight)
      if(this.scene.office){
        this.id+='-office-usb-v1'
        this.preset=officeConfig()
      }
      this.cfg = read(this.id,this.preset)
      this.scene.live`)
 .replace('this.message = this.normal\n','this.message = this.normal || this.scene.office\n'))
edit('src/setup.tsx',s=>s.replace('  defaults,','').replace('editLayer(original[k])','editLayer(e.preset.layers[k])').replace('editPath(shapes[key])','editPath(e.preset.paths[key])').replace('change(defaults())','change(structuredClone(e.preset))').replace('Saved locally for this camera and resolution.',"{e.scene.office?'USB office layout · Reset restores the measured positions.':'Saved locally for this camera and resolution.'}"))
edit('src/app.tsx',s=>s.replace("normal ? 'Live · Normal' : 'Live camera'","normal ? 'Live · Normal' : s.office?'Live · USB office':'Live camera'"))
edit('src/walk.ts',s=>s.replace('aspect: number) {','aspect: number, office = false) {')
 .replace('const range = santa ? 164 : 64','const range = office ? (santa?102:50) : (santa ? 164 : 64)')
 .replace('const y = santa ? -x * 0.055 : Math.sin(angle) * 3', 'const y = santa ? -x * 0.055 : office? x*.33 : Math.sin(angle) * 3'))
edit('src/scene.ts',s=>s.replace('function dusting(texture: HTMLImageElement)', 'function dusting(texture: HTMLImageElement,office=false)')
 .replace('const patches = [',`const patches = office?[[844,888,43,11],[891,910,51,10],[958,936,74,13],[1001,951,52,10],[822,934,38,8]]:[`)
 .replace('  floor?: HTMLCanvasElement',`  floor?: HTMLCanvasElement
  officeFloor?: HTMLCanvasElement
  office=false
  // In the backlit USB view, restore the paper ornaments and passersby against bright glass.
  private detail=surface(640,360)
  private regenerated=-1
  private restoreWindowObjects(c:C,t:number){
    const p=this.detail
    if(t-this.regenerated>.08){
      this.regenerated=t
      p.drawImage(this.feed.canvas,0,0,640,360)
      const matte=p.getImageData(0,0,336,290),d=matte.data
      for(let i=0;i<d.length;i+=4){
        const shade=Math.min(d[i],d[i+1],d[i+2])
        d[i+3]=(219-shade)*3.8
      }
      p.clearRect(0,0,640,360)
      p.putImageData(matte,0,0)
    }
    const q=this.windowDetails
    q.clearRect(0,0,960,864);q.drawImage(p.canvas,0,0,1920,1080)
    q.globalCompositeOperation='source-in'
    q.drawImage(this.feed.canvas,0,0,1920,1080)
    q.globalCompositeOperation='source-over'
    c.drawImage(q.canvas,0,0,W*.5,H*.8)
  }
  private windowDetails=surface(960,864)`)
 .replace('    this.floor = dusting(this.texture)','    this.floor = dusting(this.texture)\n    this.officeFloor=dusting(this.texture,true)')
 .replaceAll(', aspect))',', aspect,this.office))')
 .replace('const g = c.createLinearGradient(0, 0, 0, 612)', 'const g = c.createLinearGradient(0, 0, 0, this.office?780:612)')
 .replace("g.addColorStop(0.55, '#91bbd7')", "g.addColorStop(0.55, this.office?'#7099bc':'#91bbd7')")
 .replace("g.addColorStop(1, '#dfedfb')", "g.addColorStop(1, this.office?'#a6c4d7':'#dfedfb')")
 .replace('this.eco ? 200 : 464','this.eco ? 320 : 650')
 .replace('0.7 + rand(i + 91) * 2.1','0.85 + rand(i + 91) ** 2 * 2.7')
 .replace('t * (size * 15 + 5)','t * (size * 18 + 16)')
 .replace("        dot(c, u, v, size, '#ffffffef')",`        c.save();c.translate(u,v);c.scale(aspect,1)
        if (size>2.6&&!this.eco)glow(c,0,0,size*2.8,'#ffffff77')
        dot(c,0,0,size,'#fffffffa')
        c.restore()`)
 .replace('    c.restore()\n    c.save()\n    polygon(c, cfg.paths.Floor)', '    if (this.office)this.restoreWindowObjects(c,t)\n    c.restore()\n    c.save()\n    polygon(c, cfg.paths.Floor)')
 .replace('c.drawImage(this.floor!, -600','c.drawImage(this.office?this.officeFloor!:this.floor!, -600')
 .replace("layer('Deer', () => this.stroll.draw", "if(!this.office)layer('Deer', () => this.stroll.draw")
 .replace('    if (this.live && !this.freeze) {',`    // The USB camera sees the floor in FRONT of the cupboard, unlike the demo.
    if(this.office)layer('Deer',()=>this.stroll.draw(c,this.deer,'Deer',aspect,true))
    if (this.live && !this.freeze) {`))