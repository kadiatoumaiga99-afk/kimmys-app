import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  define: { __VERSION__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'banniere.jpg'],
      manifest: {
        name: "Kimmy's - Gestion",
        short_name: "Kimmy's",
        description: "Ventes, caisse, dépenses, production et stock de Kimmy's",
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#FFF8F2',
        theme_color: '#541008',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: { navigateFallback: 'index.html', globPatterns: ['**/*.{js,css,html,png,jpg,svg,woff2}'] }
    })
  ]
})
