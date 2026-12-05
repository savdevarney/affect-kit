/**
 * Lists, the note model, and the hybrid, side by side on the held-out notes (eval/report-readers.md).
 * Skipped until eval/model/out/ (or READER_MODEL_DIR) has a trained model (eval/model/train.py).
 *
 * The sets are eval/notes.ts's: held-out is the fresh set and hand-written notes, graded only.
 * Thresholds are tuned on the tuning set, never on held-out, by the rule fixed 2026-10-24: per area,
 * the lowest probability at which that reader is right 97% of the time on 30 or more shown; an area
 * that can't get there stays off. Those thresholds ship with the model (thresholds.json).
 *
 * Live: the held-out notes cut at 25%, 50% and 75% of their words (eval.ts cutNotes), read with the
 * same thresholds, and with live thresholds tuned the same way on the tuning notes' own cuts. The
 * adjusted column scales the hybrid's live precision by the share of wrong live calls a blind
 * labeller judged fair (eval/audit/, drawn from the first held-out set's cuts), for information only:
 * the gate stays on the strict labels.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { cut } from 'affect-kit/text';
import { describe, expect, it } from 'vitest';
import { areaClassifier } from './areas';
import { BAR, cutNotes, grade, meetsBar, type LabelledNote, type Reader, type Report } from './eval';
import { MODEL_DIR, hybridReader, loadModel, modelReader } from '../../../eval/model-reader';
import { EVAL_ROOT, evalNotes } from '../../../eval/notes';
import type { ModelRead, Thresholds } from './hybrid';
import type { ReaderResults } from './model-gate';

const root = EVAL_ROOT;
const { heldOut, tuning } = evalNotes();

const listsCut = (text: string) => cut(areaClassifier.classify(text), text);
const lists: Reader = (text) => listsCut(text).shown.map((c) => ({ kind: 'area', name: c.name, spans: c.phrases.flatMap((p) => p.spans) }));

const TARGET = 0.97;
const MIN_SHOWN = 30;
const LIVE_CUTS = [0.25, 0.5, 0.75];

/** The lowest threshold at which `suggests(t)` is right 97% of the time on 30+ shown, or null (never). */
function tune(notes: LabelledNote[], area: string, suggests: (note: LabelledNote, t: number) => boolean, from = 0.05): number | null {
	for (let t = from; t < 1; t += 0.01) {
		let tp = 0;
		let fp = 0;
		for (const n of notes) {
			if (!suggests(n, t)) continue;
			if (n.areas.some((a) => a.name === area)) tp++;
			else fp++;
		}
		if (tp + fp >= MIN_SHOWN && tp / (tp + fp) >= TARGET) return Math.round(t * 100) / 100;
	}
	return null;
}

// Jev's grade, from its own run (jev.eval.test.ts, the eval-jev workflow), shown beside the others.
const jevFile = new URL('jev/summary.json', root);
const jev = existsSync(jevFile)
	? (JSON.parse(readFileSync(jevFile, 'utf8')) as { versions: string[]; cells: Record<string, Record<string, string> | null>; overall: Record<string, { falsePer100: number; abstain: number } | null> })
	: null;
const jevCell = (set: string, area: string) => jev?.cells[set]?.[area] ?? '–';
const jevOverall = (set: string) => {
	const o = jev?.overall[set];
	return o ? `${o.falsePer100.toFixed(1)} wrong / 100, abstains ${(o.abstain * 100).toFixed(0)}%` : '–';
};

// The live audit's judgements: the share of wrong live calls that were fair reads, per area.
const judgedFile = new URL('audit/judged.jsonl', root);
const judged = existsSync(judgedFile)
	? readFileSync(judgedFile, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as { area: string; supports: boolean })
	: [];
const POOL_BELOW = 10;
const fairShare = (area?: string) => {
	const js = area ? judged.filter((j) => j.area === area) : judged;
	return { n: js.length, share: js.length ? js.filter((j) => j.supports).length / js.length : 0 };
};

const cell = (r: Report, area: string) => {
	const s = r.areas.find((a) => a.area === area)!;
	const shown = s.tp + s.fp;
	return shown ? `${s.tp}/${shown} (${((100 * s.tp) / shown).toFixed(1)}%)${meetsBar(s) ? ' **pass**' : ''} · recall ${((100 * s.tp) / Math.max(1, s.positives)).toFixed(0)}%` : '–';
};
const overall = (r: Report) => `${r.falsePer100.toFixed(1)} wrong / 100 notes, abstains ${(r.abstain * 100).toFixed(0)}%`;

describe.skipIf(!existsSync(MODEL_DIR + 'reader-int8.onnx'))('lists, model and hybrid on the held-out notes', () => {
	it('tunes on the tuning set, grades held-out, and writes eval/report-readers.md', async () => {
		const model = await loadModel();
		const live = LIVE_CUTS.flatMap((f) => cutNotes(heldOut, f));
		const liveTuning = LIVE_CUTS.flatMap((f) => cutNotes(tuning, f));
		const scored: Map<string, ModelRead> = await model.scoreAll([...tuning, ...liveTuning, ...heldOut, ...live].map((n) => n.text));
		const { areas } = model.labels;
		const p = (n: LabelledNote, area: string) => scored.get(n.text)!.probs[areas.indexOf(area)]!;
		const listsFound = new Map([...tuning, ...liveTuning].map((n) => [n.id, new Set(lists(n.text).map((f) => f.name))]));

		const tuneOn = (notes: LabelledNote[]): Thresholds => {
			const t: Thresholds = { areas, alone: {}, agree: {} };
			for (const area of areas) {
				t.alone[area] = tune(notes, area, (n, x) => p(n, area) >= x && (scored.get(n.text)!.spans[area]?.length ?? 0) > 0, 0.5);
				const alone = t.alone[area] ?? 2;
				t.agree[area] = tune(notes, area, (n, x) => (listsFound.get(n.id)!.has(area) && p(n, area) >= x) || p(n, area) >= alone);
			}
			return t;
		};
		const t = tuneOn(tuning);
		const liveT = tuneOn(liveTuning);
		// The thresholds ship with the model (scripts/model-files.ts copies them into the app's /model/).
		writeFileSync(MODEL_DIR + 'thresholds.json', JSON.stringify(t, null, '\t'));

		const reports = { lists: grade(heldOut, lists), model: grade(heldOut, modelReader(scored, t)), hybrid: grade(heldOut, hybridReader(scored, listsCut, t)) };
		const liveReports = {
			lists: grade(live, lists),
			model: grade(live, modelReader(scored, t)),
			hybrid: grade(live, hybridReader(scored, listsCut, t)),
			liveTuned: grade(live, hybridReader(scored, listsCut, liveT)),
		};
		const pooled = fairShare();
		const adjusted = (area: string) => {
			const s = liveReports.hybrid.areas.find((a) => a.area === area)!;
			const shown = s.tp + s.fp;
			if (!shown || !judged.length) return '–';
			const own = fairShare(area);
			const { share, n } = own.n >= POOL_BELOW ? own : pooled;
			return `${((100 * (s.tp + s.fp * share)) / shown).toFixed(1)}% (${own.n >= POOL_BELOW ? `${Math.round(share * 100)}% fair of ${n} audited` : `pooled ${Math.round(share * 100)}%, ${own.n} audited here`})`;
		};

		// Size and latency: one note at a time, as after Done.
		const size = statSync(MODEL_DIR + 'reader-int8.onnx').size / 1e6;
		const sample = heldOut.slice(0, 50).map((n) => n.text);
		await model.score([sample[0]!]);
		const start = performance.now();
		for (const text of sample) await model.score([text]);
		const perNote = (performance.now() - start) / sample.length;
		const trainedAt = (model.labels as { trainedAt?: string }).trainedAt ?? 'unknown';

		const md = [
			'# Note readers on the held-out notes: lists, model, hybrid',
			'',
			`Held-out: ${heldOut.length} notes (eval/notes-fresh/ and hand-written; graded, never tuned on). Thresholds tuned on ${tuning.length} tuning notes (eval/notes.ts). Model trained ${trainedAt}: ${size.toFixed(1)} MB int8 ONNX, ${perNote.toFixed(1)} ms per note in Node (onnxruntime-node, one note at a time, ${cpus()[0]?.model ?? 'this machine'}).`,
			'',
			`The shared bar: 19 in 20 right on ${BAR.minShown}+ shown. **pass** marks an area that meets it. Thresholds: right ${TARGET * 100}% of the time on ${MIN_SHOWN}+ shown on the tuning set.`,
			'',
			jev ? `Jev: ${jev.versions.join(', ')} through Workers AI, tuned on the tuning set (eval/report-jev.md).` : 'Jev: not run yet (the eval-jev workflow).',
			'',
			'| | Lists | Model | Hybrid | Jev |',
			'|---|---|---|---|---|',
			`| Overall | ${overall(reports.lists)} | ${overall(reports.model)} | ${overall(reports.hybrid)} | ${jevOverall('held-out')} |`,
			...areas.map((area) => `| ${area} | ${cell(reports.lists, area)} | ${cell(reports.model, area)} | ${cell(reports.hybrid, area)} | ${jevCell('held-out', area)} |`),
			'',
			'Thresholds (alone / with the lists):',
			'',
			areas.map((a) => `${a} ${t.alone[a] ?? 'off'} / ${t.agree[a] ?? 'off'}`).join(' · '),
			'',
			`## Live: the held-out notes cut at ${LIVE_CUTS.map((f) => `${f * 100}%`).join(', ')}`,
			'',
			`${live.length} cut notes, each labelled with the phrases still wholly visible. The hybrid column uses the thresholds above; the last uses live thresholds, tuned the same way on the ${liveTuning.length} cuts of the tuning notes.`,
			'',
			judged.length
				? `Adjusted for label strictness (audit estimate): ${judged.length} wrong live calls from the first held-out set, judged blind from the visible text alone; ${Math.round(pooled.share * 100)}% were fair reads. Each area uses its own share with ${POOL_BELOW}+ audited, else the pooled one. For information only: the gate stays on the strict labels.`
				: 'Adjusted for label strictness: not audited.',
			'',
			'| | Lists | Model | Hybrid | Hybrid, adjusted (audit estimate) | Hybrid, live thresholds | Jev |',
			'|---|---|---|---|---|---|---|',
			`| Overall | ${overall(liveReports.lists)} | ${overall(liveReports.model)} | ${overall(liveReports.hybrid)} | | ${overall(liveReports.liveTuned)} | ${jevOverall('live')} |`,
			...areas.map((area) => `| ${area} | ${cell(liveReports.lists, area)} | ${cell(liveReports.model, area)} | ${cell(liveReports.hybrid, area)} | ${adjusted(area)} | ${cell(liveReports.liveTuned, area)} | ${jevCell('live', area)} |`),
			'',
		].join('\n');
		writeFileSync(process.env.READER_REPORT ?? new URL('report-readers.md', root), md);
		// The same numbers as data, for the model gate (scripts/model-gate.ts, the model workflow).
		if (process.env.READER_RESULTS) {
			const areaStats = (r: Report) => r.areas.map((s) => ({ area: s.area, positives: s.positives, tp: s.tp, fp: s.fp, pass: meetsBar(s) }));
			const results: ReaderResults = {
				trainedAt,
				base: (model.labels as { base?: string }).base ?? 'unknown',
				seed: (model.labels as { seed?: number }).seed ?? null,
				sizeBytes: statSync(MODEL_DIR + 'reader-int8.onnx').size,
				perNoteMs: perNote,
				heldOut: heldOut.length,
				hybrid: { falsePer100: reports.hybrid.falsePer100, areas: areaStats(reports.hybrid) },
				live: { falsePer100: liveReports.hybrid.falsePer100, areas: areaStats(liveReports.hybrid) },
			};
			// The tuning notes' grade, with the thresholds tuned on them: what picks among seeds
			// (model-select.ts), so a choice never looks at the held-out notes.
			const tuned = grade(tuning, hybridReader(scored, listsCut, t));
			results.tuning = { notes: tuning.length, falsePer100: tuned.falsePer100, areas: areaStats(tuned) };
			writeFileSync(process.env.READER_RESULTS, JSON.stringify(results, null, '\t'));
		}
		expect(md).toContain('| sleep');
	}, 1_800_000);
});
