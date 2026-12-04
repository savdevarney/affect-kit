import { describe, expect, it, vi } from 'vitest';
import { readWithJev } from './jev-client';
import { AREAS, jevAdditions } from './areas';

const okRead = () => new Response(JSON.stringify({ probs: AREAS.map(() => 0), clause: AREAS.map(() => null), model: 'jev-test' }), { status: 200 });

describe('Read with Jev', () => {
	it('never sends a note the crisis check raises, at any level', async () => {
		const send = vi.fn(async () => okRead());
		const token = vi.fn(async () => 'token');
		for (const note of ['i want to die', "I just can't go on like this", "I'm not suicidal anymore"]) {
			expect(await readWithJev(note, null, 1000, send, token)).toBeNull();
		}
		expect(send).not.toHaveBeenCalled();
		expect(token).not.toHaveBeenCalled();
	});

	it('never sends when a hopeless feeling was chosen', async () => {
		const send = vi.fn(async () => okRead());
		const rating = { labels: [{ name: 'hopeless', level: 1 }] } as never;
		expect(await readWithJev('long day at the office', rating, 1000, send, async () => 't')).toBeNull();
		expect(send).not.toHaveBeenCalled();
	});

	it('sends an ordinary note once, with a Turnstile token', async () => {
		const send = vi.fn(async () => okRead());
		const read = await readWithJev('rained all day, slept badly', null, 1000, send, async () => 'tok');
		expect(send).toHaveBeenCalledOnce();
		expect(send).toHaveBeenCalledWith({ text: 'rained all day, slept badly', turnstile: 'tok' });
		expect(read?.model).toBe('jev-test');
	});

	it('is quietly null on a failure or past the budget', async () => {
		expect(await readWithJev('rained all day', null, 1000, async () => new Response('', { status: 503 }), async () => 't')).toBeNull();
		expect(await readWithJev('rained all day', null, 20, () => new Promise(() => {}), async () => 't')).toBeNull();
	});
});

describe('jevAdditions', () => {
	const note = 'storm all night, then the vp moved my deadline';
	const read = (on: Record<string, [number, string]>) => ({
		probs: AREAS.map((a) => on[a]?.[0] ?? 0),
		clause: AREAS.map((a) => {
			const text = on[a]?.[1];
			return text ? { text, start: note.indexOf(text), end: note.indexOf(text) + text.length } : null;
		}),
	});
	const plan = { work: { use: 'union' as const, threshold: 0.9 }, weather: { use: 'union' as const, threshold: 0.9 } };

	it('adds what the plan allows, with the clause, strongest first, only into room left in the cut', () => {
		const r = read({ work: [0.95, 'then the vp moved my deadline'], weather: [0.99, 'storm all night'], tasks: [0.99, 'storm all night'] });
		expect(jevAdditions(note, r, new Set(), { shownAreas: 0, plan }).map((c) => c.name)).toEqual(['weather', 'work']);
		expect(jevAdditions(note, r, new Set(), { shownAreas: 2, plan }).map((c) => c.name)).toEqual(['weather']);
		expect(jevAdditions(note, r, new Set(['weather']), { shownAreas: 1, plan }).map((c) => c.name)).toEqual(['work']);
	});

	it('holds back an area from words the person took it off', () => {
		const r = read({ work: [0.95, 'then the vp moved my deadline'] });
		const suppressed = [{ kind: 'area' as const, name: 'work', phrase: 'deadline' }];
		expect(jevAdditions(note, r, new Set(), { shownAreas: 0, plan, suppressed })).toEqual([]);
	});

	it('adds unchecked Labs areas only when asked, after the checked ones, never pushing one out', () => {
		const r = read({ work: [0.95, 'then the vp moved my deadline'], weather: [0.99, 'storm all night'], fitness: [0.97, 'storm all night'] });
		const uncheckedPlan = { fitness: { threshold: 0.9, precision: 0.855 } };
		const names = (o: { shownAreas: number; unchecked?: boolean }) =>
			jevAdditions(note, r, new Set(), { ...o, plan, uncheckedPlan }).map((c) => [c.name, c.checked]);
		expect(names({ shownAreas: 0 })).toEqual([['weather', true], ['work', true]]);
		expect(names({ shownAreas: 0, unchecked: true })).toEqual([['weather', true], ['work', true], ['fitness', false]]);
		expect(names({ shownAreas: 1, unchecked: true })).toEqual([['weather', true], ['work', true]]);
	});
});
