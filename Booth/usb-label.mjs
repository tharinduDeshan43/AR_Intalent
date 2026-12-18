import fs from 'node:fs'
const file='src/engine.ts',src=fs.readFileSync(file,'utf8')
fs.writeFileSync(file,src.replace(/const label =\s*this.camera.stream[\s\S]+?this.scene.office = isOfficeCamera/, `const label = [
        this.devices.find((d) => d.deviceId === this.camera.settings.deviceId)?.label,
        this.camera.stream?.getVideoTracks()[0]?.label,
      ].join(' ')
      this.scene.office = isOfficeCamera`))