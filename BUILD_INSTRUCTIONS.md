# LaTomate - Build Instructions for Firefox

This document explains how to build the Firefox version of LaTomate from source.

## Prerequisites

- Node.js 18+ and npm
- Git (optional, to clone the repository)

## Installation

1. Navigate to the extension directory:
```bash
cd pomodoro_extension_app
```

2. Install dependencies:
```bash
npm install
```

## Build for Firefox

Run the Firefox build command:
```bash
npm run build:firefox
```

This will:
1. Compile TypeScript files
2. Bundle the application using Vite in Firefox mode
3. Generate the extension in the `dist-firefox/` directory

## Output

The built extension will be available in:
```
pomodoro_extension_app/dist-firefox/
```

## Load in Firefox

### Option 1: Temporary Add-on
1. Open Firefox
2. Navigate to `about:debugging#/runtime/this-firefox`
3. Click "Load Temporary Add-on"
4. Select `dist-firefox/manifest.json`

### Option 2: Using web-ext
```bash
npm install -g web-ext
cd dist-firefox
web-ext run
```

## Differences from Chrome Build

The Firefox build (`npm run build:firefox`) differs from Chrome (`npm run build:chrome`) in:
- **No OAuth2**: Chrome Identity API not supported on Firefox
- **No `identity` permission**: Removed from manifest
- **No `host_permissions`**: No Google API calls needed
- **Output directory**: `dist-firefox/` instead of `dist/`

Authentication features are automatically disabled in the Firefox build.

## Verify Build

Check that the manifest was generated correctly:
```bash
cat dist-firefox/manifest.json
```

You should see:
- `"manifest_version": 3`
- `"browser_specific_settings"` with `"gecko"` ID
- Permissions: `["storage", "notifications"]` (no "identity")
- No `oauth2` or `host_permissions` fields

## Clean Build

To remove build artifacts:
```bash
rm -rf dist-firefox/
```

Then rebuild:
```bash
npm run build:firefox
```

## Support

For issues or questions:
- GitHub: https://github.com/YOUR_USERNAME/latomate
- Email: your.email@example.com
