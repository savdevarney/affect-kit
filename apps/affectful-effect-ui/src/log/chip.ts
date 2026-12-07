// affect-kit's chip look (core `chipStyle`), for a chip Affectful draws itself, so a feeling in the
// log looks exactly like it did in the rater. The Svelte app's feelingChipCss, as a style object: the
// rings become one box-shadow, each ring or gap a spread past the last, nearest first.
import { chipStyle, EMOTION_LABELS, wordChipColors, type ResolvedTheme } from 'affect-kit/core';

export const chipStyleOf = (name: string, level: number, theme: ResolvedTheme) => {
	const label = EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
	const style = chipStyle(level, wordChipColors(label?.v ?? 0, label?.a ?? 0, theme), 16);
	let spread = 0;
	const shadows = style.rings.map((ring) => {
		spread += ring.width;
		// A gap is the paper behind the chip.
		return `0 0 0 ${spread}px ${ring.kind === 'gap' ? 'var(--surface)' : ring.color}`;
	});
	return {
		background: style.background,
		color: style.color,
		border: `${style.border.width}px solid ${style.border.color}`,
		fontWeight: String(style.fontWeight),
		boxShadow: shadows.length ? shadows.join(',') : 'none',
	};
};
