import type { Found } from 'affect-kit/text';
import { describe, expect, it } from 'vitest';
import { quoteSegments } from './quote';

const entry = (name: string, start: number, end: number, state: Found['state'] = 'kept'): Found => ({
	kind: 'area', name, level: null, source: 'note', state, spans: [{ start, end }], matchedPhrase: null, listVersion: null,
});

describe('quoteSegments', () => {
	const text = 'Slept badly, then rain all day.';

	it('splits the note into plain runs and found phrases, in order, keeping every character', () => {
		const segments = quoteSegments(text, [entry('weather', 18, 22), entry('sleep', 0, 11)]);
		expect(segments.map((s) => [s.text, s.found?.name ?? null])).toEqual([
			['Slept badly', 'sleep'],
			[', then ', null],
			['rain', 'weather'],
			[' all day.', null],
		]);
		expect(segments.map((s) => s.text).join('')).toBe(text);
	});

	it('leaves out what was taken off', () => {
		expect(quoteSegments(text, [entry('sleep', 0, 11, 'removed')])).toEqual([{ text, found: null }]);
	});
});
