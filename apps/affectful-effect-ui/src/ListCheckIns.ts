import { Duration, Effect, Schema } from 'effect';
import { Query } from 'effect/ui';

import { CheckIns, CheckInsLoadError, CheckInsTag } from './CheckIns.ts';
import { CheckInSchema } from './domain.ts';

// Every check-in on the device. Only this app writes them, and each write invalidates the tag, so the
// cached list never goes stale on its own. They're on the device, so the query never runs in a
// prerender: the page renders without them and the browser fetches them after hydration.
export class ListCheckIns extends Query.Service<ListCheckIns>()('affectful/ListCheckIns', {
	success: Schema.Array(CheckInSchema),
	error: CheckInsLoadError,
	staleTime: Duration.infinity,
	tags: [CheckInsTag],
	server: false,
}) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const checkIns = yield* CheckIns;
			return () => checkIns.all;
		}),
	);
}
