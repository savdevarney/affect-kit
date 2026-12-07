# Contributing to affect-kit

Thanks for your interest. The package is pre-1.0; expect refinement of internals before 1.0 ships.

## Setup

```bash
git clone git@github.com:savdevarney/affect-kit.git
cd affect-kit
pnpm install
```

Requires Node 22+ and pnpm 10+.

## Workflow

1. Branch off `main` (use a short descriptive name).
2. Make your change. Commit subjects are short, lowercase, and scope-prefixed: `rater: ...`, `docs: ...`, `compare: fix ...`. No `Co-Authored-By:` lines.
3. If your change affects what `affect-kit` publishes, run `pnpm changeset` and pick the appropriate bump.
4. **Keep the docs current** (see [Docs](#docs)). If you change an element's attributes, properties, methods, events or CSS custom properties, or the comments on them, run `pnpm docs:generate` and commit what it writes. If you change how something is used, update its page in `apps/site/src/content/docs/docs/`.
5. Run the local checks:
   ```bash
   pnpm --filter affect-kit typecheck
   pnpm --filter affect-kit build
   pnpm --filter affect-kit test
   pnpm docs:check                                  # the generated reference is current
   pnpm turbo run build --filter=@affect-kit/site   # the docs build, and every link on the site resolves
   pnpm test:workflows                              # only if you changed a workflow: the rules in SECURITY.md hold
   ```
6. Open a PR against `main`. CI runs the same checks plus `publint` and `attw`.

## Docs

The docs at [affectkit.com/docs](https://affectkit.com/docs) live in `apps/site` and are built with Starlight. [apps/site/README.md](apps/site/README.md) says how they're organized and how to work on them. In short:

- **Four kinds of page** ([Diátaxis](https://diataxis.fr)): tutorials to learn, how-to guides to get a job done, reference to look something up, explanation to understand. A page does one of these, never two.
- **The reference is written from the code.** Each element's page comes from its source and comments (`pnpm docs:generate`), and the TypeScript API from TypeDoc on every build. Never edit those pages by hand: change the comment in the code instead. Events and CSS custom properties are documented with `@fires` and `@cssprop` tags on the element's class comment.
- **CI checks it:** it fails if the generated reference is stale, if the docs don't build, or if any link on the site points nowhere.

### How the docs are written

- **Plain words:** short sentences, active voice, and no jargon a reader would have to look up. Say what something does for the person using it.
- **Comments in the code are docs too.** The reference shows them as they are, so write them for someone using the element, not only for someone changing it.

## Scope

This project deliberately ships a **fixed** vocabulary and visual model. We do not accept PRs that:

- Add user-overridable vocabulary
- Add discrete emotion-category props
- Change the V/A → face mapping in ways that break the FACS-grounded design
- Add CSS frameworks (Tailwind etc.)

We do welcome PRs for:

- Bug fixes (especially cross-browser / SSR / accessibility)
- Additional language vocabularies sourced from validated multilingual lexicons (NRC has ~100 languages)
- Performance improvements
- Documentation
- Framework integration improvements
- New harnesses for additional frameworks/runtimes

## Affective-science changes

If your change affects vocabulary V/A/D values, the face glyph anatomy, color quadrant mapping, or any other element grounded in the [research foundations](https://affectkit.com/research), include the citation supporting your change in the PR description. We're not gatekeeping casually-justified changes to peer-reviewed mappings.

## Security

Found a vulnerability? Please report it privately: see [SECURITY.md](SECURITY.md), which also says how a release is kept safe. If you change a workflow, name each action by its commit (with `# v1.2.3` after it) and give each job only the rights it needs; `pnpm test:workflows` checks.

## Code of conduct

Be kind. We follow the [Contributor Covenant](https://www.contributor-covenant.org/) v2.1.
