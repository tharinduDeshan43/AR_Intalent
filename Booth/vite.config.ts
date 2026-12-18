import { defineConfig } from 'vite'
import { realpathSync } from 'node:fs'
import { photoService } from './phone.mjs'
function install(server) {
  const photos = photoService()
  server.httpServer?.once('close', () => photos.close())
  server.middlewares.use((req, res, next) => {
    if (!req.url?.startsWith('/api/photo/')) return next()
    photos.handle(req, res).catch(next)
  })
}
export default defineConfig({
  // The launcher reaches this project through a Windows directory junction.
  root: realpathSync(process.cwd()),
  plugins: [{ name: 'booth-phone-download', configureServer: install, configurePreviewServer: install }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
        },
      },
    },
  },
})
