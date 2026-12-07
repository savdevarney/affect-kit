import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { CheckInSchema, RatingSchema } from './domain.ts';

export const Theme = Schema.Literals(['light', 'dark']);

// Messages are facts, verb first in the past tense: what the person did, or what a Command found.
export const CheckInMessage = UiSchema.TaggedEnum({
	GotToday: { today: Schema.String },
	ClickedStartCheckIn: {},
	GotStartTime: { at: Schema.Number },
	ClickedClose: {},
	ChangedRating: { rating: RatingSchema },
	RevealedWords: {},
	ClickedNext: {},
	ClickedJustANote: {},
	UpdatedNote: { text: Schema.String },
	ClickedSave: {},
	SucceededSaveCheckIn: { checkIn: CheckInSchema },
	FailedSaveCheckIn: {},
	ClickedDone: {},
});
export type CheckInMessage = typeof CheckInMessage.Type;

/** What the safety check can raise after a save, from the Svelte app's help-level.ts. */
export const FollowUpKind = Schema.Literals(['possible', 'possible-medical', 'screen-a', 'screen-b']);
export type FollowUpKind = typeof FollowUpKind.Type;

// One screen at a time, each with only its own state: "saving" can't exist on the home screen, and a
// half-typed note can't leak into the rater. Impossible states aren't representable.
export const Screen = UiSchema.TaggedEnum({
	Home: {},
	Rate: { rating: Schema.NullOr(RatingSchema), wordsRevealed: Schema.Boolean },
	Write: { rating: Schema.NullOr(RatingSchema), note: Schema.String, saving: Schema.Boolean, saveFailed: Schema.Boolean },
	FollowUp: { kind: FollowUpKind },
});
export type Screen = typeof Screen.Type;

// The Model holds only what the person did here, and what the device said once the page started.
// The saved check-ins live in the ListCheckIns query's result, which the runtime keeps beside it.
export const CheckInModel = Schema.Struct({
	// The device's day. A prerender on the server doesn't know it, so it arrives in the browser
	// (GotToday); until then `today` is null and today's list isn't shown.
	today: Schema.NullOr(Schema.String),
	screen: Screen,
	startedAt: Schema.NullOr(Schema.Number),
	savedId: Schema.NullOr(Schema.String),
});
export type CheckInModel = typeof CheckInModel.Type;

/** From the App: the system's light or dark, for faces and chips. */
export const CheckInProps = Schema.Struct({ theme: Theme });
