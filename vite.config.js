import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { langOf, withHead } from './src/seo.js'

// los metadatos del idioma de la dirección, también en desarrollo
const seoHead = {
  name: 'seo-head',
  transformIndexHtml: (html, { originalUrl = '/' }) => withHead(html, langOf(originalUrl)),
}

export default defineConfig({
  plugins: [react(), seoHead],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'motion-vendor': ['motion'],
        },
      },
    },
    cssCodeSplit: true,
    sourcemap: false,
    minify: 'esbuild',
  },
  esbuild: {
    drop: ['console', 'debugger'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
})
