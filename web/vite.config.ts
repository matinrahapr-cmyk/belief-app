import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['img/*.jpg'],
      manifest: {
        name: 'مهندسی سیستم باورها', short_name: 'سیستم باورها', lang: 'fa', dir: 'rtl',
        start_url: '.', scope: '.', display: 'standalone', background_color: '#F1F1EF', theme_color: '#0E3E4A',
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/admin/, /^\/media\//],
        globPatterns: ['**/*.{js,css,html,woff2,jpg,png,svg}'],
        runtimeCaching: [{
          // Lesson audio: keep what was played so it works offline.
          urlPattern: ({ url }) => url.pathname.startsWith('/media/'),
          handler: 'CacheFirst',
          options: { cacheName: 'audio', rangeRequests: true,
                     cacheableResponse: { statuses: [200] },
                     expiration: { maxEntries: 120 } },
        }],
      },
    }),
  ],
  server: { fs: { allow: ['..'] }, proxy: { '/api': 'http://127.0.0.1:5000', '/media': 'http://127.0.0.1:5000' } },
})
