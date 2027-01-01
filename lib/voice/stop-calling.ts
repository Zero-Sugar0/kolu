// Detect a request to stop being called or contacted. Pure, so tests can
// check the phrases without placing a call.

export type StopCallingIntent = "confirm" | "none" | "stop";

const CLEAR_STOP = [
  /\bstop calling(?: me| this number| again)?\b/i,
  /\bdo not call(?: me| this number| again)\b/i,
  /\bdon't call(?: me| this number| again)\b/i,
  /\bdont call(?: me| this number| again)\b/i,
  /\bnever call(?: me| this number| again)\b/i,
  /\bstop contacting(?: me)?\b/i,
  /\bdo not contact(?: me)?\b/i,
  /\bdon't contact(?: me)?\b/i,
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

export function turnsAskToStopCalling(
  turns: { role?: unknown; text?: unknown }[]
): boolean {
  return turnsStopCallingIntent(turns) === "stop";
}
