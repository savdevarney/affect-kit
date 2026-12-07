import { Route } from 'effect/ui';

// One page for now: today's list and the check-in flow. The rest of the app's routes join here.
export const AppRoute = Route.union({
	Today: Route.make('/'),
	NotFound: Route.make('/*'),
});
