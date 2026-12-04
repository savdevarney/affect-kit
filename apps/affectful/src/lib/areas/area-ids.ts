/**
 * The life areas, by id, in a fixed order. Its own file, with no imports, so plain Node scripts and
 * the eval harness can use it without the app's strings.
 *
 * New areas go on the end. `sleep` and `nature` are Affectful's own, with no HealthKit equivalent (a
 * Health export would skip them).
 */
export const AREAS = [
	'community', 'current events', 'dating', 'education', 'family', 'fitness', 'friends', 'health', 'hobbies', 'identity',
	'money', 'partner', 'self-care', 'spirituality', 'tasks', 'travel', 'weather', 'work', 'sleep', 'nature',
] as const;
export type Area = (typeof AREAS)[number];
