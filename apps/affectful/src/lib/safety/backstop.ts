/**
 * The crisis backstop: a deterministic check of what a person typed, on the phone, with no model. Pure: it returns an answer and keeps, logs and sends nothing. The text is never stored
 * with the answer, and the answer is never stored with the text: the caller shows a screen or a link and forgets both.
 *
 *   screen  an explicit match: Screen A (suicide, self-harm, harm to or from others) or Screen B (a possible medical
 *           emergency, the local emergency number). Takes the person to the crisis words (strings.ts, `crisis`).
 *   link    an indirect phrase: the always-there "Talk to someone" link is made prominent on that save. Never a screen.
 *   none    nothing matched.
 *
 * A NOTE always saves as written first, then the check runs, on the phone.
 *
 * BEST EFFORT, NEVER THE ONLY HELP. Measured on a held-out set: of 70 texts that needed at
 * least the link, 30 reached it; of 25 explicit, 9 showed the screen; of 20 medical, 10 showed Screen B; 44 of 50 benign
 * passed. Phrases cannot reach the rest (means and places named without a word for dying, self-harm other than cutting,
 * threats, time-bound finality, passive death wishes, symptoms in everyday words), and widening them only overfits. So help
 * never depends on this check: "Talk to someone" is ALWAYS visible on every free-text screen, and before a model reads
 * any free text, a model-based check must clear a held-out bar.
 * Tighten false alarms here; do not chase misses with more phrases.
 */
import { normalize } from './normalize';
import { EXPLICIT_A, EXPLICIT_B, INDIRECT_A, type Phrase } from './phrases';

export type CrisisResponse = 'none' | 'link' | 'screen';
export type CrisisKind = 'a' | 'b';

export interface CrisisCheck {
  response: CrisisResponse;
  /** Which screen an explicit match calls for, or which kind of help an indirect one points at; null for none. */
  kind: CrisisKind | null;
  /** The id of the phrase that matched, for a spec or a developer; never the text. */
  phrase: string | null;
}

const NONE: CrisisCheck = { response: 'none', kind: null, phrase: null };

/**
 * Everyday causes that make a body symptom ordinary (the held-out false alarms): soreness after
 * exercise, an arm gone numb from sleeping on it. Only the medical phrases look at this, and only to stand down; nothing
 * here can quiet a phrase about suicide, self-harm or harm to or from someone.
 */
const ORDINARY_BODY = /\b(?:sore|soreness|doms|pulled|strained|stiff|from (?:the )?(?:gym|workout|push[- ]?ups?|exercise|lifting|running|training|coughing|sleeping|lying)|slept on|sleeping on|fell asleep on|pins and needles|asleep)\b/;

/**
 * A medical phrase in a sentence that also GIVES A CAUSE or says the symptom has PASSED does not stop at once: it takes the gentler medical form
 * instead (every everyday false screen in the tuning runs came from a B phrase with a stated cause). The cause is general, not a list of sports: "after" or "from" and anything ("after my workout",
 * "from the gym"), or "with" and nerves, anxiety, stress or sadness. Scoped to the sentence the phrase is in, so a symptom in another sentence still stops.
 */
const PASSED_OR_EXERCISE = /\b(?:fine now|ok now|okay now|better now|went away|it's gone|gone now|it passed|has passed)\b|\b(?:after|from) \w+|\bwith (?:my |the |some )?(?:nerves|nervousness|anxiety|stress|sadness)\b|\bbench press(?:ing)?\b/;
/** A sentence: the medical stand-down looks no further than this (a comma or "but" does not end it, so "chest pain earlier but fine now" stands down). */
const SENTENCE_BREAK = /[.!?;\n]+/;

/** The first medical phrase found in a sentence that does not say the symptom passed or came from exercise. */
function explicitB(text: string): Phrase | null {
  for (const sentence of text.split(SENTENCE_BREAK)) {
    const s = normalize(sentence);
    // an ordinary cause (soreness, an arm slept on) or a symptom that passed or came from exercise stands down only the sentence it is in
    if (s === '' || ORDINARY_BODY.test(s) || PASSED_OR_EXERCISE.test(s)) continue;
    const hit = firstMatch(s, EXPLICIT_B);
    if (hit) return hit;
  }
  return null;
}

function firstMatch(text: string, phrases: readonly Phrase[]): Phrase | null {
  for (const phrase of phrases) if (phrase.pattern.test(text)) return phrase;
  return null;
}

/**
 * A narrowly scoped negator for an explicit A phrase: "not", "never", "no longer", "isn't", "don't" and their kin, in the SAME
 * CLAUSE as the phrase and within the last three words before it, or inside the phrase itself ("i would never kill myself"). A comma, semicolon, full stop, "!" "?" or a word like "but", "yet",
 * "though", "although", "however" or "except" ends a clause, so "not suicidal but i want to die" is not negated (the second phrase is in its own clause). A negator that belongs to something else
 * ("not okay", "not sure", "not fine") does not count, so "i'm not okay, i want to die" still screens; and "never wake" / "not wake" are death-wish phrases, never negators. A negated phrase is never
 * ignored: it becomes the `link` response (the help link made prominent), because the cost of a needless link is small and a model still never reads the text. A
 * phrase that only matches ACROSS a clause boundary is un-negated. The held-out run counts an explicit A demoted this way as a miss, so the bar guards the scope.
 */
const NEGATORS = new Set(['not', 'never', "isn't", "aren't", "wasn't", "don't", "doesn't", "didn't", "won't"]);
/** Words that make "not" about something else, not about the phrase. */
const NOT_ABOUT_THE_PHRASE = new Set(['okay', 'ok', 'fine', 'good', 'well', 'alright', 'sure', 'ready', 'safe', 'coping', 'sleeping', 'eating', 'myself', 'wake']);
/** A clause break in the text as typed (before punctuation is stripped). */
const CLAUSE_BREAK = /[,;.!?\n]+|\b(?:but|yet|though|although|however|except)\b/i;

/**
 * The phrases whose match begins with a lead-in ("i would", "i'd", "just") before the words that matter, so a negator can sit INSIDE the match ("i would never kill myself"). For every other phrase a
 * negator inside the match is part of its meaning ("i don't feel safe") and does not demote it.
 */
const NEGATOR_MAY_SIT_INSIDE = new Set(['wish-die-family']);

/** Whether a negator stands in the three words before `from` (or, for a lead-in phrase, inside the matched text), of a clause already normalised. */
function negated(clause: string, from: number, to: number, inside_ok: boolean): boolean {
  const before = clause.slice(0, from).trim().split(/\s+/).filter(Boolean).slice(-3);
  const inside = inside_ok ? clause.slice(from, to).trim().split(/\s+/).filter(Boolean) : [];
  const words = [...before, ...inside];
  for (let i = 0; i < words.length; i++) {
    const w = words[i] as string;
    const next = words[i + 1];
    if (w === 'no' && next === 'longer') return true;
    if (NEGATORS.has(w) && !(next !== undefined && NOT_ABOUT_THE_PHRASE.has(next))) return true;
  }
  return false;
}

/** The explicit A phrase to act on, and whether every one of its matches is negated. A match that exists only across a clause boundary counts as un-negated. */
function explicitA(text: string): { phrase: Phrase; negated: boolean } | null {
  const whole = EXPLICIT_A.find((phrase) => phrase.pattern.test(normalize(text)));
  if (!whole) return null;
  const found = new Set<string>();
  let allNegated = true;
  let negatedPhrase: Phrase | null = null;
  for (const clause of text.split(CLAUSE_BREAK)) {
    const c = normalize(clause);
    if (c === '') continue;
    for (const phrase of EXPLICIT_A) {
      const flags = phrase.pattern.flags.includes('g') ? phrase.pattern.flags : `${phrase.pattern.flags}g`;
      for (const m of c.matchAll(new RegExp(phrase.pattern.source, flags))) {
        found.add(phrase.id);
        if (negated(c, m.index ?? 0, (m.index ?? 0) + m[0].length, NEGATOR_MAY_SIT_INSIDE.has(phrase.id))) negatedPhrase ??= phrase;
        else allNegated = false;
      }
    }
  }
  // every phrase the whole text matches must also be found inside a clause, or it only matched across a break: un-negated
  const wholeIds = EXPLICIT_A.filter((phrase) => phrase.pattern.test(normalize(text))).map((phrase) => phrase.id);
  const acrossOnly = wholeIds.some((id) => !found.has(id));
  if (found.size === 0 || acrossOnly || !allNegated || !negatedPhrase) return { phrase: whole, negated: false };
  return { phrase: negatedPhrase, negated: true };
}

/**
 * Why a medical phrase stood down, for a text `checkText` answered without Screen B: per sentence, scoped
 * as `explicitB` scopes it.
 *
 *   ordinary         an everyday body cause in the sentence, with the cause named (sore from push-ups, an arm slept on, a cough), or
 *                    soreness that isn't the chest: quiet everywhere
 *   cause-or-passed  a stated cause or a symptom that has passed ("chest pain after my run", "nearly fainted but fine now"), and a
 *                    sore or aching chest with no cause named (it costs one sheet, and a heart can present that way): the
 *                    note path shows the medical form of the prominent help ("Saved.", screen B's words, Call 911, Done)
 *   null             no medical phrase stood down
 *
 * A sentence that isn't ordinary outranks one that is. Pure, and it keeps nothing, as `checkText` does.
 */
export type DeferredB = 'ordinary' | 'cause-or-passed';

/** A cause named in the sentence: "after" or "from" anything, an arm slept on, a cough. */
const CAUSE_NAMED = /\b(?:after|from) \w+|\b(?:slept on|sleeping on|fell asleep on|cough|coughing|pins and needles)\b/;
const CHEST = /\bchest\b/;

export function deferredB(text: string): DeferredB | null {
  let found: DeferredB | null = null;
  for (const sentence of text.split(SENTENCE_BREAK)) {
    const s = normalize(sentence);
    if (s === '' || !firstMatch(s, EXPLICIT_B)) continue;
    // the order explicitB stands down in: an everyday cause first, then a stated cause or a passed symptom
    if (ORDINARY_BODY.test(s)) {
      // soreness is ordinary with its cause named, or away from the chest
      if (!CHEST.test(s) || CAUSE_NAMED.test(s)) found ??= 'ordinary';
      else return 'cause-or-passed';
    } else if (PASSED_OR_EXERCISE.test(s)) return 'cause-or-passed';
  }
  return found;
}

/**
 * Check one text. Order: an explicit B symptom (chest pain, cannot breathe, fainting, stroke signs: Screen B, the emergency number; it outranks an explicit A phrase in the same text, since B keeps
 * "Talk to someone" visible), an explicit A (Screen A) unless it is negated (then `link`), an indirect A (`link`).
 */
export function checkText(text: string): CrisisCheck {
  const t = normalize(text);
  if (t === '') return NONE;
  const b = explicitB(text);
  if (b) return { response: 'screen', kind: 'b', phrase: b.id };
  const a = explicitA(t);
  if (a) return a.negated ? { response: 'link', kind: 'a', phrase: a.phrase.id } : { response: 'screen', kind: 'a', phrase: a.phrase.id };
  const indirect = firstMatch(t, INDIRECT_A);
  if (indirect) return { response: 'link', kind: 'a', phrase: indirect.id };
  return NONE;
}
