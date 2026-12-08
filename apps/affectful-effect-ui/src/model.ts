import { Schema } from 'effect';

/** The system's light or dark, from the App: every page that draws a face or a chip takes it. */
export const Theme = Schema.Literals(['light', 'dark']);
