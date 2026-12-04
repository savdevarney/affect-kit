import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cut } from 'affect-kit/text';
import { describe, expect, it } from 'vitest';
import { areaClassifier, LIST_ONLY_SUGGESTIONS, PUBLIC_LIST_AREAS } from './areas';
import { evalNotes, EVAL_ROOT } from '../../../eval/notes';
import { cutNotes, grade, meetsBar, splitOf, toMarkdown, wilsonLower, type LabelledNote, type Reader, type Reports } from './eval';

describe('the harness', () => {
	it('gives the Wilson lower bound', () => {
		expect(wilsonLower(0, 0)).toBe(0);
		expect(wilsonLower(20, 20)).toBeCloseTo(0.839, 3);
		expect(wilsonLower(95, 100)).toBeCloseTo(0.888, 3);
		expect(wilsonLower(200, 200)).toBeGreaterThan(0.98);
	});

	it('scores a reader, its traps and its phrases', () => {
		const notes: LabelledNote[] = [
			{ id: '1', text: 'Slept badly.', areas: [{ name: 'sleep', phrases: ['Slept badly'] }] },
			{ id: '2', text: 'Sleep on it.', areas: [], not: ['sleep'] },
			{ id: '3', text: 'A quiet one.', areas: [] },
		];
		const read: Reader = (text) => (/slept|sleep/i.test(text) ? [{ kind: 'area', name: 'sleep', spans: [{ start: 0, end: 11 }] }] : []);
		const sleep = grade(notes, read).areas.find((a) => a.area === 'sleep')!;
		expect([sleep.positives, sleep.tp, sleep.fp, sleep.fooled, sleep.traps, sleep.spanExact]).toEqual([1, 1, 1, 1, 1, 1]);
		expect(grade(notes, read).abstain).toBeCloseTo(1 / 3);
	});

	it('cuts notes and keeps only the phrases still visible', () => {
		const [half] = cutNotes([{ id: 'x', text: 'Slept badly, then rent went out today.', areas: [{ name: 'sleep', phrases: ['Slept badly'] }, { name: 'money', phrases: ['rent'] }] }], 0.5);
		expect(half!.text).toBe('Slept badly, then rent');
		expect(half!.areas.map((a) => a.name)).toEqual(['sleep', 'money']);
		const [quarter] = cutNotes([{ id: 'x', text: 'Slept badly, then rent went out today.', areas: [{ name: 'money', phrases: ['rent'] }] }], 0.25);
		expect(quarter!.areas).toEqual([]);
	});
});

// The sets (eval/notes.ts): held-out is the fresh set and hand-written notes; dev is the rest.
const { written, dev, heldOut, handwritten } = evalNotes();
const test = heldOut.filter((n) => !handwritten.includes(n));
const root = EVAL_ROOT;

/** Today's phrase lists, every area they have a list for: what the cut would show if every area shipped. */
const phraseLists: Reader = (text) =>
	cut(areaClassifier.classify(text), text).shown.map((c) => ({ kind: 'area', name: c.name, spans: c.phrases.flatMap((p) => p.spans) }));

describe('the dev / test split', () => {
	it('is fixed by the id, about 70 / 30', () => {
		expect(splitOf('a-0001')).toBe(splitOf('a-0001'));
		const ids = Array.from({ length: 2000 }, (_, i) => `x-${i}`);
		const share = ids.filter((id) => splitOf(id) === 'dev').length / ids.length;
		expect(share).toBeGreaterThan(0.66);
		expect(share).toBeLessThan(0.74);
	});
});

/**
 * Each sealed held-out set informs a limited number of decisions; past that it has been picked
 * against and its numbers flatter (minilm-1.1's partner: 100% on the first set, 92.9% fresh). Add a
 * row whenever a set's grade decides something; a used set moves to tuning, and the next decision
 * needs a new sealed set.
 */
const SETS_AND_DECISIONS = `
## The sets, and the decisions each has informed

| Set | Role now | Decisions it informed |
|---|---|---|
| First held-out (writers' test half, notes-test/) | Tuning | 5: the hybrid's first areas (minilm-1); stricter tuning on four areas; minilm-1.1's areas; minilm-1.2 not shipped; minilm-1.3 not shipped |
| notes-fresh/ (sealed 2026-10-24, 1,683 notes) | Held-out (used) | 4: minilm-1.3 not shipped as trained, and graded meaning passing here (sleep only); the retune round, which shipped minilm-1.3 retuned (graded: sleep and weather); Jev's plan for Read with Jev, a Labs switch (family, friends, health with the hybrid), and its regrade on the v2 questions with nature (adds education; Labs unchecked: work). Used: the next decision needs notes-fresh-2/. |
| notes-fresh-2/ (sealed, unread) | Sealed | 0: for the next ship decision |
| Hand-written (notes-handwritten/) | Held-out | 0: what decides launch (none yet) |

The gate on the strict labels decides; the live audit is information only. The older 100% figures on the first held-out set are not passes.
`;

describe.skipIf(test.length === 0)("today's phrase lists, on the test set", () => {
	const reports: Reports = {
		// The held-out notes pooled: the writers' test half, the fresh notes and the hand-written ones.
		test: grade([...test, ...handwritten], phraseLists),
		live: grade([0.25, 0.5, 0.75].flatMap((f) => cutNotes(test, f)), phraseLists),
		dev: grade(dev, phraseLists),
		handwritten: handwritten.length ? grade(handwritten, phraseLists) : null,
	};

	it('writes the report', () => {
		const md = toMarkdown("Affectful's phrase lists on its test set", reports, LIST_ONLY_SUGGESTIONS) + SETS_AND_DECISIONS;
		writeFileSync(new URL('report.md', root), md);
		expect(md).toContain('| sleep');
	});

	it('every label quotes its note', () => {
		for (const note of [...written, ...test, ...handwritten]) for (const a of note.areas) for (const p of a.phrases) expect(note.text, `${note.id}: "${p}"`).toContain(p);
	});

	// The gate: an area the lists alone may suggest publicly meets the bar. A build with ungraded suggestions on has list-only
	// three are ungraded (the report shows them); the hybrid's grade is eval/report-readers.md.
	it('suggests nothing publicly from the lists alone unless it passes', () => {
		for (const area of PUBLIC_LIST_AREAS) expect(meetsBar(reports.test.areas.find((a) => a.area === area)!), area).toBe(true);
	});
});
