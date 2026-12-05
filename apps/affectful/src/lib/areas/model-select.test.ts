import { describe, expect, it } from 'vitest';
import { selectCandidate, type Candidate } from './model-select.ts';
import type { AreaResult } from './model-gate.ts';

const area = (name: string, tp: number, fp: number, positives = 100): AreaResult => ({ area: name, positives, tp, fp, pass: tp + fp >= 60 && tp / (tp + fp) >= 0.95 });
const cand = (id: string, areas: AreaResult[], falsePer100 = 2): Candidate => ({ id, tuning: { notes: 1000, falsePer100, areas } });
const graded = ['sleep', 'weather'];

describe('choosing among seeds', () => {
	it('prefers the seed that keeps every graded area at the bar, whatever else it does', () => {
		const lost = cand('7', [area('sleep', 0, 0), area('weather', 70, 2), area('work', 80, 2), area('money', 70, 2)]);
		const kept = cand('9', [area('sleep', 65, 2), area('weather', 66, 2)]);
		expect(selectCandidate([lost, kept], graded).chosen).toBe('9');
	});

	it('then prefers the one that finds more of the graded areas', () => {
		const a = cand('7', [area('sleep', 65, 2), area('weather', 66, 2)]);
		const b = cand('8', [area('sleep', 75, 2), area('weather', 66, 2)]);
		expect(selectCandidate([a, b], graded).chosen).toBe('8');
	});

	it('then more areas at the bar, then fewer wrong, then the first listed', () => {
		const base = [area('sleep', 65, 2), area('weather', 66, 2)];
		expect(selectCandidate([cand('7', base), cand('8', [...base, area('work', 70, 2)])], graded).chosen).toBe('8');
		expect(selectCandidate([cand('7', base, 3), cand('8', base, 2)], graded).chosen).toBe('8');
		expect(selectCandidate([cand('7', base), cand('8', base)], graded).chosen).toBe('7');
	});

	it('lists every seed in the summary, the chosen one first', () => {
		const { summary } = selectCandidate([cand('7', [area('sleep', 0, 0)]), cand('9', [area('sleep', 65, 2), area('weather', 66, 2)])], graded);
		expect(summary.indexOf('| 9 (chosen)')).toBeLessThan(summary.indexOf('| 7 |'));
	});
});
