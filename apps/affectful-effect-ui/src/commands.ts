import { Clock, Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

import { CheckIns, CheckInsTag } from './CheckIns.ts';
import { dayIn, RatingSchema, type CheckIn } from './domain.ts';
import { CheckInMessage } from './model.ts';

// Reading the clock is a side effect too, so update asks for it as data and a Story test answers
// with a fixed time. Clock is a framework service, so this needs no Layer.
export const GetStartTime = Command.make('affectful/GetStartTime', {}, () =>
	Clock.currentTimeMillis.pipe(Effect.map((at) => CheckInMessage.GotStartTime({ at }))),
);

// The device's day and colour scheme, read once the page runs in the browser. Commands never run
// during a prerender, so the server renders the page without them.
export const ReadDevice = Command.make('affectful/ReadDevice', {}, () =>
	Clock.currentTimeMillis.pipe(
		Effect.map((now) =>
			CheckInMessage.GotDevice({ today: dayIn(now), theme: globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' }),
		),
	),
);

// The one write. It builds the check-in (id, time, time zone) and saves it on the device; nothing
// leaves it. A typed failure becomes FailedSaveCheckIn, and a save invalidates every check-in query.
export class SaveCheckIn extends Command.Service<SaveCheckIn>()('affectful/SaveCheckIn', {
	args: { rating: Schema.NullOr(RatingSchema), note: Schema.NullOr(Schema.String), startedAt: Schema.NullOr(Schema.Number) },
	success: CheckInMessage,
	invalidates: () => [CheckInsTag],
}) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const checkIns = yield* CheckIns;
			return ({ rating, note, startedAt }) =>
				Effect.gen(function* () {
					const now = yield* Clock.currentTimeMillis;
					const checkIn: CheckIn = {
						id: crypto.randomUUID(),
						at: startedAt ?? now,
						timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
						rating,
						note,
						found: [],
						updatedAt: now,
					};
					yield* checkIns.put(checkIn);
					return checkIn;
				}).pipe(
					Effect.match({
						onSuccess: (checkIn) => CheckInMessage.SucceededSaveCheckIn({ checkIn }),
						onFailure: () => CheckInMessage.FailedSaveCheckIn(),
					}),
				);
		}),
	);
}
