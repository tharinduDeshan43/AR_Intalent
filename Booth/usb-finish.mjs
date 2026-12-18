import fs from 'node:fs'
function edit(f,fn){const src=fs.readFileSync(f,'utf8');fs.writeFileSync(f,fn(src))}
edit('src/office.ts',s=>s.replace('point(1440, 1043), size: 1.32','point(1422, 1050), size: 1.21').replace('opacity = 0.85','opacity = 0.78')
 .replace(/\[389, 832\],[\s\S]*?\[166, 836\]/,'[166, 856]')
 .replace(/\[815, 789\],[\s\S]*?\[564, 812\]/,'[564, 815]'))
edit('src/walk.ts',s=>s.replace('santa ? 102 : 50','santa ? 102 : 37'))
edit('src/scene.ts',s=>s.replace('this.office ? 780 : 612','this.office ? 860 : 612').replace('const shade = Math.min(d[i], d[i + 1], d[i + 2])','const shade = Math.min(d[i], d[i + 1], d[i + 2])').replace('(219 - shade) * 3.8','(236 - shade) * 3.4'))
edit('README.md',s=>s.replace('## Normal View for camera positioning',`## Installed USB office layout

With the 16:9 USB Camera, the **Live · USB office** badge confirms the measured layout. The chair and seated guest have a protected area. Santa and the falling snow are confined to the six glass panes. The deer walks on the strip of carpet in front of the wooden cupboard. Use Calibrate → Reset all calibration to restore these USB positions if needed. The demo has its own layout. If you move the camera, realign the masks and walking routes.

## Normal View for camera positioning`))