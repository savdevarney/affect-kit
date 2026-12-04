/**
 * What's going on: Affectful's areas, and which ones the note may suggest.
 *
 * The set is Apple State of Mind's associations plus sleep and nature, so a Health export
 * maps one to one. Every area is in the full list from day one. Only areas whose list meets the shared
 * bar on Affectful's held-out notes (eval/report.md) are suggested; the rest are picked by hand.
 *
 * The lists are Affectful's own (lists.ts), tuned on eval/ dev notes. All
 * areas with a list are read and ranked, then only suggested ones are shown (`shippable`), so a tie
 * with an unsuggested area still means none.
 */
import { cut, phraseListClassifier, type Candidate, type CutResult, type SuppressedPair } from 'affect-kit/text';
import jevPlan from './jev-plan.json' with { type: 'json' };
import jevUnchecked from './jev-unchecked.json' with { type: 'json' };
import { JEV_PROMPT_VERSION } from './jev.ts';
import { LISTS, LISTS_VERSION, SET_ASIDES } from './lists.ts';
import { hybridCut, type ModelRead, type Thresholds } from './hybrid.ts';
import { strings } from '#lib/strings.ts';

import { AREAS, type Area } from './area-ids.ts';
export { AREAS, type Area };

/**
 * Graded: the hybrid of lists and model meets the shared bar (19 in 20 on 60+ shown) on a sealed
 * held-out set it was never tuned on (eval/report-readers.md: graded means passing on fresh).
 * The deployed app suggests these, with the model. An older 100% on the
 * first held-out set doesn't count: that set had informed too many choices (eval/report.md, the sets).
 */
export const GRADED_AREAS: readonly Area[] = ['sleep', 'weather'];

/**
 * Suggested before they're graded, only in a build with VITE_SUGGEST_UNGRADED on: with minilm-1.3 the hybrid is right
 * 93.8 to 97.4% of the time for these on the fresh held-out notes, short of the bar (community and
 * dating on fewer than 60 shown), and health at 100% on 51. Below 90%
 * there, an area goes off. From now on an ungraded addition needs 95% on 30+ shown on held-out, and
 * identity and spirituality also a careful review: a wrong one can feel like being categorised.
 */
export const UNGRADED_SUGGESTIONS: readonly Area[] = ['community', 'dating', 'education', 'partner', 'health'];

/**
 * The launch gate, in code: set at build time from VITE_SUGGEST_UNGRADED. Dev and tests have it on;
 * the deployed app has it off, and suggests only graded areas.
 */
// Vite replaces the exact expression at build; plain Node scripts (pnpm dev-errors) have no import.meta.env.
export const SUGGEST_UNGRADED: boolean = typeof import.meta.env === 'undefined' ? false : import.meta.env.VITE_SUGGEST_UNGRADED === 'true';

/** Read with the model and suggested: graded areas, plus the ungraded ones with the gate on. */
export const HYBRID_AREAS: readonly Area[] = SUGGEST_UNGRADED ? [...GRADED_AREAS, ...UNGRADED_SUGGESTIONS] : GRADED_AREAS;

/**
 * Before the model is ready, the lists alone, only with the gate on: none passes alone, so the
 * deployed app suggests nothing until the model can read. These three, as before the model.
 */
export const LIST_ONLY_SUGGESTIONS: readonly Area[] = SUGGEST_UNGRADED ? ['partner', 'sleep', 'weather'] : [];

/** Everything a note can suggest, from either path. */
export const SUGGESTED_AREAS: readonly Area[] = [...new Set([...HYBRID_AREAS, ...LIST_ONLY_SUGGESTIONS])];

/** The areas the lists alone may suggest in a public build: graded for the lists alone. None. */
export const PUBLIC_LIST_AREAS: readonly Area[] = [];

/** An area as people read it: "relationship" for partner. Ids are for storage, Health and URLs. */
export const areaLabel = (id: string): string => strings.checkin.areaLabels[id] ?? id;

/** The classifier's version: what counts and evals are kept under. */
export const AREA_LIST_VERSION = LISTS_VERSION;

export const areaClassifier = phraseListClassifier({ version: LISTS_VERSION, kind: 'area', lists: LISTS, setAsides: SET_ASIDES });

/**
 * What a note suggests. With the model's read, the hybrid for HYBRID_AREAS. Without it, the lists
 * alone for LIST_ONLY_SUGGESTIONS (with the gate on). Pairs the person dismissed twice are never
 * suggested, whoever found them.
 */
export function suggestAreas(
	note: string,
	opts: { suppressed?: readonly SuppressedPair[]; model?: ModelRead | null; thresholds?: Thresholds | null } = {},
): CutResult {
	const suppressed = opts.suppressed ?? [];
	// Every area the lists find, before any is held back: the hybrid ranks against these.
	const lists = cut(areaClassifier.classify(note), note, { suppressed });
	const listsShown = (allow: (name: string) => boolean): CutResult => ({ ...lists, shown: lists.shown.filter((c) => allow(c.name)) });
	if (!opts.model || !opts.thresholds) return listsShown((name) => LIST_ONLY_SUGGESTIONS.includes(name as Area));

	// The model marks its own words ("my wife" where the lists had "wife"), so a pair the person took
	// off also holds back any phrase that contains it, word for word, or that it contains.
	const words = (phrase: string) => ` ${phrase.toLowerCase().replace(/\s+/g, ' ').trim()} `;
	const overlaps = (a: string, b: string) => words(a).includes(words(b)) || words(b).includes(words(a));
	const isSuppressed = (name: string, phrase: string) => suppressed.some((p) => p.kind === 'area' && p.name === name && overlaps(p.phrase, phrase));
	const hybrid = hybridCut(note, lists, opts.model, opts.thresholds, (name) => HYBRID_AREAS.includes(name as Area));
	const fromModel = hybrid.shown.filter((c) => !c.phrases.some((p) => isSuppressed(c.name, p.phrase)));
	return { ...lists, shown: fromModel.slice(0, 3) };
}
/**
 * Jev's per-area plan (Read with Jev, Labs), written by its graded eval run (jev.eval.test.ts): for
 * each area where Jev with the hybrid, or Jev alone, passes on held-out, Jev's threshold. Empty until
 * that run: then Jev adds nothing and Done never waits on it.
 */
export const JEV_PLAN = jevPlan as Record<string, { use: 'union' | 'jev'; threshold: number }>;
export const JEV_LIST_VERSION = `jev:${JEV_PROMPT_VERSION}`;
/**
 * Unchecked Labs suggestions ("Also suggest what isn't checked yet"): areas Jev reads at 85% or better
 * on held-out but under the shared bar, with that precision for the chip's sheet. Written by the same
 * graded run; never part of the public gate.
 */
export const JEV_UNCHECKED = jevUnchecked as Record<string, { threshold: number; precision: number }>;

export const jevMayAdd = (unchecked = false) => Object.keys(JEV_PLAN).length > 0 || (unchecked && Object.keys(JEV_UNCHECKED).length > 0);

/** A Jev addition, and whether it cleared the shared bar (checked) or is a Labs extra. */
export type JevAddition = Candidate & { checked: boolean };

/**
 * What Jev adds to a read the person already sees: areas its plan allows, at its threshold, with the
 * clause that carries them, that aren't already there or held back by a pair the person took off.
 * The cut (3 areas) counts both readers, so Jev only fills what's left: checked areas first, then,
 * with `unchecked` on, Labs extras in what room remains. Strongest first within each.
 */
export function jevAdditions(
	note: string,
	jev: { probs: number[]; clause: Array<{ text: string; start: number; end: number } | null> },
	present: ReadonlySet<string>,
	opts: { suppressed?: readonly SuppressedPair[]; shownAreas: number; plan?: typeof JEV_PLAN; unchecked?: boolean; uncheckedPlan?: typeof JEV_UNCHECKED },
): JevAddition[] {
	const plans = opts.plan ?? JEV_PLAN;
	const extras = opts.unchecked ? (opts.uncheckedPlan ?? JEV_UNCHECKED) : {};
	const words = (phrase: string) => ` ${phrase.toLowerCase().replace(/\s+/g, ' ').trim()} `;
	const held = (name: string, phrase: string) =>
		(opts.suppressed ?? []).some((p) => p.kind === 'area' && p.name === name && (words(phrase).includes(words(p.phrase)) || words(p.phrase).includes(words(phrase))));
	const pick = (threshold: (area: string) => number | null, checked: boolean) =>
		AREAS.flatMap((area, i) => {
			const t = threshold(area);
			const clause = jev.clause[i];
			const p = jev.probs[i] ?? 0;
			if (t == null || !clause || p < t || present.has(area) || held(area, clause.text)) return [];
			const phrase = note.slice(clause.start, clause.end).toLowerCase();
			return [{ p, candidate: { kind: 'area' as const, name: area, score: 1, phrases: [{ phrase, spans: [{ start: clause.start, end: clause.end }] }], checked } }];
		}).sort((a, b) => b.p - a.p);
	const checked = pick((area) => {
		const plan = plans[area];
		// "Jev alone" means the union fails for that area; where the hybrid already reads it, the app
		// can't take the hybrid's chip back, so Jev adds nothing there rather than ship the union.
		if (!plan || (plan.use === 'jev' && (HYBRID_AREAS as readonly string[]).includes(area))) return null;
		return plan.threshold;
	}, true);
	const unchecked = pick((area) => (plans[area] ? null : (extras[area]?.threshold ?? null)), false);
	return [...checked, ...unchecked].slice(0, Math.max(0, 3 - opts.shownAreas)).map((x) => x.candidate);
}
