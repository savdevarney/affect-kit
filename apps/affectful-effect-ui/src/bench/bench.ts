// The bench's measurement (the Svelte routes/bench): cold load is from asking for the model to it
// being ready (a download the first time, the cache after); first read is the first note; warm reads
// are the 50 notes after that. Design's bar: warm p95 within 150 ms. Plain functions and one
// Effect, so a test can time a fake model with a fake clock.
import { Effect, Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { BenchModel } from './BenchModel.ts';

/** Design's bar for a warm read. */
export const P95_BAR_MS = 150;

// Nearest-rank percentile, so p95 of 50 reads is the 48th slowest-to-fastest.
export const percentile = (sorted: ReadonlyArray<number>, p: number) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;

export const Timings = Schema.Struct({
	cold: Schema.Number,
	first: Schema.Number,
	p50: Schema.Number,
	p95: Schema.Number,
	max: Schema.Number,
	bytes: Schema.NullOr(Schema.Struct({ encoded: Schema.Number, decoded: Schema.Number })),
});
export type Timings = typeof Timings.Type;

export const BenchOutcome = UiSchema.TaggedEnum({ Timed: { timings: Timings }, Stopped: { problem: Schema.String } });
export type BenchOutcome = typeof BenchOutcome.Type;

/** Times the model over these notes. A problem stops the run and says what, as the Svelte page's errors did. */
export const runBench = (notes: ReadonlyArray<string>) =>
	Effect.gen(function* () {
		const model = yield* BenchModel;
		if (!(yield* model.mayDownload)) return BenchOutcome.Stopped({ problem: 'This build or connection doesn’t fetch the model.' });

		let start = yield* model.now;
		yield* model.warm;
		yield* model.whenReady(120_000);
		const cold = (yield* model.now) - start;
		if (!(yield* model.ready)) return BenchOutcome.Stopped({ problem: 'The model didn’t load.' });

		start = yield* model.now;
		yield* model.read(notes[0]!, 10_000);
		const first = (yield* model.now) - start;

		const times: Array<number> = [];
		for (const note of notes) {
			start = yield* model.now;
			if (!(yield* model.read(note, 10_000))) return BenchOutcome.Stopped({ problem: 'A read timed out.' });
			times.push((yield* model.now) - start);
		}
		times.sort((a, b) => a - b);
		return BenchOutcome.Timed({ timings: { cold, first, p50: percentile(times, 50), p95: percentile(times, 95), max: times.at(-1)!, bytes: yield* model.bytes } });
	});
