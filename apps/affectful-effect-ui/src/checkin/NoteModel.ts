/**
 * The on-device note model, behind a service. The Svelte app's model-client owns the worker (one per
 * page, warmed when step 2 opens, read with a time budget at Done); this wraps it once, so the
 * check-in never touches a Worker or a Promise. Quiet by design: until it's ready, or if it never
 * loads, a read is null and the lists read the note alone.
 */
import { Context, Effect, Layer } from 'effect';

import * as client from '../../../affectful/src/lib/areas/model-client';
import type { ModelRead, Thresholds } from '../domain.ts';

export class NoteModel extends Context.Service<
	NoteModel,
	{
		/** Start loading the model in the background (fetching it the first time). Safe to call often. */
		readonly warm: Effect.Effect<void>;
		/** The model's read of a note, or null if it isn't ready or takes longer than `budgetMs`. */
		read(text: string, budgetMs: number): Effect.Effect<ModelRead | null>;
		readonly thresholds: Effect.Effect<Thresholds | null>;
	}
>()('affectful/NoteModel') {
	static readonly layerWorker = Layer.succeed(
		NoteModel,
		NoteModel.of({
			warm: Effect.sync(() => client.warm()),
			// model-client's read never rejects: it resolves null on a timeout or a failed worker.
			read: (text, budgetMs) => Effect.promise(() => client.read(text, budgetMs)),
			thresholds: Effect.sync(() => client.modelThresholds()),
		}),
	);

	/** No model, as on a device that never downloads it: the lists read alone. For tests. */
	static readonly layerNone = (warmed: Array<true> = []) =>
		Layer.succeed(
			NoteModel,
			NoteModel.of({ warm: Effect.sync(() => void warmed.push(true)), read: () => Effect.succeed(null), thresholds: Effect.succeed(null) }),
		);
}
