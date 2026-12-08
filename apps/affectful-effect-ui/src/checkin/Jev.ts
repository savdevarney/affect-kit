/**
 * Read with Jev (Labs), behind a service. The Svelte app's jev-client keeps its guards: it's off by
 * default, the on-device crisis check runs first and nothing is sent for a note it raises at any
 * level, and any failure or slow answer is null. Only this service names the network.
 */
import { Context, Effect, Layer } from 'effect';

import * as client from '../../../affectful/src/lib/areas/jev-client';
import type { JevNoteRead, Rating } from '../domain.ts';

export class Jev extends Context.Service<
	Jev,
	{
		/** Whether this build has Jev at all (a Turnstile site key). Without it, Settings hides the switch. */
		readonly available: Effect.Effect<boolean>;
		/** Load Turnstile ahead of Done, once the switch is on. */
		readonly prepare: Effect.Effect<void>;
		/** Jev's read, or null: raised by the crisis check (nothing sent), any failure, or past `ms`. */
		read(text: string, rating: Rating | null, ms: number): Effect.Effect<JevNoteRead | null>;
		/** Jev answered 503 lately: for 5 minutes, Done doesn't wait on it. */
		readonly recentlyUnavailable: Effect.Effect<boolean>;
	}
>()('affectful/Jev') {
	static readonly layerNetwork = Layer.succeed(
		Jev,
		Jev.of({
			available: Effect.sync(() => client.jevAvailable()),
			prepare: Effect.sync(() => client.prepareJev()),
			// readWithJev catches every failure itself and resolves null.
			read: (text, rating, ms) => Effect.promise(() => client.readWithJev(text, rating, ms)),
			recentlyUnavailable: Effect.sync(() => client.jevRecentlyUnavailable()),
		}),
	);

	/** Jev isn't in this build. For tests and the prerender. */
	static readonly layerUnavailable = Layer.succeed(
		Jev,
		Jev.of({ available: Effect.succeed(false), prepare: Effect.void, read: () => Effect.succeed(null), recentlyUnavailable: Effect.succeed(false) }),
	);
}
