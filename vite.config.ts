import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    allowedHosts: true,
  },
  preview: {
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 6000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('src/data/papers/kaoyan1')) return 'data-kaoyan1';
          if (id.includes('src/data/papers/cet6')) return 'data-cet6';
          if (id.includes('src/data/vocab/coreVocab')) return 'data-vocab';
          if (id.includes('node_modules/sql.js') || id.includes('node_modules/jszip')) {
            return 'vendor-anki';
          }
        },
      },
    },
  },
});
