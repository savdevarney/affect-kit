/**
 * Asking the browser to keep Affectful's storage, once there's something to keep (Safari can clear a
 * site's storage after about seven days without a visit). Quiet: Settings shows the answer.
 */
import { Context, Effect, Layer } from 'effect';

import { askToKeep } from '../../affectful/src/lib/storage/persist';

export class KeepStorage extends Context.Service<KeepStorage, { readonly ask: Effect.Effect<void> }>()('affectful/KeepStorage') {
	// askToKeep never rejects: it answers false when the browser can't say.
	static readonly layerBrowser = Layer.succeed(KeepStorage, KeepStorage.of({ ask: Effect.promise(() => askToKeep()).pipe(Effect.asVoid) }));

	static readonly layerMemory = (asked: Array<true> = []) => Layer.succeed(KeepStorage, KeepStorage.of({ ask: Effect.sync(() => void asked.push(true)) }));
}
