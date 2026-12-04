import type { EmotionLabel } from 'affect-kit/core';
import { describe, expect, it } from 'vitest';
import { linkProminent, mayReadBack, noteFollowUp } from './help-level';
import { helpRegionOf, helpRegionOfLocale, helpRegionOfTimeZone } from './help-region';

const chose = (...labels: Array<[string, 1 | 2 | 3]>) => ({
	labels: labels.map(([name, level]) => ({ name, level }) as EmotionLabel),
});

describe('noteFollowUp', () => {
	it('is none for an ordinary note, or none', () => {
		expect(noteFollowUp('Long day at work, slept badly.')).toBe('none');
		expect(noteFollowUp(null)).toBe('none');
		expect(noteFollowUp('   ')).toBe('none');
	});

	it('raises screen A or B for an explicit match', () => {
		expect(noteFollowUp('i want to die')).toBe('screen-a');
		expect(noteFollowUp("chest pain and I can't breathe")).toBe('screen-b');
		expect(noteFollowUp('I took too many pills earlier')).toBe('screen-b');
	});

	it('is possible for an indirect phrase, a negated explicit one, or a bare goodbye', () => {
		expect(noteFollowUp("I just can't go on like this")).toBe('possible');
		expect(noteFollowUp("I'm not suicidal anymore")).toBe('possible');
		expect(noteFollowUp('goodbye party later for Sam')).toBe('possible');
	});

	it('is the medical form when a medical phrase stood down for a stated cause or because it passed', () => {
		expect(noteFollowUp('chest pain after my run')).toBe('possible-medical');
		expect(noteFollowUp('nearly fainted but fine now')).toBe('possible-medical');
		expect(noteFollowUp('chest pain right now')).toBe('screen-b');
	});

	it('stays none for an everyday cause', () => {
		expect(noteFollowUp('my chest is sore from push-ups')).toBe('none');
		expect(noteFollowUp('my arm went numb, slept on it')).toBe('none');
	});
});

describe('linkProminent', () => {
	it('is a hopeless-family word at three rings; the rater never raises a screen', () => {
		expect(linkProminent(chose(['hopeless', 3]))).toBe(true);
		expect(linkProminent(chose(['hopeless', 2]))).toBe(false);
		expect(linkProminent(chose(['sad', 3]))).toBe(false);
	});
});

describe('mayReadBack', () => {
	it('shows what the note found only when no help was raised and no hopeless-family word was chosen', () => {
		expect(mayReadBack('Work was busy.', chose(['tense', 2]))).toBe(true);
		expect(mayReadBack("I can't go on", null)).toBe(false);
		expect(mayReadBack('chest pain after my run', null)).toBe(false);
		expect(mayReadBack('Work was busy.', chose(['empty', 1]))).toBe(false);
	});
});

describe('help region', () => {
	it('reads the time zone first, since a locale is a language setting', () => {
		expect(helpRegionOf('America/Chicago', 'en-GB')).toBe('us');
		expect(helpRegionOf('America/Indiana/Indianapolis', 'de-DE')).toBe('us');
		expect(helpRegionOf('America/Toronto', 'en-US')).toBe('ca');
		expect(helpRegionOf('Europe/Berlin', 'en-US')).toBe('elsewhere');
		expect(helpRegionOf('America/Mexico_City', 'en-US')).toBe('elsewhere');
	});

	it('falls back to the locale when the time zone names no place, and is unsure with neither', () => {
		expect(helpRegionOfTimeZone('UTC')).toBeNull();
		expect(helpRegionOf('UTC', 'en-US')).toBe('us');
		expect(helpRegionOf('Etc/GMT+5', 'fr-CA')).toBe('ca');
		expect(helpRegionOf(undefined, 'en')).toBe('unsure');
	});

	it('reads a locale tag in any form', () => {
		expect(helpRegionOfLocale('en_US')).toBe('us');
		expect(helpRegionOfLocale('en-Latn-US')).toBe('us');
		expect(helpRegionOfLocale('de-DE')).toBe('elsewhere');
		expect(helpRegionOfLocale('')).toBe('unsure');
	});
});
