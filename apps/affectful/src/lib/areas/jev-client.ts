/**
 * Read with Jev (Labs), the page's side: after Done, and only if the on-device crisis check raises
 * nothing at any level, the note goes once to /api/read (worker/index.ts) with a Turnstile token, and
 * Jev's read comes back. Any failure, or no answer within the budget, is null: the hybrid reads alone,
 * quietly, and the switch stays on.
 *
 * Turnstile's script loads only once the switch is on, only in the app, and never on the site.
 */
import type { Labels } from '#lib/safety/help-level.ts';
import { mayReadBack } from '#lib/safety/help-level.ts';
import type { Clause, JevRead } from './jev.ts';

/**
 * Turnstile's site key (public; its secret is the Worker's). Dev and tests use Cloudflare's test key,
 * which always passes. No key, no switch: Settings hides Read with Jev.
 */
export const TURNSTILE_SITE_KEY: string | null =
	typeof import.meta.env === 'undefined' ? null : (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? (import.meta.env.DEV ? '1x00000000000000000000AA' : null));

export const jevAvailable = () => TURNSTILE_SITE_KEY !== null;

/** What Jev's read needs for the hybrid: per area, its probability and the clause that carries it. */
export type JevNoteRead = Pick<JevRead, 'probs' | 'clause' | 'model'>;

interface TurnstileApi {
	render(container: HTMLElement, options: { sitekey: string; execution: 'execute'; appearance: 'interaction-only'; callback: (token: string) => void; 'error-callback': () => void }): string;
	execute(widget: string): void;
	reset(widget: string): void;
}

let turnstile: Promise<TurnstileApi> | null = null;

/** Jev answered 503 (out of credits, or down): for 5 minutes, Done doesn't wait on it. */
let unavailableUntil = 0;
export const jevRecentlyUnavailable = () => Date.now() < unavailableUntil;

/** How long Done waits for Jev when the hybrid found nothing new, and how late Jev's areas may still arrive. */
export const JEV_WAIT_MS = 2500;
export const JEV_LATE_MS = 4000;

function loadTurnstile(): Promise<TurnstileApi> {
	turnstile ??= new Promise<TurnstileApi>((resolve, reject) => {
		const script = document.createElement('script');
		script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
		script.async = true;
		script.onload = () => {
			const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
			if (api) resolve(api);
			else reject(new Error('turnstile'));
		};
		script.onerror = () => {
			turnstile = null; // try again next time
			reject(new Error('turnstile'));
		};
		document.head.append(script);
	});
	return turnstile;
}

/** One Turnstile token: single use, so a fresh widget run each read. */
async function turnstileToken(): Promise<string> {
	const api = await loadTurnstile();
	return new Promise<string>((resolve, reject) => {
		const host = document.createElement('div');
		host.hidden = true;
		document.body.append(host);
		const widget = api.render(host, {
			sitekey: TURNSTILE_SITE_KEY!,
			execution: 'execute',
			appearance: 'interaction-only',
			callback: (token) => {
				resolve(token);
				queueMicrotask(() => (api.reset(widget), host.remove()));
			},
			'error-callback': () => {
				reject(new Error('turnstile'));
				host.remove();
			},
		});
		api.execute(widget);
	});
}

/** Fetch Turnstile's script ahead of Done (step 2 opens with the switch on), so Done waits less. */
export function prepareJev(): void {
	if (jevAvailable()) void loadTurnstile().catch(() => {});
}

/**
 * Jev's read of a note, or null: when the crisis check raises anything (nothing is sent), when the
 * switch is unavailable, on any failure, or past `ms`. `send` is the network call, for tests.
 */
export async function readWithJev(
	text: string,
	rating: Labels,
	ms: number,
	send: (body: { text: string; turnstile: string }) => Promise<Response> = (body) =>
		fetch('/api/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
	token: () => Promise<string> = turnstileToken,
): Promise<JevNoteRead | null> {
	// Help comes first: a note the check raises at any level never leaves the phone.
	if (!mayReadBack(text, rating) || !jevAvailable()) return null;
	const read = (async () => {
		try {
			const res = await send({ text, turnstile: await token() });
			if (res.status === 503) unavailableUntil = Date.now() + 5 * 60_000;
			if (!res.ok) return null;
			const body = (await res.json()) as { probs?: unknown; clause?: unknown; model?: unknown };
			if (!Array.isArray(body.probs) || !Array.isArray(body.clause)) return null;
			return { probs: body.probs as number[], clause: body.clause as Array<Clause | null>, model: String(body.model ?? '') };
		} catch {
			return null;
		}
	})();
	return Promise.race([read, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}
