/**
 * The note as a quote after Done: plain runs, and the phrases something was found in, each tagged
 * with what found it, so the page can light them in reading order (HeardReveal) and underline them.
 */
import type { Found } from 'affect-kit/text';

export interface QuoteSegment {
	text: string;
	/** The entry this phrase put in the collection, or null for plain text. */
	found: { kind: Found['kind']; name: string } | null;
}

export function quoteSegments(text: string, found: readonly Found[]): QuoteSegment[] {
	// Every span of every entry still in the collection, earliest first; overlaps keep the first.
	const spans = found
		.filter((f) => f.state !== 'removed' && f.state !== 'offered')
		.flatMap((f) => f.spans.map((span) => ({ ...span, found: { kind: f.kind, name: f.name } })))
		.sort((a, b) => a.start - b.start || b.end - a.end);
	const out: QuoteSegment[] = [];
	let at = 0;
	for (const span of spans) {
		if (span.start < at || span.end > text.length) continue;
		if (span.start > at) out.push({ text: text.slice(at, span.start), found: null });
		out.push({ text: text.slice(span.start, span.end), found: span.found });
		at = span.end;
	}
	if (at < text.length) out.push({ text: text.slice(at), found: null });
	return out;
}
