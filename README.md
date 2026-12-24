# LaTomate 🍅

**The Pomodoro timer that never phones home.**

A small focus timer for Chrome, Firefox and Edge that lives in your toolbar, grows a GitHub-style heatmap of your focus, and keeps everything on your device. No account, no tracking, no network requests.

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Add_to_Chrome-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/latomate/cjfogkmednfbmgdgnpikdajnkmbpdegl?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)
[![Firefox Add-ons](https://img.shields.io/badge/Firefox_Add--ons-Add_to_Firefox-FF7139?logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/latomate/?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)
[![Microsoft Edge Add-ons](https://img.shields.io/badge/Edge_Add--ons-Add_to_Edge-0078D7?logo=microsoftedge&logoColor=white)](https://microsoftedge.microsoft.com/addons/detail/latomate-%E2%80%93-minuteur-pomod/lleflgifdegdblmdfieckomhhgckmpco?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)
![Version](https://img.shields.io/amo/v/latomate?label=version&color=red)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

**[Add to Chrome](https://chromewebstore.google.com/detail/latomate/cjfogkmednfbmgdgnpikdajnkmbpdegl?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)** · **[Firefox](https://addons.mozilla.org/firefox/addon/latomate/?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)** · **[Edge](https://microsoftedge.microsoft.com/addons/detail/latomate-%E2%80%93-minuteur-pomod/lleflgifdegdblmdfieckomhhgckmpco?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)** · [Website](https://vfoex.github.io/latomate/) · [FAQ](https://vfoex.github.io/latomate/faq/) · [Privacy policy](PRIVACY.md) · [Changelog](https://vfoex.github.io/latomate/changelog/)

<p align="center">
  <img src="docs/assets/popup.png" width="250" alt="The LaTomate popup: a 25-minute work session, ready to start.">
  &nbsp;
  <img src="docs/assets/stats.png" width="540" alt="The Statistics page: the current streak, a heatmap of the past year, and totals for today, this week and this month.">
</p>

## ✨ What you get

- ⏱️ **Four rhythms**: Classic 25/5, Intensive 45/15, Developer 52/17, or Custom with your own durations. A longer break comes after every fourth work session; in Custom you choose when.
- 🔥 **Streaks that make sense**: a day counts when you finish at least one work session. Breaks don't count, and today joins the streak as soon as you finish one.
- 📅 **A year at a glance**: a GitHub-style heatmap of the last 365 days.
- 🏷️ **Eight colour tags**: tag your sessions, then see where your hours actually went.
- 📊 **Detailed stats**: daily, weekly and monthly totals, charts, and your full session history, filtered by date range, session type or tag.
- 🔔 **Badge and notifications**: the toolbar shows the minutes left, and you'll know when a session or a break ends.
- 🌓 **Light, dark or automatic**, in **English or French**.

## 🔒 Private by design

This is the extension's complete permission list, straight from [`manifest.json`](manifest.json):

```json
"permissions": ["storage", "notifications", "alarms"]
```

`alarms` lets the extension end a session on time even when the browser puts its background script to sleep.

- No account, no sign-in, no analytics.
- No network requests: every icon, font and script ships inside the extension.
- No access to the websites you visit.
- Your history stays in your browser's local extension storage. Sessions older than 400 days are removed automatically.

Details are in the [privacy policy](PRIVACY.md).

## 🚀 Install

- **Chrome**: [Chrome Web Store](https://chromewebstore.google.com/detail/latomate/cjfogkmednfbmgdgnpikdajnkmbpdegl?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)
- **Firefox** (140 or later): [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/latomate/?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)
- **Microsoft Edge**: [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/latomate-%E2%80%93-minuteur-pomod/lleflgifdegdblmdfieckomhhgckmpco?utm_source=github&utm_medium=readme&utm_campaign=0.7.0)

Then click the 🍅 in your toolbar and press **Start**.

## 📖 How to use

1. **Pick a rhythm** in Settings → Timer.
2. **Create tags** (optional) in Settings → Tags, for projects, clients or courses.
3. **Start a session** from the popup and select the tags it belongs to.
4. **Take the break** when the notification tells you to.
5. **Open Statistics** from the popup menu to see your streak, heatmap, charts and history.

**Reset** stops the current session. When the timer is already stopped, press Reset twice within two seconds to also set the completed-session counter back to zero.

## 🗺️ Roadmap

Planned, roughly in this order. There are no dates; the [changelog](https://vfoex.github.io/latomate/changelog/) lists what has shipped.

- **A lighter, more accessible build.**
- **A keyboard shortcut** and a toolbar icon that shows your progress.
- **Backup and restore** of your data, plus a CSV export for timesheets.
- **New ways to see your progress**, including a weekly summary card you can share.
- **Intentions**: note what you plan to do before a session, and what you got done after it.
- Maybe later: built-in ambient sounds, generated offline.

Ideas are welcome in [Issues](https://github.com/vFoex/latomate/issues).

## 🛠️ For developers

Requirements: Node.js 18 or later.

```bash
git clone https://github.com/vFoex/latomate.git
cd latomate
npm install

npm run dev            # development build
npm run build:chrome   # production build in dist/
npm run build:firefox  # production build in dist-firefox/
npm run build:all      # both
npm test               # unit tests (Vitest)
npm run test:tz        # the same tests in three time zones
```

**Load it in Chrome:** open `chrome://extensions/`, turn on **Developer mode**, click **Load unpacked** and select `dist/`.

**Load it in Firefox (140 or later):** run `npm run build:firefox`, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select `dist-firefox/manifest.json`. Or run `cd dist-firefox && web-ext run`.

See [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md) for details.

### Project layout

| Path | What it holds |
|---|---|
| `src/popup/` | The toolbar popup |
| `src/background/` | The service worker: timer, badge, notifications |
| `src/stats/` | The Statistics page |
| `src/options/` | The Settings page |
| `src/components/`, `src/utils/`, `src/types/` | Shared UI, storage helpers, i18n and types |
| `docs/` | The website, served by GitHub Pages |

### Tech stack

TypeScript 5.5 · React 18 · Vite 5 · [@crxjs/vite-plugin](https://github.com/crxjs/chrome-extension-tools) · Chrome Manifest V3

## 🤝 Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/vFoex/latomate/issues) or through the [feedback form](https://forms.gle/zdiiA6m4pvs5zuxG9). For anything bigger than a small fix, please open an issue first so we can agree on the approach.

1. Fork the project.
2. Create a branch (`git checkout -b feature/my-change`).
3. Commit your changes.
4. Push the branch and open a pull request.

Please keep the privacy promise intact: no new permissions and no network requests without a discussion first.

## 📄 License

MIT. See [LICENSE](LICENSE).

## 🙏 Acknowledgments

- The Pomodoro Technique, developed by Francesco Cirillo. Pomodoro® and Pomodoro Technique® are registered trademarks of Francesco Cirillo; LaTomate is not affiliated with him.
- Everyone who has sent feedback, reported a bug or left a review.

## 📬 Contact

- GitHub: [@vFoex](https://github.com/vFoex)
- LinkedIn: [Valentin Foex](https://www.linkedin.com/in/valentin-foex)
