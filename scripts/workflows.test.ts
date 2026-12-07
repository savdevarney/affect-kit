/**
 * The workflows stay hard to turn against the people who install affect-kit. A workflow runs other
 * people's code (actions, npm packages) beside something worth stealing: the right to publish to
 * npm, the Cloudflare token, a token that can push to this repo. Each rule here closes one way for
 * that code to reach it. SECURITY.md says why; this file keeps it true.
 *
 * Run it with `pnpm test:workflows`. CI runs it on every change (ci.yml, the `workflows` job).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

const ROOT = join(import.meta.dirname, '..')
const DIR = join(ROOT, '.github/workflows')

type Rights = Record<string, string>
interface Step { name?: string; uses?: string; run?: string; with?: Record<string, unknown>; env?: Record<string, unknown> }
interface Job { uses?: string; secrets?: unknown; permissions?: Rights; env?: Record<string, unknown>; steps?: Step[] }
interface Workflow { on: Record<string, unknown> | string | string[]; permissions?: Rights; env?: Record<string, unknown>; jobs: Record<string, Job> }

const FILES = readdirSync(DIR).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml')).sort()
const text = (file: string): string => readFileSync(join(DIR, file), 'utf8')
const workflows: [string, Workflow][] = FILES.map((f) => [f, parse(text(f)) as Workflow])
const workflow = (file: string): Workflow => workflows.find(([f]) => f === file)![1]

/** Every job, named "<file> <job id>". */
const jobs: [string, Job][] = workflows.flatMap(([f, w]) => Object.entries(w.jobs).map(([id, job]): [string, Job] => [`${f} ${id}`, job]))
/** Every step, named "<file> <job id> step <n>". */
const steps: [string, Step][] = jobs.flatMap(([where, job]) => (job.steps ?? []).map((s, i): [string, Step] => [`${where} step ${i + 1}`, s]))
/** A job's rights: its own, else the workflow's. */
const rights = (where: string, job: Job): Rights | undefined => job.permissions ?? workflow(where.split(' ')[0]).permissions
/** Each command in a step's script, one per line or per `&&`, `;`, `||`. */
const commands = (s: Step): string[] => (s.run ?? '').split(/\n|&&|;|\|\|/).map((c) => c.trim().replace(/^\(/, '')).filter(Boolean)
const uses = (job: Job, action: string): boolean => (job.steps ?? []).some((s) => s.uses?.startsWith(`${action}@`))
/** True where a secret's value is handed over. A test about one (`secrets.X != ''`) hands over only yes or no. */
const mentionsSecret = (value: unknown): boolean => /\$\{\{\s*secrets\.(?!GITHUB_TOKEN\b)\w+\s*\}\}/.test(JSON.stringify(value ?? ''))

/** npm knows these three by file name (trusted publishing). Renaming one stops it publishing. */
const KNOWN_TO_NPM = ['canary.yml', 'preview.yml', 'release.yml']
/** The only jobs npm will take a publish or a dist-tag from. */
const NPM_JOBS = ['canary.yml publish', 'preview.yml cleanup-snapshots', 'preview.yml snapshot-publish', 'release.yml release-npm']
/** The only jobs that hold a Cloudflare token: the site's two, and Affectful's own for its deploy. */
const CLOUDFLARE_JOBS = ['affectful.yml deploy', 'preview.yml preview-site', 'release.yml deploy-site']
/** The only jobs whose checkout keeps its token, because they push with it: changesets/action pushes a branch or tags, and the note model's publish job pushes the branch for its pull request. */
const PUSHES = ['model.yml publish', 'release.yml release-npm', 'release.yml version-pr']

const canPublish = (where: string, job: Job): boolean => rights(where, job)?.['id-token'] === 'write'
const holdsSecret = (job: Job): boolean => (job.steps ?? []).some((s) => mentionsSecret(s.with) || mentionsSecret(s.env))

test('there are workflows to check, and npm still knows the three that publish', () => {
  assert.ok(FILES.includes('ci.yml'), FILES.join(', '))
  for (const file of KNOWN_TO_NPM) {
    assert.ok(FILES.includes(file), `${file} is gone or renamed: npm trusts it by this name`)
    assert.ok(jobs.some(([where, job]) => where.startsWith(`${file} `) && canPublish(where, job)), `${file} no longer has a job that can publish`)
  }
})

test('every action is pinned to an exact commit, with its version beside it', () => {
  for (const file of FILES) {
    for (const line of text(file).split('\n')) {
      const found = /^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/.exec(line)
      if (!found || found[1].startsWith('./')) continue // a workflow in this repo runs at this very commit
      assert.match(found[1], /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/, `${file}: ${found[1]} names a tag or branch, which can be moved; name the commit`)
      assert.match(found[2], /^\s+# v\d+\.\d+\.\d+$/, `${file}: ${found[1]} needs "# v1.2.3" after it, so a person (and Dependabot) can tell the version`)
    }
  }
})

test('no workflow is started by something an outsider controls with rights attached', () => {
  for (const [file, w] of workflows) {
    const on = typeof w.on === 'string' ? [w.on] : Array.isArray(w.on) ? w.on : Object.keys(w.on)
    for (const trigger of ['pull_request_target', 'workflow_run', 'issue_comment', 'issues', 'discussion', 'discussion_comment']) {
      assert.ok(!on.includes(trigger), `${file} runs on ${trigger}`)
    }
  }
})

test('a workflow starts from read-only at most, and every job says the most it may do', () => {
  for (const [file, w] of workflows) {
    assert.ok(w.permissions, `${file} has no permissions: at the top, so its jobs get whatever the repo's default is`)
    assert.ok(!Object.values(w.permissions).includes('write'), `${file} gives every job a write right; give it to the one job that needs it`)
    // A workflow that ships something starts from nothing, so each job's rights are written on the job.
    if (KNOWN_TO_NPM.includes(file)) assert.deepEqual(w.permissions, {}, `${file} starts from no rights at all`)
  }
  for (const [where, job] of jobs) assert.ok(rights(where, job), `${where} has no permissions:`)
})

test('only the jobs on the lists can publish to npm or hold the Cloudflare token', () => {
  assert.deepEqual(jobs.filter(([where, job]) => canPublish(where, job)).map(([where]) => where).sort(), NPM_JOBS)
  assert.deepEqual(jobs.filter(([, job]) => holdsSecret(job)).map(([where]) => where).sort(), CLOUDFLARE_JOBS)
})

test('a job that can publish or deploy builds nothing: it ships what a job with no rights built', () => {
  // `pnpm exec wrangler` is the tool that ships, from the lockfile: what wrangler-action runs too.
  const builds = /\bpnpm (build|test|run|dlx|pack|turbo|--filter)\b|\bpnpm exec (?!wrangler\b)|\bturbo\b|\bnpx\b|\bvite\b|\bastro\b|\bnode\b|\bbash \S/
  for (const [where, job] of jobs) {
    if (!canPublish(where, job) && !holdsSecret(job)) continue
    for (const s of job.steps ?? []) {
      for (const command of commands(s)) assert.doesNotMatch(command, builds, `${where} runs the repo's code: ${command}`)
    }
    // Outside release-npm (where `changeset publish` needs the workspace), a job that can publish
    // has no copy of the repo and no packages at all.
    if (canPublish(where, job) && where !== 'release.yml release-npm') {
      assert.ok(!uses(job, 'actions/checkout'), `${where} checks the repo out`)
      assert.doesNotMatch(job.steps!.map((s) => s.run ?? '').join('\n'), /\bpnpm\b/, `${where} runs pnpm`)
    }
  }
  const publish = workflow('release.yml').jobs['release-npm'].steps!.find((s) => s.uses?.startsWith('changesets/action@'))
  assert.deepEqual(publish?.with, { publish: 'pnpm changeset publish' }, 'release-npm only publishes: no build in its publish command, and no version script')

  // What those jobs ship comes from a job that can only read the repo.
  for (const where of ['release.yml build-site', 'release.yml build-packages', 'preview.yml build-site', 'preview.yml snapshot-build', 'canary.yml build']) {
    const found = jobs.find(([w]) => w === where)
    assert.ok(found, `${where} is gone: take it off the list`)
    assert.deepEqual(rights(where, found[1]), { contents: 'read' }, `${where} can only read the repo`)
    assert.ok(uses(found[1], 'actions/upload-artifact'), `${where} hands on what it built`)
  }
})

test('the published packages run no script of their own when they are published', () => {
  // `pnpm publish` runs these in the package's folder, which would be code running in release-npm.
  for (const dir of ['packages/affect-kit', 'packages/react']) {
    const pkg = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8')) as { scripts?: Record<string, string> }
    for (const hook of ['prepublish', 'prepublishOnly', 'prepack', 'prepare', 'postpack', 'publish', 'postpublish']) {
      assert.ok(!pkg.scripts?.[hook], `${dir}/package.json has a "${hook}" script`)
    }
  }
})

test('a checkout never leaves its token on disk, except in the listed jobs that push with it', () => {
  const keeps: string[] = []
  for (const [where, job] of jobs) {
    for (const s of job.steps ?? []) {
      if (s.uses?.startsWith('actions/checkout@') && s.with?.['persist-credentials'] !== false) keeps.push(where)
    }
  }
  assert.deepEqual(keeps.sort(), PUSHES, 'add persist-credentials: false')
  for (const where of PUSHES) {
    const job = jobs.find(([w]) => w === where)![1]
    const pushes = uses(job, 'changesets/action') || (job.steps ?? []).some((s) => /\bgit push\b/.test(s.run ?? ''))
    assert.ok(pushes, `${where} doesn't push: add persist-credentials: false`)
  }
})

test('packages come from the lockfile, and their own install scripts never run', () => {
  let installs = 0
  for (const [where, s] of steps) {
    for (const command of commands(s)) {
      if (/^pnpm (install|i|add)\b/.test(command)) {
        installs++
        assert.equal(command, 'pnpm install --frozen-lockfile --ignore-scripts', `${where}: "${command}"`)
      }
      if (/^npm (install|i|add|ci)\b/.test(command)) {
        assert.match(command, /^npm install -g npm@\d+\.\d+\.\d+$/, `${where}: "${command}" must name one exact version of npm (everything else comes from pnpm install)`)
      }
      if (/^npx\b/.test(command)) assert.match(command, /^npx --no /, `${where}: "${command}" could download a package; use npx --no`)
      assert.doesNotMatch(command, /\b(curl|wget)\b.*\|\s*(ba)?sh\b/, `${where}: never pipe a download into a shell`)
    }
  }
  assert.ok(installs >= 10, `found ${installs} installs`)
})

test('what ships is built from the lockfile alone, never from a cache an earlier run left', () => {
  // Every workflow with a job that ships, and all of its jobs: the one that builds what ships too.
  const ships = new Set([...NPM_JOBS, ...CLOUDFLARE_JOBS].map((where) => where.split(' ')[0]))
  for (const [where, s] of steps) {
    if (!ships.has(where.split(' ')[0])) continue
    assert.ok(!s.uses?.startsWith('actions/cache'), `${where} restores a cache`)
    assert.equal(s.with?.cache, undefined, `${where} restores a cache`)
  }
})

test('nothing is pasted into a script: values reach a step through env', () => {
  for (const [where, s] of steps) {
    assert.doesNotMatch(s.run ?? '', /\$\{\{/, `${where}: move the \${{ }} into env: and use the variable`)
    if (s.uses?.startsWith('actions/github-script@')) {
      assert.doesNotMatch(String(s.with?.script ?? ''), /\$\{\{/, `${where}: move the \${{ }} into env: and read process.env`)
    }
  }
})

test('secrets are passed by name, never all at once, and only to the step that uses them', () => {
  for (const [where, job] of jobs) {
    assert.notEqual(job.secrets, 'inherit', `${where} passes every secret`)
    assert.ok(!mentionsSecret(job.env), `${where}: a secret in the job's env reaches every step; give it to one step`)
  }
  for (const [file, w] of workflows) assert.ok(!mentionsSecret(w.env), `${file}: a secret in the workflow's env`)
})

test('npm publish is given a packed file, in a way npm can only read as a file', () => {
  const publishes = steps.flatMap(([where, s]) => (s.run ?? '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('npm publish')).map((l): [string, string] => [where, l]))
  assert.deepEqual(publishes.map(([where]) => where.replace(/ step \d+$/, '')).sort(), ['canary.yml publish', 'preview.yml snapshot-publish'])
  // A bare "canary/x.tgz" is npm's shorthand for a GitHub repo (owner/name), and it goes looking for one.
  for (const [where, line] of publishes) assert.match(line, /^npm publish "\.\/\$(FILE|file)" --tag \S+ --access public$/, `${where}: ${line}`)
  // Neither may reach `latest`: a canary goes out under next, a snapshot under its PR's tag.
  assert.ok(publishes.every(([, line]) => / --tag (next|"\$TAG") /.test(line)))
})

test('Dependabot watches the actions and the workspace, and waits a week', () => {
  const config = parse(readFileSync(join(ROOT, '.github/dependabot.yml'), 'utf8')) as { updates: { 'package-ecosystem': string; directory: string; cooldown?: { 'default-days'?: number } }[] }
  assert.deepEqual(config.updates.map((u) => `${u['package-ecosystem']} ${u.directory}`).sort(), ['github-actions /', 'npm /'])
  for (const u of config.updates) assert.ok((u.cooldown?.['default-days'] ?? 0) >= 7, `${u['package-ecosystem']}: wait a week before taking a new release`)
})
