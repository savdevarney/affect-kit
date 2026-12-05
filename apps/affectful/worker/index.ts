/**
 * app.affectful.com's one API: POST /api/read, behind Read with Jev (a Labs switch, off by default).
 * Everything else is the static app, served before this code runs (wrangler.jsonc run_worker_first
 * is only /api/*).
 *
 * Anyone may use Affectful, but this is only for the app, and metered. In order:
 *  1. the Origin is the app's;
 *  2. a per-visitor rate limit (Cloudflare's rate limiting binding, keyed by IP);
 *  3. a Turnstile token, checked with Cloudflare, for this hostname: a real browser running the app,
 *     not a script calling the endpoint;
 *  4. a ceiling on Jev calls per UTC day, counted exactly by one Durable Object per day.
 * Then Jev reads the note through the Workers AI binding (no API token in code). The note is never
 * logged or stored; the response is Jev's read, decoded as the eval decodes it (#lib/areas/jev.ts).
 *
 * The crisis check runs on the phone before anything is sent; a note it raises never gets here.
 */
import { DurableObject } from 'cloudflare:workers';
import { Hono } from 'hono';
import { z } from 'zod';
import { JEV_MODEL, JEV_PROMPT_VERSION, decodeJev, jevInput, unwrapJev } from '../src/lib/areas/jev.ts';
// The Jev versions the app's plan was graded on (jev.eval.test.ts writes it with the plan).
import graded from '../src/lib/areas/jev-graded.json' with { type: 'json' };

export interface Env {
	ASSETS: Fetcher;
	AI: Ai;
	READ_LIMIT: RateLimit;
	DAILY: DurableObjectNamespace<DailyCap>;
	TURNSTILE_SECRET: string;
	/** Jev calls allowed per UTC day, across everyone (a var, so it changes without a code edit). */
	JEV_DAILY_CAP: string;
	/** Origins that count as the app, comma-separated. */
	APP_ORIGINS: string;
	/** Hostnames a Turnstile token may be issued for, comma-separated. */
	TURNSTILE_HOSTNAMES: string;
}

/**
 * One counter per UTC day. A Durable Object handles one request at a time, so two visitors can't
 * both take the last call; like an Angular service that's a true singleton, but across the world.
 */
export class DailyCap extends DurableObject<Env> {
	async take(limit: number): Promise<boolean> {
		const used = (await this.ctx.storage.get<number>('used')) ?? 0;
		if (used >= limit) return false;
		await this.ctx.storage.put('used', used + 1);
		return true;
	}
}

// What the app sends. A note longer than this isn't one Affectful writes (the field caps far lower).
const ReadBody = z.object({ text: z.string().trim().min(1).max(2000), turnstile: z.string().min(1).max(4096) });
const Siteverify = z.object({ success: z.boolean(), hostname: z.string().optional() });

const app = new Hono<{ Bindings: Env }>();

app.post('/api/read', async (c) => {
	const origins = c.env.APP_ORIGINS.split(',').map((o) => o.trim());
	if (!origins.includes(c.req.header('Origin') ?? '')) return c.json({ error: 'origin' }, 403);

	const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
	if (!(await c.env.READ_LIMIT.limit({ key: ip })).success) return c.json({ error: 'slow down' }, 429);

	const body = ReadBody.safeParse(await c.req.json().catch(() => null));
	if (!body.success) return c.json({ error: 'body' }, 400);

	const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
		method: 'POST',
		body: new URLSearchParams({ secret: c.env.TURNSTILE_SECRET, response: body.data.turnstile, remoteip: ip }),
	});
	const verdict = Siteverify.safeParse(await verify.json().catch(() => null));
	const hosts = c.env.TURNSTILE_HOSTNAMES.split(',').map((h) => h.trim());
	if (!verdict.success || !verdict.data.success || !hosts.includes(verdict.data.hostname ?? '')) return c.json({ error: 'turnstile' }, 403);

	const day = new Date().toISOString().slice(0, 10);
	const cap = c.env.DAILY.get(c.env.DAILY.idFromName(day));
	if (!(await cap.take(Number(c.env.JEV_DAILY_CAP)))) return c.json({ error: 'daily cap' }, 429);

	// The plan was graded on one set of questions. Asked anything else, its thresholds don't hold, so
	// until a re-grade the app reads with the hybrid (and no call is paid for).
	if (graded.prompt !== JEV_PROMPT_VERSION) return c.json({ error: 'ungraded questions' }, 503);

	// Third-party models on Workers AI take the model's own input shape; Jev's is { state, questions }.
	// They're billed from AI Gateway credits; out of credits, or any Jev failure, is a quiet 503 and the
	// app reads with the hybrid. The error is logged without the note.
	let result: ReturnType<typeof unwrapJev> = null;
	try {
		result = unwrapJev(await c.env.AI.run(JEV_MODEL as Parameters<Ai['run']>[0], jevInput(body.data.text) as never));
	} catch (error) {
		console.error('jev failed', error instanceof Error ? error.message : 'unknown');
	}
	if (!result) return c.json({ error: 'unavailable' }, 503);
	const read = decodeJev(body.data.text, result);
	// Workers AI can't pin Jev's version. A version the plan wasn't graded on is a failed read (the
	// app uses the hybrid) until a re-grade on it; log the version, never the note.
	if (!graded.versions.includes(read.model)) {
		console.warn('jev version not graded', read.model);
		return c.json({ error: 'ungraded version' }, 503);
	}
	return c.json({ probs: read.probs, clause: read.clause, model: read.model }, 200, { 'Cache-Control': 'no-store' });
});

app.all('/api/*', (c) => c.json({ error: 'not found' }, 404));

export default app;
