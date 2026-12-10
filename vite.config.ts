import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages sert le site sous /swiss-unusual/
export default defineConfig({
  base: process.env.BASE_PATH ?? '/swiss-unusual/',
  plugins: [react()],
})
