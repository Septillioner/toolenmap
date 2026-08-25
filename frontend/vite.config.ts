import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_DEV_ORIGIN = 'http://localhost:5001';
const frontendDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(frontendDir, '..');
const sharedDir = path.join(repoRoot, 'shared');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': sharedDir,
    },
  },
  server: {
    fs: {
      allow: [frontendDir, sharedDir],
    },
    proxy: {
      '/api': {
        target: BACKEND_DEV_ORIGIN,
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: BACKEND_DEV_ORIGIN,
        changeOrigin: true,
      },
    },
  },
});
