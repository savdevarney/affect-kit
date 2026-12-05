import { describe, expect, it, vi } from 'vitest';
import { AREAS } from '#lib/areas/areas.ts';

// One Labs extra (fitness), and no checked plan, as if a graded run had picked it.
vi.mock('../areas/jev-unchecked.json', () => ({ default: { fitness: { threshold: 0.9, precision: 0.871 } } }));
vi.mock('../areas/jev-plan.json', () => ({ default: {} }));

const { checkinReducer, createCheckin, toCheckIn } = await import('./flow');

const note = 'went on a hike today, legs are done';
const read = {
	model: 'jev-1.13.0',
	probs: AREAS.map((a) => (a === 'fitness' ? 0.97 : 0)),
	clause: AREAS.map((a) => (a === 'fitness' ? { text: 'went on a hike today', start: 0, end: 20 } : null)),
};
const heard = () =>
	[
		{ type: 'justANote' as const },
		{ type: 'type' as const, text: note },
		{ type: 'done' as const, suggest: true, suppressed: [] },
		{ type: 'jevRead' as const, read, suppressed: [], unchecked: true },
	].reduce(checkinReducer, createCheckin(1000));

describe('unchecked Labs suggestions in the check-in', () => {
	it('arrive offered, not kept', () => {
		const fitness = heard().heard.found.find((f) => f.name === 'fitness');
		expect(fitness?.state).toBe('offered');
	});

	it('are never saved unless tapped', () => {
		const { checkIn } = toCheckIn(heard(), { id: 'a', now: 2000, timeZone: 'UTC' });
		expect(checkIn.found.some((f) => f.name === 'fitness')).toBe(false);
	});

	it('once tapped, are saved as unchecked, read by Jev, with its list version', () => {
		const s = checkinReducer(heard(), { type: 'keepOffer', name: 'fitness' });
		const { checkIn } = toCheckIn(s, { id: 'a', now: 2000, timeZone: 'UTC' });
		const fitness = checkIn.found.find((f) => f.name === 'fitness');
		expect(fitness).toMatchObject({ state: 'kept', source: 'note', reader: 'jev', checked: false });
		expect(fitness?.listVersion).toMatch(/^jev:/);
	});

	it('stay off without the Labs switch', () => {
		const s = [
			{ type: 'justANote' as const },
			{ type: 'type' as const, text: note },
			{ type: 'done' as const, suggest: true, suppressed: [] },
			{ type: 'jevRead' as const, read, suppressed: [], unchecked: false },
		].reduce(checkinReducer, createCheckin(1000));
		expect(s.heard.found.some((f) => f.name === 'fitness')).toBe(false);
	});
});
