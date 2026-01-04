import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

export default defineConfig(({ mode }) => {
  const isFirefoxBuild = mode === 'firefox';
  
  // Base manifest for both browsers
  const baseManifest = { ...manifest };
  
  // Add Chrome-specific OAuth only for Chrome builds
  if (!isFirefoxBuild) {
    baseManifest.oauth2 = {
      client_id: process.env.VITE_OAUTH_CLIENT_ID || 'YOUR_OAUTH_CLIENT_ID_HERE.apps.googleusercontent.com',
      scopes: [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile'
      ]
    };
    baseManifest.permissions = [...(manifest.permissions || []), 'identity'];
    baseManifest.host_permissions = [
      'https://*.googleapis.com/*',
      'https://*.firebaseapp.com/*',
      'https://accounts.google.com/*'
    ];
  }

  return {
    plugins: [
      react(),
      crx({ manifest: baseManifest }),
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
