import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const local = {
  host: '127.0.0.1',
  port: 5103,
  strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:8104' },
}

export default defineConfig({
  plugins: [react()],
  server: local,
  preview: local,
  test: { environment: 'jsdom' },
})
