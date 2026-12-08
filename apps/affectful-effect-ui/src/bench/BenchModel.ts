// What the bench needs from the on-device note model beyond a read: whether the build fetches it,
// loading it and waiting, its state and download size, a clock that measures in milliseconds, and
// forgetting its cache. A service, so the Bench's Command runs the same steps against a fake model
// with a fake clock in a test.
import { Context, Effect, Layer } from 'effect';

import * as client from '../../../affectful/src/lib/areas/model-client';
import type { ModelRead } from '../domain.ts';

export interface ModelBytes {
	readonly encoded: number;
	readonly decoded: number;
}

export class BenchModel extends Context.Service<
	BenchModel,
	{
		readonly mayDownload: Effect.Effect<boolean>;
		readonly warm: Effect.Effect<void>;
		/** Resolves when the model is ready, or after `ms` whichever is first. */
		whenReady(ms: number): Effect.Effect<void>;
		readonly ready: Effect.Effect<boolean>;
		/** The model's read of a note: null on a timeout or a failed worker. */
		read(text: string, ms: number): Effect.Effect<ModelRead | null>;
		readonly bytes: Effect.Effect<ModelBytes | null>;
		/** A clock in fractional milliseconds, for timing. */
		readonly now: Effect.Effect<number>;
		/** Drops the model's cache (the service worker's) so the next load is a first download, then reloads. */
		readonly forget: Effect.Effect<void>;
	}
>()('affectful/BenchModel') {
	static readonly layerWorker = Layer.succeed(
		BenchModel,
		BenchModel.of({
			mayDownload: Effect.sync(() => client.mayDownload()),
			warm: Effect.sync(() => client.warm()),
			whenReady: (ms) => Effect.promise(() => client.whenReady(ms)),
			ready: Effect.sync(() => client.modelState() === 'ready'),
			read: (text, ms) => Effect.promise(() => client.read(text, ms)),
			bytes: Effect.sync(() => client.modelBytes()),
			now: Effect.sync(() => performance.now()),
			forget: Effect.promise(async () => {
				if ('caches' in self) await caches.delete('affectful-model');
				location.reload();
			}),
		}),
	);
}
