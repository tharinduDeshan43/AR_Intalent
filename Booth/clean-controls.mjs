import fs from 'node:fs'
let f='src/app.tsx',s=fs.readFileSync(f,'utf8')
const a=s.lastIndexOf('<label>',s.indexOf('Sign heading')),b=s.indexOf('<button',a)
if(a<0||b<a)throw Error('settings')
fs.writeFileSync(f,s.slice(0,a)+'<small>Use Normal View to position the camera, then Calibrate to align the window panes, chair and walking routes.</small>\n'+s.slice(b))