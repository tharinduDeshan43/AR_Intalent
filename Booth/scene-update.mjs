import fs from 'node:fs'
function update(f,fn){
 const v=fs.readFileSync(f,'utf8').replaceAll('\r\n','\n')
 fs.writeFileSync(f,fn(v))
}
update('src/calibration.ts',s=>s
 .replace(/  Fir: at[\s\S]*?\n}/,`  Santa:at(402,529),
  Deer:at(660,690),
  'Window snow':{...at(398,299),opacity:.69},
  'Floor snow':{...at(600,765),opacity:.54},
}`)
 .replace(/  Tinsel: points[\s\S]*?\n}/,'}')
 .replace(/  title: string[\s\S]*?  mirror:/,'  mirror:')
 .replace(/    title: 'IT Department'[\s\S]*?    mirror:/,'    mirror:')
 .replace(/    !\[c.title, c.script\][\s\S]*?    typeof c.mirror/,'    typeof c.mirror')
 .replace('  if (\n    !Object.keys(original)',`  // Carry the existing camera masks and framing forward from the decorated booth.
  if(c.layers?.Fir && !c.layers.Santa){
    c.layers=structuredClone(original)
    c.paths=Object.fromEntries(Object.keys(shapes).map(k=>[k,c.paths[k]]))
    delete c.title;delete c.script;delete c.train
  }
  if (
    !Object.keys(original)`))
update('src/setup.tsx',s=>s.replace("key === 'Cabinet lights' || key === 'Switch' || drawing","drawing")
 .replace(/          \{key === 'Rails'[\s\S]*?\n          \)}/,'')
 .replace('Check the sign, chair and rails','Check the window, chair and floor')
 .replace('Decoration anchors','Scene layers')
 .replace('Drag the gold target or click anywhere on the image to move this layer.',`{k==='Santa'||k==='Deer'?'Drag the target to the middle of the walking route at foot level. Size changes both height and walking distance.':'Drag the target to position the snow inside its mask.'}`))
update('src/art.ts',s=>s.slice(0,s.indexOf('const bulb')).replace(', type Config',''))
update('src/engine.ts',s=>s.replaceAll('this.scene.show.end()', 'this.scene.stroll.resume()')
 .replaceAll('this.normal && !this.device','!this.device')
 .replace(/  effect\(k:[\s\S]*?\n  stop\(\)/,'  stop()')
 .replace(/    this.scene.hand = .*\n/,'')
 .replace(/        const event = this.gestures.update[\s\S]*?this.effect\(event, true\)/,"        this.gestures.update(a, this.cfg.paths['Chair zone'], now())")
 .replace(/    this.scene.hat = .*\n/,'')
 .replace("this.gestures.occupied || t - this.manualAt < 4","this.gestures.occupied")
 .replace("'Wave to the snowman!'", "''")
 .replace(/.*manualAt = -9\n/g,'')
 .replace('Gestures, type EventName','Gestures')
 .replace('      const s = this.scene.show','      let clipStart = now()')
 .replace('      for (let i = 3;', `      if(mode==='Photo')this.scene.stroll.portrait(now(),3.2)
      for (let i = 3;`)
 .replace('        s.still = now()','')
 .replace('s.begin(now(), this.duration)',`clipStart=now()
        if(mode==='Both')this.scene.stroll.portrait(clipStart,this.duration*.9)`)
 .replaceAll('now() - s.clip','now() - clipStart')
 .replace('Check chair, window and rail alignment','Check chair, window and floor alignment'))
update('src/app.tsx',s=>s
 .replace("  const [active, setActive] = useState('')","")
 .replace(/.*e.effect\(.*\n/,'')
 .replace(/            <section className="panel magic">[\s\S]*?            <\/section>/,`            <section className="panel winter">
             <div className="row"><h2>Winter scene</h2><Sparkles className="spark"/></div>
             <div className="walkers">{(['Santa','Deer'] as const).map(name=>{
              const l=c.layers[name]
              return <button key={name} className={name} aria-pressed={l.visible} disabled={blocked} onClick={()=>e.update({...c,layers:{...c.layers,[name]:{...l,visible:!l.visible}}})}><i aria-hidden />{name}<span>{l.visible&&<Check/>}</span></button>
             })}</div>
             {(['Window snow','Floor snow'] as const).map(name=>{
               const l=c.layers[name]
               return <label key={name}>{name}<output>{Math.round((l.visible?l.opacity:0)*100)}%</output>
               <input type="range" min={0} max={100} step={1} aria-label={name} disabled={blocked} value={l.visible?Math.round(l.opacity*100):0} onChange={ev=>e.update({...c,layers:{...c.layers,[name]:{...l,visible:true,opacity:+ev.target.value/100}}})}/></label>
             })}
            </section>`)
 .replace(/              <label>\s*Sign heading[\s\S]*?              <button className="gold" onClick=\{\(\) => setSettings/, `              <small>Use Normal View to position the camera, then Calibrate to adjust the window panes, chair and walking routes.</small>
              <button className="gold" onClick={() => setSettings`)
 .replace('Use magic effects','Chair area protected')
 .replace('Default camera','Auto · Prefer USB camera'))
update('src/styles.css',s=>s+`
.walkers{display:grid;grid-template-columns:1fr 1fr;gap:11px;flex:1}
.walkers button{padding:5px 8px;position:relative;display:flex;flex-direction:column;gap:3px;font-size:14px;min-height:78px}
.walkers button[aria-pressed=true]{border-color:#e7c78466;background-color:#dfbd7610;color:#ffe7b0}
.walkers button[aria-pressed=false] i{filter:grayscale(1);opacity:.52}
.walkers i{height:clamp(51px,7.8vh,92px);display:block;background-size:400% 200%;background-position:top left;background-repeat:no-repeat}
.walkers .Santa i{aspect-ratio:.75;background-image:url('/santa-walk.png')}
.walkers .Deer i{aspect-ratio:1;background-image:url('/deer-walk.png')}
.walkers span{height:15px;width:15px;position:absolute;top:8px;right:8px;border-radius:50%;border:1px solid #daba7677}
.walkers button[aria-pressed=true] span{background:#f3d195;color:#112e21}
.walkers span svg{width:13px;height:13px;stroke-width:3}
.winter label{font-size:14px}
.winter output{color:#edcd90}
.winter input[type='range']{margin:4px 0 0;cursor:pointer}
@media(max-height:780px){.walkers i{height:50px}}
`)
update('src/walk.ts',s=>s.replace('if(this.to-this.time>7)this.to-=14',`if(seconds<5&&this.to-this.time>7)this.to-=14
    if(seconds>=5&&this.to-this.time<seconds*.48)this.to+=14`))
update('tests/browser.mjs',s=>s.replace("selectOption('Fir')","selectOption('Deer')"))
update('tests/mask.mjs',s=>s.replace("await click('Santa')","await click('Deer')"))