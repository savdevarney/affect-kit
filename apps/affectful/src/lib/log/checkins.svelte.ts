// Every check-in on this device, loaded once per page: a small reactive holder, like a signal-backed
// Angular service a component reads. Pages derive what they show from `list` with the pure functions
// in stats.ts and days.ts.
import { getStore } from '#lib/storage/context.ts';
import type { CheckIn } from '#lib/storage/types.ts';
import { dayIn } from './days.ts';

export function loadCheckIns() {
	const store = getStore();
	const state = $state({ list: [] as CheckIn[], loaded: false });
	$effect(() => {
		store.all().then((all) => {
			state.list = all;
			state.loaded = true;
		});
	});
	return state;
}

/** Today, where the device is now. */
export const today = () => dayIn(Date.now());
