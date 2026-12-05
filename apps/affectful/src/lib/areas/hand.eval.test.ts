/**
 * The hand-written grade: your own real check-ins (eval/notes-hand/, local only, never in git or CI),
 * labelled blind from the text (labels.jsonl), never from what was kept. Run only on purpose,
 * `pnpm eval:hand` (EVAL_HAND=1), at a ship or launch decision: the folder is sealed like a fresh set.
 *
 * Writes eval/report-hand.md: counts and rates only, never a note's text. Beside the grade, how often
 * the blind labels agree with what was kept (the keeps were shaped by what the app offered).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cut } from 'affect-kit/text';
import { describe, expect, it } from 'vitest';
import { AREAS, HYBRID_AREAS, areaClassifier } from './areas';
import { BAR, grade, meetsBar, type LabelledNote, type Report } from './eval';
import type { Thresholds } from './hybrid';
import { MODEL_DIR, hybridReader, loadModel } from '../../../eval/model-reader';
import { EVAL_ROOT } from '../../../eval/notes';

const dir = new URL('notes-hand/', EVAL_ROOT);
const lines = <T>(name: string): T[] =>
	existsSync(new URL(name, dir)) ? readFileSync(new URL(name, dir), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as T) : [];

const cell = (r: Report, area: string) => {
	const s = r.areas.find((a) => a.area === area)!;
	const shown = s.tp + s.fp;
	return shown ? `${s.tp}/${shown} (${((100 * s.tp) / shown).toFixed(1)}%)${meetsBar(s) ? ' **pass**' : ''} · recall ${((100 * s.tp) / Math.max(1, s.positives)).toFixed(0)}%` : '–';
};

describe.skipIf(!process.env.EVAL_HAND)('the hand-written grade', () => {
	it('grades the shipped readers on your own labelled notes and writes eval/report-hand.md', async () => {
		const raw = lines<{ id: string; text: string; kept: string[]; removed: string[] }>('unlabelled.jsonl');
		const labels = new Map(lines<{ id: string; areas: LabelledNote['areas']; not?: string[] }>('labels.jsonl').map((l) => [l.id, l]));
		const notes: LabelledNote[] = raw.filter((n) => labels.has(n.id)).map((n) => ({ id: n.id, text: n.text, areas: labels.get(n.id)!.areas, not: labels.get(n.id)!.not ?? [] }));
		expect(notes.length, 'label eval/notes-hand/ first (labels.jsonl)').toBeGreaterThan(0);

		const model = await loadModel();
		const scored = await model.scoreAll(notes.map((n) => n.text));
		const t = JSON.parse(readFileSync(MODEL_DIR + 'thresholds.json', 'utf8')) as Thresholds;
		const listsCut = (text: string) => cut(areaClassifier.classify(text), text);
		const hybridAll = hybridReader(scored, listsCut, t);
		// What a build with ungraded suggestions shows: the hybrid, for its areas.
		const shipped = grade(notes, (text) => hybridAll(text).filter((f) => (HYBRID_AREAS as readonly string[]).includes(f.name)));

		// Your keeps against the blind labels: how far the app's offers shaped what you kept.
		let agree = 0;
		let pairs = 0;
		for (const n of raw.filter((r) => labels.has(r.id))) {
			const truth = new Set(labels.get(n.id)!.areas.map((a) => a.name));
			for (const area of new Set([...truth, ...n.kept])) {
				pairs++;
				if (truth.has(area) === n.kept.includes(area)) agree++;
			}
		}

		const md = [
			'# The hand-written grade (your own check-ins)',
			'',
			`${notes.length} of ${raw.length} notes labelled, blind, from the text. Graded ${new Date().toISOString().slice(0, 10)} with the shipped model (${(model.labels as { trainedAt?: string }).trainedAt ?? 'unknown'}). The notes stay on this machine; this report has counts and rates only.`,
			'',
			`The shared bar: 19 in 20 right on ${BAR.minShown}+ shown. With this few notes most areas can't show 60, so read the precision as a check, not a pass.`,
			'',
			`Her kept areas agree with the blind labels on ${pairs ? ((100 * agree) / pairs).toFixed(0) : '–'}% of area-note pairs (${pairs} pairs).`,
			'',
			'| | What a build with ungraded suggestions suggests |',
			'|---|---|',
			`| Overall | ${shipped.falsePer100.toFixed(1)} wrong / 100 notes, abstains ${(shipped.abstain * 100).toFixed(0)}% |`,
			...AREAS.map((a) => `| ${a} | ${cell(shipped, a)} |`),
			'',
		].join('\n');
		writeFileSync(new URL('report-hand.md', EVAL_ROOT), md);
	}, 600_000);
});
