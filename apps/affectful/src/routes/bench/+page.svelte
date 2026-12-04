<script lang="ts">
	/**
	 * Hidden (nothing links here): times the note model on this device. Cold load is from asking for
	 * the model to it being ready (a download the first time, the cache after; the download size is
	 * what the server sends, compressed or not); first read is the
	 * first note; warm reads are the 50 notes after that. Design's bar: warm p95 within 150 ms.
	 */
	import * as model from '#lib/areas/model-client.ts';
	import { MODEL_VERSION } from '#lib/areas/model-version.ts';
	import { BENCH_NOTES } from './notes.ts';

	interface Result {
		cold: number;
		first: number;
		p50: number;
		p95: number;
		max: number;
		bytes: model.ModelBytes | null;
	}

	let running = $state(false);
	let result = $state<Result | null>(null);
	let problem = $state('');

	const ms = (n: number) => `${Math.round(n)} ms`;
	const mb = (n: number) => `${(n / 1_000_000).toFixed(1)} MB`;
	// Nearest-rank percentile, so p95 of 50 reads is the 48th slowest-to-fastest.
	const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;

	async function run() {
		running = true;
		problem = '';
		result = null;
		try {
			if (!model.mayDownload()) throw new Error('This build or connection doesn’t fetch the model.');
			let start = performance.now();
			model.warm();
			await model.whenReady(120_000);
			const cold = performance.now() - start;
			if (model.modelState() !== 'ready') throw new Error('The model didn’t load.');

			start = performance.now();
			await model.read(BENCH_NOTES[0]!, 10_000);
			const first = performance.now() - start;

			const times: number[] = [];
			for (const note of BENCH_NOTES) {
				start = performance.now();
				if (!(await model.read(note, 10_000))) throw new Error('A read timed out.');
				times.push(performance.now() - start);
			}
			times.sort((a, b) => a - b);
			result = { cold, first, p50: percentile(times, 50), p95: percentile(times, 95), max: times.at(-1)!, bytes: model.modelBytes() };
		} catch (error) {
			problem = error instanceof Error ? error.message : String(error);
		} finally {
			running = false;
		}
	}

	// To time a first download again: drop the model's cache (the service worker's) and reload.
	async function forget() {
		if ('caches' in self) await caches.delete('affectful-model');
		location.reload();
	}
</script>

<h1>Bench</h1>
<p class="line">The note model ({MODEL_VERSION}) on this device: {BENCH_NOTES.length} notes.</p>

<div class="buttons">
	<button type="button" onclick={run} disabled={running}>{running ? 'Running…' : 'Run'}</button>
	<button type="button" onclick={forget} disabled={running}>Forget the model and reload</button>
</div>

{#if problem}<p role="alert">{problem}</p>{/if}

{#if result}
	<dl>
		<dt>Cold load</dt>
		<dd>{ms(result.cold)}</dd>
		<dt>First read</dt>
		<dd>{ms(result.first)}</dd>
		<dt>Warm p50</dt>
		<dd>{ms(result.p50)}</dd>
		<dt>Warm p95</dt>
		<dd class:over={result.p95 > 150}>{ms(result.p95)}{result.p95 > 150 ? ' (over 150)' : ''}</dd>
		<dt>Warm max</dt>
		<dd>{ms(result.max)}</dd>
		{#if result.bytes}
			<dt>Download</dt>
			<dd>{mb(result.bytes.encoded)} as sent, {mb(result.bytes.decoded)} unpacked</dd>
		{/if}
	</dl>
	<p class="line">{navigator.userAgent}</p>
{/if}

<style>
	.line {
		color: var(--ink-soft);
		font-size: 0.875rem;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block: 1rem;
	}

	button {
		min-block-size: 44px;
		padding-inline: 1rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}

	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.5rem 1rem;
		font-variant-numeric: tabular-nums;
	}

	dt {
		color: var(--ink-soft);
	}

	dd {
		margin: 0;
	}

	.over {
		font-weight: 700;
	}
</style>
