import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png'],
      manifest: {
        name: 'CBCB Info App',
        short_name: 'CBCB Info',
        description: 'Schedules, exams, notices, and school events for Colegio Bilingüe Ciudad Blanca.',
        theme_color: '#1B2A80',
        background_color: '#f5f7fb',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/logo.png', sizes: '288x277', type: 'image/png', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,ico,png,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/docs\.google\.com\/spreadsheets\/.*output=csv/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'school-sheet-csv',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
