// Detect a request to stop being called or contacted. Pure, so tests can
// check the phrases without placing a call.

export type StopCallingIntent = "confirm" | "none" | "stop";

export const STOP_CALLING_CONFIRM_QUESTION =
  "Just to check, would you like us to stop calling you?";

// A clear stop is about contacting the person. A trailing object such as
// "names" means the phrase is not a do-not-call request.
const CLEAR_STOP = [
  /\b(?:please\s+)?(?:stop|quit)\s+(?:calling|phoning|contacting)(?:\s+(?:me|this number))?(?:\s+again)?(?!\s+\w)/i,
  /\b(?:don't|do not|dont|never)\s+(?:ever\s+)?(?:call|phone|contact)\s+(?:me|this number)(?:\s+again)?(?!\s+\w)/i,
  /\b(?:don't|do not|dont)\s+ever\s+call\s+me\s+again\b/i,
  /\bnever\s+call\s+me\s+again\b/i,
  /\bstop\s+phoning\s+me\b/i,
  /\bquit\s+calling\s+me\b/i,
  /\b(?:stop|do not|don't|dont)\s+contact(?:ing)?\s+me\b/i,
  /\bremove me from (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\btake me off (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\bunsubscribe me from (?:your )?calls\b/i,
];

const NOT_A_STOP = [
  /\bdon't call me until\b/i,
  /\bdo not call me until\b/i,
  /\bdont call me until\b/i,
  /\bdon't call it\b/i,
  /\bdo not call it\b/i,
  /\b(?:stop|quit|don't|do not|dont|never)\s+(?:ever\s+)?(?:calling|call|phoning|phone)\s+me\s+(?!again\b)\w+/i,
  /\bremove me from (?:the )?(?:tuesday|monday|wednesday|thursday|friday|saturday|sunday|meeting|invite)\b/i,
  /\btake me off speaker\b/i,
  /\bunsubscribe(?: me)? from (?:the |your )?(?:newsletter|emails?|mailing list)\b/i,
  /\b(?:did not|didn't|never) (?:say|ask).{0,24}stop calling\b/i,
];

const MAYBE_STOP = [
  /\bdon't call\b/i,
  /\bdo not call\b/i,
  /\bremove me\b/i,
  /\btake me off\b/i,
  /\bunsubscribe\b/i,
];

const YES =
  /^(?:yes|yeah|yep|yes please|please do|that's right|that is right|correct|stop calling(?: me)?|do not call(?: me)?|don't call(?: me)?)[.!]?$/i;
const NO =
  /^(?:no|nope|no thanks|no thank you|don't|do not|keep calling(?: me)?)[.!]?$/i;

function quotedStop(text: string): boolean {
  return /["“'].{0,40}stop calling.{0,40}["”']/i.test(text);
}

export function stopCallingIntent(text: string): StopCallingIntent {
  const value = text.trim();
  if (!value) {
    return "none";
  }
  if (quotedStop(value) || NOT_A_STOP.some((pattern) => pattern.test(value))) {
    return "none";
  }
  if (CLEAR_STOP.some((pattern) => pattern.test(value))) {
    return "stop";
  }
  if (MAYBE_STOP.some((pattern) => pattern.test(value))) {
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

export function turnsStopCallingIntent(
  turns: { role?: unknown; text?: unknown }[]
): StopCallingIntent {
  let intent: StopCallingIntent = "none";
  for (const turn of turns) {
    if (turn.role !== "user" || typeof turn.text !== "string") {
      continue;
    }
    const next = stopCallingIntent(turn.text);
    if (next === "stop") {
      return "stop";
    }
    if (next === "confirm") {
      intent = "confirm";
    }
  }
  return intent;
}

export function latestUserText(
  turns: { role?: unknown; text?: unknown }[]
): string {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn?.role === "user" && typeof turn.text === "string") {
      return turn.text;
    }
  }
  return "";
}

// After an unclear phrase, only a yes on the next caller turn is a stop.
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
