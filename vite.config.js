import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// The opening is drawn by the page itself, so nothing may stand in front of it:
// the stylesheet loads after it, and the font it hands over to starts early.
const openingFirst = {
  name: 'opening-first',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return html;
      const sheets = html.match(/\s*<link rel="stylesheet"[^>]*>/g) || [];
      const font = Object.keys(bundle).find((f) => /archivo-latin-wdth-normal.*\.woff2$/.test(f));
      if (!sheets.length || !font) throw new Error('opening-first: stylesheet or font not found');
      return sheets.reduce((page, s) => page.replace(s, ''), html)
        .replace('</head>', `  <link rel="preload" as="font" type="font/woff2" crossorigin href="/${font}">\n  </head>`)
        .replace('</body>', `${sheets.join('')}\n  </body>`);
    },
  },
};

export default defineConfig({
  plugins: [
    react(),
    openingFirst,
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
      workbox: { cacheId: 'ladder-2', globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['launch/**', '**/archivo-{latin-ext,vietnamese}-*'], cleanupOutdatedCaches: true },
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
