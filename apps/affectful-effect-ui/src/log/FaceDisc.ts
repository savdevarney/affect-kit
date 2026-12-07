// A face in history (the Svelte FaceDisc): an ink glyph on a soft disc of the face's own color, the
// glyph about 60% of it and never cut off. No outline: a circle is only there to hold a color.
import { describeFace, vaColor } from 'affect-kit/core';
import type { Html } from 'effect/ui/html';

import { Face } from '../elements.ts';
import './FaceDisc.css';

export const FaceDisc = <M>(
	h: Html.H<M>,
	face: { readonly v: number; readonly a: number },
	{ size = 44, decorative = false }: { size?: number; /** Beside words that carry its meaning: hidden from screen readers. */ decorative?: boolean } = {},
) =>
	h.span
		.class('face-disc')
		.attr('role', decorative ? undefined : 'img')
		.attr('aria-label', decorative ? undefined : describeFace(face.v, face.a))
		.attr('aria-hidden', decorative ? 'true' : undefined)
		.style({ '--size': `${size}px`, '--tint': vaColor(face.v, face.a) })
		.children(Face(h).v(face.v).a(face.a).animated(false).theme('auto'));
