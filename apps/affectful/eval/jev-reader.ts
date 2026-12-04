/**
 * A decision model as a reader for the harness, through the Workers AI REST API: TypeSafe's Jev, or
 * Cloudflare's own Clef and Clef-flash, which take the same { state, questions } and answer in the
 * same shape. Eval only: notes here are synthetic, and nothing in the
 * app calls this.
 *
 * One call per note, with two questions per area: a `noul` (is the note about this area, worded as
 * narrowly as the labelling guide) and a `choice` over the note's clauses, indexed, plus "none"
 * (which clause carries it). An area is suggested when its noul is at or above that area's threshold
 * and a clause carries it; the clause is the span.
 *
 * Every answer is cached by prompt version and text, per model (eval/<model>/cache.jsonl, git-ignored;
 * CI keeps it between runs), so a run stopped at its call cap picks up where it left off. Workers AI
 * can't pin these models' versions, so each answer records the version the model reports.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AREAS } from '../src/lib/areas/areas.ts';
import { JEV_MODEL, JEV_PROMPT_VERSION as PROMPT_VERSION, decodeJev as decode, jevInput, unwrapJev, type JevRead } from '../src/lib/areas/jev.ts';
import { fnv1a, type Reader } from '../src/lib/areas/eval.ts';

export { PROMPT_VERSION, type JevRead };

/** A decision model on Workers AI: how to call it, what it costs, where its answers are kept. */
export interface DecisionModel {
	/** Short name: the eval folder (eval/<name>/) and report (eval/report-<name>.md). */
	name: string;
	/** Shown in reports. */
	label: string;
	/** The REST path after /ai/run, and the body, for one note. */
	route: string;
	body: (note: string) => unknown;
	/** Listed price per million input tokens; output tokens are free for all three. */
	usdPerMInput: number;
}

const questions = (note: string) => jevInput(note);
export const DECISION_MODELS: Record<string, DecisionModel> = {
	// TypeSafe's, a third party: the universal route, the model in the body (`/ai/run/typesafe/jev` has no route).
	jev: { name: 'jev', label: 'Jev (TypeSafe)', route: '', body: (note) => ({ model: JEV_MODEL, input: questions(note) }), usdPerMInput: 0.042 },
	// Cloudflare's own (`@cf/`): the model in the path, and a `model` selector beside state and questions.
	'clef-flash': { name: 'clef-flash', label: 'Clef-flash (Cloudflare)', route: '/@cf/cloudflare/clef-flash', body: (note) => ({ model: 'clef-flash', ...questions(note) }), usdPerMInput: 0.038 },
	clef: { name: 'clef', label: 'Clef (Cloudflare)', route: '/@cf/cloudflare/clef', body: (note) => ({ model: 'clef', ...questions(note) }), usdPerMInput: 0.24 },
};

export const evalDir = (model: DecisionModel) => fileURLToPath(new URL(`./${model.name}/`, import.meta.url));
/** Jev's folder, where the app's own plan comes from. */
export const JEV_DIR = evalDir(DECISION_MODELS.jev!);

const cacheKey = (note: string) => `${PROMPT_VERSION}:${fnv1a(note).toString(16)}:${note.length}`;

function loadCache(file: string): Map<string, { text: string; read: JevRead }> {
	const out = new Map<string, { text: string; read: JevRead }>();
	if (!existsSync(file)) return out;
	for (const line of readFileSync(file, 'utf8').split('\n')) {
		if (!line.trim()) continue;
		const row = JSON.parse(line) as { key: string; text: string; read: JevRead };
		if (row.key.startsWith(PROMPT_VERSION + ':')) out.set(row.key, { text: row.text, read: row.read });
	}
	return out;
}

export interface JevClient {
	/** Reads every note not cached yet, up to `cap` calls this run; returns what's known. */
	scoreAll(texts: string[]): Promise<Map<string, JevRead>>;
	calls: () => number;
	capped: () => boolean;
	usage: () => { calls: number; cached: number; inputTokens: number; outputTokens: number; usd: number; versions: string[] };
}

/** A decision-model client over the Workers AI REST API. The token is read from the environment and only sent to Cloudflare. */
export function jevClient(opts: { accountId: string; token: string; cap: number; concurrency?: number; model?: DecisionModel }): JevClient {
	const model = opts.model ?? DECISION_MODELS.jev!;
	const url = `https://api.cloudflare.com/client/v4/accounts/${opts.accountId}/ai/run${model.route}`;
	const dir = evalDir(model);
	const CACHE = dir + 'cache.jsonl';
	const cache = loadCache(CACHE);
	mkdirSync(dir, { recursive: true });
	let calls = 0;
	let capped = false;
	let inputTokens = 0;
	let outputTokens = 0;
	const versions = new Set<string>();

	/** Rate limited past every retry: the run stops as if capped, keeping what it has. */
	class Throttled extends Error {}

	async function call(note: string): Promise<JevRead> {
		for (let attempt = 0; ; attempt++) {
			const res = await fetch(url, {
				method: 'POST',
				headers: { Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/json' },
				body: JSON.stringify(model.body(note)),
			});
			if (res.ok) {
				const body: unknown = await res.json();
				const result = unwrapJev(body);
				// Eval notes are synthetic, so an unexpected shape can be shown whole (keys and values).
				if (!result) throw new Error(`Jev's response has no completed answers: ${JSON.stringify(body).slice(0, 1500)}`);
				return decode(note, result);
			}
			// Rate limits (429, code 971) and server errors: back off, with jitter so the workers don't
			// retry in step, up to about a minute; past that, stop cleanly and keep what's read.
			if (res.status === 429 || res.status >= 500) {
				if (attempt >= 8) throw new Throttled(`Workers AI ${res.status} after ${attempt} retries`);
				await new Promise((r) => setTimeout(r, Math.min(60_000, 1000 * 2 ** attempt) * (0.5 + Math.random())));
				continue;
			}
			throw new Error(`Workers AI ${res.status}: ${(await res.text()).slice(0, 300)}`);
		}
	}

	async function scoreAll(texts: string[]): Promise<Map<string, JevRead>> {
		const out = new Map<string, JevRead>();
		const todo: string[] = [];
		for (const text of new Set(texts)) {
			const hit = cache.get(cacheKey(text));
			if (hit && hit.text === text) out.set(text, hit.read);
			else todo.push(text);
		}
		let next = 0;
		const worker = async () => {
			while (next < todo.length) {
				if (calls >= opts.cap) {
					capped = true;
					return;
				}
				const text = todo[next++]!;
				calls++;
				let read: JevRead;
				try {
					read = await call(text);
				} catch (error) {
					if (!(error instanceof Throttled)) throw error;
					capped = true;
					next = todo.length; // the other workers stop too
					return;
				}
				inputTokens += read.inputTokens;
				outputTokens += read.outputTokens;
				versions.add(read.model);
				cache.set(cacheKey(text), { text, read });
				appendFileSync(CACHE, JSON.stringify({ key: cacheKey(text), text, read }) + '\n');
				out.set(text, read);
			}
		};
		// Two at a time: eight drew Workers AI's rate limit within a minute.
		await Promise.all(Array.from({ length: opts.concurrency ?? 2 }, worker));
		return out;
	}

	return {
		scoreAll,
		calls: () => calls,
		capped: () => capped,
		usage: () => ({ calls, cached: cache.size, inputTokens, outputTokens, usd: (inputTokens / 1e6) * model.usdPerMInput, versions: [...versions] }),
	};
}

/** Jev as a harness reader: an area at or above its threshold, with a clause that carries it. */
export function jevReader(reads: Map<string, JevRead>, thresholds: Record<string, number | null>): Reader {
	return (text) => {
		const read = reads.get(text);
		if (!read) return [];
		return AREAS.flatMap((area, i) => {
			const t = thresholds[area];
			const clause = read.clause[i];
			return t != null && clause && read.probs[i]! >= t ? [{ kind: 'area' as const, name: area, spans: [{ start: clause.start, end: clause.end }] }] : [];
		});
	};
}
