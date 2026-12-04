/**
 * Grading a note reader against Affectful's test set (eval/notes/*.jsonl, labelled by
 * eval/labelling-guide.md). Any reader works: `(text) => Found[]`, phrase lists or a model.
 *
 * Per area it reports precision with its 95% Wilson lower bound (the bar is 19 in 20 by that bound),
 * recall, coverage (notes with the area where the reader said anything about it), how often the
 * hard negatives fooled it, and span exact-match; overall, the abstain rate and false chips per 100
 * notes. The same notes cut off at 25%, 50% and 75% of their words, labelled with what the visible
 * text supports, give the live-mode column. Pure.
 *
 * Dev and test: the writers' notes split by a seeded hash of their id, about 70% dev (for writing and
 * tuning lists or models) and 30% test (only the report reads it), and the split never shifts.
 * Freshly written test notes, in another style, only ever count as test. Hand-written notes (donated,
 * with consent) are their own column.
 */
import type { Found } from 'affect-kit/text';
import { AREAS, type Area } from './area-ids.ts';

export interface LabelledNote {
	id: string;
	text: string;
	areas: Array<{ name: string; phrases: string[] }>;
	/** Areas this note was written to look like, and isn't. */
	not?: string[];
}

export type Reader = (text: string) => Pick<Found, 'kind' | 'name' | 'spans'>[];

export interface AreaScore {
	area: Area;
	/** Notes labelled with it. */
	positives: number;
	/** Suggested, right and wrong. */
	tp: number;
	fp: number;
	precision: number | null;
	/** The 95% Wilson lower bound on precision; null with nothing suggested. */
	lower: number | null;
	recall: number | null;
	/** Hard negatives for it, and how many the reader fell for. */
	traps: number;
	fooled: number;
	/** Of right suggestions with a labelled phrase, how many found exactly that phrase. */
	spanExact: number;
	spanChecked: number;
}

export interface Report {
	notes: number;
	/** Notes where the reader suggested nothing. */
	abstain: number;
	/** Wrong suggestions per 100 notes. */
	falsePer100: number;
	areas: AreaScore[];
}

/**
 * Affectful's bar: at least 19 in 20 suggestions right, on at least 60
 * shown, pooled across the held-out notes (test, fresh and hand-written; never dev). The Wilson lower
 * bound is reported beside it for information; it would need about 99% precision at 100 shown.
 */
export const BAR = { precision: 0.95, minShown: 60 } as const;

export const meetsBar = (s: Pick<AreaScore, 'tp' | 'fp'>) => s.tp + s.fp >= BAR.minShown && s.tp / (s.tp + s.fp) >= BAR.precision;

const SPLIT_SEED = 'affectful-eval-v1';

/** 32-bit FNV-1a: a small, stable hash, for splits and seeded draws that never change. */
export function fnv1a(text: string): number {
	let hash = 0x811c9dc5;
	for (const ch of text) {
		hash ^= ch.codePointAt(0)!;
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash;
}

/** dev or test, from a seeded FNV-1a hash of the id: fixed for good, about 70 / 30. */
export function splitOf(id: string): 'dev' | 'test' {
	return fnv1a(SPLIT_SEED + id) % 100 < 70 ? 'dev' : 'test';
}

/** The 95% Wilson score interval's lower bound for k of n. */
export function wilsonLower(k: number, n: number, z = 1.96): number {
	if (n === 0) return 0;
	const p = k / n;
	const z2 = z * z;
	return (p + z2 / (2 * n) - z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
}

/** Where each labelled phrase sits in the note: every occurrence. */
function phraseSpans(text: string, phrase: string): Array<{ start: number; end: number }> {
	const out: Array<{ start: number; end: number }> = [];
	for (let at = text.indexOf(phrase); at >= 0; at = text.indexOf(phrase, at + 1)) out.push({ start: at, end: at + phrase.length });
	return out;
}

export function grade(notes: readonly LabelledNote[], read: Reader): Report {
	const scores = new Map<Area, AreaScore>(
		AREAS.map((area) => [area, { area, positives: 0, tp: 0, fp: 0, precision: null, lower: null, recall: null, traps: 0, fooled: 0, spanExact: 0, spanChecked: 0 }]),
	);
	let abstain = 0;
	let fp = 0;
	for (const note of notes) {
		const found = read(note.text).filter((f) => f.kind === 'area');
		if (found.length === 0) abstain++;
		const labelled = new Map(note.areas.map((a) => [a.name, a.phrases]));
		for (const name of labelled.keys()) {
			const s = scores.get(name as Area);
			if (s) s.positives++;
		}
		for (const name of note.not ?? []) {
			const s = scores.get(name as Area);
			if (s) {
				s.traps++;
				if (found.some((f) => f.name === name)) s.fooled++;
			}
		}
		for (const f of found) {
			const s = scores.get(f.name as Area);
			if (!s) continue;
			const phrases = labelled.get(f.name);
			if (!phrases) {
				s.fp++;
				fp++;
				continue;
			}
			s.tp++;
			const want = phrases.flatMap((p) => phraseSpans(note.text, p));
			if (want.length && f.spans.length) {
				s.spanChecked++;
				if (f.spans.some((got) => want.some((w) => w.start === got.start && w.end === got.end))) s.spanExact++;
			}
		}
	}
	for (const s of scores.values()) {
		const shown = s.tp + s.fp;
		s.precision = shown ? s.tp / shown : null;
		s.lower = shown ? wilsonLower(s.tp, shown) : null;
		s.recall = s.positives ? s.tp / s.positives : null;
	}
	return { notes: notes.length, abstain: notes.length ? abstain / notes.length : 0, falsePer100: notes.length ? (100 * fp) / notes.length : 0, areas: [...scores.values()] };
}

/**
 * The live variant: each note cut after `fraction` of its words, labelled with what the visible text
 * supports, which here means an area keeps only the phrases that are wholly visible.
 */
export function cutNotes(notes: readonly LabelledNote[], fraction: number): LabelledNote[] {
	return notes.map((note) => {
		const words = [...note.text.matchAll(/\S+/g)];
		const keep = Math.max(1, Math.ceil(words.length * fraction));
		const last = words[keep - 1]!;
		const text = note.text.slice(0, last.index! + last[0].length);
		const areas = note.areas
			.map((a) => ({ name: a.name, phrases: a.phrases.filter((p) => phraseSpans(note.text, p).some((span) => span.end <= text.length)) }))
			.filter((a) => a.phrases.length > 0);
		return { id: `${note.id}@${Math.round(fraction * 100)}`, text, areas, not: note.not };
	});
}

const pct = (x: number | null) => (x === null ? '–' : `${(x * 100).toFixed(1)}%`);

export interface Reports {
	/** The real numbers: the held-out notes pooled (test, fresh and hand-written). */
	test: Report;
	/** Test notes cut off part-way: the bar for suggesting while typing. */
	live: Report;
	/** Dev notes: what lists and models are tuned on, so flattering by construction. */
	dev: Report;
	/** Donated notes; null until there are some. */
	handwritten: Report | null;
}

const summary = (label: string, r: Report) =>
	`- **${label}:** ${r.notes} notes. Abstained on ${pct(r.abstain)}; ${r.falsePer100.toFixed(1)} wrong suggestions per 100 notes.`;

/** The report as markdown: test is the real column; dev is labelled as dev; hand-written stays empty until it's filled. */
export function toMarkdown(title: string, r: Reports, suggested: readonly string[]): string {
	const by = (rep: Report | null) => new Map((rep?.areas ?? []).map((a) => [a.area, a]));
	const [live, dev, hand] = [by(r.live), by(r.dev), by(r.handwritten)];
	const rows = r.test.areas.map((a) => {
		const mark = suggested.includes(a.area) ? ' (suggested)' : '';
		const l = live.get(a.area)!;
		const d = dev.get(a.area)!;
		const h = hand.get(a.area);
		const bar = meetsBar(a) ? 'pass' : a.tp + a.fp < BAR.minShown ? `fail (${a.tp + a.fp} shown)` : 'fail';
		return `| ${a.area}${mark} | ${a.positives} | ${a.tp}/${a.tp + a.fp} | ${pct(a.precision)} | **${bar}** | ${pct(a.lower)} | ${pct(a.recall)} | ${a.traps ? `${a.fooled}/${a.traps}` : '–'} | ${a.spanChecked ? `${a.spanExact}/${a.spanChecked}` : '–'} | ${pct(l.lower)} | ${pct(d.lower)} | ${h ? pct(h.lower) : '–'} |`;
	});
	return [
		`# ${title}`,
		'',
		summary('Held-out (test, fresh and hand-written: the real numbers)', r.test),
		summary('Live (test notes cut at 25%, 50% and 75%)', r.live),
		summary('Dev (tuned on, so flattering)', r.dev),
		r.handwritten ? summary('Hand-written', r.handwritten) : '- **Hand-written:** none yet.',
		'',
		`The bar: at least 19 in 20 right (${BAR.precision * 100}%), on at least ${BAR.minShown} shown, on the held-out notes. The 95% Wilson lower bound is beside it for information. The notes are synthetic, written by model sessions, as were the lists: passing here is necessary, not sufficient.`,
		'',
		'| Area | Held-out notes with it | Right / shown | Precision | Bar | Wilson lower bound | Recall | Fooled by traps | Exact phrase | Live lower bound | Dev lower bound | Hand-written lower bound |',
		'|---|---|---|---|---|---|---|---|---|---|---|---|',
		...rows,
		'',
	].join('\n');
}
