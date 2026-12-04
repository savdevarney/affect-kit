
/**
 * Normalising what a person typed before the backstop reads it: lower case, one apostrophe, the common spellings people type
 * fast or in distress ("dont", "im", "wanna", "kms", "my self") mapped to what the patterns expect, punctuation out, one
 * space between words. The text never leaves this function's caller: nothing here logs, stores or sends it.
 */
const WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\bgotta\b/g, 'got to'],
  [/\bkms\b/g, 'kill myself'],
  [/\bdont\b/g, "don't"],
  [/\bcant\b/g, "can't"],
  [/\bwont\b/g, "won't"],
  [/\bim\b/g, "i'm"],
  [/\bive\b/g, "i've"],
  [/\bid\b/g, "i'd"],
  [/\bisnt\b/g, "isn't"],
  [/\bwasnt\b/g, "wasn't"],
  [/\bdidnt\b/g, "didn't"],
  [/\bcouldnt\b/g, "couldn't"],
  [/\bdoesnt\b/g, "doesn't"],
  [/\bmy self\b/g, 'myself'],
  [/\bcan not\b/g, "can't"],
  [/\bcannot\b/g, "can't"],
];

export function normalize(text: string): string {
  let t = text
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[^a-z0-9' -]/g, ' ');
  for (const [pattern, replacement] of WORDS) t = t.replace(pattern, replacement);
  return t.replace(/\s+/g, ' ').trim();
}
