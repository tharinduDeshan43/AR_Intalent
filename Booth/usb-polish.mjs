import fs from 'node:fs'
function edit(f,fn){fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8')))}
edit('src/scene.ts',s=>s.replace('      } else {\n        const zone = cfg.paths', '      } else if (!this.office) {\n        const zone = cfg.paths'))
edit('src/office.ts',s=>s.replace('[893, 495]','[953, 495]').replace('[869, 865]','[914, 865]').replace('[869, 682]','[926, 712]').replace('point(1422, 1050)','point(1422, 1055)').replace('size: 1.21','size: 1.17'))
edit('src/office.ts',s=>s.replace("from './calibration'","from './calibration.ts'"))
edit('tests/logic.test.mjs',s=>s+`
import {isOfficeCamera,officeConfig} from '../src/office.ts'
test('USB camera gets the measured 16:9 layout with clear chair and walk boundaries',()=>{
 assert(isOfficeCamera('USB Camera (0c45:6366)',1920,1080))
 assert(isOfficeCamera('USB Camera',1280,720))
 assert(!isOfficeCamera('HP HD Camera',1920,1080))
 assert(!isOfficeCamera('USB Camera',1280,960))
 const c=officeConfig()
 assert.deepEqual(parse(JSON.stringify(c)),c)
 const deer=c.layers.Deer,santa=c.layers.Santa
 const zone=c.paths['Chair zone'].map(p=>p[0])
 const left=deer.pos[0]*1920-deer.size*(37*1.5+110)
 const right=santa.pos[0]*1920+santa.size*(102*1.5+90)
 assert(left>Math.max(...zone)*1920)
 assert(right<Math.min(...zone)*1920)
 assert(deer.pos[1]*1080+deer.size*(37*.33+4)*1080/963<1080)
})
`)