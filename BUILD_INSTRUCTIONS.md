# LaTomate: build instructions

How to build the Firefox and Chrome packages from this source code. The commands
run from the folder that contains `package.json` (the root of this repository,
or of the source package uploaded to addons.mozilla.org).

## Environment

The published packages were built with:

- Node.js 22.14.0
- npm 11.10.1
- macOS (Apple silicon). Any OS that runs Node.js 22 should produce the same output.

No other tools are needed: TypeScript, Vite and the other build tools are
installed by `npm ci` from `package-lock.json`, at the exact versions in the lockfile.

## Build the Firefox package

```bash
npm ci
npm run build:firefox
```

The extension is written to `dist-firefox/`. That folder, zipped, is the package
uploaded to addons.mozilla.org, minus `dist-firefox/.vite/`: Vite's build manifest,
which the extension never loads. One hash in it depends on the folder the build
runs in, so it is left out of the package. Every other file is the same, byte for
byte, wherever the build runs.

`npm run build:firefox` runs `tsc` (type check only) and then `vite build --mode firefox`.
Vite bundles and minifies the TypeScript and React source in `src/`. The code is
not obfuscated, and the bundle loads no remote code.

## Build the Chrome package

```bash
npm ci
npm run build:chrome
```

The extension is written to `dist/`.

## Differences between the two builds

Both builds have the same code and permissions (`storage`, `notifications`,
`alarms`), no host permissions, and make no network requests. Production builds set
a strict content security policy (`content_security_policy.extension_pages`, added in
`vite.config.ts`); `npm run dev` leaves it out because the dev server needs a websocket.

The Firefox build differs only in its manifest:

- **Background**: `background.scripts` (with `"type": "module"`) instead of
  `background.service_worker`.
- **`browser_specific_settings.gecko`**: the add-on ID, `strict_min_version` 140.0
  and `data_collection_permissions` (`required: ["none"]`: LaTomate collects and
  transmits no data). Chrome doesn't know this key, so it is removed from the Chrome build.
- **Output folder**: `dist-firefox/` instead of `dist/`.

## Check the build

```bash
cat dist-firefox/manifest.json
```

You should see `"manifest_version": 3`, the `gecko` block described above, a
`background` with `scripts`, the three permissions, and a `content_security_policy`
whose `extension_pages` starts with `default-src 'none'`. There is no
`host_permissions`, `oauth2` or `identity` field.

## Tests

```bash
npm test          # unit tests (Vitest)
npm run test:tz   # the same tests in three time zones
```

## Load it in Firefox (140 or later)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select `dist-firefox/manifest.json`.

A quick check: in Settings, choose the Custom rhythm with 1-minute sessions, start a
session, close the popup and wait. A notification appears when the minute is up, and
the session is listed on the Statistics page.

## Support

Questions and bug reports: https://github.com/vFoex/latomate/issues
