/**
 * A demo export for screenshots and trying the app without real check-ins (static/demo/): six weeks
 * of plausible check-ins in the app's own export format, made up, with no crisis content and no
 * real people (only roles: "my sister", "the team"). Seeded, so a rerun writes the same file.
 *
 *   node scripts/demo-export.ts            writes static/demo/affectful-demo.json
 *
 * Import it from Settings › Your data in a fresh browser profile.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EMOTION_LABELS, createRating } from 'affect-kit/core';
import { parseBackup } from '../src/lib/storage/backup.ts';

const END = '2026-10-25';
const TZ = 'America/Los_Angeles';
let seed = 20261025;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;

// Each moment: its words (name, level), a note, and the areas it mentions with the words that carry
// them. Ordinary days: work, sleep, family, friends, weather, a walk, the odd hard day, never a crisis.
const MOMENTS: Array<{ words: Array<[string, 1 | 2 | 3]>; note: string; areas?: Array<[string, string]> }> = [
	{ words: [['tired', 2], ['content', 1]], note: 'Long day at work but a quiet evening. Early night.', areas: [['work', 'work']] },
	{ words: [['calm', 2]], note: 'Slow morning, coffee by the window while it rained.', areas: [['weather', 'rained']] },
	{ words: [['proud', 2], ['satisfied', 1]], note: 'Finished the report I had been putting off.', areas: [['work', 'the report']] },
	{ words: [['anxious', 2], ['tired', 1]], note: 'Slept badly, kept waking at 3am thinking about the move.', areas: [['sleep', 'slept badly']] },
	{ words: [['joy', 2], ['grateful', 2]], note: 'Dinner with my sister and her kids. So much laughing.', areas: [['family', 'my sister']] },
	{ words: [['frustrated', 2]], note: 'Train cancelled twice, late for everything.', areas: [['travel', 'Train cancelled']] },
	{ words: [['peaceful', 2], ['awe', 1]], note: 'Walked the trail by the lake at sunset.', areas: [['fitness', 'Walked the trail']] },
	{ words: [['content', 2]], note: 'Cooked a big pot of soup and read for an hour.', areas: [['hobbies', 'read for an hour']] },
	{ words: [['overwhelmed', 2], ['anxious', 1]], note: 'Three deadlines this week. Making a list helped a bit.', areas: [['work', 'deadlines']] },
	{ words: [['loved', 2], ['affectionate', 1]], note: 'My partner made breakfast before I woke up.', areas: [['partner', 'My partner']] },
	{ words: [['curious', 2], ['excited', 1]], note: 'Started the pottery class. Very messy, very fun.', areas: [['hobbies', 'pottery class']] },
	{ words: [['lonely', 1], ['nostalgic', 1]], note: 'Quiet Sunday. Missed having friends nearby.', areas: [['friends', 'friends']] },
	{ words: [['hopeful', 2]], note: 'Good chat with my manager about next quarter.', areas: [['work', 'my manager']] },
	{ words: [['relaxed', 2], ['content', 1]], note: 'Lazy afternoon, sun on the balcony.', areas: [['weather', 'sun']] },
	{ words: [['annoyed', 1], ['tired', 2]], note: 'Neighbours had a party until late.', areas: [['sleep', 'until late'], ['community', 'Neighbours']] },
	{ words: [['grateful', 2], ['moved', 1]], note: 'An old friend called out of the blue.', areas: [['friends', 'An old friend']] },
	{ words: [['confident', 2]], note: 'Ran 5k without stopping for the first time.', areas: [['fitness', 'Ran 5k']] },
	{ words: [['disappointed', 1]], note: 'The trip got postponed again.', areas: [['travel', 'The trip']] },
	{ words: [['serene', 2]], note: 'Ten minutes of breathing before bed. Slept well.', areas: [['sleep', 'Slept well']] },
	{ words: [['amused', 2], ['joy', 1]], note: 'The dog stole a whole baguette off the counter.' },
	{ words: [['satisfied', 2]], note: 'Paid off the last of the credit card.', areas: [['money', 'credit card']] },
	{ words: [['bored', 1], ['tired', 1]], note: 'Rainy day, did not leave the flat.', areas: [['weather', 'Rainy day']] },
	{ words: [['inspired', 2], ['curious', 1]], note: 'Great talk at the library tonight.', areas: [['community', 'the library']] },
	{ words: [['vulnerable', 1], ['hopeful', 1]], note: 'Doctor appointment went fine, waiting on results.', areas: [['health', 'Doctor appointment']] },
];

const LA = (day: string, hour: number, minute: number) => {
	// Late October in Los Angeles is UTC-7.
	return Date.parse(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-07:00`);
};
const days: string[] = [];
for (let i = 41; i >= 0; i--) days.push(new Date(Date.parse(`${END}T12:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10));

const checkIns = days.flatMap((day, d) => {
	// Most days one check-in, some two, a few none.
	const r = rand();
	const n = r < 0.18 ? 0 : r < 0.82 ? 1 : 2;
	return Array.from({ length: n }, (_, k) => {
		const moment = pick(MOMENTS);
		const at = LA(day, k === 0 ? 8 + Math.floor(rand() * 4) : 19 + Math.floor(rand() * 3), Math.floor(rand() * 60));
		const labels = moment.words.map(([name, level]) => ({ name, level }));
		// The face sits near the words' own place on the pad, with a little drift.
		const mean = (key: 'v' | 'a') => labels.reduce((s, l) => s + EMOTION_LABELS[l.name as keyof typeof EMOTION_LABELS][key], 0) / labels.length;
		const face = { v: Math.max(-1, Math.min(1, mean('v') + (rand() - 0.5) * 0.15)), a: Math.max(-1, Math.min(1, mean('a') + (rand() - 0.5) * 0.15)) };
		const rating = { ...createRating({ face, labels } as never), timestamp: at };
		const found = (moment.areas ?? []).map(([name, phrase]) => {
			const start = moment.note.toLowerCase().indexOf(phrase.toLowerCase());
			if (start < 0) throw new Error(`"${phrase}" isn't in "${moment.note}"`);
			return { kind: 'area', name, level: null, source: 'note', state: 'kept', spans: [{ start, end: start + phrase.length }], matchedPhrase: phrase.toLowerCase(), listVersion: 'demo', reader: 'device' };
		});
		return { id: `demo-${day}-${k}-${d}`, at, timeZone: TZ, rating, note: moment.note, found, updatedAt: at };
	});
});

const backup = { app: 'affectful', format: 1, exportedAt: LA(END, 21, 0), checkIns, settings: { suggest: true, jev: false, jevUnchecked: false, dismissals: {} } };
const text = JSON.stringify(backup, null, '\t');
const parsed = parseBackup(text);
if (!parsed.ok) throw new Error(`The demo doesn't parse as an export: ${parsed.reason}`);
writeFileSync(fileURLToPath(new URL('../static/demo/affectful-demo.json', import.meta.url)), text + '\n');
console.log(`static/demo/affectful-demo.json: ${checkIns.length} check-ins over ${days.length} days; it parses as an Affectful export.`);
