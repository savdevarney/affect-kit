/**
 * BERT's uncased WordPiece tokenizer, as all-MiniLM-L6-v2 uses it, in plain TypeScript so the app
 * doesn't carry a tokenizer library. It also keeps where every piece sits in the note, so a phrase
 * the model marks maps back to the note's own characters exactly. Pure.
 *
 * The steps, as BertTokenizer does them: lower case and strip accents; split on whitespace, and on
 * every punctuation character as its own word; then each word into the longest pieces found in the
 * vocabulary, later pieces prefixed "##". A word with no split is [UNK].
 */
export interface Encoded {
	ids: number[];
	/** Where each token sits in the note; null for [CLS], [SEP] and padding. */
	offsets: Array<[number, number] | null>;
	mask: number[];
}

// BERT's rules: Unicode punctuation, plus every ASCII symbol ($, +, <, ^ …), stands alone; other
// symbols (£, emoji) stay part of their word. CJK characters stand alone too.
const isPunct = (ch: string) => /\p{P}/u.test(ch) || /[!-/:-@[-`{-~]/.test(ch);
const isCjk = (ch: string) => /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(ch);
const isSpace = (ch: string) => /\s/u.test(ch);
const isControl = (ch: string) => /\p{Cc}/u.test(ch) && !isSpace(ch);

/** One character, lower-cased with accents stripped ("É" → "e"); may be empty. */
const fold = (ch: string) => ch.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '');

export class WordPiece {
	private readonly cls: number;
	private readonly sep: number;
	private readonly pad: number;
	private readonly unk: number;

	constructor(
		private readonly vocab: ReadonlyMap<string, number>,
		private readonly maxLen: number,
	) {
		this.cls = vocab.get('[CLS]')!;
		this.sep = vocab.get('[SEP]')!;
		this.pad = vocab.get('[PAD]')!;
		this.unk = vocab.get('[UNK]')!;
	}

	/** Words with their spans: whitespace splits, punctuation stands alone. */
	private words(text: string): Array<{ word: string; start: number; end: number }> {
		const out: Array<{ word: string; start: number; end: number }> = [];
		let word = '';
		let start = 0;
		const flush = (end: number) => {
			if (word) out.push({ word, start, end });
			word = '';
		};
		let i = 0;
		for (const ch of text) {
			const end = i + ch.length;
			if (isSpace(ch) || isControl(ch) || ch === '\u0000' || ch === '�') flush(i);
			else if (isPunct(ch) || isCjk(ch)) {
				flush(i);
				const folded = fold(ch);
				if (folded) out.push({ word: folded, start: i, end });
			} else {
				if (!word) start = i;
				word += fold(ch);
			}
			i = end;
		}
		flush(i);
		return out;
	}

	encode(text: string): Encoded {
		const ids = [this.cls];
		const offsets: Encoded['offsets'] = [null];
		for (const { word, start, end } of this.words(text)) {
			const pieces: Array<{ id: number; from: number; to: number }> = [];
			let at = 0;
			let bad = false;
			while (at < word.length) {
				let to = word.length;
				let id: number | undefined;
				while (to > at) {
					id = this.vocab.get((at > 0 ? '##' : '') + word.slice(at, to));
					if (id !== undefined) break;
					to--;
				}
				if (id === undefined) {
					bad = true;
					break;
				}
				pieces.push({ id, from: at, to });
				at = to;
			}
			// Character offsets: the folded word can differ in length from the original only with
			// combining accents; spans stay within the word either way.
			const scale = (end - start) / word.length;
			if (bad) {
				ids.push(this.unk);
				offsets.push([start, end]);
			} else {
				for (const p of pieces) {
					ids.push(p.id);
					offsets.push([start + Math.round(p.from * scale), start + Math.round(p.to * scale)]);
				}
			}
			if (ids.length >= this.maxLen - 1) break;
		}
		ids.length = Math.min(ids.length, this.maxLen - 1);
		offsets.length = ids.length;
		ids.push(this.sep);
		offsets.push(null);
		const mask = ids.map(() => 1);
		while (ids.length < this.maxLen) {
			ids.push(this.pad);
			offsets.push(null);
			mask.push(0);
		}
		return { ids, offsets, mask };
	}
}

/** The vocabulary from the exported vocab.txt: one piece a line, its id the line number. */
export const vocabFromText = (text: string): Map<string, number> => new Map(text.split('\n').map((piece, i) => [piece, i] as const).filter(([p]) => p !== ''));
