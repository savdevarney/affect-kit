// Type-only: tsc checks this file in `pnpm typecheck`; nothing runs.
import type { AffectKitPad } from '../../src/components/affect-kit-pad';

declare const pad: AffectKitPad;

pad.addEventListener('change', e => { const v: number = e.detail.v; void v; });
pad.addEventListener('input', e => { const a: number = e.detail.a; void a; });
// @ts-expect-error a pad's change carries a position, not a Rating
pad.addEventListener('change', e => e.detail.labels);
pad.addEventListener('pointerdown', e => { const x: number = e.clientX; void x; });
pad.addEventListener('some-other-event', () => {});
