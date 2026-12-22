import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' permite publicarlo tal cual en GitHub Pages (subcarpeta del repositorio).
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5180, open: false },
  preview: { port: 5180 },
})
