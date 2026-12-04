/**
 * Jev's questions about a note, and how its answers are read: shared by the app's Worker
 * (worker/index.ts, behind Read with Jev) and the eval (eval/jev-reader.ts), so what's graded is
 * what runs. Pure: no fetch, no Workers types.
 *
 * Per area, a `noul` (is the note about this area, worded as narrowly as the labelling guide) and a
 * `choice` over the note's clauses, numbered, plus "none" (which clause carries it).
 */
import { AREAS } from './area-ids.ts';

/**
 * The areas Jev is asked about: all of them. v1 asked the first 19; v2 adds nature (labelled on every
 * set by then). Reads stay indexed by AREAS; an area not asked reads 0.
 */
const JEV_AREAS = AREAS;

/** Change this when a question's wording changes, so cached answers to the old wording aren't reused. */
export const JEV_PROMPT_VERSION = 'jev-areas-v2';
export const JEV_MODEL = 'typesafe/jev';

/** What each area is, from eval/labelling-guide.md, with the look-alikes the guide rules out. */
const AREA_MEANS: Record<string, { is: string; not: string }> = {
	community: { is: 'their neighbourhood, a group or club they belong to, volunteering, church as a community, or a local event', not: 'friends alone, or family' },
	'current events': { is: 'the news, politics, or what is happening in the wider world', not: 'their own life events' },
	dating: { is: 'dating, dating apps, a first date, or meeting someone new romantically', not: 'an established partner or spouse' },
	education: { is: 'their own school, classes, studying, exams, or a course they are taking', not: 'a child’s school, or learning something informally for fun' },
	family: { is: 'their parents, children, siblings, other relatives, or their household', not: 'a partner or spouse alone' },
	fitness: { is: 'exercise, training, sport, the gym, a run, or a movement class', not: '"working out" a problem, or running late' },
	friends: { is: 'their friends or time spent with friends', not: 'a colleague, a partner, or a "friend’s" job or event when the friend doesn’t feature' },
	health: { is: 'illness, symptoms, an appointment, medicine, or an injury, theirs or someone’s', not: 'idioms like "sick of it", or tiredness from poor sleep alone' },
	hobbies: { is: 'something they do for enjoyment, like reading, gaming, music, crafts, or gardening', not: 'chores or work' },
	identity: { is: 'who they are, how they see themselves, or belonging', not: 'their mood alone' },
	money: { is: 'money, bills, rent, spending, saving, debt, or pay', not: 'a bank holiday, or "paying attention"' },
	partner: { is: 'their partner or spouse, an ex, or a romantic relationship and how it is going', not: '"partner in crime", or a work partner' },
	'self-care': { is: 'rest or care they give themselves on purpose, like a bath, a day off for themselves, or therapy as self-care', not: 'sleep alone, or being too tired to do anything' },
	spirituality: { is: 'faith, prayer, meditation as a practice, or meaning in life', not: 'a church event that is only social' },
	tasks: { is: 'chores, errands, to-dos, or admin', not: 'their job’s work, or idioms like "a to-do list for life"' },
	travel: { is: 'a trip, a commute, being away, a flight, or the drive somewhere', not: '"running late" with no journey' },
	weather: { is: 'the weather or the season', not: '"under the weather" meaning ill, or "weathered it"' },
	work: { is: 'their own job, colleagues, the boss, deadlines, or the workplace', not: '"working out", "work in progress" as an idiom, or someone else’s job' },
	sleep: { is: 'sleep, naps, rest at night, waking up, insomnia, or dreams', not: '"sleep on it" meaning decide later' },
	nature: {
		is: 'time they spent outdoors in nature, or nature they noticed: a park, a trail, the woods, water, a garden or gardening, wildlife, or the sky',
		not: '"human nature", "second nature", a park or river named only in passing, houseplants, or the weather alone',
	},
};

const key = (area: string) => area.replace(/[^a-z]+/g, '_');

export interface Clause {
	text: string;
	start: number;
	end: number;
}

/**
 * The note's clauses: sentences (Intl.Segmenter), split again at commas, semicolons, colons, dashes,
 * and at sentence punctuation the segmenter passes over (it wants a capital after a full stop, and
 * phone notes rarely have one).
 */
export function clauses(note: string): Clause[] {
	const out: Clause[] = [];
	for (const s of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(note)) {
		const parts = s.segment.split(/([,;:]|\s[-–—]\s|[.!?]+\s)/);
		let at = s.index;
		for (const part of parts) {
			const trimmed = part.trim();
			if (trimmed && !/^([,;:]|[-–—]|[.!?]+)$/.test(trimmed)) {
				const start = at + part.indexOf(trimmed);
				out.push({ text: trimmed, start, end: start + trimmed.length });
			}
			at += part.length;
		}
	}
	return out.length ? out : [{ text: note.trim(), start: 0, end: note.length }];
}

/** The Workers AI input for one note: a noul and a clause choice per area. */
export function jevInput(note: string) {
	const cs = clauses(note);
	const questions: Record<string, unknown> = {};
	for (const area of JEV_AREAS) {
		const { is, not } = AREA_MEANS[area]!;
		questions[key(area)] = {
			type: 'noul',
			instructions: `This is a short journal note someone typed about their day. Is ${is} part of what the note is about, said or plainly implied? Answer no when it is only an idiom or a look-alike (${not}), a word inside a name, or set aside ("not about work").`,
		};
		questions[`${key(area)}__clause`] = {
			type: 'choice',
			instructions: `Which numbered part of the note says or plainly implies ${is}? Choose "none" if no part does (${not} doesn't count).`,
			criteria: { ...Object.fromEntries(cs.map((c, i) => [String(i + 1), c.text])), none: 'No part of the note does.' },
		};
	}
	return { state: note, questions };
}

export interface JevRead {
	/** Per area (AREAS order), Jev's probability that the note is about it. */
	probs: number[];
	/** Per area, the clause Jev chose, or null for "none". */
	clause: Array<Clause | null>;
	model: string;
	inputTokens: number;
	outputTokens: number;
}

export interface JevAnswer {
	type: string;
	noul?: number;
	choice?: string;
}

export function decodeJev(note: string, result: { model?: string; answers: Record<string, JevAnswer>; usage?: { input_tokens?: number; output_tokens?: number } }): JevRead {
	const cs = clauses(note);
	return {
		probs: AREAS.map((area) => result.answers[key(area)]?.noul ?? 0),
		clause: AREAS.map((area) => {
			const choice = result.answers[`${key(area)}__clause`]?.choice;
			return choice && choice !== 'none' ? (cs[Number(choice) - 1] ?? null) : null;
		}),
		model: result.model ?? 'unknown',
		inputTokens: result.usage?.input_tokens ?? 0,
		outputTokens: result.usage?.output_tokens ?? 0,
	};
}

type JevResult = Parameters<typeof decodeJev>[1];

/**
 * Jev's answers out of Workers AI's envelope. Over REST and through the binding alike, Jev answers
 * as { state: 'Completed', result: { model, answers, usage } }, sometimes inside a REST { result }.
 * Anything but a completed run with answers is null: the caller treats it as a failed read.
 */
export function unwrapJev(raw: unknown): JevResult | null {
	let r = raw as Record<string, unknown> | null;
	for (let depth = 0; r && typeof r === 'object' && !('answers' in r) && depth < 3; depth++) {
		if ('state' in r && r.state !== 'Completed') return null;
		r = (r.result ?? null) as Record<string, unknown> | null;
	}
	return r && typeof r === 'object' && typeof r.answers === 'object' && r.answers !== null ? (r as unknown as JevResult) : null;
}
