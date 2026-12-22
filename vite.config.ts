import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import glsl from 'vite-plugin-glsl';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), glsl()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('vite/preload-helper') || id.includes('vite/modulepreload-polyfill')) return 'vendor';
    if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run|zustand|framer-motion|react-helmet-async|use-sync-external-store|react-fast-compare|invariant|shallowequal)\//.test(id)) return 'vendor';
          if (/node_modules\/(three|@react-three|postprocessing|three-stdlib|detect-gpu|troika|maath|meshline|camera-controls)\//.test(id)) return 'three';
          if (/node_modules\/(gsap|lenis)\//.test(id)) return 'gsap';
          return undefined;
        },
      },
    },
  },
});
