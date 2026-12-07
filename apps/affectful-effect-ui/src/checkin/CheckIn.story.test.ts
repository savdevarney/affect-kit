import { createRating, type Rating } from 'affect-kit/core';
import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Router } from 'effect/ui';
import { Story } from 'effect/ui/testing';

import { AREAS, collection, DEFAULT_SETTINGS, type CheckIn as Saved, type JevNoteRead, type Settings } from '../domain.ts';
import { AppRoute } from '../routes.ts';
import { CheckInNoDeps as CheckIn } from './CheckIn.ts';
import { AskJev, LoadEditing, ReadCheckInSettings, ReadNote, ReadStartTime, SaveCheckIn, SaveResult, WaitForJev, WarmReaders } from './commands.ts';
import { CheckInMessage } from './model.ts';

// The check-in's rules with no DOM, no device and no network: each Command is answered by hand, so
// the order things arrive in is the test's to choose. That's how the Svelte page's races (the model,
// Jev, the wait, a finger on the screen) are pinned down here.

const rating = (...labels: Array<[string, 1 | 2 | 3]>): Rating =>
	createRating({ face: { v: -0.4, a: 0.5 }, labels: labels.map(([name, level]) => ({ name, level })) as Rating['labels'] });

const NOTHING_NEW = 'Long day.';
const FINDS_AREAS = 'Slept terribly, the storm kept me up all night.';
const JEV_ON: Settings = { ...DEFAULT_SETTINGS, jev: true };
const noModel = { model: null, thresholds: null, jevUnavailable: false };

/** Jev's read: education, sure of it, from the whole note. */
const jevRead = (text: string): JevNoteRead => ({
	model: 'jev-test',
	probs: AREAS.map((a) => (a === 'education' ? 0.99 : 0)),
	clause: AREAS.map((a) => (a === 'education' ? { text, start: 0, end: text.length } : null)),
});

const route = (edit?: string) => AppRoute.CheckIn({ params: {}, search: edit === undefined ? {} : { edit } });

/** A check-in past its loading: the start time and settings answered. */
const opened = (settings: Settings = DEFAULT_SETTINGS, jevAvailable = true) =>
	Effect.gen(function* () {
		const s = yield* Story.make(CheckIn, { route: route(), theme: 'light' });
		s.resolve(ReadStartTime, 1000).resolve(ReadCheckInSettings, { settings, jevAvailable });
		return s;
	});

/** On step 2 with a note typed: "Just a note", then the text. */
const writing = (text: string, settings: Settings = DEFAULT_SETTINGS) =>
	Effect.gen(function* () {
		const s = yield* opened(settings);
		s.send(CheckInMessage.ClickedJustANote()).resolve(WarmReaders, undefined).send(CheckInMessage.UpdatedNote({ text }));
		return s;
	});

describe('opening', () => {
	it.effect('a new check-in asks for the time it started and the settings', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(CheckIn, { route: route(), theme: 'light' });
			s.expectExact(ReadStartTime, ReadCheckInSettings);
			s.resolve(ReadStartTime, 1234).resolve(ReadCheckInSettings, { settings: DEFAULT_SETTINGS, jevAvailable: false });
			assert.strictEqual(s.model.flow.startedAt, 1234);
			assert.strictEqual(s.model.flow.phase, 'rate');
		}),
	);

	it.effect('?edit opens the saved check-in on step 2, about the moment it was for', () =>
		Effect.gen(function* () {
			const saved: Saved = { id: 'c1', at: 500, timeZone: 'UTC', rating: null, note: 'Rain all day.', found: [], updatedAt: 500 };
			const s = yield* Story.make(CheckIn, { route: route('c1'), theme: 'light' });
			s.expectExact(ReadStartTime, ReadCheckInSettings, LoadEditing);
			assert.deepStrictEqual(s.pending[2]?.command.args, { id: 'c1' });
			s.resolve(LoadEditing, saved).resolve(ReadStartTime, 9999).resolve(ReadCheckInSettings, { settings: DEFAULT_SETTINGS, jevAvailable: false });
			assert.strictEqual(s.model.flow.phase, 'heard');
			assert.strictEqual(s.model.flow.draft, 'Rain all day.');
			assert.strictEqual(s.model.flow.startedAt, 500);
		}),
	);
});

describe('step 1', () => {
	it.effect('Next waits for a chosen word, then opens the note and warms the readers', () =>
		Effect.gen(function* () {
			const s = yield* opened();
			s.send(CheckInMessage.ClickedNext());
			assert.strictEqual(s.model.flow.phase, 'rate');
			s.send(CheckInMessage.ChangedStepRating({ rating: rating(['calm', 1]) })).send(CheckInMessage.ClickedNext());
			s.expectExact(WarmReaders);
			assert.deepStrictEqual(s.pending[0]?.command.args, { jev: false });
			s.resolve(WarmReaders, undefined);
			assert.strictEqual(s.model.flow.phase, 'write');
		}),
	);

	it.effect('with suggestions off, nothing is warmed', () =>
		Effect.gen(function* () {
			const s = yield* opened({ ...DEFAULT_SETTINGS, suggest: false });
			s.send(CheckInMessage.ClickedJustANote()).expectExact();
			assert.strictEqual(s.model.flow.phase, 'write');
		}),
	);

	it.effect('close goes back to the log, and ends the session', () =>
		Effect.gen(function* () {
			const s = yield* opened();
			s.send(CheckInMessage.ClickedClose()).expectExact(Router.Push);
			assert.deepInclude(s.pending[0]?.command.args, { route: AppRoute.Today({ params: {}, search: {} }) });
			s.resolve(Router.Push, 'navigated');
			assert.strictEqual(s.model.session, 1);
		}),
	);
});

describe('Done, with Jev off', () => {
	it.effect('reads the note; with nothing new it saves at once and lands on the log', () =>
		Effect.gen(function* () {
			const s = yield* writing(NOTHING_NEW);
			s.send(CheckInMessage.ClickedDone()).expectExact(ReadNote);
			assert.deepStrictEqual(s.pending[0]?.command.args, { text: NOTHING_NEW, suggest: true });
			s.resolve(ReadNote, noModel).expectExact(SaveCheckIn);
			assert.strictEqual(s.model.saving, true);
			const saved: Saved = { id: 'n1', at: 1000, timeZone: 'UTC', rating: null, note: NOTHING_NEW, found: [], updatedAt: 2000 };
			s.resolve(SaveCheckIn, SaveResult.Saved({ checkIn: saved })).expectExact(Router.Push);
			assert.deepInclude(s.pending[0]?.command.args, { route: AppRoute.Today({ params: {}, search: { day: '1970-01-01', saved: 'n1' } }) });
			s.resolve(Router.Push, 'navigated');
		}),
	);

	it.effect('when the note finds something new, the heard moment shows and Save is the next tap', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).expectExact();
			assert.strictEqual(s.model.flow.phase, 'heard');
			assert.includeMembers(
				collection(s.model.flow).areas.map((a) => a.name),
				['sleep', 'weather'],
			);
			s.send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn);
			s.resolve(SaveCheckIn, SaveResult.Failed());
		}),
	);

	it.effect('an answer from an earlier Done is dropped', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS);
			s.send(CheckInMessage.ClickedDone()).keepPending(ReadNote).send(CheckInMessage.ClickedDone()).keepPending(ReadNote);
			assert.strictEqual(s.pending.length, 2);
			assert.strictEqual(s.model.session, 2);
			// The first Done's read lands late: nothing happens.
			s.resolve(ReadNote, noModel);
			assert.strictEqual(s.model.flow.phase, 'write');
			s.resolve(ReadNote, noModel);
			assert.strictEqual(s.model.flow.phase, 'heard');
		}),
	);

	it.effect('a failed save says so and keeps everything; Save tries again', () =>
		Effect.gen(function* () {
			const s = yield* writing(NOTHING_NEW);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).resolve(SaveCheckIn, SaveResult.Failed());
			assert.isTrue(s.model.saveFailed);
			assert.isFalse(s.model.saving);
			assert.strictEqual(s.model.flow.draft, NOTHING_NEW);
			s.send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn);
			assert.isFalse(s.model.saveFailed);
			s.resolve(SaveCheckIn, SaveResult.Failed());
		}),
	);

	it.effect('a second Save while one is running does nothing', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel);
			s.send(CheckInMessage.ClickedSave()).keepPending(SaveCheckIn).send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn);
			s.resolve(SaveCheckIn, SaveResult.Failed());
		}),
	);

	it.effect('a note that raises help shows its follow-up screen; Done there lands on the log', () =>
		Effect.gen(function* () {
			const text = "I just can't go on like this";
			const s = yield* writing(text);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).expectExact(SaveCheckIn);
			const saved: Saved = { id: 'h1', at: 1000, timeZone: 'UTC', rating: null, note: text, found: [], updatedAt: 2000 };
			s.resolve(SaveCheckIn, SaveResult.Saved({ checkIn: saved })).expectExact();
			assert.strictEqual(s.model.followUp, 'possible');
			s.send(CheckInMessage.FinishedFollowUp()).expectExact(Router.Push);
			s.resolve(Router.Push, 'navigated');
		}),
	);
});

describe('Done, with Read with Jev on', () => {
	const text = 'Studied for my exam all day.';

	it.effect('asks Jev and the model together', () =>
		Effect.gen(function* () {
			const s = yield* writing(text, JEV_ON);
			s.send(CheckInMessage.ClickedDone()).expectExact(AskJev, ReadNote);
			assert.deepStrictEqual(s.pending[0]?.command.args, { text, rating: null });
			s.resolve(ReadNote, noModel).resolve(WaitForJev, undefined).resolve(SaveCheckIn, SaveResult.Failed()).resolve(AskJev, null);
		}),
	);

	it.effect('with nothing new from the hybrid, Done waits for Jev, and saves without it when the wait ends', () =>
		Effect.gen(function* () {
			const s = yield* writing(text, JEV_ON);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).expectExact(AskJev, WaitForJev);
			assert.isTrue(s.model.reading);
			s.resolve(WaitForJev, undefined).expectExact(AskJev, SaveCheckIn);
			assert.isFalse(s.model.reading);
			// Jev's late answer belongs to the session the save ended: the saved check-in doesn't change.
			const before = s.model.flow;
			s.resolve(AskJev, jevRead(text));
			assert.strictEqual(s.model.flow, before);
			s.resolve(SaveCheckIn, SaveResult.Failed());
		}),
	);

	it.effect('Jev answering inside the wait joins the heard moment instead of saving', () =>
		Effect.gen(function* () {
			const s = yield* writing(text, JEV_ON);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).resolve(AskJev, jevRead(text));
			assert.isFalse(s.model.reading);
			assert.include(
				collection(s.model.flow).areas.map((a) => a.name),
				'education',
			);
			// Something new: no save; the wait's end is a no-op now.
			s.expectExact(WaitForJev).resolve(WaitForJev, undefined).expectExact();
		}),
	);

	it.effect('an answer that comes before the model’s read is held for it', () =>
		Effect.gen(function* () {
			const s = yield* writing(text, JEV_ON);
			s.send(CheckInMessage.ClickedDone()).resolve(AskJev, jevRead(text));
			assert.strictEqual(s.model.flow.phase, 'write');
			s.resolve(ReadNote, noModel).expectExact();
			assert.include(
				collection(s.model.flow).areas.map((a) => a.name),
				'education',
			);
		}),
	);

	it.effect('when Jev was down lately, Done saves without waiting', () =>
		Effect.gen(function* () {
			const s = yield* writing(text, JEV_ON);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, { ...noModel, jevUnavailable: true }).expectExact(AskJev, SaveCheckIn);
			s.resolve(SaveCheckIn, SaveResult.Failed()).resolve(AskJev, null);
		}),
	);

	it.effect('after the heard moment, Jev’s areas wait for a finger on the screen to lift', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS, JEV_ON);
			// The hybrid found sleep and weather: the heard moment is up, no wait.
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).expectExact(AskJev);
			assert.strictEqual(s.model.flow.phase, 'heard');
			s.keepPending(AskJev).send(CheckInMessage.PressedPointer()).resolve(AskJev, jevRead(s.model.flow.draft));
			assert.notInclude(
				collection(s.model.flow).areas.map((a) => a.name),
				'education',
			);
			s.send(CheckInMessage.LiftedPointer());
			assert.include(
				collection(s.model.flow).areas.map((a) => a.name),
				'education',
			);
		}),
	);

	it.effect('a held answer is dropped if the session ended before the finger lifted', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS, JEV_ON);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel).expectExact(AskJev);
			s.keepPending(AskJev).send(CheckInMessage.PressedPointer()).resolve(AskJev, jevRead(s.model.flow.draft));
			s.send(CheckInMessage.ClickedSave()).keepPending(SaveCheckIn).send(CheckInMessage.LiftedPointer());
			assert.notInclude(
				collection(s.model.flow).areas.map((a) => a.name),
				'education',
			);
			s.resolve(SaveCheckIn, SaveResult.Failed());
		}),
	);
});

describe('editing the collection', () => {
	it.effect('taking off an area offers undo for 5 s, and each new undo starts the timer over', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel);
			s.send(CheckInMessage.ClickedTakeOff({ name: 'sleep' }));
			assert.deepStrictEqual(s.subscriptions, ['undo-toast:1', 'finger']);
			s.send(CheckInMessage.ClickedTakeOff({ name: 'weather' }));
			assert.deepStrictEqual(s.subscriptions, ['undo-toast:2', 'finger']);
			s.send(CheckInMessage.ClickedUndo());
			assert.include(
				collection(s.model.flow).areas.map((a) => a.name),
				'weather',
			);
			assert.deepStrictEqual(s.subscriptions, ['finger']);
		}),
	);

	it.effect('the "Add how you feel" sheet applies its rating only with words, through "Back to your note"', () =>
		Effect.gen(function* () {
			const s = yield* writing(NOTHING_NEW);
			s.send(CheckInMessage.ClickedRate()).send(CheckInMessage.ChangedSheetRating({ rating: rating(['calm', 2]) })).send(CheckInMessage.RequestedCloseSheet());
			assert.isNull(s.model.flow.rating);
			s.send(CheckInMessage.ClickedRate()).send(CheckInMessage.ClickedBackToNote());
			assert.isNull(s.model.flow.rating);
			s.send(CheckInMessage.ClickedRate()).send(CheckInMessage.ChangedSheetRating({ rating: rating(['calm', 2]) })).send(CheckInMessage.ClickedBackToNote());
			const after = s.model;
			const chosen: Rating | null = after.flow.rating;
			assert.deepStrictEqual(
				chosen?.labels.map((l) => l.name),
				['calm'],
			);
			assert.strictEqual(s.model.sheet, 'none');
		}),
	);

	it.effect('the area picker adds a hand-picked area', () =>
		Effect.gen(function* () {
			const s = yield* writing(FINDS_AREAS);
			s.send(CheckInMessage.ClickedDone()).resolve(ReadNote, noModel);
			s.send(CheckInMessage.ClickedAddArea()).send(CheckInMessage.PickedArea({ name: 'work' }));
			assert.include(
				collection(s.model.flow).areas.map((a) => a.name),
				'work',
			);
			assert.strictEqual(s.model.sheet, 'none');
		}),
	);
});
