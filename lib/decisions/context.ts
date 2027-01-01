// Keep ordinary decision inputs short. When the text is larger than the
// normal cap, send more of it and turn on Jev long context instead of
// silently dropping the rest.

// Roughly under Jev's default 64k-token request once questions are added.
export const DEFAULT_CONTEXT_CHARS = 180_000;

// Stay under the 262k-token long-context window.
export const LONG_CONTEXT_CHARS = 800_000;

export function prepareDecisionState(
  text: string,
  normalLimit: number
): { longContext: boolean; state: string } {
  if (text.length <= normalLimit) {
    return { longContext: false, state: text };
  }
  if (text.length <= DEFAULT_CONTEXT_CHARS) {
    return { longContext: false, state: text };
  }
  return {
    longContext: true,
    state: text.slice(0, LONG_CONTEXT_CHARS),
  };
}
