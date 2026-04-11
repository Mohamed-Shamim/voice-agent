import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@antigravity/voice-react': path.resolve(__dirname, '../packages/voice-react/index.js')
    }
  },
  server: {
    fs: {
      allow: ['..']
    }
  }
})
