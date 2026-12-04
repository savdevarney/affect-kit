/**
 * The app's icons, rendered from SVG (brand v0: the face in navy ink on the ruled-white paper, with
 * the top-right corner turned). Run after changing the face or the colors: `pnpm icons`.
 *
 *   icon.svg               the vector icon, rounded, for browsers
 *   icon-192.png, -512     the manifest's "any" icons, rounded
 *   icon-maskable-512.png  full-bleed, the face inside the 80% safe zone, for Android's shapes
 *   apple-touch-icon.png   180 px, full-bleed (iOS rounds it)
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const PAPER = '#F7F9FC';
const RULE = '#DCE3EE';
const INK = '#1E2740';

// The face at v 0.85, a 0.6 (affect-kit's facePaths); brows from 0.5.0-next.7, which lifts both ends
// on a pleasant face instead of drawing the inner-low V that reads as anger.
const FACE = `<g fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round"><path d="M -42 -33.92 Q -27 -36.17 -12 -34.43" stroke-width="5"/><path d="M 12 -34.43 Q 27 -36.17 42 -33.92" stroke-width="5"/><path d="M -35.42 -12 C -30.52 -19.11 -25.48 -19.11 -20.58 -12 Q -28.00 -10.26 -35.42 -12 Z" stroke-width="6"/><path d="M 35.42 -12 C 30.52 -19.11 25.48 -19.11 20.58 -12 Q 28.00 -10.26 35.42 -12 Z" stroke-width="6"/><path d="M -3 5 Q 0 9 3 5" stroke-width="4"/><path d="M -24.82 24.35 Q 0 47.74 24.82 24.35 Q 0 51.34 -24.82 24.35 Z" fill="${INK}" stroke-width="6"/></g>`;

/** The icon at 512 units: rounded or full-bleed, the face at `scale`, and the turned corner. */
const icon = ({ rounded, scale }: { rounded: boolean; scale: number }) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
	// The rounded icon is a page with its top-right corner gone (folded down); full-bleed ones stay square.
	(rounded
		? `<path d="M120 0H381L512 131V392A120 120 0 0 1 392 512H120A120 120 0 0 1 0 392V120A120 120 0 0 1 120 0Z" fill="${PAPER}"/>`
		: `<rect width="512" height="512" fill="${PAPER}"/>`) +
	// The turned corner: the page folded down from its top right, the back of it in the rule's blue.
	`<path d="M381 0L512 131H415A34 34 0 0 1 381 97Z" fill="${RULE}"/>` +
	`<g transform="translate(256 256) scale(${scale})">${FACE}</g></svg>`;

const out = (name: string) => fileURLToPath(new URL(`../static/${name}`, import.meta.url));
const png = (svg: string, size: number) => new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

const rounded = icon({ rounded: true, scale: 2.1 });
const bleed = icon({ rounded: false, scale: 1.7 }); // the face stays inside the 80% safe zone

writeFileSync(out('icon.svg'), `${rounded}\n`);
writeFileSync(out('icon-192.png'), png(rounded, 192));
writeFileSync(out('icon-512.png'), png(rounded, 512));
writeFileSync(out('icon-maskable-512.png'), png(bleed, 512));
writeFileSync(out('apple-touch-icon.png'), png(bleed, 180));
console.log('Wrote icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png');
