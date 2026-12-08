# Stage 2: converting Affectful to Effect UI, screen by screen

All of it lands on `spike/effect-ui-checkin`, with no per-screen PRs or deploys (Sav, 2026-12-06).
Every step is one commit. Each commit keeps the app building and its tests passing. Nothing is
pushed until Sav asks.

## Rules for every screen

- **Behaviour stays the same.** Each screen gets Story tests for its rules and Scene tests for what
  a person sees and does. Where the Svelte screen has tests, they're ported first and must pass.
- **Pure logic carries over untouched.** `flow.ts`, `stats.ts`, `days.ts`, `help-level.ts`,
  `areas/*`, `strings.ts` and their tests are framework-free TypeScript. They are moved, not
  rewritten.
- **Effect throughout.** All I/O goes through services as Layers, with typed errors and Schemas at
  boundaries (IndexedDB, the worker, `/api/read`, import files). No raw Promises in app code.
- **Privacy.** No check-in or feeling data leaves the device. Nothing infers feelings. Read with
  Jev keeps the guards it has now: it's off by default, the crisis check runs first, and nothing is
  kept.
- **The spike's own database** (`affectful-effect-ui-spike`) is used until the cutover step.

## Order

| # | Step | Svelte today (lines) | Notes |
|---|---|---|---|
| 1 | **Shell:** layout, nav, theme, install banner, every route, `Sheet` as a kit `Dialog` | layout 131, Sheet 74, InstallBanner | All routes prerendered. `/year` redirects to `/month`. |
| 2 | **Offline:** the service worker and manifest | worker 88 | The worker's code stays. A small Vite plugin replaces SvelteKit's `$app/manifest` (the file list and version). A test checks the list against the build. |
| 3 | **Today** (`/`) and `Entry` | 206 + log 585 | Today's list, the counts and the face in the margin. Also the install banner, which step 1 left out. The spike's check-in moves to `/checkin` as a stand-in until step 4. |
| 4 | **Check-in, complete** | 201 + checkin 856 | Area suggestions (lists and the on-device model in its worker), the why sheet, the area picker, edit mode, Read with Jev (Labs). The race, timeout and session handling in `done()` become Effect code. Done: each answer is a message tagged with its session, and the Jev wait is a Command that races it. Also brought forward from step 9: "Talk to someone ›", its help sheet and the follow-up screens, since the check-in shows them. The sheets are the kit `Dialog`. The heard moment's timing is CSS (`--lit-at`) where Svelte ran a frame clock. A second tap on Save while a save runs does nothing (Svelte could save twice). The spike's tsconfig has `exactOptionalPropertyTypes` off until the cutover, because the reused `flow.ts` wasn't written for it. |
| 5 | **Entry page** (`/entry`) | 160 | Done. Delete is a `DeleteCheckIn` Command that invalidates the check-in queries, then replaces the URL with its day. The confirm is the kit's `AlertDialog`, which behaves like Svelte's modal `<dialog>`: a press outside doesn't close it, Escape does, and focus starts on Keep. It's still named by its question through `aria-label`, because the kit's title part must be a heading. |
| 6 | **Weeks and Month** | 309 + 310 | Done. The week shown, the area filter, the comparison, the month in focus and what's open below it are held in each page's Model for the visit, as Svelte held them, not in the URL. The tables and calendars come from the Svelte `stats.ts` as it is. Reading today's date is now one shared `ReadToday` Command (`src/log/today.ts`) that each log page maps into its own message. Opening a month runs a `ScrollToTop` Command, which replaces Svelte's `scrollTo`. |
| 7 | **Feeling, Area, Pair, Words** | 57 + 96 + 120 + 304 | Done. The Svelte `PageHead`, `Strip`, `Counts` and `Phrases` became view functions in `src/log/overTime.ts`, like `Entry`. The strip's table view stays a native `<details>`. The feeling, area or pair comes from the URL, so stepping between them keeps each page's Model, as SvelteKit kept its component. Area's "see all" and Words' pick, table and "show all" are held for the visit. |
| 8 | **Settings** | 275 | Done. Export, import (Schema-decoded), clear, the Labs switches, the ask to keep data. The backup format is now an Effect Schema, ported rule by rule from the Svelte Zod schema. A parity test runs 16 files through both and requires the same answer. That test found a difference: `Schema.Record` quietly drops a key that fails its key Schema, where Zod refuses the file, so the dismissal keys are checked on the whole settings object. Export uses `HtmlFiles.download`. Import takes the chosen `File` through a message to an `ImportBackup` Command and merges, as before. Delete everything is the kit's `AlertDialog`, like the entry page's, and their confirm styles now share `src/ui/confirm.css`. As in Svelte, a failed save or import write shows nothing, and the switches keep showing their settings after Delete everything until the page is opened again. |
| 9 | **Help** | help 279 | Done, with nothing left to port. The Svelte app has no help route: its four help files (`HelpLines`, `HelpLink`, `HelpSheet`, `FollowUp`) are components, and step 4 ported all of them: `HelpSheet` became the shared `Sheet` with its `help` variant. They're covered by `help.scene.test.ts`. Step 8 put the help link on Settings, where Svelte has it too. |
| 10 | **Cutover** | | The app switches to the real `affectful` database. A migration test opens a fixture written by the current Svelte app's schema (version 1) and reads every check-in and setting back unchanged. Then the new app replaces the Svelte code inside `apps/affectful`. The worker (`/api/read`), eval and scripts are unchanged. |

The bench route (`/bench`, 196 lines, the model timing page) is ported last. **Done.** The measurement is `runBench` in `src/bench/bench.ts`, an Effect over a `BenchModel` service (the model, plus a clock and forgetting its cache), so tests time a fake model with a fake clock. The page holds the running flag and the result in its Model. It needs the model files (`pnpm model-files`) to time anything; without them it stops with "The model didn't load.", as the Svelte page does. `NotYet`, the stand-in page, is gone: every route is real.

## Decided (Sav, 2026-12-06)

1. **Cutover:** replace in place. The Effect UI code takes over `apps/affectful`, so the deploy, the
   worker, eval and scripts stay where they are.
2. **`/bench`:** port it, after every other screen.
