import { assert, describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';

import type { ModelRead } from '../domain.ts';
import { BenchModel } from './BenchModel.ts';
import { BenchOutcome, percentile, runBench } from './bench.ts';

// The bench's timing, against a fake model and a clock that advances only when the model "works".
const READ = {} as ModelRead;
const fake = (options: { mayDownload?: boolean; ready?: boolean; failAt?: number; costs?: ReadonlyArray<number> } = {}) => {
	let clock = 0;
	let reads = 0;
	const { mayDownload = true, ready = true, failAt = -1, costs = [] } = options;
	return Layer.succeed(
		BenchModel,
		BenchModel.of({
			mayDownload: Effect.succeed(mayDownload),
			warm: Effect.void,
			whenReady: () => Effect.sync(() => void (clock += 2000)),
			ready: Effect.succeed(ready),
			read: () =>
				Effect.sync(() => {
					const i = reads++;
					clock += costs[i] ?? 10;
					return i === failAt ? null : READ;
				}),
			bytes: Effect.succeed({ encoded: 35_000_000, decoded: 36_000_000 }),
			now: Effect.sync(() => clock),
			forget: Effect.void,
		}),
	);
};
const notes = Array.from({ length: 50 }, (_, i) => `note ${i}`);

describe('percentile', () => {
	it('is nearest-rank: p95 of 50 is the 48th', () => {
		const sorted = Array.from({ length: 50 }, (_, i) => i + 1);
		assert.strictEqual(percentile(sorted, 50), 25);
		assert.strictEqual(percentile(sorted, 95), 48);
		assert.strictEqual(percentile([7], 95), 7);
	});
});

describe('runBench', () => {
	it.effect('times cold, first, and the warm reads', () =>
		Effect.gen(function* () {
			// The first read costs 40; then 50 warm reads: the first 49 cost 10, the last 200.
			const costs = [40, ...Array.from({ length: 49 }, () => 10), 200];
			const outcome = yield* runBench(notes).pipe(Effect.provide(fake({ costs })));
			assert.strictEqual(outcome._tag, 'Timed');
			if (outcome._tag !== 'Timed') return;
			assert.deepStrictEqual(outcome.timings, { cold: 2000, first: 40, p50: 10, p95: 10, max: 200, bytes: { encoded: 35_000_000, decoded: 36_000_000 } });
		}),
	);

	it.effect('stops, and says why, when the build doesn’t fetch the model', () =>
		Effect.gen(function* () {
			const outcome = yield* runBench(notes).pipe(Effect.provide(fake({ mayDownload: false })));
			assert.deepStrictEqual(outcome, BenchOutcome.Stopped({ problem: 'This build or connection doesn’t fetch the model.' }));
		}),
	);

	it.effect('stops when the model never loads', () =>
		Effect.gen(function* () {
			const outcome = yield* runBench(notes).pipe(Effect.provide(fake({ ready: false })));
			assert.deepStrictEqual(outcome, BenchOutcome.Stopped({ problem: 'The model didn’t load.' }));
		}),
	);

	it.effect('stops when a warm read times out', () =>
		Effect.gen(function* () {
			const outcome = yield* runBench(notes).pipe(Effect.provide(fake({ failAt: 5 })));
			assert.deepStrictEqual(outcome, BenchOutcome.Stopped({ problem: 'A read timed out.' }));
		}),
	);
});
