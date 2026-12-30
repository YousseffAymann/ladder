import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'grain.png'],
      manifest: {
        id: '/',
        name: 'Ladder',
        short_name: 'Ladder',
        description: 'Keep score of your tennis rivalry',
        theme_color: '#2459C9',
        background_color: '#2459C9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Keep score live', url: '/live' },
          { name: 'Enter a score', url: '/record' },
        ],
      },
      // A new cacheId makes every phone fetch a clean copy of all files.
      workbox: { cacheId: 'ladder-2', globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], cleanupOutdatedCaches: true },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules[\\/](@firebase|firebase|idb)/.test(id)) return 'firebase';
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'react';
          return undefined;
        },
      },
    },
  },
  server: { host: true, port: 5173 },
});
