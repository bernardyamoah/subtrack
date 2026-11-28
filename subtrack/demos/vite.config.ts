import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Builds every demo into the static site as one script and one stylesheet:
// site/public/demo/demos.js and demos.css. The site has no bundler of its own.
export default defineConfig({
  plugins: [react()],
  // public/ holds the demo's images; they land in site/public/demo/img
  publicDir: 'public',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: '../site/public/demo',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: 'mount.tsx',
      formats: ['iife'],
      name: 'subtrackDemos',
      fileName: () => 'demos.js',
      cssFileName: 'demos',
    },
  },
})
