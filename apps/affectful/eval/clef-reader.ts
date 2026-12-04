/**
 * Cloudflare's own decision models, Clef and Clef-flash (`@cf/cloudflare/…`), as readers for the
 * harness: the same questions as Jev v2 (a narrow noul per area and the clause choice, nature
 * included), through the same client (jev-reader.ts), so the three grade like for like. Cloudflare-
 * hosted, so they fit the rule that a person's data goes only to `@cf/` models; here, as with Jev, only synthetic notes are sent.
 *
 *   DECISION_MODEL=clef-flash pnpm exec vitest run --project eval src/lib/areas/jev.eval.test.ts
 */
import { DECISION_MODELS, jevClient, type DecisionModel } from './jev-reader.ts';

export const CLEF_FLASH: DecisionModel = DECISION_MODELS['clef-flash']!;
export const CLEF: DecisionModel = DECISION_MODELS.clef!;

export const clefClient = (opts: { accountId: string; token: string; cap: number; flash?: boolean }) =>
	jevClient({ ...opts, model: opts.flash === false ? CLEF : CLEF_FLASH });
