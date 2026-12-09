import path from 'node:path';

import { PiniaColadaDevtools } from '@pinia/colada-devtools/vite';
import tailwindcss from '@tailwindcss/vite';
import { DevTools } from '@vitejs/devtools';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import vueDevTools from 'vite-plugin-vue-devtools';

/** @type {import('vite').UserConfig} */
export default {
  build: {
    sourcemap: true,
    target: 'esnext',
  },
  esbuild: {
    target: 'esnext',
  },
  optimizeDeps: {
    esbuildOptions: {
      target: 'esnext',
    },
  },
  plugins: [vue(), vueJsx(), vueDevTools(), DevTools(), PiniaColadaDevtools(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.join(import.meta.dirname, 'src'),
    },
  },
};
