/**
 * The generated part of the docs' reference: one page per custom element, written from the
 * elements' own source through a Custom Elements Manifest. Attributes, properties, methods and
 * events come from the Lit code and its comments; events' details and CSS custom properties come
 * from `@fires` and `@cssprop` tags on each element's class comment.
 *
 * scripts/generate.ts writes these pages, or checks that the committed ones are current.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { create, ts } from '@custom-elements-manifest/analyzer'
import { litPlugin } from '@custom-elements-manifest/analyzer/src/features/framework-plugins/lit/lit.js'

/** apps/site, which every path below is relative to. */
export const SITE = join(dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE = join(SITE, '..', '..', 'packages', 'affect-kit')
const PAGES = 'src/content/docs/docs/reference/elements'

/** Where an element comes in the sidebar. One not listed here comes after these, by name. */
const ORDER = ['affect-kit-rater', 'affect-kit-result', 'affect-kit-compare', 'affect-kit-face', 'affect-kit-pad', 'affect-kit-chip']

/** A live demo for an element's page, if there is one: src/components/demos/<Name>Demo.astro. */
const DEMOS: Record<string, string> = {
  'affect-kit-rater': 'RaterDemo',
  'affect-kit-result': 'ResultDemo',
  'affect-kit-compare': 'CompareDemo',
  'affect-kit-face': 'FaceDemo',
}

interface Described { name: string; description?: string; summary?: string }
interface Typed extends Described { type?: { text: string }; default?: string }
interface Member extends Typed {
  kind: 'field' | 'method'
  attribute?: string
  privacy?: string
  static?: boolean
  readonly?: boolean
  parameters?: Typed[]
  return?: { type?: { text: string } }
}
interface Element extends Described {
  tagName: string
  members?: Member[]
  attributes?: (Typed & { fieldName?: string })[]
  events?: Typed[]
  cssProperties?: Typed[]
  cssParts?: Described[]
  slots?: Described[]
}

/** The manifest for packages/affect-kit/src, made in memory. */
export function manifest(): { modules: { path: string; declarations?: unknown[]; exports?: { kind: string; name: string; declaration: { name: string } }[] }[] } {
  const files: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) files.push(path)
    }
  }
  walk(join(PACKAGE, 'src'))
  const modules = files.map((file) =>
    ts.createSourceFile(relative(PACKAGE, file), readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true),
  )
  return create({ modules, plugins: [...litPlugin()] })
}

/** Every public custom element, in tag order, with the package entries that register it. */
export function elements(m = manifest()): { element: Element; entries: string[] }[] {
  const found = new Map<string, { element: Element; entries: Set<string> }>()
  for (const mod of m.modules) {
    for (const d of (mod.declarations ?? []) as (Element & { customElement?: boolean })[]) {
      if (d.customElement && d.tagName) found.set(d.tagName, { element: d, entries: new Set() })
    }
  }
  // An entry is a file at the top of src/ (src/rater.ts is `affect-kit/rater`, src/index.ts is `affect-kit`).
  for (const mod of m.modules) {
    const entry = /^src\/([^/]+)\.ts$/.exec(mod.path)?.[1]
    if (!entry) continue
    for (const e of mod.exports ?? []) {
      if (e.kind === 'custom-element-definition') found.get(e.name)?.entries.add(entry === 'index' ? 'affect-kit' : `affect-kit/${entry}`)
    }
  }
  return [...found.values()]
    .sort((a, b) => a.element.tagName.localeCompare(b.element.tagName))
    .map(({ element, entries }) => ({ element, entries: [...entries].sort() }))
}

/**
 * Text from a comment, made safe for MDX: `{@link X}` becomes `X` in code, and outside code
 * `{`, `}` and `<` are escaped so MDX doesn't read them as JSX.
 */
export function prose(text = ''): string {
  return text
    .replace(/\{@link\s+([^}\s|]+)(?:\s*\|?\s*([^}]*))?\}/g, (_, name, label) => `\`${label?.trim() || name}\``)
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((part, i) => (i % 2 ? part : part.replace(/[{}]/g, (c) => `\\${c}`).replace(/</g, '&lt;')))
    .join('')
    .trim()
}

/**
 * One table cell: one line, with `|` escaped (also inside code, which GFM tables allow). A list
 * in the comment keeps its items on their own lines.
 */
function cell(text = ''): string {
  return prose(text).replace(/\s*\n\s*-\s+/g, '<br />– ').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|') || ' '
}

function code(text?: string): string {
  return text ? `\`${text.replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|')}\`` : ' '
}

function table(head: string[], rows: string[][]): string {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
}

/** The first sentence of a comment, as plain text for the page's description. */
function summary(text = ''): string {
  const first = text.replace(/```[\s\S]*?```/g, '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ').replace(/`/g, '').trim()
  const sentence = (first.split(/(?<=\.)\s/)[0] ?? first).replace(/^<[^>]+>\s*—\s*/, '').replace(/"/g, "'")
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

/** The page for one element. */
export function page({ element: el, entries }: { element: Element; entries: string[] }): string {
  const isPublic = (m: Member) => !m.static && m.privacy !== 'private' && m.privacy !== 'protected' && !m.name.startsWith('_')
  const fields = (el.members ?? []).filter((m) => m.kind === 'field' && isPublic(m))
  const methods = (el.members ?? []).filter((m) => m.kind === 'method' && isPublic(m))
  // The manifest can list an event twice: once found in the code, once from @fires. Keep the described one.
  const events = new Map<string, Typed>()
  for (const e of el.events ?? []) if (!events.get(e.name)?.description) events.set(e.name, e)
  const demo = DEMOS[el.tagName]
  const hasDemo = demo && existsSync(join(SITE, 'src/components/demos', `${demo}.astro`))

  const out: string[] = [
    '---',
    `title: "<${el.tagName}>"`,
    `description: "${summary(el.description)}"`,
    `sidebar:`,
    `  order: ${ORDER.includes(el.tagName) ? ORDER.indexOf(el.tagName) + 1 : ORDER.length + 1}`,
    '---',
    '',
    `{/* Written by scripts/generate.ts from packages/affect-kit/src. Don't edit it here: change the element's comments and run \`pnpm docs:generate\`. */}`,
    '',
  ]
  if (hasDemo) out.push(`import ${demo} from '../../../../../components/demos/${demo}.astro'`, '')
  out.push(prose(el.description), '')
  const own = `affect-kit/${el.tagName.replace(/^affect-kit-/, '')}`
  const others = entries.filter((e) => e !== own)
  out.push('## Import', '', '```js', `import '${entries.includes(own) ? own : entries[0]}'`, '```', '')
  if (others.length) out.push(`These register it too: ${others.map((e) => `\`${e}\``).join(', ')}.`, '')
  if (hasDemo) out.push('## Try it', '', `<${demo} />`, '')

  const attrs = fields.filter((f) => f.attribute)
  if (attrs.length) {
    out.push('## Attributes', '', 'Each attribute has a property of the same meaning, named in camelCase.', '')
    out.push(table(['Attribute', 'Property', 'Type', 'Default', 'Description'], attrs.map((f) => [code(f.attribute), code(f.name), code(f.type?.text), code(f.default), cell(f.description)])), '')
  }
  const props = fields.filter((f) => !f.attribute)
  if (props.length) {
    out.push('## Properties', '', 'These are set from JavaScript only. They have no attribute.', '')
    out.push(table(['Property', 'Type', 'Default', 'Description'], props.map((f) => [code(f.name), code(f.type?.text), code(f.default), cell(f.description)])), '')
  }
  if (events.size) {
    out.push('## Events', '')
    out.push(table(['Event', 'Type', 'When it fires'], [...events.values()].map((e) => [code(e.name), code(e.type?.text), cell(e.description)])), '')
  }
  if (methods.length) {
    out.push('## Methods', '')
    const signature = (m: Member) => `(${(m.parameters ?? []).map((p) => `${p.name}: ${p.type?.text ?? 'unknown'}`).join(', ')}) => ${m.return?.type?.text ?? 'void'}`
    out.push(table(['Method', 'Signature', 'Description'], methods.map((m) => [code(`${m.name}()`), code(signature(m)), cell(m.description)])), '')
  }
  if (el.cssProperties?.length) {
    out.push('## CSS custom properties', '')
    out.push(table(['Property', 'Default', 'Description'], el.cssProperties.map((p) => [code(p.name), code(p.default), cell(p.description)])), '')
  }
  if (el.cssParts?.length) {
    out.push('## CSS parts', '')
    out.push(table(['Part', 'Description'], el.cssParts.map((p) => [code(p.name), cell(p.description)])), '')
  }
  if (el.slots?.length) {
    out.push('## Slots', '')
    out.push(table(['Slot', 'Description'], el.slots.map((s) => [code(s.name || '(default)'), cell(s.description)])), '')
  }
  return `${out.join('\n').trimEnd()}\n`
}

/** Every generated file, by its path from apps/site, with its contents. */
export function generated(): Record<string, string> {
  const files: Record<string, string> = {}
  for (const el of elements()) files[`${PAGES}/${el.element.tagName.replace(/^affect-kit-/, '')}.mdx`] = page(el)
  return files
}
