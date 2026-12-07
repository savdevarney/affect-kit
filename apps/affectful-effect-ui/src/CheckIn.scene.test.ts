import { it } from '@effect/vitest';
import { createRating } from 'affect-kit/core';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { CheckInFlowNoDeps as CheckInFlow } from './CheckIn.ts';
import { GetStartTime, ReadDevice, SaveCheckIn } from './commands.ts';
import { strings, type CheckIn } from './domain.ts';
import { Rater } from './elements.ts';
import { CheckInMessage } from './model.ts';

// A Scene renders the real view and drives it as a person would (clicks, the rater's events,
// typing), with Commands still resolved by hand. The Story tests cover the rules; this covers the
// views and their wiring.
const s = strings.checkin;
const joy = createRating({ face: { v: 0.8, a: 0.4 }, labels: [{ name: 'joy', level: 2 }] });
const earlier: CheckIn = { id: 'e', at: Date.parse('2026-12-06T09:00:00Z'), timeZone: 'UTC', rating: null, note: 'coffee first', found: [], updatedAt: 0 };

it.effect('a whole check-in: rate, write, save, and back to today’s list', () =>
	Effect.gen(function* () {
		const scene = yield* HtmlScene.make(CheckInFlow, {});
		scene
			.resolve(ReadDevice, CheckInMessage.GotDevice({ today: '2026-12-06', theme: 'light' }))
			.given((model) => model, { checkIns: [earlier] })
			.expect(Locator.text('coffee first'))
			.toExist()
			.click(`+ ${strings.nav.checkIn}`)
			.resolve(GetStartTime, CheckInMessage.GotStartTime({ at: earlier.at + 60_000 }))
			.expect(Locator.text(s.step1.next))
			.toBeDisabled()
			.fireElement(Rater, Locator.tag('affect-kit-rater'), 'change', joy)
			.expect(Locator.text(s.step1.next))
			.toBeDisabled(false)
			.click(s.step1.next)
			.type(Locator.tag('textarea'), 'walked the dog')
			.click(s.step2.save)
			.expectExact(SaveCheckIn)
			.expect(Locator.text(s.step2.save))
			.toBeDisabled();
		const checkIn: CheckIn = { ...earlier, id: 'n', at: earlier.at + 60_000, rating: joy, note: 'walked the dog' };
		// SaveCheckIn invalidated the list; the refetch brings the new check-in.
		scene
			.resolve(SaveCheckIn, CheckInMessage.SucceededSaveCheckIn({ checkIn }))
			.given((model) => model, { checkIns: [earlier, checkIn] })
			.expect(Locator.text('walked the dog'))
			.toExist()
			.expect(Locator.text('Saved'))
			.toExist()
			.expect(Locator.text(`+ ${strings.nav.checkIn}`))
			.toExist();
	}),
);

it.effect('a failed save says so and keeps what was typed', () =>
	Effect.gen(function* () {
		const scene = yield* HtmlScene.make(CheckInFlow, {});
		scene
			.resolve(ReadDevice, CheckInMessage.GotDevice({ today: '2026-12-06', theme: 'light' }))
			.given((model) => model, { checkIns: [] })
			.click(`+ ${strings.nav.checkIn}`)
			.resolve(GetStartTime, CheckInMessage.GotStartTime({ at: 0 }))
			.click(s.step1.justANote)
			.type(Locator.tag('textarea'), 'just this')
			.click(s.step2.save)
			.resolve(SaveCheckIn, CheckInMessage.FailedSaveCheckIn())
			.expect(Locator.text(s.saveFailed))
			.toExist()
			.expect(Locator.tag('textarea'))
			.toHaveValue('just this');
	}),
);
