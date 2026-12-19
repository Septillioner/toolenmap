import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_DEV_ORIGIN = 'http://127.0.0.1:5001';
const PANEL_DEV_PORT = 5174;
const panelDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(panelDir, '..');
const sharedDir = path.join(repoRoot, 'shared');

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

const productionCspPlugin = (): Plugin => ({
  name: 'toolenmap-panel-production-csp',
  transformIndexHtml(html: string) {
    return {
      html,
      tags: [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: PRODUCTION_CSP,
          },
          injectTo: 'head' as const,
        },
      ],
    };
  },
});

export default defineConfig(({ command, mode }) => {
  const isProductionBuild = command === 'build' && mode === 'production';

  return {
    base: '/panel/',
    plugins: [
      react(),
      ...(isProductionBuild ? [productionCspPlugin()] : []),
    ],
    resolve: {
      alias: {
        '@shared': sharedDir,
      },
    },
    esbuild: isProductionBuild
      ? { drop: ['console', 'debugger'] }
      : undefined,
    build: {
      sourcemap: false,
    },
    server: {
      host: '0.0.0.0',
      port: PANEL_DEV_PORT,
      fs: {
        allow: [panelDir, sharedDir],
      },
      proxy: {
        '/api': {
          target: BACKEND_DEV_ORIGIN,
          changeOrigin: true,
        },
      },
    },
    preview: {
      port: PANEL_DEV_PORT,
      proxy: {
        '/api': {
          target: BACKEND_DEV_ORIGIN,
          changeOrigin: true,
        },
      },
    },
  };
});
