/**
 * Export and import: the person's whole store as one JSON file they keep. It's the only way data
 * leaves the device, and only when they ask.
 *
 * An import is untrusted input (a file from anywhere), so Zod checks its shape before anything is
 * written. It merges: a check-in that isn't here is added; one that is keeps whichever copy changed
 * last. Settings come from the file only when asked to replace them.
 */
import { z } from 'zod';
import type { EntryStore } from './store';
import type { CheckIn, Settings } from './types';

export const BACKUP_FORMAT = 1;

const span = z.object({ start: z.number().int().nonnegative(), end: z.number().int().nonnegative() });
const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const found = z.object({
	kind: z.enum(['feeling', 'area']),
	name: z.string().min(1),
	level: level.nullable(),
	source: z.enum(['rater', 'note', 'picker', 'learn']),
	state: z.enum(['chosen', 'offered', 'kept', 'removed']),
	spans: z.array(span),
	matchedPhrase: z.string().nullable(),
	listVersion: z.string().nullable(),
	foundInNote: z.object({ matchedPhrase: z.string(), listVersion: z.string() }).optional(),
	reader: z.enum(['device', 'jev']).optional(),
	checked: z.boolean().optional(),
});

const va = z.object({ v: z.number().min(-1).max(1), a: z.number().min(-1).max(1) });
const vad = va.extend({ d: z.number() });

const rating = z.object({
	timestamp: z.number(),
	face: va.nullable(),
	labels: z.array(z.object({ name: z.string().min(1), level: z.number().int().min(1).max(3), vad: vad.optional() })),
	composite: vad.nullable(),
});

const checkIn = z.object({
	id: z.string().min(1),
	at: z.number(),
	timeZone: z.string().min(1),
	rating: rating.nullable(),
	note: z.string().nullable(),
	found: z.array(found),
	updatedAt: z.number(),
	editedAt: z.number().optional(),
});

// A dismissal's key is affect-kit/text's: JSON of [kind, name, phrase]. Anything else would break
// the "Not suggested" list, so the import refuses it.
const dismissalKey = z.string().refine((key) => {
	try {
		const parsed: unknown = JSON.parse(key);
		return Array.isArray(parsed) && parsed.length === 3 && parsed.every((part) => typeof part === 'string') && (parsed[0] === 'feeling' || parsed[0] === 'area');
	} catch {
		return false;
	}
});

const settings = z.object({ suggest: z.boolean(), jev: z.boolean().optional(), jevUnchecked: z.boolean().optional(), dismissals: z.record(dismissalKey, z.number().int().nonnegative()) });

const backup = z.object({
	app: z.literal('affectful'),
	format: z.literal(BACKUP_FORMAT),
	exportedAt: z.number(),
	checkIns: z.array(checkIn),
	settings,
});

export type Backup = z.infer<typeof backup>;

export async function exportBackup(store: EntryStore, now = Date.now()): Promise<Backup> {
	return { app: 'affectful', format: BACKUP_FORMAT, exportedAt: now, checkIns: await store.all(), settings: await store.settings() };
}

/** The file name a backup downloads as: affectful-2026-10-24.json, in the person's own day. */
export function backupFileName(now = new Date()): string {
	const day = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
	return `affectful-${day}.json`;
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; reason: 'not-json' | 'not-affectful' | 'newer-format' | 'invalid' };

export function parseBackup(text: string): ParsedBackup {
	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		return { ok: false, reason: 'not-json' };
	}
	const head = z.object({ app: z.literal('affectful'), format: z.number() }).safeParse(json);
	if (!head.success) return { ok: false, reason: 'not-affectful' };
	if (head.data.format > BACKUP_FORMAT) return { ok: false, reason: 'newer-format' };
	const parsed = backup.safeParse(json);
	return parsed.success ? { ok: true, backup: parsed.data } : { ok: false, reason: 'invalid' };
}

export interface ImportResult {
	added: number;
	updated: number;
	unchanged: number;
}

export async function importBackup(store: EntryStore, data: Backup, opts: { replaceSettings?: boolean } = {}): Promise<ImportResult> {
	const result: ImportResult = { added: 0, updated: 0, unchanged: 0 };
	for (const incoming of data.checkIns as CheckIn[]) {
		const here = await store.get(incoming.id);
		if (!here) result.added++;
		else if (incoming.updatedAt > here.updatedAt) result.updated++;
		else {
			result.unchanged++;
			continue;
		}
		await store.put(incoming);
	}
	if (opts.replaceSettings) await store.saveSettings(data.settings as Settings);
	return result;
}
