/**
 * Jev on the eval (eval/report-jev.md and eval/jev/summary.json, which report-readers.md shows as a
 * Jev column). Runs only with CLOUDFLARE_AI_TOKEN and CLOUDFLARE_ACCOUNT_ID set: from the manual
 * eval-jev workflow, never in the normal eval job.
 *
 * Thresholds per area are tuned on the tuning set only, by the readers' retune rule (readers.eval.test.ts):
 * the lowest noul at which Jev is right 97% of the time on 30+ shown. Held-out and its live cuts are
 * graded once with them. A run makes at most JEV_CAP calls (default 12,000); sets it couldn't finish
 * are marked partial and left ungraded, and the next run continues from the cache.
 *
 * Then Jev with the hybrid (Read with Jev): an area is offered when Jev clears its threshold with a
 * clause, or the hybrid shows it; the 3-area cut after both. Graded per area on held-out under the
 * same bar; per area, the union if it passes, else Jev alone if it does (the hybrid alone needs no
 * plan). That's src/lib/areas/jev-plan.json, which the app reads.
 *
 * Unchecked (Labs, "Also suggest what isn't checked yet"), rule fixed before the run: for each area
 * not in the plan and not read by the hybrid, identity and spirituality aside, Jev's threshold tuned
 * on the tuning set for 90% on 30+ shown, then Jev alone graded once on held-out at it. It joins at
 * 85% or better on 60+ shown: src/lib/areas/jev-unchecked.json, with its held-out precision for the
 * chip's sheet ("right more than n times in 10").
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cut } from 'affect-kit/text';
import { HYBRID_AREAS, areaClassifier } from './areas';
import type { Thresholds } from './hybrid';
import { MODEL_DIR, hybridReader, loadModel } from '../../../eval/model-reader';
import { describe, expect, it } from 'vitest';
import { AREAS } from './areas';
import { cutNotes, grade, meetsBar, type LabelledNote, type Report } from './eval';
import { DECISION_MODELS, PROMPT_VERSION, evalDir, jevClient, jevReader, type JevRead } from '../../../eval/jev-reader';
import { EVAL_ROOT, evalNotes } from '../../../eval/notes';

const TARGET = 0.97;
const MIN_SHOWN = 30;
const LIVE_CUTS = [0.25, 0.5, 0.75];
const UNCHECKED = { target: 0.9, minShown: 60, floor: 0.85, exclude: ['identity', 'spirituality'] };
const token = process.env.CLOUDFLARE_AI_TOKEN;
// Which decision model: Jev by default (the app's Read with Jev); clef-flash or clef to compare
// Cloudflare's own. Only Jev's run writes the app's plan files; the others write their reports only.
const MODEL = DECISION_MODELS[process.env.DECISION_MODEL ?? 'jev'];
if (!MODEL) throw new Error(`DECISION_MODEL must be one of ${Object.keys(DECISION_MODELS).join(', ')}`);
const writesAppPlan = MODEL.name === 'jev';
const DIR = evalDir(MODEL);
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

const cell = (r: Report, area: string) => {
	const s = r.areas.find((a) => a.area === area)!;
	const shown = s.tp + s.fp;
	return shown ? `${s.tp}/${shown} (${((100 * s.tp) / shown).toFixed(1)}%)${meetsBar(s) ? ' **pass**' : ''} · recall ${((100 * s.tp) / Math.max(1, s.positives)).toFixed(0)}%` : '–';
};

describe.skipIf(!token || !accountId)(`${MODEL.label} on the eval`, () => {
	it(`tunes on the tuning set, grades held-out and live, and writes eval/report-${MODEL.name}.md`, async () => {
		const { heldOut, tuning } = evalNotes();
		const sets: Array<{ name: string; notes: LabelledNote[] }> = [
			{ name: 'tuning', notes: tuning },
			{ name: 'held-out', notes: heldOut },
			{ name: 'live', notes: LIVE_CUTS.flatMap((f) => cutNotes(heldOut, f)) },
			{ name: 'live tuning', notes: LIVE_CUTS.flatMap((f) => cutNotes(tuning, f)) },
		];
		const jev = jevClient({ accountId: accountId!, token: token!, cap: Number(process.env.JEV_CAP ?? 12_000), model: MODEL });
		// In priority order, so a capped run finishes what it can: thresholds first, then held-out.
		const reads = new Map<string, JevRead>();
		const complete = new Map<string, boolean>();
		for (const set of sets) {
			const got = await jev.scoreAll(set.notes.map((n) => n.text));
			got.forEach((r, text) => reads.set(text, r));
			complete.set(set.name, set.notes.every((n) => reads.has(n.text)));
		}

		/** The lowest noul at which Jev (with a clause) is right `target` of the time on 30+ tuning notes. */
		const tuneJev = (i: number, area: string, target: number): number | null => {
			for (let t = 0.05; t < 1; t += 0.01) {
				let tp = 0;
				let fp = 0;
				for (const n of tuning) {
					const r = reads.get(n.text)!;
					if (!(r.clause[i] && r.probs[i]! >= t)) continue;
					if (n.areas.some((a) => a.name === area)) tp++;
					else fp++;
				}
				if (tp + fp >= MIN_SHOWN && tp / (tp + fp) >= target) return Math.round(t * 100) / 100;
			}
			return null;
		};
		const thresholds: Record<string, number | null> = {};
		if (complete.get('tuning')) AREAS.forEach((area, i) => (thresholds[area] = tuneJev(i, area, TARGET)));

		const reader = jevReader(reads, thresholds);

		// The hybrid as the app runs it (minilm, its shipped thresholds), and the union with Jev.
		let unionGraded: Report | null = null;
		let uncheckedPlan: Record<string, { threshold: number; precision: number }> = {};
		let hybridGraded: Report | null = null;
		const plan: Record<string, { use: 'union' | 'jev'; threshold: number }> = {};
		if (complete.get('tuning') && complete.get('held-out') && existsSync(MODEL_DIR + 'reader-int8.onnx')) {
			const model = await loadModel();
			const scored = await model.scoreAll(heldOut.map((n) => n.text));
			const t = JSON.parse(readFileSync(MODEL_DIR + 'thresholds.json', 'utf8')) as Thresholds;
			const listsCut = (text: string) => cut(areaClassifier.classify(text), text);
			const hybridAll = hybridReader(scored, listsCut, t);
			const hybrid: typeof reader = (text) => hybridAll(text).filter((f) => (HYBRID_AREAS as readonly string[]).includes(f.name));
			const union: typeof reader = (text) => {
				const fromHybrid = hybrid(text);
				const r = reads.get(text);
				const fromJev = reader(text)
					.filter((f) => !fromHybrid.some((h) => h.name === f.name))
					.sort((a, b) => (r!.probs[AREAS.indexOf(b.name as never)] ?? 0) - (r!.probs[AREAS.indexOf(a.name as never)] ?? 0));
				return [...fromHybrid, ...fromJev].slice(0, 3);
			};
			hybridGraded = grade(heldOut, hybrid);
			unionGraded = grade(heldOut, union);
			const jevHeldOut = grade(heldOut, reader);
			for (const area of AREAS) {
				const threshold = thresholds[area];
				if (threshold == null) continue;
				const passes = (r: Report) => meetsBar(r.areas.find((a) => a.area === area)!);
				if (passes(unionGraded)) plan[area] = { use: 'union', threshold };
				else if (passes(jevHeldOut) && !passes(hybridGraded)) plan[area] = { use: 'jev', threshold };
			}
			if (writesAppPlan) writeFileSync(new URL('./jev-plan.json', import.meta.url), JSON.stringify(plan, null, '\t') + '\n');
			const unchecked: Record<string, { threshold: number; precision: number }> = {};
			AREAS.forEach((area, i) => {
				if (UNCHECKED.exclude.includes(area) || plan[area] || (HYBRID_AREAS as readonly string[]).includes(area)) return;
				const threshold = tuneJev(i, area, UNCHECKED.target);
				if (threshold == null) return;
				const s = grade(heldOut, jevReader(reads, { [area]: threshold })).areas.find((a) => a.area === area)!;
				const shown = s.tp + s.fp;
				if (shown >= UNCHECKED.minShown && s.tp / shown >= UNCHECKED.floor) unchecked[area] = { threshold, precision: Math.round((s.tp / shown) * 1000) / 1000 };
			});
			if (writesAppPlan) writeFileSync(new URL('./jev-unchecked.json', import.meta.url), JSON.stringify(unchecked, null, '\t') + '\n');
			uncheckedPlan = unchecked;
			// The Jev versions behind the reads this plan was graded on: the Worker refuses any other.
			if (writesAppPlan) writeFileSync(new URL('./jev-graded.json', import.meta.url), JSON.stringify({ versions: [...new Set([...tuning, ...heldOut].map((n) => reads.get(n.text)!.model))].sort(), prompt: PROMPT_VERSION }, null, '\t') + '\n');
		}
		const graded = Object.fromEntries(
			sets.map((s) => [s.name, complete.get('tuning') && complete.get(s.name) ? grade(s.notes, reader) : null]),
		) as Record<string, Report | null>;
		const usage = jev.usage();
		// The versions behind every answer used, cached or not (a run that reads only the cache calls nothing).
		const versionsRead = [...new Set([...reads.values()].map((r) => r.model))].sort();
		const status = (name: string) => (graded[name] ? '' : ` (partial: ${sets.find((s) => s.name === name)!.notes.filter((n) => reads.has(n.text)).length} of ${sets.find((s) => s.name === name)!.notes.length} read; run again)`);

		const summary = {
			prompt: PROMPT_VERSION,
			versions: versionsRead,
			ranAt: new Date().toISOString(),
			usage,
			thresholds,
			cells: Object.fromEntries(sets.map((s) => [s.name, graded[s.name] ? Object.fromEntries(AREAS.map((a) => [a, cell(graded[s.name]!, a)])) : null])),
			overall: Object.fromEntries(sets.map((s) => [s.name, graded[s.name] ? { falsePer100: graded[s.name]!.falsePer100, abstain: graded[s.name]!.abstain } : null])),
		};
		mkdirSync(DIR, { recursive: true });
		writeFileSync(DIR + 'summary.json', JSON.stringify(summary, null, '\t'));

		const md = [
			`# ${MODEL.label} on the eval`,
			'',
			`${MODEL.label}: ${versionsRead.join(', ')} through Workers AI (version as reported; Workers AI can't pin it). Questions: ${PROMPT_VERSION}. This run: ${usage.calls} calls, ${usage.inputTokens.toLocaleString('en')} input and ${usage.outputTokens.toLocaleString('en')} output tokens, about $${usage.usd.toFixed(2)}${jev.capped() ? '; stopped at the call cap' : ''}.`,
			'',
			`Thresholds tuned on the tuning set only (${tuning.length} notes): the lowest noul right ${TARGET * 100}% of the time on ${MIN_SHOWN}+ shown, with a clause chosen.`,
			'',
			`| | ${sets.map((s) => `${s.name}${status(s.name)}`).join(' | ')} |`,
			`|---|${sets.map(() => '---').join('|')}|`,
			`| Overall | ${sets.map((s) => (graded[s.name] ? `${graded[s.name]!.falsePer100.toFixed(1)} wrong / 100, abstains ${(graded[s.name]!.abstain * 100).toFixed(0)}%` : '–')).join(' | ')} |`,
			...AREAS.map((a) => `| ${a} | ${sets.map((s) => (graded[s.name] ? cell(graded[s.name]!, a) : '–')).join(' | ')} |`),
			'',
			'Thresholds:',
			'',
			AREAS.map((a) => `${a} ${thresholds[a] ?? 'off'}`).join(' · '),
			'',
			'## Jev with the hybrid, on held-out (Read with Jev)',
			'',
			unionGraded && hybridGraded
				? [
						'| | Hybrid (as shipped) | Jev or hybrid | The plan |',
						'|---|---|---|---|',
						...AREAS.map((a) => `| ${a} | ${cell(hybridGraded!, a)} | ${cell(unionGraded!, a)} | ${plan[a]?.use ?? '–'} |`),
					].join('\n')
				: 'Not graded this run (needs the tuning and held-out reads complete, and the note model in eval/model/out/).',
			'',
			'## Unchecked suggestions (Labs)',
			'',
			`Jev alone, tuned for ${UNCHECKED.target * 100}% on the tuning set, graded once on held-out; joins at ${UNCHECKED.floor * 100}% on ${UNCHECKED.minShown}+ shown. Not identity or spirituality, nor areas already checked.`,
			'',
			Object.keys(uncheckedPlan).length
				? Object.entries(uncheckedPlan).map(([a, u]) => `- ${a}: ${(u.precision * 100).toFixed(1)}% at ${u.threshold}`).join('\n')
				: 'None this run.',
			'',
		].join('\n');
		writeFileSync(new URL(`report-${MODEL.name}.md`, EVAL_ROOT), md);
		expect(md).toContain('| sleep');
	}, 19_800_000);
});
