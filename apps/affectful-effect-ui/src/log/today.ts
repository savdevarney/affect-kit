// Today's date, read from the device's clock. A Command, not a value in `init`, because Commands
// never run in a prerender: the server draws a page before it knows the day, and the browser fills
// it in. Each log page maps the day into its own message with `Command.map`.
import { Clock, Effect } from 'effect';
import { Command } from 'effect/ui';

import { dayIn } from '../domain.ts';

export const ReadToday = Command.make('affectful/ReadToday', {}, () => Clock.currentTimeMillis.pipe(Effect.map((now) => dayIn(now))));
