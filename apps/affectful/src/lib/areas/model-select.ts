/**
 * Picks one of several trainings of the same recipe (different seeds) before the gate sees any.
 *
 * Retraining the same notes with another seed moves areas on and off: an area's threshold has to
 * reach 97% on 30+ tuning notes, so a small difference in the model can switch an area off. (On
 * 2026-12-04, three seeds of minilm-1.4 each lost a different graded area.) So the workflow trains
 * several and this picks one, on the tuning notes only. Choosing by the held-out notes would make
 * them part of training, and the gate's grade would flatter the choice.
 *
 * The order, each breaking ties in the one before:
 * 1. graded areas that meet the bar on the tuning notes, most first;
 * 2. their average recall there, highest first;
 * 3. all areas that meet the bar there, most first;
 * 4. wrong suggestions per 100 tuning notes, fewest first;
 * 5. the order given (the first seed listed).
 */
import type { AreaResult, ReaderResults } from './model-gate.ts';

export interface Candidate {
	/** What the caller knows it by: a seed, or a folder. */
	id: string;
	tuning: NonNullable<ReaderResults['tuning']>;
}

export interface Selection {
	chosen: string;
	/** Markdown: every candidate's tuning numbers, the chosen one first. */
	summary: string;
}

const recall = (a: AreaResult | undefined) => (a && a.positives ? a.tp / a.positives : 0);

function score(c: Candidate, graded: readonly string[]) {
	const graded_ = c.tuning.areas.filter((a) => graded.includes(a.area));
	return {
		gradedPass: graded_.filter((a) => a.pass).length,
		gradedRecall: graded_.reduce((sum, a) => sum + recall(a), 0),
		allPass: c.tuning.areas.filter((a) => a.pass).length,
		falsePer100: c.tuning.falsePer100,
	};
}

export function selectCandidate(candidates: readonly Candidate[], graded: readonly string[]): Selection {
	if (candidates.length === 0) throw new Error('No candidates to choose from.');
	const scored = candidates.map((c, i) => ({ c, i, s: score(c, graded) }));
	const ranked = [...scored].sort(
		(x, y) =>
			y.s.gradedPass - x.s.gradedPass ||
			y.s.gradedRecall - x.s.gradedRecall ||
			y.s.allPass - x.s.allPass ||
			x.s.falsePer100 - y.s.falsePer100 ||
			x.i - y.i,
	);
	const chosen = ranked[0]!.c.id;
	const summary = [
		`## Seeds: ${chosen} chosen, on the tuning notes`,
		'',
		`Each seed graded on ${candidates[0]!.tuning.notes} tuning notes with its own thresholds. The held-out notes weren't looked at; the gate grades only the chosen one.`,
		'',
		'| Seed | Graded areas at the bar | Their average recall | All areas at the bar | Wrong per 100 |',
		'|---|---|---|---|---|',
		...ranked.map(({ c, s }) => `| ${c.id}${c.id === chosen ? ' (chosen)' : ''} | ${s.gradedPass}/${graded.length} | ${((100 * s.gradedRecall) / Math.max(1, graded.length)).toFixed(1)}% | ${s.allPass} | ${s.falsePer100.toFixed(1)} |`),
	].join('\n');
	return { chosen, summary };
}
