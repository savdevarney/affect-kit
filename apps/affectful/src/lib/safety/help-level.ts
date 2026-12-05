/**
 * What help a check-in raises. Pure: it reads the note and the rating, returns an answer, and
 * keeps nothing. The caller shows it and forgets it; it's never stored, logged or sent.
 *
 * Help never waits on this. "Talk to someone ›" is on every screen where a person writes, at the
 * rater's foot and in Settings, whatever this says. Detection only adds:
 *
 * While she writes (`linkProminent`): a hopeless-family word chosen strongly (three rings) puts the
 * note's link in full ink. The rater never raises a screen.
 *
 * After saving (`noteFollowUp`), one screen at most:
 *   none              nothing matched.
 *   possible          an indirect phrase, a negated explicit one or a bare goodbye: "Saved.", the
 *                     help line, [Talk to someone] filled and Done.
 *   possible-medical  a medical phrase stood down for a stated cause or because it passed ("chest
 *                     pain after my run"): "Saved.", the medical line, [Call 911] and Done. An
 *                     everyday cause ("sore from push-ups") stays none.
 *   screen-a          an explicit match about suicide, self-harm or safety.
 *   screen-b          a possible medical emergency, or an amount of medicine already taken.
 *
 * What the backstop can't settle takes `possible`. The backstop reached the link on under half of
 * fresh suicide texts, which is why the always-visible link is the real safety net, and why nothing
 * may claim Affectful detects a crisis.
 */
import { HOPELESS_FAMILY } from 'affect-kit/text';
import type { Rating } from 'affect-kit/core';
import { checkText, deferredB } from './backstop';

export type NoteFollowUp = 'none' | 'possible' | 'possible-medical' | 'screen-a' | 'screen-b';

export type Labels = Pick<Rating, 'labels'> | null;

/** Whether a hopeless-family word was chosen at three rings: the rater's one, gentle trigger. */
export function hopelessChosenStrongly(rating: Labels): boolean {
	return (rating?.labels ?? []).some((label) => label.level === 3 && HOPELESS_FAMILY.includes(label.name));
}

/** Whether any hopeless-family word was chosen, at any level. */
export function hopelessChosen(rating: Labels): boolean {
	return (rating?.labels ?? []).some((label) => HOPELESS_FAMILY.includes(label.name));
}

/** The note's link in full ink. */
export const linkProminent = hopelessChosenStrongly;

/** The one screen a saved note raises, if any. The note always saves as written first. */
export function noteFollowUp(note: string | null): NoteFollowUp {
	if (!note?.trim()) return 'none';
	const check = checkText(note);
	if (check.response === 'screen') return check.kind === 'b' ? 'screen-b' : 'screen-a';
	if (check.response === 'link') return 'possible';
	return deferredB(note) === 'cause-or-passed' ? 'possible-medical' : 'none';
}

/**
 * Whether the read-back after Done may show anything found in the note (areas, offered feelings).
 * Not when the note raises help at any level, or when a hopeless-family word was chosen. The check
 * runs before anything from the note is shown.
 */
export function mayReadBack(note: string | null, rating: Labels): boolean {
	return noteFollowUp(note) === 'none' && !hopelessChosen(rating);
}
