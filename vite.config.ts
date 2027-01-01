/// <reference path="./vite-shims.d.ts" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  plugins: [react()],
  preview: { allowedHosts: true },
  resolve: {
    // lucide-react 1.96 ships a complete ESM entry. The old CJS alias
    // inflated the bundle and is removed. motion-utils stays CJS until
    // a separate runtime proof covers it.
    alias: {
      'motion-utils': path.join(projectRoot, 'node_modules/motion-utils/dist/cjs/index.js'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
      },
      // honestui/shaders must stay bundled: externalising it made the
      // browser import fail and the hero Grainient static (Victor,
      // 29 Dec 2026: hero background not moving).
    },
  },
})
