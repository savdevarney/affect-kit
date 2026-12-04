import { test } from 'node:test'
import assert from 'node:assert/strict'
import { elements, generated, page, prose } from './reference.ts'

test('prose escapes what MDX would read as JSX, but not inside code', () => {
  assert.equal(prose('a {b} <c> `{d} <e>`'), 'a \\{b\\} &lt;c> `{d} <e>`')
  assert.equal(prose('```html\n<x-y>{z}</x-y>\n```'), '```html\n<x-y>{z}</x-y>\n```')
  assert.equal(prose('See {@link ColorMode}.'), 'See `ColorMode`.')
})

test('every element gets a page, and each page lists every public attribute and event', () => {
  const all = elements()
  assert.deepEqual(all.map((e) => e.element.tagName), ['affect-kit-chip', 'affect-kit-compare', 'affect-kit-face', 'affect-kit-pad', 'affect-kit-rater', 'affect-kit-result'])
  const files = generated()
  for (const { element } of all) {
    const text = files[`src/content/docs/docs/reference/elements/${element.tagName.replace('affect-kit-', '')}.mdx`]
    assert.ok(text, element.tagName)
    for (const attr of element.attributes ?? []) assert.match(text, new RegExp(`\\| \`${attr.name}\` \\|`), `${element.tagName} ${attr.name}`)
    for (const event of element.events ?? []) assert.match(text, new RegExp(`\\| \`${event.name}\` \\|`), `${element.tagName} ${event.name}`)
  }
})

test('the rater page has its events, methods and custom properties from the source', () => {
  const rater = elements().find((e) => e.element.tagName === 'affect-kit-rater')!
  const text = page(rater)
  assert.match(text, /\| `commit` \| `CustomEvent<Rating>` \| Once, when the person taps the Done button/)
  assert.match(text, /\| `setRating\(\)` \| `\(rating: Rating\) => void` \|/)
  assert.match(text, /\| `--affect-kit-rater-max-width` \| `640px` \|/)
  assert.match(text, /import 'affect-kit\/rater'/)
})

test('a property with no attribute is listed apart from the attributes', () => {
  const result = elements().find((e) => e.element.tagName === 'affect-kit-result')!
  const text = page(result)
  const props = text.slice(text.indexOf('## Properties'), text.indexOf('## ', text.indexOf('## Properties') + 3))
  assert.match(props, /\| `rating` \| `Rating \\\| null` \|/)
})
