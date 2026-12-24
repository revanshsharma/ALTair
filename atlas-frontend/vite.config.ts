/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:single` passes --mode singlefile to produce one self-contained HTML file.
export default defineConfig(({ mode }) => {
  const singleFile = mode === 'singlefile'
  return {
    plugins: [react(), tailwindcss(), ...(singleFile ? [viteSingleFile()] : [])],
    build: {
      target: 'es2022',
      assetsInlineLimit: singleFile ? 100_000_000 : 4096,
      chunkSizeWarningLimit: 2000,
      outDir: singleFile ? 'dist-single' : 'dist',
      rollupOptions: singleFile ? { output: { inlineDynamicImports: true } } : undefined,
    },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    },
  }
})
