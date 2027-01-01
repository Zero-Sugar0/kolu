// Detect a request to stop being called or contacted. Pure, so tests can
// check the phrases without placing a call.

export type StopCallingIntent = "confirm" | "none" | "stop";

export const STOP_CALLING_CONFIRM_QUESTION =
  "Just to check, would you like us to stop calling you?";

export const STOP_CALLING_RULE = `If the caller may be asking you to stop calling them, ask exactly: "${STOP_CALLING_CONFIRM_QUESTION}" Do not treat "stop calling me names" as a request to stop calling. A clear request such as "stop calling me" can be confirmed and then recorded.`;

export const STOP_CALLING_PENDING_NOTE = `The caller may have asked to stop being called. Ask exactly: "${STOP_CALLING_CONFIRM_QUESTION}" Do not treat the request as confirmed until they say yes.`;

// A clear stop is about contacting the person. Common speech trailers such as
// now, please, anymore, and "and remove me" still count. An insult such as
// "names" does not, unless the same utterance also contains a clear stop.
const CLEAR_STOP = [
  /\b(?:please\s+)?(?:stop|quit)\s+(?:calling|phoning|contacting)(?:\s+(?:me|this number))?(?:\s+(?:again|now|please|anymore|ever|today))*\b/i,
  /\b(?:don't|do not|dont|never)\s+(?:ever\s+)?(?:call|phone|contact)\s+(?:me|this number)(?:\s+(?:again|now|please|anymore|ever|today))*\b/i,
  /\b(?:stop|do not|don't|dont)\s+contact(?:ing)?\s+me\b/i,
  /\bremove me from (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\btake me off (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\bunsubscribe me from (?:your )?calls\b/i,
];

const INSULT =
  /\b(?:call(?:ing)?|phone|phoning|contact(?:ing)?)\s+me\s+(?:names|a liar|stupid|an idiot|dumb|crazy)\b/i;

const NOT_A_STOP = [
  /\bdon't call me until\b/i,
  /\bdo not call me until\b/i,
  /\bdont call me until\b/i,
  /\bdon't call it\b/i,
  /\bdo not call it\b/i,
  /\bremove me from (?:the )?(?:tuesday|monday|wednesday|thursday|friday|saturday|sunday|meeting|invite)\b/i,
  /\btake me off speaker\b/i,
  /\bunsubscribe(?: me)? from (?:the |your )?(?:newsletter|emails?|mailing list)\b/i,
  /\b(?:did not|didn't|never) (?:say|ask).{0,24}stop calling\b/i,
];

const MAYBE_STOP = [
  /\bdon't call\b/i,
  /\bdo not call\b/i,
  /\bstop calling\b/i,
  /\bremove me\b/i,
  /\btake me off\b/i,
  /\bunsubscribe\b/i,
];

const YES =
  /^\s*(?:yes(?:\s+i\s+do)?|yeah(?:\s+stop)?|yep|yes please|please do|that's right|that is right|correct)\b/i;
const NO = /^\s*(?:no|nope|no thanks|no thank you|keep calling(?: me)?)\b/i;

function quotedStop(text: string): boolean {
  return /["“'].{0,40}stop calling.{0,40}["”']/i.test(text);
}

function hasClearStop(text: string): boolean {
  return CLEAR_STOP.some((pattern) => pattern.test(text));
}

export function stopCallingIntent(text: string): StopCallingIntent {
  const value = text.trim();
  if (!value) {
    return "none";
  }
  if (quotedStop(value)) {
    return "none";
  }
  const alsoClearStop =
    /\b(?:never|don't|do not|dont)\s+(?:ever\s+)?call\s+me\s+again\b/i.test(
      value
    ) ||
    /\bremove me from (?:your |the )?(?:call |calling |contact )?list\b/i.test(
      value
    );
  if (NOT_A_STOP.some((pattern) => pattern.test(value)) && !alsoClearStop) {
    return "none";
  }
  // A clear stop anywhere in the utterance wins, including after an insult.
  if (hasClearStop(value) && (!INSULT.test(value) || alsoClearStop)) {
    return "stop";
  }
  if (INSULT.test(value) || MAYBE_STOP.some((pattern) => pattern.test(value))) {
    return "confirm";
  }
  return "none";
}

export function isStopCallingRequest(text: string): boolean {
  return stopCallingIntent(text) === "stop";
}

export function isStopCallingYes(text: string): boolean {
  return YES.test(text.trim());
}

export function isStopCallingNo(text: string): boolean {
  return NO.test(text.trim());
}

export function userTurns(
  turns: { role?: unknown; text?: unknown }[]
): string[] {
  return turns.flatMap((turn) =>
    turn.role === "user" && typeof turn.text === "string" ? [turn.text] : []
  );
}

export function turnsStopCallingIntent(
  turns: { role?: unknown; text?: unknown }[]
): StopCallingIntent {
  let intent: StopCallingIntent = "none";
  for (const text of userTurns(turns)) {
    const next = stopCallingIntent(text);
    if (next === "stop") {
      return "stop";
    }
    if (next === "confirm") {
      intent = "confirm";
    }
  }
  return intent;
}

export function stopCallingUtterance(
  turns: { role?: unknown; text?: unknown }[]
): string {
  const texts = userTurns(turns);
  const clear = texts.find((text) => stopCallingIntent(text) === "stop");
  return clear ?? texts.at(-1) ?? "";
}

// After an unclear phrase, only a yes is a stop. Anything else waits.
export function pendingStopCallingAnswer(text: string): "no" | "stop" | "wait" {
  if (isStopCallingYes(text) || stopCallingIntent(text) === "stop") {
    return "stop";
  }
  if (isStopCallingNo(text)) {
    return "no";
  }
  return "wait";
}

export function turnsAskToStopCalling(
  turns: { role?: unknown; text?: unknown }[]
): boolean {
  return turnsStopCallingIntent(turns) === "stop";
}
