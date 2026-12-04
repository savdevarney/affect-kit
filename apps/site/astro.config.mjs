import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import starlight from '@astrojs/starlight';
import { createStarlightTypeDocPlugin } from 'starlight-typedoc';
import { OptionDefaults } from 'typedoc';

const [coreApi, coreApiGroup] = createStarlightTypeDocPlugin();
const reactApi = createStarlightTypeDocPlugin();
const extrasApi = createStarlightTypeDocPlugin();

/**
 * TypeDoc settings both APIs share: the public surface only. The element classes are tagged
 * `@category Elements` and left out, because scripts/generate.ts writes their pages (with their
 * attributes and events, which TypeDoc doesn't know about) and TypeDoc would list every Lit method.
 */
const typeDoc = (readme) => ({
  readme,
  // The elements' tags for the Custom Elements Manifest (scripts/reference.ts reads them).
  blockTags: [...OptionDefaults.blockTags, '@fires', '@cssprop', '@csspart', '@slot'],
  excludeCategories: ['Elements'],
  excludeExternals: true,
  excludeInternal: true,
  excludePrivate: true,
  excludeProtected: true,
});

/**
 * affectkit.com. The home page and /research are this project's own pages (src/pages/). The docs
 * at /docs/ are Starlight, in src/content/docs/docs/ (the extra docs/ puts them under /docs/).
 *
 * The docs' sidebar follows Diátaxis (diataxis.fr): four kinds of page, each answering a
 * different need. See README.md.
 *   Tutorials     learn by doing, one path with nothing to decide
 *   How-to guides get a specific job done
 *   Reference     look a fact up, written from the code wherever it can be
 *   Explanation   understand why it is the way it is
 */
export default defineConfig({
  site: 'https://affectkit.com',
  integrations: [
    starlight({
      title: 'affect-kit',
      description: 'Docs for affect-kit: web components and helpers for rating how you feel, grounded in affective science.',
      favicon: '/favicon.svg',
      // The site's own 404 stays the platform's; Starlight's would replace it for every page.
      disable404Route: true,
      head: [
        { tag: 'meta', attrs: { name: 'color-scheme', content: 'light' } },
        // The same card the rest of affectkit.com shows when a link is shared.
        { tag: 'meta', attrs: { property: 'og:image', content: 'https://affectkit.com/og.png' } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ],
      customCss: ['./src/styles/docs.css'],
      components: {
        // The site's own wordmark and nav, so the docs read as part of affectkit.com.
        SiteTitle: './src/components/docs/SiteTitle.astro',
        SocialIcons: './src/components/docs/NavLinks.astro',
        // Light only, like the rest of the site: no theme switch, and no script to apply one.
        ThemeProvider: './src/components/Nothing.astro',
        ThemeSelect: './src/components/Nothing.astro',
      },
      expressiveCode: {
        themes: ['github-light'],
        useStarlightDarkModeSwitch: false,
      },
      plugins: [
        // The TypeScript APIs, written from the source each time the docs build, so they can't drift.
        coreApi({
          entryPoints: ['../../packages/affect-kit/src/index.ts'],
          tsconfig: '../../packages/affect-kit/tsconfig.json',
          output: 'docs/reference/api',
          sidebar: { label: 'TypeScript API: affect-kit', collapsed: true },
          typeDoc: typeDoc('./api-intro.md'),
        }),
        // The two entries `index.ts` doesn't re-export: affect-kit/apple-health and affect-kit/text. They
        // are their own instance because a second entry point turns an API into modules and moves its
        // pages (api/functions/x/ would become api/index/functions/x/), and other pages link to those.
        // affect-kit/core needs no instance: `index.ts` re-exports all of it, so `affect-kit` documents it.
        extrasApi[0]({
          entryPoints: ['../../packages/affect-kit/src/apple-health.ts', '../../packages/affect-kit/src/text.ts'],
          tsconfig: '../../packages/affect-kit/tsconfig.json',
          output: 'docs/reference/api-extras',
          sidebar: { label: 'TypeScript API: apple-health and text', collapsed: true },
          typeDoc: typeDoc('./api-extras-intro.md'),
        }),
        reactApi[0]({
          entryPoints: ['../../packages/react/src/index.ts'],
          tsconfig: '../../packages/react/tsconfig.json',
          output: 'docs/reference/react-api',
          sidebar: { label: 'TypeScript API: @affect-kit/react', collapsed: true },
          typeDoc: typeDoc('./react-api-intro.md'),
        }),
      ],
      sidebar: [
        { label: 'Tutorials', items: [{ autogenerate: { directory: 'docs/tutorials' } }] },
        { label: 'How-to guides', items: [{ autogenerate: { directory: 'docs/how-to' } }] },
        {
          label: 'Reference',
          items: [
            // One page per element, written by scripts/generate.ts, so a new element shows up here by itself.
            { label: 'Elements', items: [{ autogenerate: { directory: 'docs/reference/elements' } }] },
            coreApiGroup,
            extrasApi[1],
            reactApi[1],
          ],
        },
        { label: 'Explanation', items: [{ autogenerate: { directory: 'docs/explanation' } }] },
      ],
    }),
    mdx(),
  ],
});
