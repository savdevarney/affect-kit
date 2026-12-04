/**
 * Finds broken links on the built site: a link or picture that points at one of the site's own
 * addresses (starting with /) where there is no page, file or heading. scripts/check-links.ts
 * runs it after every build.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

export function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return htmlFiles(path)
    return entry.name.endsWith('.html') ? [path] : []
  })
}

/** The file an address on the site is served from, or null: /docs/ is /docs/index.html, /research is /research/index.html. */
export function fileFor(root: string, path: string): string | null {
  const file = join(root, decodeURIComponent(path))
  for (const candidate of [file, join(file, 'index.html'), `${file}.html`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

/** Every broken link on the built site in `root`, as "page: link (why)". */
export function brokenLinks(root: string): string[] {
  const ids = new Map<string, Set<string>>()
  const idsIn = (file: string) => {
    let found = ids.get(file)
    if (!found) ids.set(file, (found = new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))))
    return found
  }
  const broken = new Set<string>()
  for (const page of htmlFiles(root)) {
    const where = page.slice(root.length)
    for (const [, raw] of readFileSync(page, 'utf8').matchAll(/\s(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
      const [pathAndQuery, hash] = raw.split('#')
      const file = fileFor(root, pathAndQuery.split('?')[0])
      if (!file) broken.add(`${where}: ${raw} (no such page or file)`)
      else if (hash && file.endsWith('.html') && !idsIn(file).has(decodeURIComponent(hash))) broken.add(`${where}: ${raw} (no such heading)`)
    }
  }
  return [...broken].sort()
}
