import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator, Story } from 'effect/ui/testing';

import { BenchOutcome } from '../bench/bench.ts';
import { BenchPageMessage, BenchPageNoDeps as BenchPage, ForgetModel, RunBench } from './BenchPage.ts';

const timings = { cold: 1200.4, first: 80, p50: 30, p95: 200, max: 300, bytes: { encoded: 35_000_000, decoded: 36_500_000 } };

describe('bench', () => {
	it.effect('Run times the model once at a time, and holds what it found', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(BenchPage, {});
			s.send(BenchPageMessage.ClickedRun()).expectExact(RunBench);
			assert.isTrue(s.model.running);
			s.keepPending(RunBench).send(BenchPageMessage.ClickedRun()).expectExact(RunBench);
			s.resolve(RunBench, BenchOutcome.Timed({ timings }));
			assert.isFalse(s.model.running);
			assert.deepStrictEqual(s.model.timings, timings);
		}),
	);

	it.effect('a stopped run shows its problem and can be run again', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(BenchPage, {});
			s.send(BenchPageMessage.ClickedRun()).resolve(RunBench, BenchOutcome.Stopped({ problem: 'A read timed out.' }));
			assert.strictEqual(s.model.problem, 'A read timed out.');
			s.send(BenchPageMessage.ClickedRun());
			assert.strictEqual(s.model.problem, '');
			s.resolve(RunBench, BenchOutcome.Timed({ timings }));
		}),
	);

	it.effect('Forget the model asks the model to forget', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(BenchPage, {});
			s.send(BenchPageMessage.ClickedForget()).expectExact(ForgetModel).resolve(ForgetModel, undefined);
		}),
	);

	it.effect('the result reads out, and p95 over the bar says so', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(BenchPage, {});
			page
				.click(HtmlLocator.role('button', { name: 'Run' }))
				.resolve(RunBench, BenchOutcome.Timed({ timings }))
				.expect(Locator.text('1200 ms')).toExist()
				.expect(Locator.text('200 ms (over 150)')).toExist()
				.expect(Locator.text('35.0 MB as sent, 36.5 MB unpacked')).toExist();
		}),
	);
});
