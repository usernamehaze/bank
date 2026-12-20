import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in main.tsx so the installed app checks for updates each time it opens
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Centimo — Books, tax & scam protection',
        short_name: 'Centimo',
        description: 'Bookkeeping, credit scoring, loans and scam protection for Filipino small businesses.',
        lang: 'en-PH',
        start_url: './#/dashboard',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0a0a0a',
        theme_color: '#0a0a0a',
        categories: ['finance', 'business', 'security'],
        // Android: Centimo appears in the Share menu of Messages, Gmail, Messenger…
        share_target: { action: './', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Scan a message for scams', short_name: 'Scam check', url: './#/security', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Add a sale or expense', short_name: 'Add entry', url: './#/books', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['ocr/**'],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // The OCR engine (~7 MB) is downloaded on first scan, then cached for offline use.
        runtimeCaching: [{ urlPattern: /\/ocr\//, handler: 'CacheFirst', options: { cacheName: 'ocr-assets', expiration: { maxEntries: 10 } } }],
      },
    }),
  ],
  base: './',
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  test: { globals: true, environment: 'node' },
});
