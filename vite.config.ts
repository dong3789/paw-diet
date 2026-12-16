import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' keeps the built app working from any path (GitHub Pages project site included).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
