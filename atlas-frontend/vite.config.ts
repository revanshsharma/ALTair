/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Adds the Hyv preview markers to <head>. Only used by the single-file preview build.
function hyvPreviewMeta(): Plugin {
  return {
    name: 'hyv-preview-meta',
    transformIndexHtml: {
      order: 'post',
      handler() {
        return [
          { tag: 'meta', attrs: { name: 'hyv-type', content: 'website' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'hyv-layout', content: 'full' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'hyv-look', content: 'own' }, injectTo: 'head' },
        ]
      },
    },
  }
}

// `npm run build:single` passes --mode singlefile to produce one self-contained HTML file.
export default defineConfig(({ mode }) => {
  const singleFile = mode === 'singlefile'
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(singleFile ? [viteSingleFile(), hyvPreviewMeta()] : []),
    ],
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
