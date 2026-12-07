import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { CheckInSchema, RatingSchema } from './domain.ts';

export const Theme = Schema.Literals(['light', 'dark']);

// Messages are facts, verb first in the past tense: what the person did, or what a Command found.
export const CheckInMessage = UiSchema.TaggedEnum({
	GotDevice: { today: Schema.String, theme: Theme },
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
	// The device's day and colour scheme. A prerender on the server knows neither, so they arrive
	// in the browser (GotDevice); until then `today` is null and today's list isn't shown.
	today: Schema.NullOr(Schema.String),
	theme: Theme,
	screen: Screen,
	startedAt: Schema.NullOr(Schema.Number),
	savedId: Schema.NullOr(Schema.String),
});
export type CheckInModel = typeof CheckInModel.Type;
