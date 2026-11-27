// How Find and the Outline's filter fold text before they compare it, so "config" finds
// "Configuration" in both alike (Outline ticket 03). Folding keeps every character where it was,
// so an offset in folded text is an offset in the text it came from, which Find maps back to the
// document's text nodes.

/**
 * `text` case-folded, with each character kept where it was, so offsets in the folded text are
 * offsets in `text`. Its line breaks stay, for text that keeps its lines, such as code.
 */
export function foldCase(text: string): string {
  // A sigma at the end of a word lowers to "ς" and any other to "σ", so they wouldn't match each
  // other. Both are one character, so making them one keeps the offsets.
  return lowerInPlace(text).replaceAll("ς", "σ");
}

/**
 * `text` as prose is compared: case-folded as `foldCase` folds it, and each kind of space, a line
 * break and a no-break space too, a plain space, as the reader sees them. Of the same length.
 */
export function foldText(text: string): string {
  return foldCase(text).replace(/\s/g, " ");
}

/**
 * `text` in lower case, of the same length: the few characters whose lower case is longer, such
 * as İ, stay as they are.
 */
function lowerInPlace(text: string): string {
  const lower = text.toLowerCase();
  // Lower case never shortens a character, so an equal length means no character grew.
  if (lower.length === text.length) return lower;
  let folded = "";
  for (const character of text) {
    const lowerCharacter = character.toLowerCase();
    folded +=
      lowerCharacter.length === character.length ? lowerCharacter : character;
  }
  return folded;
}
