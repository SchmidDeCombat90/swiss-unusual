import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages sert le site sous /swiss-unusual/
export default defineConfig({
  base: process.env.BASE_PATH ?? '/swiss-unusual/',
  plugins: [react()],
  // identifiant de build, ajouté aux URL des données pour que le cache du navigateur suive chaque déploiement
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
})
