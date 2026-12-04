/**
 * Fails if any built page of the site links to a page, file or heading of the site that isn't
 * there. It checks every page, not only the docs, so a moved docs page fails the build wherever
 * it was linked from.
 *
 *   node scripts/check-links.ts    after `astro build` (the build script runs it)
 */
import { join } from 'node:path'
import { brokenLinks, htmlFiles } from './links.ts'
import { SITE } from './reference.ts'

const dist = join(SITE, 'dist')
const broken = brokenLinks(dist)
if (broken.length) {
  console.error(`Broken links on the site:\n${broken.map((b) => `  ${b}`).join('\n')}`)
  process.exit(1)
}
console.log(`site: ${htmlFiles(dist).length} pages, every link and picture on the site resolves`)
