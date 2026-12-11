import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const backend = 'http://localhost:8080'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: ['.vercel.run', 'askmyrepo-frontend-setup-askmyrepo-d3efa30b2e2227b5.v0.build', 'askmyrepo-frontend-setup-frontend-d3efa30b2e2227b5.v0.build'],
    proxy: Object.fromEntries(['/api', '/repos', '/ask', '/me', '/oauth2', '/login', '/logout', '/admin/plans'].map(path => [path, { target: backend, changeOrigin: true }])),
  },
})
