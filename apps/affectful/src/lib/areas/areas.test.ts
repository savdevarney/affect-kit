import { describe, expect, it } from 'vitest';
import type { SuppressedPair } from 'affect-kit/text';
import { cut } from 'affect-kit/text';
import { AREAS, SUGGESTED_AREAS, areaClassifier, suggestAreas } from './areas';
import { hybridCut } from './hybrid';

// Notes in the shape people write them. How good the lists are is eval/'s job (pnpm eval).
const NOTES = [
	'Slept terribly, the storm kept me up all night.',
	'Big fight with my partner about money again.',
	'Long day at work, boss was on my case, then no sleep.',
	'Rain all day so I skipped my run and stayed in bed.',
	'My work partner covered for me in the meeting, thank goodness.',
	'Feeling under the weather, think it is a cold coming on.',
	'Date night with my husband, finally slept well after.',
	'Nothing to do with work, just tired and the weather is grim.',
	'Fine.',
	'Sleeping on it before I decide about the job offer.',
	'Kids were up at five, family chaos, and it is snowing.',
	'Gym then a long walk in the sunshine, slept like a log.',
];


const shown = (note: string) => suggestAreas(note).shown.map((c) => c.name);

describe('suggestAreas', () => {
	it('never suggests an area that has not passed its grade', () => {
		for (const note of NOTES) for (const name of shown(note)) expect(SUGGESTED_AREAS).toContain(name);
	});

	it('reads the lists for idioms and set-asides', () => {
		expect(shown('My work partner covered for me in the meeting today')).toEqual([]);
		expect(shown('Sleeping on it before I decide about the offer')).toEqual([]);
		expect(shown('Slept terribly, the storm kept me up all night.')).toEqual(expect.arrayContaining(['sleep', 'weather']));
	});

	it('has the 20 areas, with the suggested ones among them', () => {
		expect(AREAS).toHaveLength(20);
		for (const name of SUGGESTED_AREAS) expect(AREAS).toContain(name);
	});
});

describe('suggestAreas with the note model', () => {
	const names = AREAS as readonly string[];
	const thresholds = {
		areas: [...names],
		alone: Object.fromEntries(names.map((name) => [name, 0.9])),
		agree: Object.fromEntries(names.map((name) => [name, 0.5])),
	};
	const read = (note: string, probs: Record<string, number>, spans: Record<string, string>) => ({
		probs: names.map((name) => probs[name] ?? 0),
		spans: Object.fromEntries(Object.entries(spans).map(([name, text]) => [name, [{ start: note.indexOf(text), end: note.indexOf(text) + text.length }]])),
	});
	const shown = (note: string, model: ReturnType<typeof read>, suppressed: SuppressedPair[] = []) =>
		suggestAreas(note, { model, thresholds, suppressed }).shown.map((c) => c.name);

	it('lets the model suggest only the hybrid areas', () => {
		const note = 'Argued with my wife about chores, then I slept badly';
		const got = shown(note, read(note, { partner: 0.95, tasks: 0.99, sleep: 0.1 }, { partner: 'my wife', tasks: 'chores' }));
		expect(got).toContain('partner'); // the lists and the model agree on "wife"
		expect(got).not.toContain('sleep'); // the lists found it, but the model disagrees
		expect(got).not.toContain('tasks'); // not a hybrid area, so the model can't add it
	});

	it('reads weather with the model too: the lists find it, the model has to agree', () => {
		const note = 'Argued with my wife about chores and it was snowing';
		expect(shown(note, read(note, { partner: 0.95, weather: 0.6 }, { partner: 'my wife' }))).toEqual(['partner', 'weather']);
		expect(shown(note, read(note, { partner: 0.95, weather: 0.1 }, { partner: 'my wife' }))).toEqual(['partner']);
	});

	it('suggests nothing for work from the model, since it came off', () => {
		const note = 'Long day, my manager moved the deadline again';
		expect(shown(note, read(note, { work: 0.99 }, { work: 'my manager' }))).not.toContain('work');
	});

	it('holds back the model’s own words when the person took off a phrase inside them', () => {
		const note = 'Argued with my wife about chores, then I slept badly';
		const suppressed: SuppressedPair[] = [{ kind: 'area', name: 'partner', phrase: 'wife' }];
		expect(shown(note, read(note, { partner: 0.95 }, { partner: 'my wife' }), suppressed)).not.toContain('partner');
	});
});

describe('the literal-words rule (off in the app until graded on a sealed set)', () => {
	const note = 'Argued with my wife about chores and it was snowing all day';
	const names = AREAS as readonly string[];
	const t = { areas: [...names], alone: Object.fromEntries(names.map((n) => [n, null])), agree: Object.fromEntries(names.map((n) => [n, 0.05])) };
	const lists = cut(areaClassifier.classify(note), note);
	const read = (weather: number) => ({ probs: names.map((n) => (n === 'weather' ? weather : n === 'partner' ? 0.9 : 0)), spans: {} });
	const shown = (weather: number, literal: boolean) => hybridCut(note, lists, read(weather), t, () => true, { literal }).shown.map((c) => c.name);

	it('lets a plain "snowing" through unless the model is all but sure it is not weather', () => {
		expect(shown(0.008, false)).not.toContain('weather');
		expect(shown(0.008, true)).toContain('weather');
		expect(shown(0.0005, true)).not.toContain('weather');
	});

	it('leaves idioms to the model: "rain check" is not a literal word', () => {
		const idiom = 'rain check on drinks with jess';
		const l = cut(areaClassifier.classify(idiom), idiom);
		expect(hybridCut(idiom, l, read(0.008), t, () => true, { literal: true }).shown.map((c) => c.name)).not.toContain('weather');
	});
});
