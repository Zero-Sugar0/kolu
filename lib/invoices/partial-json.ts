// Reads an invoice draft while the model is still writing it. Pure, so it is tested.
// The panel calls this on every streamed chunk, so it must never throw.

// A key that is cut off mid-way is dropped, because a half-written key cannot be closed
// into valid JSON. A value cut off mid-way keeps what has been written so far, so the
// owner sees it fill in. Returns null when there is no object to show yet.
// Models often wrap JSON in a code fence. The fence is removed before parsing.
export function stripCodeFence(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

export function parsePartialJson(text: string): unknown | null {
  const trimmed = stripCodeFence(text);
  if (!trimmed.startsWith("{")) {
    return null;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through: repair the truncated text
  }

  const closers: string[] = [];
  let inString = false;
  let escaped = false;
  let stringStart = -1;
  let stringIsKey = false;
  let lastSignificant = ""; // last non-space character outside a string
  let keyStart = -1; // where an incomplete key began, if the text ends inside one

  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
        lastSignificant = '"';
      }
      continue;
    }
    if (char === " " || char === "\n" || char === "\r" || char === "\t") {
      continue;
    }
    if (char === '"') {
      inString = true;
      stringStart = index;
      stringIsKey = lastSignificant === "{" || lastSignificant === ",";
      continue;
    }
    if (char === "{") {
      closers.push("}");
    } else if (char === "[") {
      closers.push("]");
    } else if (char === "}" || char === "]") {
      closers.pop();
    }
    lastSignificant = char;
  }

  let repaired = trimmed;
  if (inString) {
    if (stringIsKey) {
      keyStart = stringStart;
      repaired = trimmed.slice(0, keyStart);
    } else {
      repaired += '"';
    }
  }
  repaired = repaired.replace(/[\s,]+$/, "");
  // A key that has no colon yet ("notes") is removed, keeping the opening brace. A value
  // that is still open is not a key: it sits after a colon, which this does not match.
  const keyWithoutColon = repaired.match(/([{,])\s*"(?:[^"\\]|\\.)*"$/);
  if (keyWithoutColon?.index !== undefined) {
    repaired =
      repaired.slice(0, keyWithoutColon.index) +
      (keyWithoutColon[1] === "{" ? "{" : "");
  }
  repaired = repaired.replace(/:\s*$/, ': ""');
  for (const closer of closers.reverse()) {
    repaired += closer;
  }
  try {
    return JSON.parse(repaired);
  } catch {
    return null;
  }
}
