// The check-in's side effects, as Commands update returns as data: the device's settings and the
// check-in being edited, warming the readers, reading the note (the on-device model, and Jev when
// it's on), waiting on Jev, and the save. Each reaches the device only through a service, so a Story
// answers them with plain values and a Play swaps in memory Layers.
import { Clock, Effect, Layer, Schema } from 'effect';
import { HEARD_TIMING, recordDismissals } from 'affect-kit/text';
import { Command, UiSchema } from 'effect/ui';

import { CheckIns, CheckInsTag } from '../CheckIns.ts';
import {
	CheckInSchema,
	CheckinStateSchema,
	DEFAULT_SETTINGS,
	JEV_LATE_MS,
	JEV_WAIT_MS,
	JevNoteReadSchema,
	ModelReadSchema,
	RatingSchema,
	SettingsSchema,
	ThresholdsSchema,
	toCheckIn,
} from '../domain.ts';
import { KeepStorage } from '../KeepStorage.ts';
import { AppSettings } from '../Settings.ts';
import { Jev } from './Jev.ts';
import { NoteModel } from './NoteModel.ts';

/** When the check-in started: the moment it's about. */
export const ReadStartTime = Command.make('affectful/ReadStartTime', {}, () => Clock.currentTimeMillis);

export const LoadedSettings = Schema.Struct({ settings: SettingsSchema, jevAvailable: Schema.Boolean });

/** The device's settings, and whether this build has Jev. Unreadable settings are the defaults. */
export class ReadCheckInSettings extends Command.Service<ReadCheckInSettings>()('affectful/ReadCheckInSettings', { args: {}, success: LoadedSettings }) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const settings = yield* AppSettings;
			const jev = yield* Jev;
			return () =>
				Effect.all({
					settings: settings.read.pipe(Effect.orElseSucceed(() => DEFAULT_SETTINGS)),
					jevAvailable: jev.available,
				});
		}),
	);
}

/** `/checkin?edit=<id>`: the saved check-in, or null when it isn't on this device. */
export class LoadEditing extends Command.Service<LoadEditing>()('affectful/LoadEditing', { args: { id: Schema.String }, success: Schema.NullOr(CheckInSchema) }) {
	static readonly layer = this.toLayer(CheckIns.use((checkIns) => Effect.succeed(({ id }: { id: string }) => checkIns.get(id).pipe(Effect.orElseSucceed(() => null)))));
}

/**
 * Step 2 opened: the note model is warmed once there's a saved check-in (it's downloaded after the
 * first), and Turnstile loads when Read with Jev is on. Quiet: nothing reports back.
 */
export class WarmReaders extends Command.Service<WarmReaders>()('affectful/WarmReaders', { args: { jev: Schema.Boolean }, success: Schema.Void }) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const checkIns = yield* CheckIns;
			const model = yield* NoteModel;
			const jev = yield* Jev;
			return ({ jev: jevOn }: { jev: boolean }) =>
				Effect.gen(function* () {
					const all = yield* checkIns.all.pipe(Effect.orElseSucceed(() => []));
					if (all.length > 0) yield* model.warm;
					if (jevOn) yield* jev.prepare;
				});
		}),
	);
}

export const NoteRead = Schema.Struct({
	model: Schema.NullOr(ModelReadSchema),
	thresholds: Schema.NullOr(ThresholdsSchema),
	/** Jev answered 503 lately, read after the model, as the Svelte page did. */
	jevUnavailable: Schema.Boolean,
});

/** Done: the model's read of the note within the heard moment's budget (null past it, or with suggestions off). */
export class ReadNote extends Command.Service<ReadNote>()('affectful/ReadNote', { args: { text: Schema.String, suggest: Schema.Boolean }, success: NoteRead }) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const model = yield* NoteModel;
			const jev = yield* Jev;
			return ({ text, suggest }: { text: string; suggest: boolean }) =>
				Effect.gen(function* () {
					const read = suggest ? yield* model.read(text, HEARD_TIMING.budgetMs) : null;
					return { model: read, thresholds: yield* model.thresholds, jevUnavailable: yield* jev.recentlyUnavailable };
				});
		}),
	);
}

/** Read with Jev: started with Done, answered within JEV_LATE_MS or null. The crisis check runs first, in the client. */
export class AskJev extends Command.Service<AskJev>()('affectful/AskJev', {
	args: { text: Schema.String, rating: Schema.NullOr(RatingSchema) },
	success: Schema.NullOr(JevNoteReadSchema),
}) {
	static readonly layer = this.toLayer(Jev.use((jev) => Effect.succeed(({ text, rating }: { text: string; rating: Parameters<typeof jev.read>[1] }) => jev.read(text, rating, JEV_LATE_MS))));
}

/** How long Done waits on Jev when the hybrid found nothing new, before saving without it. */
export const WaitForJev = Command.make('affectful/WaitForJev', {}, () => Effect.sleep(JEV_WAIT_MS));

export const SaveResult = UiSchema.TaggedEnum({ Saved: { checkIn: CheckInSchema }, Failed: {} });
export type SaveResult = typeof SaveResult.Type;

/**
 * The one write. It builds the check-in from the flow (flow.ts's toCheckIn, kept exactly as
 * written), saves it on the device, and records what was taken off for "Not suggested". Nothing
 * leaves the device. Then, quietly: ask the browser to keep the data, and warm the model for next time.
 */
export class SaveCheckIn extends Command.Service<SaveCheckIn>()('affectful/SaveCheckIn', {
	args: { flow: CheckinStateSchema, editing: Schema.NullOr(CheckInSchema), settings: SettingsSchema },
	success: SaveResult,
	invalidates: () => [CheckInsTag],
}) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const checkIns = yield* CheckIns;
			const appSettings = yield* AppSettings;
			const keep = yield* KeepStorage;
			const model = yield* NoteModel;
			return ({ flow, editing, settings }) =>
				Effect.gen(function* () {
					const now = yield* Clock.currentTimeMillis;
					const { checkIn, dismissals } = toCheckIn(flow, {
						id: editing?.id ?? crypto.randomUUID(),
						now,
						timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
						edited: editing ?? undefined,
					});
					yield* checkIns.put(checkIn);
					if (dismissals.length > 0) yield* appSettings.save({ ...settings, dismissals: recordDismissals(settings.dismissals, dismissals) });
					// Not waited on, as in Svelte: the browser's answer shows in Settings.
					yield* Effect.forkDetach(keep.ask);
					if (settings.suggest) yield* model.warm;
					return SaveResult.Saved({ checkIn });
				}).pipe(Effect.catch(() => Effect.succeed(SaveResult.Failed())));
		}),
	);
}

/** Every Command the check-in runs, over the given device services. */
export const checkInCommands = Layer.mergeAll(ReadCheckInSettings.layer, LoadEditing.layer, WarmReaders.layer, ReadNote.layer, AskJev.layer, SaveCheckIn.layer);
