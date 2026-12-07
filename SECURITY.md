# Security

`affect-kit` and `@affect-kit/react` run inside other people's apps, on pages where people say how
they feel. This page says how to report a problem, and what this repo does so that what you
install from npm is what's in the source here.

## Report a problem

Please report it privately, not in a public issue:
[Report a vulnerability](https://github.com/savdevarney/affect-kit/security/advisories/new)
(the repo's Security tab). Say what you found, how to make it happen, and what it lets someone do.
Reports about the newest release are the ones that get fixed.

## How a release is kept safe

A release is built and published by GitHub Actions, never from a laptop. The workflows in
[.github/workflows](.github/workflows) run other people's code (actions, npm packages), so each
rule below closes one way for that code to reach something worth stealing. They are checked on
every change by [scripts/workflows.test.ts](scripts/workflows.test.ts), so they stay true.

- **npm has no token to steal.** Publishing uses npm's
  [trusted publishing](https://docs.npmjs.com/trusted-publishers): npm takes a publish only from
  this repo's `release.yml`, `preview.yml` and `canary.yml`. Each version carries a signed
  statement of the commit and workflow that built it (its
  [provenance](https://docs.npmjs.com/generating-provenance-statements)), which npm shows on the
  package's page.
- **Every action is pinned to an exact commit,** never a tag or branch that someone could move.
  Dependabot offers updates once a week, and waits a week after a release before offering it.
- **Packages come from the lockfile, and their install scripts never run.** Every install is
  `pnpm install --frozen-lockfile --ignore-scripts`. The jobs that ship something start from the
  lockfile alone, with no cache from an earlier run.
- **What can publish builds nothing.** Building runs the most code (Vite, Astro, TypeScript and
  what they pull in), so it happens in jobs that can read the repo and nothing else. The jobs that
  can publish to npm or hold the Cloudflare token take the built files and run only the tool that
  ships them.
- **Each job has only the rights it needs.** Every workflow starts from none. Only four jobs can
  publish to npm or change a dist-tag, and only three hold a Cloudflare token: the site's two,
  and the one that deploys Affectful, the reference app.
- **A preview can't put out a real version.** The snapshot a pull request publishes can only be
  `0.0.0-pr-<N>-<timestamp>` under the `pr-<N>` tag, and a canary only `x.y.z-next.N` under `next`.
  Neither can reach `latest`.
- **A pull request from a fork gets a read-only token and no secrets.** It runs CI and nothing
  else: no preview, no snapshot.
- **Nothing from a pull request is pasted into a script.** Branch names, titles and other values
  reach a step through `env`, where they are data.

### What this doesn't cover

- Anyone who can push a branch to this repo can change a workflow on that branch, and npm trusts
  the workflow by its file name. Write access to the repo is the thing to protect.
- The job that opens the "Version packages" pull request runs the repo's own version script with a
  token that can push a branch. It can't publish, and `main` only changes through a pull request.
- The job that publishes a release runs `changeset publish` from the lockfile, because Changesets
  decides what to publish, tags it and writes the GitHub release.

## Checking what you installed

`npm audit signatures` checks the registry signature and the provenance of every package in your
project that has one. For one version, npm's page for it links the commit and the workflow run
that built it:

```sh
npm view affect-kit dist.attestations
```
