import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_DEV_ORIGIN = 'http://localhost:5001';
const frontendDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(frontendDir, '..');
const sharedDir = path.join(repoRoot, 'shared');
const SELF_ORIGIN = "'self'";

const resolveConnectSrcOrigins = (apiBaseUrl: string | undefined): string[] => {
  const origins = [SELF_ORIGIN];
  if (!apiBaseUrl || apiBaseUrl.startsWith('/')) {
    return origins;
  }
  try {
    const apiOrigin = new URL(apiBaseUrl).origin;
    if (apiOrigin && !origins.includes(apiOrigin)) {
      origins.push(apiOrigin);
    }
  } catch {
    // Invalid absolute URL — leave connect-src as same-origin only.
  }
  return origins;
};

const buildProductionCsp = (apiBaseUrl: string | undefined): string => {
  const connectSrc = resolveConnectSrcOrigins(apiBaseUrl).join(' ');
  return [
    `default-src ${SELF_ORIGIN}`,
    `script-src ${SELF_ORIGIN}`,
    `worker-src ${SELF_ORIGIN} blob:`,
    `style-src ${SELF_ORIGIN} 'unsafe-inline'`,
    `img-src ${SELF_ORIGIN} blob: data:`,
    `manifest-src ${SELF_ORIGIN}`,
    `connect-src ${connectSrc}`,
    `media-src ${SELF_ORIGIN} blob: mediastream:`,
    `font-src ${SELF_ORIGIN}`,
    `object-src 'none'`,
    `base-uri ${SELF_ORIGIN}`,
    `frame-ancestors 'none'`,
  ].join('; ');
};

const productionCspPlugin = (apiBaseUrl: string | undefined): Plugin => ({
  name: 'toolenmap-production-csp',
  transformIndexHtml(html: string) {
    return {
      html,
      tags: [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: buildProductionCsp(apiBaseUrl),
          },
          injectTo: 'head' as const,
        },
      ],
    };
  },
});

export default defineConfig(({ command, mode }) => {
  const isProductionBuild = command === 'build' && (mode === 'production' || mode === 'native');
  const env = loadEnv(mode, frontendDir, 'VITE_');

  return {
    plugins: [
      react(),
      ...(isProductionBuild ? [productionCspPlugin(env.VITE_API_BASE_URL)] : []),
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
