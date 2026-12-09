import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const { VITE_API_URL } = loadEnv(mode, process.cwd())
    if (VITE_API_URL && VITE_API_URL !== '/api') {
      if (!/^https:\/\/[^/\s?#]+\/api$/.test(VITE_API_URL) || /^(localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\])(?=:|\/)/i.test(VITE_API_URL.slice(8))) {
        throw new Error('Set VITE_API_URL to /api or a deployed HTTPS backend URL ending in /api.')
      }
    }
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true
        }
      }
    }
  }
})
