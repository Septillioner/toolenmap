import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_DEV_ORIGIN = 'http://localhost:5001';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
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

