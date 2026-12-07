// The check-in's Model and messages, apart from its component so the step views can import them.
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { CheckInSchema, CheckinStateSchema, jevMayAdd, JevNoteReadSchema, RatingSchema, SettingsSchema, type Settings } from '../domain.ts';
import { FollowUpKind } from '../help/FollowUp.ts';
import { AppRoute } from '../routes.ts';
import { NoteRead, SaveResult } from './commands.ts';

/** How long the undo toast stays (the Svelte StepNote's 5 s). */
export const TOAST_FOR = '5 seconds';

export const OpenSheet = Schema.Literals(['none', 'rater', 'why', 'picker']);

/** A Jev answer held until the finger that's down lifts, with the session that asked for it. */
const HeldJevRead = Schema.Struct({ session: Schema.Number, read: JevNoteReadSchema });

export const CheckInModel = Schema.Struct({
	flow: CheckinStateSchema,
	/** `/checkin?edit=<id>`: the saved check-in, once it's read. */
	editing: Schema.NullOr(CheckInSchema),
	settings: SettingsSchema,
	jevAvailable: Schema.Boolean,
	/** Step 1's rater: its rating so far, and whether its words have shown. */
	stepRating: Schema.NullOr(RatingSchema),
	revealed: Schema.Boolean,
	sheet: OpenSheet,
	whyName: Schema.NullOr(Schema.String),
	/** The "Add how you feel" sheet's rating so far; applied only by "Back to your note". */
	sheetRating: Schema.NullOr(RatingSchema),
	/**
	 * Every Done is a session; Save, close and a newer Done end it. An answer tagged with an older
	 * session is dropped.
	 */
	session: Schema.Number,
	/** This session's Jev read: asked with Done, and its answer if it came before the model's. */
	jev: Schema.NullOr(Schema.Struct({ modelRead: Schema.Boolean, answered: Schema.Boolean, answer: Schema.NullOr(JevNoteReadSchema) })),
	/** Done is waiting for Jev: "Reading…" where the chips go. */
	reading: Schema.Boolean,
	fingerDown: Schema.Boolean,
	afterFinger: Schema.Array(HeldJevRead),
	/** Bumped each time an edit offers undo, so the toast's timer starts over. */
	toast: Schema.Number,
	saving: Schema.Boolean,
	saveFailed: Schema.Boolean,
	followUp: Schema.NullOr(FollowUpKind),
	saved: Schema.NullOr(CheckInSchema),
});
export type CheckInModel = typeof CheckInModel.Type;

// Messages are facts: what the person did, or what a Command found.
export const CheckInMessage = UiSchema.TaggedEnum({
	GotStartTime: { at: Schema.Number },
	GotSettings: { settings: SettingsSchema, jevAvailable: Schema.Boolean },
	GotEditing: { checkIn: Schema.NullOr(CheckInSchema) },
	// Step 1
	ChangedStepRating: { rating: RatingSchema },
	RevealedWords: {},
	ClickedNext: {},
	ClickedJustANote: {},
	ClickedClose: {},
	// Step 2
	UpdatedNote: { text: Schema.String },
	ClickedQuote: {},
	ClickedFeeling: { name: Schema.String },
	ClickedRemoveFeeling: { name: Schema.String },
	ClickedArea: { name: Schema.String },
	ClickedTakeOff: { name: Schema.String },
	ClickedOffer: { name: Schema.String },
	ClickedUndo: {},
	FadedToast: {},
	ClickedRate: {},
	ClickedAddArea: {},
	ClickedDone: {},
	ClickedSave: {},
	// Sheets
	ChangedSheetRating: { rating: RatingSchema },
	ClickedBackToNote: {},
	RequestedCloseSheet: {},
	ClickedKeepArea: {},
	ClickedTakeOffInSheet: { name: Schema.String },
	PickedArea: { name: Schema.String },
	// Reading the note
	GotNoteRead: { session: Schema.Number, read: NoteRead },
	GotJevRead: { session: Schema.Number, read: Schema.NullOr(JevNoteReadSchema) },
	WaitedForJev: { session: Schema.Number },
	PressedPointer: {},
	LiftedPointer: {},
	// Saving
	FinishedSave: { result: SaveResult },
	FinishedFollowUp: {},
});
export type CheckInMessage = typeof CheckInMessage.Type;

export const CheckInRoute = AppRoute.subset(['CheckIn']);

// The page's rules about settings, as in Svelte.
export const unchecked = (settings: Settings) => settings.jev === true && settings.jevUnchecked === true;
export const jevOn = (m: Pick<CheckInModel, 'settings' | 'jevAvailable'>) =>
	m.settings.suggest && m.settings.jev === true && m.jevAvailable && jevMayAdd(unchecked(m.settings));

