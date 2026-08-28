import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_DEV_ORIGIN = 'http://localhost:5001';
const frontendDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(frontendDir, '..');
const sharedDir = path.join(repoRoot, 'shared');

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "manifest-src 'self'",
  "connect-src 'self'",
  "media-src 'self' blob: mediastream:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

const productionCspPlugin = (): Plugin => ({
  name: 'toolenmap-production-csp',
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
      // Cloudflare quick tunnels use a new *.trycloudflare.com host each run.
      allowedHosts: ['.trycloudflare.com'],
      fs: {
        allow: [frontendDir, sharedDir],
      },
      proxy: {
        '/api': {
          target: BACKEND_DEV_ORIGIN,
          changeOrigin: true,
        },
      },
      panel: {
        target: 'http://localhost:5174',
        changeOrigin: false,
      }
    },
    preview: {
      proxy: {
        '/api': {
          target: BACKEND_DEV_ORIGIN,
          changeOrigin: true,
        },
      },
    },
  };
});
