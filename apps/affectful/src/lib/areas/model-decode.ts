/**
 * The model's raw output for one note, made into a read: per-area probabilities, and the phrases its
 * tag head marked, as the note's own character spans. Pure, and shared by the app's worker and the
 * eval, so both read the model the same way.
 */
import type { ModelRead } from './hybrid.ts';

export interface ModelLabels {
	areas: string[];
	/** "O", then "B-<area>" and "I-<area>" for each area. */
	tags: string[];
	maxLen: number;
}

/**
 * @param probs  this note's area probabilities (areas.length)
 * @param tags   this note's tag logits, token by token (maxLen × tags.length)
 * @param offsets each token's place in the note, null for special tokens and padding
 */
export function decodeRead(labels: ModelLabels, probs: ArrayLike<number>, tags: ArrayLike<number>, offsets: Array<[number, number] | null>): ModelRead {
	const nTags = labels.tags.length;
	const spans: ModelRead['spans'] = {};
	let open: { area: string; start: number; end: number } | null = null;
	const close = () => {
		if (open) (spans[open.area] ??= []).push({ start: open.start, end: open.end });
		open = null;
	};
	offsets.forEach((pos, t) => {
		if (!pos) return;
		let best = 0;
		for (let k = 1; k < nTags; k++) if (tags[t * nTags + k]! > tags[t * nTags + best]!) best = k;
		const tag = labels.tags[best]!;
		if (tag === 'O') return close();
		const bio = tag.slice(0, 1);
		const area = tag.slice(2);
		// A continuation that follows its own area extends it, across a space between words.
		if (bio === 'I' && open?.area === area) open.end = pos[1];
		else {
			close();
			open = { area, start: pos[0], end: pos[1] };
		}
	});
	close();
	return { probs: Array.from(probs), spans };
}
