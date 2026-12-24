// Makes document text safe for the embedded PDF fonts. Inter and Fraunces do not contain the non-breaking
// hyphens, the arrows, the inequality signs or the check mark, so those were drawn as empty boxes. Each
// is replaced with a plain-text equivalent. Any other character a font cannot draw becomes "?", so no
// box is ever printed. Pure, so the substitutions are tested.

// The characters text is most often written with, and their plain equivalents.
export const SUBSTITUTIONS: Record<string, string> = {
  "\u00a0": " ", // no-break space
  "\u21d2": "=>",
  "\u202f": " ", // narrow no-break space
  "\u2009": " ", // thin space
  "\u2010": "-", // hyphen
  "\u2011": "-", // non-breaking hyphen
  "\u2012": "-", // figure dash
  "\u2190": "<-", // left arrow
  "\u2191": "up",
  "\u2192": "->", // right arrow
  "\u2193": "down",
  "\u2212": "-", // minus sign
  "\u2264": "<=", // less than or equal
  "\u2265": ">=", // greater than or equal
  "\u2713": "Yes", // check mark
  "\u2714": "Yes", // heavy check mark
  "\u2717": "No", // ballot x
};

// The text as it should be drawn, given which code points the font can draw.
export function fontSafeText(
  text: string,
  covers: (codePoint: number) => boolean
): string {
  let out = "";
  for (const char of text) {
    const replacement = SUBSTITUTIONS[char];
    if (replacement !== undefined) {
      out += replacement;
      continue;
    }
    const codePoint = char.codePointAt(0) ?? 0;
    out += codePoint < 0x80 || covers(codePoint) ? char : "?";
  }
  return out;
}

function hasNonAscii(text: string): boolean {
  for (const char of text) {
    if ((char.codePointAt(0) ?? 0) >= 0x80) {
      return true;
    }
  }
  return false;
}

// Applies fontSafeText to every string in a value, however deeply nested. Non-text values are unchanged.
export function fontSafeDocument<T>(
  value: T,
  covers: (codePoint: number) => boolean
): T {
  if (typeof value === "string") {
    return (hasNonAscii(value) ? fontSafeText(value, covers) : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => fontSafeDocument(item, covers)) as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = fontSafeDocument(item, covers);
    }
    return out as T;
  }
  return value;
}
