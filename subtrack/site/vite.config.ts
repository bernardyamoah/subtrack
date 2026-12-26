import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// scripts/build.mjs has already filled dist/ from public/ without the APK, so Vite only adds to it.
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022', assetsInlineLimit: 0, copyPublicDir: false, emptyOutDir: false },
  ssr: { noExternal: true },
})
