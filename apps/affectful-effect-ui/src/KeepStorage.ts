/**
 * Asking the browser to keep Affectful's storage, once there's something to keep (Safari can clear a
 * site's storage after about seven days without a visit). Quiet: Settings shows the answer.
 */
import { Context, Effect, Layer } from 'effect';

import { askToKeep, isKept } from '../../affectful/src/lib/storage/persist';

export class KeepStorage extends Context.Service<
	KeepStorage,
	{
		readonly ask: Effect.Effect<void>;
		/** Whether the browser has promised to keep this site's storage. */
		readonly isKept: Effect.Effect<boolean>;
	}
>()('affectful/KeepStorage') {
	// askToKeep and isKept never reject: they answer false when the browser can't say.
	static readonly layerBrowser = Layer.succeed(KeepStorage, KeepStorage.of({ ask: Effect.promise(() => askToKeep()).pipe(Effect.asVoid), isKept: Effect.promise(() => isKept()) }));

	static readonly layerMemory = (asked: Array<true> = [], kept = false) =>
		Layer.succeed(KeepStorage, KeepStorage.of({ ask: Effect.sync(() => void asked.push(true)), isKept: Effect.sync(() => kept || asked.length > 0) }));
}
