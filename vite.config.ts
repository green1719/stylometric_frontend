import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

declare const process: { env: Record<string, string | undefined> }

const pages = process.env.VITE_DEPLOY_TARGET === 'pages'
const pagesBase = process.env.VITE_PAGES_BASE || '/stylometric_frontend/'

export default defineConfig({
  base: pages ? pagesBase : '/',
  define: { __PAGES_MOCK__: JSON.stringify(pages) },
  plugins: [react()],
  server: {
    port: 3000,
    host: '127.0.0.1',
    proxy: {
      // API is intentionally accessed through Vite so the browser sees one origin.
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      // MinIO objects arrive from the API as http://localhost:9000/stylometry/...
      // The UI converts them to /s3/stylometry/... before rendering.
      '/s3': {
        target: 'http://localhost:9000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/s3/, ''),
      },
    },
  },
})
