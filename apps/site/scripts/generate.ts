#!/usr/bin/env node
/**
 * Writes the generated pages of the docs' reference (scripts/reference.ts says which, and from
 * what), or with --check, fails if any committed one is out of date.
 *
 *   pnpm docs:generate   write them
 *   pnpm docs:check      exit 1, naming each stale file (CI runs it)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { generated, SITE } from './reference.ts'

const check = process.argv.includes('--check')
const stale: string[] = []

for (const [path, text] of Object.entries(generated())) {
  const file = join(SITE, path)
  const current = existsSync(file) ? readFileSync(file, 'utf8') : null
  if (current === text) continue
  if (check) { stale.push(path); continue }
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  console.log(`wrote apps/site/${path}`)
}

if (stale.length) {
  console.error(`The generated docs are out of date:\n${stale.map((p) => `  apps/site/${p}`).join('\n')}\nRun \`pnpm docs:generate\` and commit the result.`)
  process.exit(1)
}
