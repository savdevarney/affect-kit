import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brokenLinks } from './links.ts'

function site(pages: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'links-'))
  for (const [path, html] of Object.entries(pages)) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), html)
  }
  return root
}

test('links to pages, files and headings that exist pass', () => {
  const root = site({
    'index.html': '<a href="/docs/">docs</a> <a href="/research">research</a> <img src="/og.png"> <a href="https://example.com/x">out</a>',
    'docs/index.html': '<a href="/docs/reference/rater/#events">events</a>',
    'docs/reference/rater/index.html': '<h2 id="events">Events</h2>',
    'research/index.html': '',
    'og.png': '',
  })
  assert.deepEqual(brokenLinks(root), [])
})

test('a missing page or heading is named, with the page it is on', () => {
  const root = site({
    'index.html': '<a href="/docs#rater">old anchor</a> <a href="/docs/gone/">gone</a>',
    'docs/index.html': '',
  })
  assert.deepEqual(brokenLinks(root), [
    '/index.html: /docs#rater (no such heading)',
    '/index.html: /docs/gone/ (no such page or file)',
  ])
})
