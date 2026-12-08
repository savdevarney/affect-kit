# affectful-effect-ui (spike)

Affectful's check-in flow in [Effect UI](https://ui.effect.website) (`effect/ui`, in `effect` 4.2.1).
It covers rate, write, save, today's list and the safety screens after a save, and it runs beside
the Svelte app in `apps/affectful`, which this spike leaves untouched.

- **Data:** it keeps its own IndexedDB database, `affectful-effect-ui-spike`, and never opens the
  app's `affectful` database. A test checks this.
- **Reused as they are:** the Svelte app's storage, days, help-level and strings modules, by
  relative import.
- **Experimental:** every `effect/ui` module is marked `@stability experimental`.

```bash
pnpm --filter affectful-effect-ui dev
pnpm --filter affectful-effect-ui test       # Story, Scene and Command tests
```

## Svelte and Effect UI, side by side

| | Svelte (`apps/affectful`) | Effect UI (this app) |
|---|---|---|
| State | `$state` runes in each component; the check-in page runs `checkinReducer` | One Model Schema; `update` has one pure handler per message |
| Screens | A `phase` string plus flags (`raterOpen`, `saveFailed`, `followUp`…) | A tagged union, `Screen`: each screen carries only its own fields |
| Side effects | `async` functions, `.then`, `$effect`, called from event handlers | Commands, returned from `update` as data and run by the runtime |
| I/O | `getStore()` from Svelte context, which returns Promises | The `CheckIns` service as a Layer, with typed errors (`CheckInSaveError`) |
| The saved list | `loadCheckIns()`, a module-level `$state` refreshed by hand | The `ListCheckIns` query; `SaveCheckIn` invalidates it |
| Web components | `<affect-kit-rater onchange={…}>` in markup | `Rater(h).colorMode('words').on('change', …)`, with typed properties and events |
| Tests | `flow.test.ts` covers the reducer; nothing covers the page's async code | `Story` steps through `update` and resolves Commands by hand; `Scene` clicks through the real view |

Saving, in each:

```svelte
<!-- Svelte: routes/checkin/+page.svelte -->
async function save() {
  const { checkIn } = toCheckIn($state.snapshot(checkin), { id: crypto.randomUUID(), now: Date.now(), … });
  try { await store.put(checkIn); } catch { saveFailed = true; return; }
  followUp = noteFollowUp(checkIn.note) …
}
```

```ts
// Effect UI: update returns what should happen, and SaveCheckIn does it.
ClickedSave: ($) => {
  const screen = $.model.screen;
  if (!Screen.guards.Write(screen) || screen.saving || !canSave(screen.rating, screen.note)) return $.model;
  return $.evolve({ screen: Screen.Write({ ...screen, saving: true, saveFailed: false }) })
    .run(SaveCheckIn.make({ rating: screen.rating, note: noteToKeep(screen.note), startedAt: $.model.startedAt }));
},
SucceededSaveCheckIn: ($, { checkIn }) => { … noteFollowUp(checkIn.note) … },
FailedSaveCheckIn: ($) => …saveFailed: true…,
```

The save is now testable without a database. A Story test sends `ClickedSave`, checks that
`SaveCheckIn` was issued with the note exactly as typed, then answers it with
`FailedSaveCheckIn`:

```ts
s.send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn).resolve(SaveCheckIn, CheckInMessage.FailedSaveCheckIn());
```

## Prerendering

`vite build` prerenders `/` to static HTML with `HtmlServerVite`, which ships inside `effect`. The
page shows today's heading and the check-in button before any JavaScript runs, as the SvelteKit
build does. Everything on the device (the day, the colour scheme, the check-ins) arrives after
hydration, in the browser; the server never sees it. `App.ssr.test.ts` renders on the server and
hydrates in a fresh document, and fails if anything is drawn again instead of adopted.

## Files

- `App.ts` and `routes.ts`: the root (route, light or dark, the `/year` redirect) and the route table, with the Svelte app's paths and search params.
- `shell/`: the frame around every page (header, tabs, floating check-in). Each view file imports its own CSS, scoped by a class prefix.
- `pages/`: one folder per page as it's ported (PLAN.md). `NotYet` stands in for the rest.
- `entry.ts`: the browser entry, which hydrates the prerendered page.
- `entry.server.ts`: the build-time entry, which lists the paths to prerender.
- `model.ts`: the props, Model, messages and `Screen` union, all as Schemas.
- `CheckIn.ts`: the component, with `init`, `update` and `view`, and its Layers.
- `view.ts`: plain view functions of `h`.
- `commands.ts`: `ReadDevice` (the day and colour scheme), `GetStartTime` (reads the clock) and `SaveCheckIn`.
- `CheckIns.ts`: the store service, with IndexedDB and in-memory Layers.
- `ListCheckIns.ts`: the query for saved check-ins.
- `elements.ts`: typed bindings for `<affect-kit-rater>` and `<affect-kit-face>`.
