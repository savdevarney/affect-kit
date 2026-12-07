# affect-kit

Open-source web components for **dimensional emotion rating**. Built with Lit, grounded in affective science.

- **npm package:** [`affect-kit`](https://www.npmjs.com/package/affect-kit)
- **Site + docs:** [affectkit.com](https://affectkit.com)
- **See it in a real app:** [Affectful](https://app.affectful.com), a feelings notebook built on affect-kit, in [`apps/affectful`](apps/affectful)
- **License:** MIT

## What's in the box

| Element | Role |
|---|---|
| `<affect-kit-rater>`   | Interactive V/A pad with emotion-label refinement |
| `<affect-kit-result>`  | Display panel for a captured rating |
| `<affect-kit-compare>` | Two snapshots side-by-side, or two arrays averaged |
| `<affect-kit-face>`    | Reusable face glyph driven by `v` and `a` |
| `<affect-kit-pad>`     | The face pad alone, for apps that build their own word list |

## How it works

Words are the measurement. The face sorts them.

Emotion science's most validated instrument is the labeled word. The NRC VAD Lexicon scores 20,000 of them on valence, arousal, and dominance. The hard part has never been the list; it's finding the right word in the moment.

affect-kit makes label selection a standardized act. A pre-verbal **gesture** orients you in V/A space and re-sorts the lexicon so the closest words rise first. You **refine** by tapping the ones that fit. A single **commit** writes a structured `Rating`.

The face glyph is intentionally minimal: no skin tone, no hair, no body. It carries the rating without encoding race, gender, or age. Read the [research foundations on affectkit.com](https://affectkit.com/research) for the full theoretical background.

## Built with it: Affectful

[Affectful](https://app.affectful.com) is a feelings notebook and the reference app for affect-kit. It lives in this repo so you can see the kit in a complete app: the rater in a daily check-in, the face across a day, a week and a month, and ratings kept on the phone in IndexedDB with no accounts or analytics. Start with [its README](apps/affectful/README.md).

Affectful installs affect-kit from npm like any other app, so it only picks up a library change once that change is published.

## Repository layout

```
.
├── packages/
│   ├── affect-kit/                # the published npm package
│   ├── react/                     # @affect-kit/react — typed React wrappers
│   ├── tsconfig/                  # shared TS configs
│   └── eslint-config/             # shared lint config
├── apps/
│   ├── site/                      # affectkit.com (Astro on Cloudflare Pages)
│   ├── affectful/                 # Affectful, the reference app (app.affectful.com)
│   ├── affectful-web/             # affectful.com
│   ├── playground/                # local dev host (Vite) — full settings explorer
│   └── harness/                   # framework integration test harnesses
└── docs/
    └── longitudinal-future.md     # design rationale for retired widgets
```

## Local development

```bash
# Node 22+, pnpm 10+
pnpm install
pnpm --filter affect-kit build           # build the package
pnpm --filter @affect-kit/site dev       # run the marketing site
pnpm --filter affect-kit test            # vitest unit + integration
pnpm --filter affect-kit test:visual     # playwright visual regression
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for monorepo conventions and [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR.
