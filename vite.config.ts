import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { localMediaPlugin } from './server/localMediaPlugin';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localMediaPlugin()],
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
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter(
          (d) =>
            !d.includes('data-cet6') &&
            !d.includes('data-kaoyan1') &&
            !d.includes('data-kaoyan2') &&
            !d.includes('data-vocab') &&
            !d.includes('data-writing') &&
            !d.includes('vendor-katex') &&
            !d.includes('vendor-anki')
        ),
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('src/data/papers/kaoyan1')) return 'data-kaoyan1';
          if (id.includes('src/data/papers/kaoyan2')) return 'data-kaoyan2';
          if (id.includes('src/data/papers/cet6')) return 'data-cet6';
          if (id.includes('src/data/vocab/coreVocab')) return 'data-vocab';
          if (id.includes('src/data/writingCourseNotes')) return 'data-writing';
          if (id.includes('node_modules/katex')) return 'vendor-katex';
          if (id.includes('node_modules/sql.js') || id.includes('node_modules/jszip')) {
            return 'vendor-anki';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/dexie') || id.includes('node_modules/dexie-react-hooks')) {
            return 'vendor-db';
          }
        },
      },
    },
  },
});
