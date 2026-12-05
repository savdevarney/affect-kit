/**
 * The model gate: does a newly trained note model (the challenger) replace the one the app ships
 * (the champion)? Both are graded by the same eval on the same held-out notes, on the same machine
 * (readers.eval.test.ts with READER_RESULTS set), and this compares the two results.
 *
 * Three verdicts:
 * - regression: the challenger breaks a promise the app already makes, so it can't ship. A graded
 *   area misses the bar, a graded area finds noticeably fewer of its notes, the file is too big to
 *   serve, or it's much slower.
 * - no-better: it breaks nothing, but nothing people would notice improved. Keep the champion:
 *   a new version costs every phone a download.
 * - ship: it breaks nothing, and either a new area passes the bar (a candidate to grade, which is
 *   still a product decision: GRADED_AREAS doesn't change here) or the graded areas find more.
 */
import { BAR } from './eval.ts';

export interface AreaResult {
	area: string;
	positives: number;
	tp: number;
	fp: number;
	pass: boolean;
}

/** One model's grade, as readers.eval.test.ts writes it. */
export interface ReaderResults {
	trainedAt: string;
	base: string;
	/** train.py --seed, when the model's labels.json records it. */
	seed?: number | null;
	sizeBytes: number;
	/** Per note, one at a time, in Node: only comparable within one machine. */
	perNoteMs: number;
	heldOut: number;
	/** The hybrid of lists and model on the held-out notes: what the app shows. */
	hybrid: { falsePer100: number; areas: AreaResult[] };
	/** The same, on the held-out notes cut part-way. For the report only. */
	live: { falsePer100: number; areas: AreaResult[] };
	/** The hybrid on the tuning notes, with thresholds tuned there: for choosing among seeds only. */
	tuning?: { notes: number; falsePer100: number; areas: AreaResult[] };
}

export type Verdict = 'ship' | 'no-better' | 'regression';

/** Cloudflare's limit on one static asset (25 MiB): a bigger model would have to move to R2. */
export const MAX_BYTES = 25 * 1024 * 1024;
/**
 * Latency against the champion's, measured in the same job: half as slow again, and at least 2 ms
 * more per note, is a regression. Notes take about a millisecond in Node, so a ratio alone is noise.
 */
export const MAX_SLOWDOWN = 1.5;
export const MIN_SLOWDOWN_MS = 2;
/**
 * Recall a graded area may lose, and must gain to count: two points, about one note in fifty.
 * Smaller moves are noise on held-out sets this size.
 */
export const RECALL_STEP = 0.02;

export interface GateResult {
	verdict: Verdict;
	/** Why it can't ship. Empty unless the verdict is regression. */
	problems: string[];
	/** What got better. Empty for no-better. */
	gains: string[];
	/** Areas that pass the bar for the challenger and aren't graded: candidates for a person to grade. */
	newlyPassing: string[];
	/** Markdown: the verdict, the reasons, and the graded areas side by side. */
	summary: string;
}

const recall = (a: AreaResult | undefined) => (a && a.positives ? a.tp / a.positives : 0);
const precision = (a: AreaResult | undefined) => (a && a.tp + a.fp ? a.tp / (a.tp + a.fp) : 0);
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;

/**
 * Compare a challenger to the champion. With no champion (no model has shipped yet), the
 * challenger only has to keep the graded areas at the bar and fit the size limit.
 */
export function gate(challenger: ReaderResults, champion: ReaderResults | null, graded: readonly string[]): GateResult {
	const problems: string[] = [];
	const gains: string[] = [];
	const find = (r: ReaderResults | null, area: string) => r?.hybrid.areas.find((a) => a.area === area);

	if (challenger.sizeBytes > MAX_BYTES) problems.push(`The model file is ${mb(challenger.sizeBytes)}: over the ${mb(MAX_BYTES)} a static asset may be.`);
	if (champion && challenger.perNoteMs > champion.perNoteMs * MAX_SLOWDOWN && challenger.perNoteMs - champion.perNoteMs >= MIN_SLOWDOWN_MS)
		problems.push(`It reads a note in ${challenger.perNoteMs.toFixed(1)} ms against the champion's ${champion.perNoteMs.toFixed(1)} ms: more than ${MAX_SLOWDOWN}× as slow.`);

	for (const area of graded) {
		const c = find(challenger, area);
		if (!c) {
			problems.push(`${area} is graded, and the challenger doesn't read it.`);
			continue;
		}
		if (!c.pass) problems.push(`${area} misses the bar: ${c.tp}/${c.tp + c.fp} right (${pct(precision(c))}), needs ${pct(BAR.precision)} on ${BAR.minShown}+ shown.`);
		const was = find(champion, area);
		if (was) {
			const delta = recall(c) - recall(was);
			if (delta <= -RECALL_STEP) problems.push(`${area} finds fewer of its notes: recall ${pct(recall(c))}, was ${pct(recall(was))}.`);
			else if (delta >= RECALL_STEP) gains.push(`${area} finds more of its notes: recall ${pct(recall(c))}, was ${pct(recall(was))}.`);
		}
	}

	const newlyPassing = challenger.hybrid.areas.filter((a) => a.pass && !graded.includes(a.area) && !find(champion, a.area)?.pass).map((a) => a.area);
	for (const area of newlyPassing) gains.push(`${area} now passes the bar (${pct(precision(find(challenger, area)))} on ${find(challenger, area)!.tp + find(challenger, area)!.fp} shown): a candidate to grade.`);
	if (!champion && problems.length === 0) gains.push('No model has shipped yet: this is the first.');

	const verdict: Verdict = problems.length ? 'regression' : gains.length ? 'ship' : 'no-better';
	const headline = { ship: 'Ship it: the challenger is better and breaks nothing.', 'no-better': 'Keep the champion: the challenger breaks nothing, and nothing people would notice improved.', regression: "Don't ship: the challenger breaks something the app already promises." }[verdict];

	const row = (area: string) => {
		const c = find(challenger, area);
		const was = find(champion, area);
		const cell = (a: AreaResult | undefined) => (a ? `${a.tp}/${a.tp + a.fp} (${pct(precision(a))})${a.pass ? ' **pass**' : ''} · recall ${pct(recall(a))}` : '–');
		return `| ${area}${graded.includes(area) ? ' (graded)' : ''} | ${cell(was)} | ${cell(c)} |`;
	};
	const shownAreas = [...new Set([...graded, ...newlyPassing, ...challenger.hybrid.areas.filter((a) => a.pass).map((a) => a.area)])];
	const summary = [
		`## Model gate: ${verdict}`,
		'',
		headline,
		'',
		...(problems.length ? ['**Problems**', '', ...problems.map((p) => `- ${p}`), ''] : []),
		...(gains.length ? ['**Gains**', '', ...gains.map((g) => `- ${g}`), ''] : []),
		`| | Champion${champion ? ` (trained ${champion.trainedAt})` : ' (none)'} | Challenger (trained ${challenger.trainedAt}) |`,
		'|---|---|---|',
		`| Size | ${champion ? mb(champion.sizeBytes) : '–'} | ${mb(challenger.sizeBytes)} |`,
		`| Per note (this machine) | ${champion ? `${champion.perNoteMs.toFixed(1)} ms` : '–'} | ${challenger.perNoteMs.toFixed(1)} ms |`,
		`| Wrong per 100 notes | ${champion ? champion.hybrid.falsePer100.toFixed(1) : '–'} | ${challenger.hybrid.falsePer100.toFixed(1)} |`,
		...shownAreas.map(row),
		'',
		`Hybrid of lists and model on ${challenger.heldOut} held-out notes. The bar: ${pct(BAR.precision)} right on ${BAR.minShown}+ shown.`,
	].join('\n');

	return { verdict, problems, gains, newlyPassing, summary };
}
