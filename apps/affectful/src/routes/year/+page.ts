// The Year tab became Month (board WeeksMonth); old links land there.
import { redirect } from '@sveltejs/kit';

export const load = () => redirect(308, '/month');
