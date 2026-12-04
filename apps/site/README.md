# @affect-kit/site

affectkit.com: the home page, the research page and the docs. Deploys to **[affectkit.com](https://affectkit.com)** via Cloudflare Pages.

**Pages:**
- `/`: the home page, with a live `<affect-kit-rater>` and the other elements (`src/pages/index.astro`)
- `/research`: the affective-science foundations, the canonical source for the science behind the package (`src/pages/research.astro`)
- `/docs/`: the docs, built with [Starlight](https://starlight.astro.build) (`src/content/docs/docs/`)

**Stack:** Astro 6, Starlight for the docs, and the local `affect-kit` workspace package. No CSS framework.

## Local development

```bash
# from the repo root
pnpm --filter @affect-kit/site dev    # http://localhost:4321, the docs at /docs/
pnpm --filter @affect-kit/site build  # static output in dist/, then checks every link
```

## The docs

### The shape: Diátaxis

The docs follow [Diátaxis](https://diataxis.fr): four kinds of page for four needs. Put a new page in the folder that matches what its reader wants:

| Folder (in `src/content/docs/docs/`) | The reader wants to | A page here |
|---|---|---|
| `tutorials/` | **learn**, by doing | follows one path to something that works, with no choices, and explains only what that step needs |
| `how-to/` | **get a job done** | a recipe for someone who already knows what they're after: goal, steps, how to check |
| `reference/` | **look something up** | facts, in the same order every time, with no teaching or opinion |
| `explanation/` | **understand** | why it is as it is: ideas, history, trade-offs |

The extra `docs/` folder puts the pages under `/docs/`, beside the site's own pages.

### What is generated

Reference that comes from the code is written by a script, so it can't drift:

| Page | Made from | By |
|---|---|---|
| `reference/elements/*.mdx`, one per element | each element's source in `packages/affect-kit/src/components/`, read as a [Custom Elements Manifest](https://custom-elements-manifest.open-wc.org): its properties and their comments, its methods, and the `@fires` and `@cssprop` tags on its class comment | `scripts/generate.ts` (committed) |
| `reference/api/` | the TypeScript exported by `packages/affect-kit/src/index.ts` (which includes `affect-kit/core`), except the element classes | `starlight-typedoc`, on every build (git-ignored) |
| `reference/api-extras/` | the TypeScript exported by `packages/affect-kit/src/apple-health.ts` and `text.ts`, the two entries `index.ts` doesn't re-export (`affect-kit/core` is, so `reference/api/` covers it) | `starlight-typedoc`, on every build (git-ignored) |
| `reference/react-api/` | the TypeScript exported by `packages/react/src/index.ts` | `starlight-typedoc`, on every build (git-ignored) |

`pnpm docs:generate` (from the repo root) rewrites the committed pages, and `pnpm docs:check` fails if they're stale; CI runs it. Never edit them by hand: change the comments in the element's source and regenerate.

An element page gets a live demo when `src/components/demos/` has one for it (`DEMOS` in `scripts/reference.ts` names them).

### Working on it

- **Links** inside a page start with `/docs/`, or `/` for the site's other pages. `pnpm build` fails on a link to a page, file or heading that isn't there, on any page of the site (`scripts/check-links.ts`).
- **Style** is `src/styles/docs.css`: Starlight in the site's own look, light only, with the tokens from `src/styles/global.css`.
- **Tests** for the docs' scripts: `pnpm --filter @affect-kit/site test`.
