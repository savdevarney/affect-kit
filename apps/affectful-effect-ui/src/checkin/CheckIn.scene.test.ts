import { describe, it } from '@effect/vitest';
import { createRating, type Rating } from 'affect-kit/core';
import { Effect } from 'effect';
import { Router } from 'effect/ui';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { checkinReducer, createCheckin, editCheckin, DEFAULT_SETTINGS, strings, type CheckinEvent, type CheckIn as Saved } from '../domain.ts';
import { FollowUp, FollowUpEvents } from '../help/FollowUp.ts';
import { AppRoute } from '../routes.ts';
import { CheckInNoDeps as CheckIn } from './CheckIn.ts';
import { ReadCheckInSettings, ReadNote, ReadStartTime, SaveCheckIn, SaveResult, WarmReaders } from './commands.ts';
import type { CheckInModel } from './model.ts';

// The check-in as a person sees it: which buttons each step offers, what the collection shows, and
// the help that's always one tap away. Commands are answered by hand; states are given directly.
const s = strings.checkin;
const route = AppRoute.CheckIn({ params: {}, search: {} });
const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

const calm: Rating = createRating({ face: { v: 0.3, a: -0.2 }, labels: [{ name: 'calm', level: 1 }] });

const scene = () =>
	HtmlScene.make(CheckIn, { route, theme: 'light' }).pipe(
		Effect.map((page) => page.resolve(ReadStartTime, 1000).resolve(ReadCheckInSettings, { settings: DEFAULT_SETTINGS, jevAvailable: false })),
	);

/** The flow after these reducer events, as the Model's. */
const flowAfter = (...events: CheckinEvent[]) => events.reduce(checkinReducer, createCheckin(1000));
const withFlow = (...events: CheckinEvent[]) => (model: CheckInModel): CheckInModel => ({ ...model, flow: flowAfter(...events) });

describe('step 1', () => {
	it.effect('Next waits for a word; "Just a note" and help are always there', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.expect(Locator.text(s.step1.title))
				.toExist()
				.expect(button(s.step1.next))
				.toBeDisabled()
				.expect(button(s.step1.justANote))
				.toExist()
				.given((model) => ({ ...model, stepRating: calm }))
				.expect(button(s.step1.next))
				.toHaveAttributes({ disabled: false });
		}),
	);
});

describe('step 2', () => {
	it.effect('writing: Save until there are words to read, then Done', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.click(s.step1.justANote)
				.resolve(WarmReaders, undefined)
				.expect(Locator.text(s.step2.noteOnlyTitle))
				.toExist()
				.expect(button(s.step2.addHowYouFeel))
				.toExist()
				.expect(button(s.step2.save))
				.toBeDisabled()
				.type(HtmlLocator.role('textbox', { name: s.step2.promptNoFeeling }), 'Long day.')
				.expect(button(s.step2.done))
				.toExist()
				// The privacy line is for the heard moment: the note hasn't been read yet.
				.expect(Locator.text(s.step2.privacy))
				.toBeAbsent()
				.click(s.step2.done)
				.expectExact(ReadNote)
				.resolve(ReadNote, { model: null, thresholds: null, jevUnavailable: false })
				.expectExact(SaveCheckIn)
				.resolve(SaveCheckIn, SaveResult.Failed());
		}),
	);

	it.effect('after Done: the quote, the collection, and Save', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.given(withFlow({ type: 'next', rating: calm }, { type: 'type', text: 'Slept terribly, the storm kept me up all night.' }, { type: 'done', suggest: true, suppressed: [] }))
				.expect(button(`${s.step2.fieldLabel}. ${s.step2.tapToEdit}`))
				.toExist()
				.expect(button(s.collection.tapForStronger('calm', 'a little')))
				.toExist()
				.expect(button(s.collection.takeOff('sleep')))
				.toExist()
				.expect(button(s.collection.takeOff('weather')))
				.toExist()
				.expect(button(s.collection.addArea))
				.toExist()
				.expect(Locator.text(s.step2.privacy))
				.toExist()
				.expect(button(s.step2.save))
				.toHaveAttributes({ disabled: false });
		}),
	);

	it.effect('taking off an area offers undo', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.given(withFlow({ type: 'justANote' }, { type: 'type', text: 'Slept terribly, the storm kept me up all night.' }, { type: 'done', suggest: true, suppressed: [] }))
				.click(button(s.collection.takeOff('sleep')))
				.expect(Locator.text(s.undo.tookOff('sleep')))
				.toExist()
				.expect(button(s.collection.takeOff('sleep')))
				.toBeAbsent()
				.click(s.undo.undo)
				.expect(button(s.collection.takeOff('sleep')))
				.toExist();
		}),
	);

	it.effect('an edit says so, and saves changes', () =>
		Effect.gen(function* () {
			const saved: Saved = { id: 'c1', at: 500, timeZone: 'UTC', rating: null, note: 'Rain all day.', found: [], updatedAt: 500 };
			const page = yield* scene();
			page
				.given((model) => ({ ...model, editing: saved, flow: editCheckin(saved) }))
				.expect(Locator.text(strings.entry.edit))
				.toExist()
				.expect(button(strings.entry.save))
				.toExist();
		}),
	);

	it.effect('a failed save says so', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.given((model) => ({ ...withFlow({ type: 'justANote' }, { type: 'type', text: 'Long day.' })(model), saveFailed: true }))
				.expect(HtmlLocator.role('alert'))
				.toHaveText(s.saveFailed);
		}),
	);
});

describe('the follow-up', () => {
	it.effect('a note that raised help shows its screen in place of the note; its Done lands on the log', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.given((model) => ({ ...withFlow({ type: 'justANote' }, { type: 'type', text: 'i want to die' })(model), followUp: 'screen-a', saved: { id: 'h', at: 0, timeZone: 'UTC', rating: null, note: 'i want to die', found: [], updatedAt: 0 } }))
				.expect(HtmlLocator.role('textbox'))
				.toBeAbsent()
				.childEmit(FollowUp, 'follow-up', FollowUpEvents.Done())
				.expectExact(Router.Push)
				.resolve(Router.Push, 'navigated');
		}),
	);
});
