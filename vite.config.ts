import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import engine from 'stockfish/package.json' with { type: 'json' }
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      injectRegister: false, // src/lib/offline.ts does this.
      manifest: {
        id: '/',
        name: 'Hamartia: chess game review',
        short_name: 'Hamartia',
        description: 'Find the move that lost the game.',
        start_url: '/',
        display: 'standalone',
        background_color: '#222326',
        theme_color: '#222326',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{html,js,css,svg,json,wav,mp3}', 'favicon-48.png'],
        globIgnores: ['stockfish/**'],
        // Addresses of files are not pages of the app.
        navigateFallbackDenylist: [/\.\w+$/],
        runtimeCaching: [
          {
            urlPattern: /\/stockfish\/stockfish\.(js|wasm)$/,
            handler: 'CacheFirst',
            // A new name for each version, because the files keep theirs.
            options: { cacheName: `stockfish-${engine.version}` },
          },
        ],
      },
    }),
  ],
})
