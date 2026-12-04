import { describe, expect, it } from 'vitest';
import { unwrapJev } from './jev';

describe('unwrapJev', () => {
	const inner = { model: 'jev-1.13.0', answers: { sleep: { type: 'noul', noul: 0.9 } }, usage: { input_tokens: 10 } };
	it('finds the answers in Workers AI envelopes', () => {
		expect(unwrapJev({ result: { state: 'Completed', result: inner } })).toEqual(inner);
		expect(unwrapJev({ state: 'Completed', result: inner })).toEqual(inner);
		expect(unwrapJev(inner)).toEqual(inner);
	});
	it('is null for an unfinished run or no answers', () => {
		expect(unwrapJev({ result: { state: 'Queued' } })).toBeNull();
		expect(unwrapJev({ result: {} })).toBeNull();
		expect(unwrapJev(null)).toBeNull();
	});
});
