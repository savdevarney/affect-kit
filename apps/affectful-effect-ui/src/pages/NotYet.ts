import type { Html } from 'effect/ui/html';

// A page still to be ported (PLAN.md). Only on the conversion branch; none ships.
export const NotYet = <M>(h: Html.H<M>, page: string, step: number) =>
	h.section.children(h.h1.class('date').children(page), h.p.class('empty').children(`Not ported yet: step ${step} of PLAN.md.`));
