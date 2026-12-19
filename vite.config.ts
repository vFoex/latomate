import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx, type ManifestV3Export } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

export default defineConfig(({ mode }) => {
  const isFirefoxBuild = mode === 'firefox';

  // The source manifest is shared by both browsers. Only the background entry and
  // the Firefox-only settings differ:
  // - Firefox MV3 does not support `background.service_worker`; it needs
  //   `background.scripts` (crxjs adds `"type": "module"`, which needs Firefox 112+).
  // - Chrome does not know `browser_specific_settings` and warns about it.
  const { browser_specific_settings, background, ...shared } = manifest;

  const browserManifest = (
    isFirefoxBuild
      ? { ...shared, browser_specific_settings, background: { scripts: [background.service_worker] } }
      : { ...shared, background }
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
