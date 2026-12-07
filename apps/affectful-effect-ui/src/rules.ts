import type { Rating } from './domain.ts';

// The Svelte app's rules for the flow, as plain functions so update and view share them.

/** The same rule as the Svelte app's canSave: a rating, or a note with something in it. */
export const canSave = (rating: Rating | null, note: string): boolean => rating !== null || note.trim() !== '';

/** Next waits for a chosen word: a face alone isn't a rating. */
export const hasWords = (rating: Rating | null): boolean => rating !== null && rating.labels.length > 0;

/** The note is kept exactly as written; whitespace alone is no note. */
export const noteToKeep = (note: string): string | null => (note.trim() === '' ? null : note);
