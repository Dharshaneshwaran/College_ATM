import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API (pnpm dev:api) listens on 127.0.0.1:3000. The dev server forwards /api/* to it,
// so the browser talks to one origin and no CORS setup is needed.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', rewrite: p => p.replace(/^\/api/, '') },
    },
  },
})
