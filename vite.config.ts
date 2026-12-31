import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/mosque-peace/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
      manifest: {
        name: 'Mosque Peace',
        short_name: 'Mosque Peace',
        description: 'Aplikasi PWA Tata Kelola Keuangan, Kegiatan, & Pelaporan Masjid',
        scope: '/mosque-peace/',
        start_url: '/mosque-peace/',
        display: 'standalone',
        theme_color: '#0F5C4C',
        background_color: '#FAF8F3',
        icons: [
          {
            src: '/mosque-peace/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/mosque-peace/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/mosque-peace/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-db': ['dexie', 'dexie-react-hooks'],
          'vendor-pdf': ['jspdf', 'jspdf-autotable'],
          'vendor-zip': ['fflate'],
        },
      },
    },
  },
});
