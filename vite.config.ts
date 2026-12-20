import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx, type ManifestV3Export } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

// Extension pages load nothing from the network: no fonts, no scripts, no requests.
// `style-src 'unsafe-inline'` is for React's `style={}` attributes; it does not
// allow inline scripts. Only in builds: the dev server needs a websocket and inline
// scripts for hot reload.
const PRODUCTION_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

export default defineConfig(({ mode, command }) => {
  const isFirefoxBuild = mode === 'firefox';
  const csp = command === 'build' ? { content_security_policy: { extension_pages: PRODUCTION_CSP } } : {};

  // The source manifest is shared by both browsers. Only the background entry and
  // the Firefox-only settings differ:
  // - Firefox MV3 does not support `background.service_worker`; it needs
  //   `background.scripts` (crxjs adds `"type": "module"`, which needs Firefox 112+).
  //   The manifest asks for Firefox 140+, the first version that reads
  //   `data_collection_permissions` (required by addons.mozilla.org for new add-ons).
  // - Chrome does not know `browser_specific_settings` and warns about it.
  const { browser_specific_settings, background, ...shared } = manifest;

  const browserManifest = (
    isFirefoxBuild
      ? { ...shared, ...csp, browser_specific_settings, background: { scripts: [background.service_worker] } }
      : { ...shared, ...csp, background }
  ) as ManifestV3Export;

  return {
    plugins: [
      react(),
      crx({ manifest: browserManifest, browser: isFirefoxBuild ? 'firefox' : 'chrome' }),
    ],
    build: {
      rollupOptions: {
        input: {
          popup: 'index.html',
          stats: 'stats.html',
        },
      },
      outDir: isFirefoxBuild ? 'dist-firefox' : 'dist',
    },
  };
});
