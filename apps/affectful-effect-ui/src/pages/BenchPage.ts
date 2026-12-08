// Bench (the Svelte routes/bench): hidden, nothing links here. Times the note model on this device:
// cold load, first read, warm p50, p95 and max, and the download size. Design's bar: warm p95 within
// 150 ms. Run and "Forget the model and reload" are Commands; the result is held for the visit.
import { Effect, Layer, Schema } from 'effect';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { BenchModel } from '../bench/BenchModel.ts';
import { BenchOutcome, P95_BAR_MS, runBench, Timings } from '../bench/bench.ts';
import { BENCH_NOTES, MODEL_VERSION } from '../domain.ts';
import './BenchPage.css';

export const BenchPageMessage = UiSchema.TaggedEnum({ ClickedRun: {}, FinishedRun: { outcome: BenchOutcome }, ClickedForget: {} });

export class RunBench extends Command.Service<RunBench>()('affectful/RunBench', { args: {}, success: BenchOutcome }) {
	static readonly layer = this.toLayer(Effect.gen(function* () {
		const services = yield* Effect.context<BenchModel>();
		return () => runBench(BENCH_NOTES).pipe(Effect.provideContext(services));
	}));
}

/** Drops the model's cache and reloads, to time a first download again. */
export class ForgetModel extends Command.Service<ForgetModel>()('affectful/ForgetModel', { args: {}, success: Schema.Void }) {
	static readonly layer = this.toLayer(BenchModel.use((model) => Effect.succeed(() => model.forget)));
}

const ms = (n: number) => `${Math.round(n)} ms`;
const mb = (n: number) => `${(n / 1_000_000).toFixed(1)} MB`;

export const BenchPageNoDeps = Html.component({
	name: 'BenchPage',
	model: Schema.Struct({ running: Schema.Boolean, timings: Schema.NullOr(Timings), problem: Schema.String }),
	message: BenchPageMessage,
}).make({
	init: () => ({ running: false, timings: null, problem: '' }),
	update: {
		ClickedRun: ($) => ($.model.running ? $ : $.evolve({ running: true, timings: null, problem: '' }).run(RunBench.make({}).pipe(Command.map((outcome) => BenchPageMessage.FinishedRun({ outcome }))))),
		FinishedRun: ($, { outcome }) =>
			BenchOutcome.match(outcome, {
				Timed: ({ timings }) => $.evolve({ running: false, timings }),
				Stopped: ({ problem }) => $.evolve({ running: false, problem }),
			}),
		ClickedForget: ($) => $.run(ForgetModel.make({}).pipe(Command.asNoop)),
	},
	head: () => [Head.title('Bench')],
	view: (h, { running, timings, problem }) =>
		h.div.class('bench-page').children(
			h.h1.children('Bench'),
			h.p.class('line').children(`The note model (${MODEL_VERSION}) on this device: ${BENCH_NOTES.length} notes.`),
			h.div.class('buttons').children(
				h.button.attr('type', 'button').disabled(running).on('click', BenchPageMessage.ClickedRun()).children(running ? 'Running…' : 'Run'),
				h.button.attr('type', 'button').disabled(running).on('click', BenchPageMessage.ClickedForget()).children('Forget the model and reload'),
			),
			problem !== '' && h.p.attr('role', 'alert').children(problem),
			timings !== null && [
				h.dl.children(
					h.dt.children('Cold load'),
					h.dd.children(ms(timings.cold)),
					h.dt.children('First read'),
					h.dd.children(ms(timings.first)),
					h.dt.children('Warm p50'),
					h.dd.children(ms(timings.p50)),
					h.dt.children('Warm p95'),
					h.dd.class(timings.p95 > P95_BAR_MS && 'over').children(`${ms(timings.p95)}${timings.p95 > P95_BAR_MS ? ` (over ${P95_BAR_MS})` : ''}`),
					h.dt.children('Warm max'),
					h.dd.children(ms(timings.max)),
					timings.bytes !== null && [h.dt.children('Download'), h.dd.children(`${mb(timings.bytes.encoded)} as sent, ${mb(timings.bytes.decoded)} unpacked`)],
				),
				h.p.class('line').children(navigator.userAgent),
			],
		),
});

export const BenchPage = BenchPageNoDeps.pipe(Component.provide(Layer.mergeAll(RunBench.layer, ForgetModel.layer).pipe(Layer.provide(BenchModel.layerWorker))));
