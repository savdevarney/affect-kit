import { describe, expect, it } from 'vitest';
import { MAX_BYTES, gate, type AreaResult, type ReaderResults } from './model-gate.ts';

// 100 notes with the area, 60 shown: passes the bar (95% on 60+) at 57 right.
const area = (name: string, tp: number, fp: number, positives = 100): AreaResult => ({ area: name, positives, tp, fp, pass: tp + fp >= 60 && tp / (tp + fp) >= 0.95 });

const results = (areas: AreaResult[], over: Partial<ReaderResults> = {}): ReaderResults => ({
	trainedAt: '2026-12-04T00:00:00',
	base: 'minilm',
	sizeBytes: 23e6,
	perNoteMs: 4,
	heldOut: 1000,
	hybrid: { falsePer100: 2, areas },
	live: { falsePer100: 3, areas },
	...over,
});

const graded = ['sleep', 'weather'];
const champion = results([area('sleep', 70, 2), area('weather', 65, 1), area('work', 50, 5)]);

describe('the model gate', () => {
	it('ships a challenger that finds more for a graded area and breaks nothing', () => {
		const r = gate(results([area('sleep', 75, 2), area('weather', 65, 1), area('work', 50, 5)]), champion, graded);
		expect(r.verdict).toBe('ship');
		expect(r.gains.join()).toContain('sleep finds more');
	});

	it('ships a challenger that brings a new area over the bar, and names it for grading', () => {
		const r = gate(results([area('sleep', 70, 2), area('weather', 65, 1), area('work', 62, 2)]), champion, graded);
		expect(r.verdict).toBe('ship');
		expect(r.newlyPassing).toEqual(['work']);
	});

	it('keeps the champion when nothing people would notice changed', () => {
		const r = gate(results([area('sleep', 71, 2), area('weather', 65, 1), area('work', 51, 5)]), champion, graded);
		expect(r.verdict).toBe('no-better');
		expect(r.problems).toEqual([]);
	});

	it('refuses a challenger that loses a graded area, even if another area improves', () => {
		const r = gate(results([area('sleep', 70, 2), area('weather', 60, 5), area('work', 62, 2)]), champion, graded);
		expect(r.verdict).toBe('regression');
		expect(r.problems.join()).toContain('weather misses the bar');
	});

	it('refuses a challenger whose graded area finds fewer of its notes, though still at the bar', () => {
		const r = gate(results([area('sleep', 66, 2), area('weather', 65, 1)]), champion, graded);
		expect(r.verdict).toBe('regression');
		expect(r.problems.join()).toContain('sleep finds fewer');
	});

	it('refuses a challenger too big to serve, or much slower', () => {
		const same = [area('sleep', 75, 2), area('weather', 65, 1)];
		expect(gate(results(same, { sizeBytes: MAX_BYTES + 1 }), champion, graded).verdict).toBe('regression');
		expect(gate(results(same, { perNoteMs: 7 }), champion, graded).verdict).toBe('regression');
		// A millisecond more on a fast model is noise, not a regression.
		expect(gate(results(same, { perNoteMs: 1.5 }), results(champion.hybrid.areas, { perNoteMs: 0.7 }), graded).verdict).toBe('ship');
	});

	it('ships the first model if the graded areas pass, with no champion to beat', () => {
		expect(gate(results([area('sleep', 70, 2), area('weather', 65, 1)]), null, graded).verdict).toBe('ship');
		expect(gate(results([area('sleep', 70, 2), area('weather', 40, 1)]), null, graded).verdict).toBe('regression');
	});
});
