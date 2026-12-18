import fs from 'node:fs'
const edit=(file,changes)=>{
 let value=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')
 for(const [a,b] of changes){if(!value.includes(a))throw Error(file+' missing '+a);value=value.replace(a,b)}
 fs.writeFileSync(file,value)
}
edit('src/engine.ts',[
 ["  calibrating = false",`  normal = new URLSearchParams(location.search).get('view') === 'normal'
  grid=false
  reference=0
  setNormal(value:boolean) {
    if(this.calibrating||this.lock||this.loading||this.take)return
    this.normal=value
    this.grid=false
    this.reference=0
    this.prompt=''
    this.message=''
    this.gestures=new Gestures()
    this.scene.show.end()
    this.publicScreen.blank()
    const url=new URL(location.href)
    if(value)url.searchParams.set('view','normal')
    else url.searchParams.delete('view')
    history.replaceState(null,'',url)
    this.notify()
  }
  calibrating = false`],
 ['if (s.live && !s.freeze)', 'if (!this.normal && s.live && !s.freeze)'],
 ["    s.draw(c.getContext('2d', { alpha: false })!, v, this.cfg, t)",`    const ctx=c.getContext('2d',{alpha:false})!
    if(this.normal) {
      const {zoom,panX,panY,mirror}=this.cfg
      ctx.save()
      if(mirror){ctx.translate(w,0);ctx.scale(-1,1)}
      ctx.drawImage(s.live?v:s.demo,w*(1-zoom)*(1+panX)/2,h*(1-zoom)*(1+panY)/2,w*zoom,h*zoom)
      if(s.live&&this.reference>0) {
        const scale=Math.min(w/s.demo.width,h/s.demo.height)
        const rw=s.demo.width*scale,rh=s.demo.height*scale
        ctx.globalAlpha=this.reference/100
        ctx.drawImage(s.demo,(w-rw)/2,(h-rh)/2,rw,rh)
      }
      ctx.restore()
      if(this.grid) {
        ctx.save()
        ctx.lineWidth=Math.max(1,w/1050)
        ctx.shadowColor='#000';ctx.shadowBlur=4
        ctx.strokeStyle='#ffffffad';ctx.beginPath()
        for(const i of [1,2]){
          ctx.moveTo(w*i/3,0);ctx.lineTo(w*i/3,h)
          ctx.moveTo(0,h*i/3);ctx.lineTo(w,h*i/3)
        }
        ctx.moveTo(w/2-18,h/2);ctx.lineTo(w/2+18,h/2)
        ctx.moveTo(w/2,h/2-18);ctx.lineTo(w/2,h/2+18)
        ctx.stroke();ctx.restore()
      }
    }else s.draw(ctx, v, this.cfg, t)`],
 ['this.lock || this.calibrating\n','this.lock || this.calibrating || this.normal\n'],
 ['if (!this.calibrating) this.publicScreen.paint','if (!this.calibrating&&!this.normal) this.publicScreen.paint'],
 ['    this.scene.live = false','    this.reference=0\n    this.scene.live = false'],
 ['      this.devices = await this.camera.start(this.device, () => {',`      const lost=() => {`],
 ["      })\n      const v = this.camera.video",`      }
      const usb=(d:MediaDeviceInfo)=>d.kind==='videoinput'&&/\\bUSB\\b/i.test(d.label)
      const visible=await navigator.mediaDevices?.enumerateDevices().catch(()=>[])||[]
      const preferred=this.normal&&!this.device?visible.find(usb)?.deviceId:undefined
      this.devices=await this.camera.start(this.device||preferred||'',lost)
      // Chrome can withhold labels until the first permission grant.
      const external=this.devices.find(usb)
      if(this.normal&&!this.device&&external&&external.deviceId!==this.camera.settings.deviceId)
        this.devices=await this.camera.start(external.deviceId,lost)
      const v = this.camera.video`],
 ["this.message = 'Check chair", "this.message = this.normal?'':'Check chair"],
 ['if (this.calibrating) return','if (this.calibrating||this.normal) return'],
 ['|| this.calibrating || this.take) return','|| this.calibrating || this.normal || this.take) return']
])
edit('src/app.tsx',[
 ["import { Engine }", "import { NormalView } from './normal'\nimport { Eye } from 'lucide-react'\nimport { Engine }"],
 ['cfg: c, calibrating }','cfg: c, calibrating,normal }'],
 ['function hotkey(k: string) {','function hotkey(k: string) {\n    if(e.normal)return'],
 ["if (k === 'f') {",`if(k==='g'&&e.normal){e.grid=!e.grid;draw();return}
      if(k==='r'&&!full){e.setNormal(!e.normal);return}
      if (k === 'f') {`],
 ['disabled={blocked}\n              onClick={() => (live','disabled={blocked||!e.ready}\n              onClick={() => (live'],
 ['disabled={calibrating} onClick={audience}', 'disabled={calibrating||normal} onClick={audience}'],
 ['disabled={blocked}\n              onClick={() => setSettings', 'disabled={blocked||normal}\n              onClick={() => setSettings'],
 ["{live ? 'Live camera' : 'Demo mode'}","{live ? (normal?'Live · Normal':'Live camera') : 'Demo mode'}"],
 ['{live && (\n              <span>', '{live && !normal && (\n              <span>'],
 ['            <button disabled={lock || e.loading || !!take} onClick={setup.toggle}>',`            {!calibrating&&<button className="normalToggle" aria-pressed={normal} disabled={lock||e.loading||!!take} title="Switch camera view (R)" onClick={()=>e.setNormal(!normal)}>
              {normal?<Sparkles/>:<Eye/>}{normal?'AR View':'Normal View'}
            </button>}
            {!normal&&<button disabled={lock || e.loading || !!take} onClick={setup.toggle}>`],
 ['          </button>\n          </div>\n        </section>\n        {calibrating ? (','          </button>}\n          </div>\n        </section>\n        {normal?<NormalView e={e} expand={expand}/>:calibrating ? (']
])
fs.appendFileSync('src/styles.css',`
.normalPanel{display:flex;flex-direction:column;gap:clamp(10px,1.45vh,18px);padding:clamp(17px,2.6vh,30px);min-width:0;justify-content:center}
.normalPanel .row button{flex:1;min-width:0;padding:0 8px;font-size:14px}
.normalPanel .row .resetFrame{flex:none;min-height:32px;font-size:13px}
.normalPanel button[aria-pressed=true],.viewerBar .normalToggle{color:#ffe2a1;border-color:#ebc98b7d;background-color:#ffda8612}
.normalPanel select{max-width:100%;text-overflow:ellipsis}
.normalPanel .refSlider span{display:inline-flex;gap:8px;align-items:center}
.normalPanel .refSlider svg{height:16px;width:16px}
.viewerBar .normalToggle+button{margin-left:0}
.normalPanel output{color:var(--gold)}
.normalPanel input[type=range]{margin:5px 0 0;cursor:pointer}
.normalPanel input:disabled{opacity:.36;cursor:default}
@media(max-width:1150px){.viewerBar{gap:9px;padding:0 10px}.viewerBar button{padding:0 9px}.viewerBar span:nth-of-type(3){display:none}}
@media(max-width:560px){.viewerBar span:nth-of-type(2),.viewerBar b{display:none}.viewerBar button{font-size:12px;gap:4px;padding:0 6px}.viewerBar{gap:5px}}
`)
edit('README.md',[['## Set the room',`## Normal View for camera positioning

Choose **Normal View** below the preview, or open http://127.0.0.1:4173/?view=normal. Click **Start Camera**. The app prefers a camera with USB in its name when starting here. If another camera is already running, use **Camera input** to switch. The USB camera feed shows no decorations or prompts. Move the mount to align the chair, window and rails. Use **Full frame** to clear saved zoom, pan and mirror settings. Zoom in to enable horizontal and vertical adjustments.

Use **F** for a larger view, **G** to toggle the grid, and the optional **Office photo overlay** slider to compare the original room. The reference stays centered at its original aspect ratio. With a wide camera, align the central part and use Calibrate to refine individual decorations. Press **F** to leave fullscreen and choose **Return to AR** or press **R**. The same camera stays connected and keeps your framing. The audience window is blank and capture is disabled during positioning.

## Set the room`]])