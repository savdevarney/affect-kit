/**
 * Lists and the model together (graded in eval/report-readers.md, written by the eval run).
 * Pure, and the one copy: the app's reader and the eval's both use it.
 *
 * An area is suggested when the lists found it and the model agrees at that area's lower threshold,
 * or when the model alone is sure of it at the higher one. Either way it needs words in the note to
 * underline (the lists' phrase, or the model's). At most three, strongest first. The thresholds are
 * tuned per area on dev notes the model didn't train on; an area left off for a reader is null.
 */
import type { Candidate, CutResult } from 'affect-kit/text';

export interface ModelRead {
	/** Per area (in `areas` order), the model's probability. */
	probs: number[];
	/** Per area, the note's character spans the model marked. */
	spans: Record<string, Array<{ start: number; end: number }>>;
}

export interface Thresholds {
	areas: string[];
	/** The model alone: suggest at or above this. null: never alone. */
	alone: Record<string, number | null>;
	/** The lists found it: suggest when the model is at or above this. null: never. */
	agree: Record<string, number | null>;
}

/**
 * Literal words: a list phrase that can only mean its area. Found by the lists, it's suggested unless
 * the model is all but sure it isn't (below LITERAL_VETO), whatever the area's agree threshold: the
 * model, reading a note mostly about something else, can drown a plain "snowing". Chosen by meaning, leaving out words with idioms ("rain check", "sunny disposition",
 * "a stormy relationship", "freezing me out"). Off in the app until graded on a sealed set.
 */
export const LITERAL_PHRASES: Readonly<Record<string, readonly string[]>> = {
	weather: [
		'snow', 'snowing', 'snowed', 'snowstorm', 'blizzard', 'hail', 'hailing', 'sleet', 'heatwave', 'heat wave', 'downpour',
		'raining', 'rained', 'drizzle', 'drizzling', 'thunder', 'thunderstorm', 'lightning', 'fog', 'foggy', 'frost', 'frosty',
		'humid', 'muggy', 'cold snap',
	],
};
export const LITERAL_VETO = 0.001;

/** The note's words at each span, as the lists' phrases are. */
const phrasesOf = (text: string, spans: Array<{ start: number; end: number }>) =>
	spans.length ? [{ phrase: text.slice(spans[0]!.start, spans[0]!.end).toLowerCase(), spans }] : [];

/**
 * The hybrid's cut: from the lists' own cut (every area they found, before any shippable filter) and
 * the model's read. Returns the same shape as affect-kit/text's `cut`, so the heard moment, the
 * suppressed pairs and the counts work unchanged. `allow` limits which areas may be shown.
 */
export function hybridCut(
	text: string,
	lists: CutResult,
	model: ModelRead,
	t: Thresholds,
	allow: (name: string) => boolean,
	opts: { literal?: boolean } = {},
): CutResult {
	const byList = new Map(lists.shown.map((c) => [c.name, c]));
	const picked: Array<{ candidate: Candidate; p: number }> = [];
	t.areas.forEach((name, i) => {
		if (!allow(name)) return;
		const p = model.probs[i] ?? 0;
		const fromLists = byList.get(name);
		const agree = t.agree[name];
		const alone = t.alone[name];
		const modelSpans = model.spans[name] ?? [];
		const literal = opts.literal && fromLists?.phrases.some((ph) => LITERAL_PHRASES[name]?.includes(ph.phrase));
		if (fromLists && agree != null && p >= agree) picked.push({ candidate: fromLists, p });
		else if (fromLists && literal && p >= LITERAL_VETO) picked.push({ candidate: fromLists, p });
		else if (alone != null && p >= alone && (modelSpans.length || fromLists)) {
			picked.push({
				candidate: fromLists ?? { kind: 'area', name, score: 1, phrases: phrasesOf(text, modelSpans) },
				p,
			});
		}
	});
	picked.sort((a, b) => b.p - a.p);
	return { shown: picked.slice(0, 3).map((x) => x.candidate), suppressed: lists.suppressed, skipped: lists.skipped };
}
