/**
 * affect-kit's chip look (core `chipStyle`), as CSS for a chip Affectful draws itself, so a feeling
 * in the collection looks exactly like it did in the rater. The rings become one box-shadow:
 * each ring or gap is a spread past the last, nearest first.
 */
import { chipStyle, EMOTION_LABELS, wordChipColors, type ResolvedTheme } from 'affect-kit/core';

export function feelingChipCss(name: string, level: number, theme: ResolvedTheme): string {
	const label = EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
	const { v, a } = label ?? { v: 0, a: 0 };
	const style = chipStyle(level, wordChipColors(v, a, theme), 16);
	let spread = 0;
	const shadows = style.rings.map((ring) => {
		spread += ring.width;
		// A gap is the paper behind the chip.
		return `0 0 0 ${spread}px ${ring.kind === 'gap' ? 'var(--surface)' : ring.color}`;
	});
	return [
		`background:${style.background}`,
		`color:${style.color}`,
		`border:${style.border.width}px solid ${style.border.color}`,
		`font-weight:${style.fontWeight}`,
		`box-shadow:${shadows.length ? shadows.join(',') : 'none'}`,
	].join(';');
}
