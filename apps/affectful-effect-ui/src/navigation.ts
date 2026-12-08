// Typed navigation, kept apart from routes.ts so code that only prints links doesn't bundle the
// Command runner.
import { Router } from 'effect/ui';

import { AppRoute } from './routes.ts';

export const AppNavigation = Router.navigable(AppRoute);
