# Sand Sort

[Open Sand Sort](https://peterkuo.github.io/sand-sort/) · [Browse more apps](https://peterkuo.github.io/webApps/)

A calm, ad-free Morandi frosted glass mineral layer sorting puzzle for iPhone, iPad, Android phones and tablets, and desktop browsers.

- **Strictly 6–8 tubes** (4, 5, or 6 mineral colors + 2 empty tubes) so every round stays meditative and solvable without tedious late-game trial-and-error.
- **Two-tap single-handed play**: tap a tube to lift it, tap another tube to pour matching top layers. Completed tubes seal with a quiet wooden stopper.
- **Unlimited undo & reversible reset**: step back as far as needed; even Reset can be undone immediately.
- **Built-in hint & dead-end notice**: highlights a constructive move via an in-browser solver, or gently suggests Undo if a board hits a dead end.
- **Daily seeded levels & shareable links**: share `#daily=YYYY-MM-DD&tubes=7` or `#seed=XXXXXX&tubes=7` directly from the header or completion strip. Zero personal data is included in shared URLs.
- **Zero ads, zero popups, zero external CDNs**: optional gentle pour sound (off by default) and optional color-blind etched symbols live inside Help (`?`).

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/sand-sort/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input, puzzle seeds, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. If a puzzle is in progress, the update waits until you reopen the app. Both modes work offline from their last complete cache.

With the page focused, use Ctrl+S, ⌘S, or **? → Download offline HTML** to save a standalone `sand-sort.html` that stays on that fixed release even when online.

- **iPhone / iPad**: Open in Safari → Share → Add to Home Screen → Add.
- **Android**: Open in Chrome → `⋮` menu → Install or Add to Home screen.

## Languages & Privacy

Supports 18 languages (`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar`, `hi`, `bn`, `id`, `vi`, `th`) with Automatic detection (falls back to English when the primary language is unsupported). Only local game progress, preferences, and language choice are saved in `localStorage`. Nothing is uploaded.

## Version history

Open **? → Version history** while online to open or download earlier releases in isolated storage.

## Limitations

- This is a `v001 · Beta` release. Multi-device real-hardware grip and Safari standalone update tests are pending final polish before removing the Beta badge.
- Sound synthesis uses Web Audio API and stays off by default so transit play stays quiet.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node tools/preview.mjs
```

After release authorization on a clean `main` branch, run `node tools/publish.mjs` (or from `webapp-kit`, `node tools/publish-app.mjs sand-sort --publish --queue`).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
