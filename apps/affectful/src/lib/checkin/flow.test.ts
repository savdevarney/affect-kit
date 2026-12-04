import { createRating, type Rating } from 'affect-kit/core';
import { describe, expect, it } from 'vitest';
import { canSave, checkinReducer, collection, createCheckin, editCheckin, toCheckIn, type CheckinEvent, type CheckinState } from './flow';

const rating = (...labels: Array<[string, 1 | 2 | 3]>): Rating =>
	createRating({ face: { v: -0.4, a: 0.5 }, labels: labels.map(([name, level]) => ({ name, level })) as Rating['labels'] });

const run = (...events: CheckinEvent[]): CheckinState => events.reduce(checkinReducer, createCheckin(1000));
const done: CheckinEvent = { type: 'done', suggest: true, suppressed: [] };
const areaNames = (s: CheckinState) => collection(s).areas.map((a) => a.name);

describe('the check-in', () => {
	it('goes from the face to the note, then reads the note at Done', () => {
		const s = run(
			{ type: 'next', rating: rating(['overwhelmed', 2]) },
			{ type: 'type', text: 'Slept terribly, the storm kept me up all night.' },
			done,
		);
		expect(s.phase).toBe('heard');
		expect(areaNames(s)).toEqual(expect.arrayContaining(['sleep', 'weather']));
		expect(collection(s).feelings.map((f) => f.name)).toEqual(['overwhelmed']);
	});

	it('suggests nothing when suggestions are off', () => {
		const s = run({ type: 'justANote' }, { type: 'type', text: 'Slept terribly, the storm kept me up all night.' }, { ...done, suggest: false });
		expect(areaNames(s)).toEqual([]);
	});

	it('shows nothing from the note when it raises help, or a hopeless-family word was chosen', () => {
		const indirect = run({ type: 'justANote' }, { type: 'type', text: "Slept badly again and I just can't go on like this." }, done);
		expect(areaNames(indirect)).toEqual([]);
		expect(indirect.heard.withdrawn).toBe(true);

		const hopeless = run({ type: 'next', rating: rating(['hopeless', 1]) }, { type: 'type', text: 'Slept terribly, the storm kept me up all night.' }, done);
		expect(areaNames(hopeless)).toEqual([]);
	});

	it('"Just a note" drops the face', () => {
		const s = run({ type: 'justANote' });
		expect(s.path).toBe('note');
		expect(s.rating).toBeNull();
	});

	it('taps a feeling stronger, 1 → 2 → 3 → 1', () => {
		let s = run({ type: 'next', rating: rating(['calm', 1]) });
		const level = () => s.rating!.labels[0]!.level;
		s = checkinReducer(s, { type: 'stronger', name: 'calm' });
		expect(level()).toBe(2);
		s = checkinReducer(s, { type: 'stronger', name: 'calm' });
		s = checkinReducer(s, { type: 'stronger', name: 'calm' });
		expect(level()).toBe(1);
	});

	it('removing the last word takes the face with it, and undo brings both back', () => {
		let s = run({ type: 'next', rating: rating(['calm', 2]) });
		s = checkinReducer(s, { type: 'removeFeeling', name: 'calm' });
		expect(s.rating).toBeNull();
		expect(s.undo?.message).toEqual({ kind: 'removedLastWord' });
		s = checkinReducer(s, { type: 'undo' });
		expect(s.rating?.face).toEqual({ v: -0.4, a: 0.5 });
		expect(s.rating?.labels.map((l) => l.name)).toEqual(['calm']);
	});

	it('takes an area off, records the dismissal at save, and undo puts it back', () => {
		let s = run({ type: 'justANote' }, { type: 'type', text: 'Slept terribly, the storm kept me up all night.' }, done);
		s = checkinReducer(s, { type: 'takeOff', name: 'weather' });
		expect(areaNames(s)).not.toContain('weather');
		expect(toCheckIn(s, { id: 'x', now: 2000, timeZone: 'UTC' }).dismissals.map((d) => d.name)).toEqual(['weather']);
		s = checkinReducer(s, { type: 'undo' });
		expect(areaNames(s)).toContain('weather');
	});

	it('adds an area by hand', () => {
		const s = run({ type: 'justANote' }, { type: 'type', text: 'A quiet one.' }, done, { type: 'addArea', name: 'hobbies' });
		expect(areaNames(s)).toEqual(['hobbies']);
	});

	it('saves the note as written, with when and where it was made', () => {
		const text = '  Slept terribly, the storm kept me up all night.\n';
		const s = run({ type: 'next', rating: rating(['tired', 2]) }, { type: 'type', text }, done);
		const { checkIn } = toCheckIn(s, { id: 'abc', now: 5000, timeZone: 'America/Los_Angeles' });
		expect(checkIn).toMatchObject({ id: 'abc', at: 1000, updatedAt: 5000, timeZone: 'America/Los_Angeles', note: text });
		expect(checkIn.rating?.labels.map((l) => l.name)).toEqual(['tired']);
	});

	it('has something to save once there is a rating or a note', () => {
		expect(canSave(run({ type: 'justANote' }))).toBe(false);
		expect(canSave(run({ type: 'justANote' }, { type: 'type', text: 'hi' }))).toBe(true);
		expect(canSave(run({ type: 'next', rating: rating(['calm', 1]) }))).toBe(true);
	});
});

describe('editing a saved check-in', () => {
	const saved = toCheckIn(
		run(
			{ type: 'next', rating: rating(['tired', 2]) },
			{ type: 'type', text: 'Slept terribly, the storm kept me up all night.' },
			done,
			{ type: 'takeOff', name: 'weather' },
		),
		{ id: 'a', now: 2000, timeZone: 'America/Los_Angeles' },
	).checkIn;

	it('opens on step 2 after Done, as saved', () => {
		const s = editCheckin(saved);
		expect(s.phase).toBe('heard');
		expect(s.draft).toBe(saved.note);
		expect(areaNames(s)).toEqual(['sleep']);
	});

	it('keeps the id, the moment and the time zone, and marks it edited', () => {
		const s = checkinReducer(editCheckin(saved), { type: 'stronger', name: 'tired' });
		const { checkIn, dismissals } = toCheckIn(s, { id: 'a', now: 9000, timeZone: 'Europe/London', edited: saved });
		expect(checkIn).toMatchObject({ id: 'a', at: 1000, timeZone: 'America/Los_Angeles', updatedAt: 9000, editedAt: 9000 });
		expect(checkIn.rating?.labels[0]?.level).toBe(3);
		// weather was taken off at the first save, so it isn't counted again
		expect(dismissals).toEqual([]);
	});

	it('re-reads an edited note: removed stays removed, and the crisis check runs again', () => {
		let s = checkinReducer(editCheckin(saved), { type: 'edit' });
		s = checkinReducer(s, { type: 'type', text: 'Slept terribly, the storm kept me up all night. Dinner with my partner.' });
		s = checkinReducer(s, done);
		expect(areaNames(s)).toEqual(expect.arrayContaining(['sleep', 'partner']));
		expect(areaNames(s)).not.toContain('weather');
		s = checkinReducer(checkinReducer(s, { type: 'type', text: "I can't go on like this." }), done);
		expect(areaNames(s)).toEqual([]);
	});
});

describe('Done saves when the read adds nothing new (board S10)', () => {
	const doneOn = (text: string, opts: Partial<{ suggest: boolean; first: CheckinEvent[] }> = {}) =>
		run({ type: 'justANote' }, ...(opts.first ?? []), { type: 'type', text }, { ...done, suggest: opts.suggest ?? true });

	it('goes to heard when the read found an area', () => {
		const s = doneOn('Slept terribly again, up most of the night.');
		expect(s.saveNow).toBe(false);
		expect(areaNames(s)).toContain('sleep');
	});

	it('saves in one tap when nothing turns up', () => {
		expect(doneOn('Long day. Glad it’s over.').saveNow).toBe(true);
	});

	it('saves in one tap when the area was already added by hand', () => {
		expect(doneOn('Slept terribly again, up most of the night.', { first: [{ type: 'addArea', name: 'sleep' }] }).saveNow).toBe(true);
	});

	it('saves in one tap with suggestions off', () => {
		expect(doneOn('Slept terribly again, up most of the night.', { suggest: false }).saveNow).toBe(true);
	});

	it('saves when help is raised, so the follow-up shows', () => {
		const s = doneOn("I can't go on like this.");
		expect(s.saveNow).toBe(true);
		expect(s.heard.withdrawn).toBe(true);
	});

	it('an area not yet suggested (work) saves in one tap', () => {
		expect(doneOn('Big review at work, my boss was on my case.').saveNow).toBe(true);
	});
});
