import { Schema } from 'effect';
import { Route } from 'effect/ui';

// Every page the Svelte app has, with the same paths and search params, so links, bookmarks and the
// manifest's shortcuts keep working. Build URLs with `href`, never by hand.
const text = Schema.optional(Schema.String);

export const AppRoute = Route.union({
	Today: Route.make('/', { search: { day: text, saved: text } }),
	CheckIn: Route.make('/checkin', { search: { edit: text } }),
	Entry: Route.make('/entry', { search: { id: text } }),
	Feeling: Route.make('/feeling', { search: { w: text } }),
	Area: Route.make('/area', { search: { a: text } }),
	Pair: Route.make('/pair', { search: { w: text, a: text } }),
	Weeks: Route.make('/weeks'),
	Month: Route.make('/month'),
	// The Year tab became Month; old links land there.
	Year: Route.make('/year'),
	Words: Route.make('/words'),
	Settings: Route.make('/settings'),
	Bench: Route.make('/bench'),
	NotFound: Route.make('/*'),
});
export type AppRoute = typeof AppRoute.Type;
