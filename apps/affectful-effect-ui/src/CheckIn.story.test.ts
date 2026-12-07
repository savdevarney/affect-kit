import { assert, describe, it } from '@effect/vitest';
import { createRating } from 'affect-kit/core';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { CheckInFlowNoDeps as CheckInFlow } from './CheckIn.ts';
import { GetStartTime, ReadDevice, SaveCheckIn } from './commands.ts';
import type { CheckIn } from './domain.ts';
import { CheckInMessage, Screen, type CheckInModel } from './model.ts';

// Story tests drive update directly: no DOM, no IndexedDB, no clock. A Command stays data until the
// test resolves it with the message the real one would have sent.

const joy = createRating({ face: { v: 0.8, a: 0.4 }, labels: [{ name: 'joy', level: 2 }] });
const faceOnly = createRating({ face: { v: 0.8, a: 0.4 }, labels: [] });

const home: CheckInModel = { today: '2026-12-06', theme: 'light', screen: Screen.Home(), startedAt: null, savedId: null };
const onRate = (rating: typeof joy | null): CheckInModel => ({ ...home, screen: Screen.Rate({ rating, wordsRevealed: false }) });
const onWrite = (note: string, rating: typeof joy | null = joy, saving = false): CheckInModel => ({
	...home,
	startedAt: 1000,
	screen: Screen.Write({ rating, note, saving, saveFailed: false }),
});
const saved = (note: string | null): CheckIn => ({ id: 'a', at: 1000, timeZone: 'UTC', rating: joy, note, found: [], updatedAt: 1000 });

/** A Story on the flow, with the saved-list query answered (empty) so nothing waits on it. */
const story = (model: CheckInModel) => Story.make(CheckInFlow, {}).pipe(Effect.map((s) => s.given(model, { checkIns: [] })));

describe('starting', () => {
	it.effect('the page asks the device for its day and colour scheme, and shows no list until then', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(CheckInFlow, {});
			s.expectExact(ReadDevice);
			assert.isNull(s.model.today);
			s.resolve(ReadDevice, CheckInMessage.GotDevice({ today: '2026-12-06', theme: 'dark' }));
			assert.strictEqual(s.model.today, '2026-12-06');
			assert.strictEqual(s.model.theme, 'dark');
			// The device's check-ins are another test's business: leave their query loading.
			s.keepPending('checkIns');
		}),
	);
});

describe('the rater step', () => {
	it.effect('Check in opens the rater and asks for the time', () =>
		Effect.gen(function* () {
			const s = yield* story(home);
			s.send(CheckInMessage.ClickedStartCheckIn()).expectExact(GetStartTime).resolve(GetStartTime, CheckInMessage.GotStartTime({ at: 1000 }));
			assert.strictEqual(s.model.screen._tag, 'Rate');
			assert.strictEqual(s.model.startedAt, 1000);
		}),
	);

	it.effect('Next does nothing until a word is chosen: a face alone is not a rating', () =>
		Effect.gen(function* () {
			const s = yield* story(onRate(null));
			s.send(CheckInMessage.ChangedRating({ rating: faceOnly })).send(CheckInMessage.ClickedNext());
			assert.strictEqual(s.model.screen._tag, 'Rate');
			s.send(CheckInMessage.ChangedRating({ rating: joy })).send(CheckInMessage.ClickedNext());
			assert.strictEqual(s.model.screen._tag, 'Write');
		}),
	);

	it.effect('Just a note skips the rating', () =>
		Effect.gen(function* () {
			const s = yield* story(onRate(joy));
			s.send(CheckInMessage.ClickedJustANote());
			assert.isTrue(Screen.guards.Write(s.model.screen) && s.model.screen.rating === null);
		}),
	);

	it.effect('rater events that arrive after the step is gone are ignored', () =>
		Effect.gen(function* () {
			const s = yield* story(home);
			s.send(CheckInMessage.ChangedRating({ rating: joy })).send(CheckInMessage.RevealedWords());
			assert.strictEqual(s.model.screen._tag, 'Home');
		}),
	);
});

describe('saving', () => {
	it.effect('Save keeps the note exactly as written and hands the rating to SaveCheckIn', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('  walked the dog '));
			s.send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn);
			assert.deepStrictEqual(s.pending[0]?.command.args, { rating: joy, note: '  walked the dog ', startedAt: 1000 });
			assert.isTrue(Screen.guards.Write(s.model.screen) && s.model.screen.saving);
			s.resolve(SaveCheckIn, CheckInMessage.SucceededSaveCheckIn({ checkIn: saved('  walked the dog ') }));
		}),
	);

	it.effect('a second Save tap while saving does nothing', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('hi', joy, true));
			s.send(CheckInMessage.ClickedSave()).expectNone();
		}),
	);

	it.effect('an empty note with no rating cannot be saved', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('   ', null));
			s.send(CheckInMessage.ClickedSave()).expectNone();
		}),
	);

	it.effect('a whitespace-only note with a rating saves with note null', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('  '));
			s.send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn);
			assert.deepStrictEqual(s.pending[0]?.command.args, { rating: joy, note: null, startedAt: 1000 });
			s.resolve(SaveCheckIn, CheckInMessage.FailedSaveCheckIn());
		}),
	);

	it.effect('a saved check-in lands on home, marked as just saved, when the note raises no help', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('walked the dog', joy, true));
			s.send(CheckInMessage.SucceededSaveCheckIn({ checkIn: saved('walked the dog') }));
			assert.strictEqual(s.model.screen._tag, 'Home');
			assert.strictEqual(s.model.savedId, 'a');
		}),
	);

	it.effect('a failed save keeps the note and says so, so Save can be tried again', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('walked the dog'));
			s.send(CheckInMessage.ClickedSave()).expectExact(SaveCheckIn).resolve(SaveCheckIn, CheckInMessage.FailedSaveCheckIn());
			const screen = s.model.screen;
			assert.isTrue(Screen.guards.Write(screen) && screen.saveFailed && !screen.saving && screen.note === 'walked the dog');
			assert.isNull(s.model.savedId);
		}),
	);
});

// The safety check is the Svelte app's own help-level.ts, called from update after the save.
describe('the safety check after a save', () => {
	it.effect('a medical phrase raises the medical screen, with the note already saved', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('chest pain after my run'));
			s.send(CheckInMessage.SucceededSaveCheckIn({ checkIn: saved('chest pain after my run') }));
			assert.isTrue(Screen.guards.FollowUp(s.model.screen) && s.model.screen.kind === 'possible-medical');
			assert.strictEqual(s.model.savedId, 'a');
			s.send(CheckInMessage.ClickedDone());
			assert.strictEqual(s.model.screen._tag, 'Home');
		}),
	);

	it.effect('an ordinary note raises nothing', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite('sun came out'));
			s.send(CheckInMessage.SucceededSaveCheckIn({ checkIn: saved('sun came out') }));
			assert.strictEqual(s.model.screen._tag, 'Home');
		}),
	);

	it.effect('a check-in with no note raises nothing', () =>
		Effect.gen(function* () {
			const s = yield* story(onWrite(''));
			s.send(CheckInMessage.SucceededSaveCheckIn({ checkIn: saved(null) }));
			assert.strictEqual(s.model.screen._tag, 'Home');
		}),
	);
});
