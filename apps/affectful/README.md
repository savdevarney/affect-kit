# Affectful

A feelings notebook, and the reference app for [affect-kit](../../packages/affect-kit). Move a face until it looks how you feel, choose the words, and add a note about what's going on. Look back at a day, a week or a month, in your own words.

- **On the phone.** A PWA. Check-ins live in IndexedDB on the device, with JSON export and import. No accounts, no database, no analytics.
- **The note is read on the phone.** After Done, phrase lists and a small model (downloaded once) suggest what the note mentions, like sleep or the weather, and you keep what fits. An area is suggested only once it's right 19 times in 20 on held-out notes ([eval/](eval/README.md)). Areas can always be added by hand.
- **Read with Jev (Labs, off by default).** Sends the note once to a model on Cloudflare Workers AI, through the app's one API (`worker/index.ts`): an Origin check, a per-visitor rate limit, Cloudflare Turnstile and a daily cap guard it. Affectful doesn't log or keep the note.
- **Help is always one tap away.** "Talk to someone ›" is on every screen where you write. A check on the phone (`src/lib/safety/`) can make it prominent or show help after saving, and a note it raises is never sent to Jev. Affectful is not a medical service, and nothing claims it detects a crisis.

Live at [app.affectful.com](https://app.affectful.com). The site is [affectful.com](https://affectful.com), in [`apps/affectful-web`](../affectful-web).

## Develop

From the repo root:

```bash
pnpm install
pnpm --filter affectful dev
```

Affectful uses affect-kit from npm, so a change to the library shows up here once it's published.

| Script | What it does |
|---|---|
| `pnpm --filter affectful check` | svelte-check, and the service worker's and Worker's types |
| `pnpm --filter affectful test` | Unit tests: the check-in, the readers, the crisis set, storage, export and import |
| `pnpm --filter affectful eval` | Grades the readers on the eval's notes ([eval/](eval/README.md)); the model and Jev runs skip without a trained model or a Workers AI token |
| `pnpm --filter affectful model-files` | Puts a trained note model into `static/model/` (git-ignored) |
| `pnpm --filter affectful build` | The app, in `build/` |
| `pnpm --filter affectful demo` | Writes `static/demo/affectful-demo.json`, six weeks of made-up check-ins to import |

## How it's built

- SvelteKit 3 with `adapter-static`: every page is prerendered as an empty shell, and the app reads entries from IndexedDB in the browser.
- The check-in is one reducer (`src/lib/checkin/flow.ts`): an event in, a new state out.
- The service worker caches every built file, so the app works offline. The note model is fetched separately, after the first saved check-in.
- `wrangler.jsonc` serves `build/` from Cloudflare Workers static assets at app.affectful.com, with `/api/read` the only path that runs code. `.github/workflows/affectful.yml` deploys on every push to main that touches it, with the model from the `model-<version>` release when there is one.
- `docs/design/boards/` holds the design boards it was built from.
