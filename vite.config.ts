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
    // The installed lucide package is missing its ESM entry; its CJS build
    // is complete and has the same public icon exports.
    alias: {
      'lucide-react': path.join(projectRoot, 'node_modules/lucide-react/dist/cjs/lucide-react.js'),
      'motion-utils': path.join(projectRoot, 'node_modules/motion-utils/dist/cjs/index.js'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
      },
      // Honest UI 0.14 ships its CSS package without the optional shader
      // entry. Keep the lazy import optional; the component already falls
      // back to the static Grainient artwork when it is unavailable.
      external: ['honestui/shaders'],
    },
  },
})
