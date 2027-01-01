// Detect a request to stop being called or contacted. Pure, so tests can
// check the phrases without placing a call.

export type StopCallingIntent = "confirm" | "none" | "stop";

export const STOP_CALLING_STATES = [
  "asked",
  "confirmed",
  "declined",
  "none",
] as const;
export type StopCallingState = (typeof STOP_CALLING_STATES)[number];

export const STOP_CALLING_CONFIRM_QUESTION =
  "Just to check, would you like us to stop calling you?";

export const STOP_CALLING_RULE = `If the caller may be asking you to stop calling them, ask exactly: "${STOP_CALLING_CONFIRM_QUESTION}" Do not treat "stop calling me names" as a request to stop calling. A clear permanent request such as "stop calling me" can be recorded after it is confirmed.`;

export const STOP_CALLING_PENDING_NOTE = `The caller may have asked to stop being called. Ask exactly: "${STOP_CALLING_CONFIRM_QUESTION}" Do not treat the request as confirmed until they say yes.`;

// Only unambiguous permanent requests are a clear stop. Anything else that
// mentions calling or contacting the person is confirm, never none.
const CLEAR_STOP = [
  /\bstop calling(?: me| us| this number)(?: again| now| please| anymore)?\b/i,
  /\bstop calling(?: again| now| please| anymore)?\b(?!\s+it\b)/i,
  /\bquit calling(?: me| us)?\b/i,
  /\bstop phoning(?: me| us)?\b/i,
  /\b(?:don't|do not|dont)(?: you)?(?: ever)? call (?:me|us) again\b/i,
  /\bnever call(?: me| us)? again\b/i,
  /\bi don't want you to call (?:me|us) again\b/i,
  /\bno more calls(?: please)?\b/i,
  /\bremove my number\b/i,
  /\b(?:stop|do not|don't|dont) contacting (?:me|us)\b/i,
  /\bdo not contact (?:me|us)\b/i,
  /\bremove me from (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\btake me off (?:your |the )?(?:call |calling |contact )?list\b/i,
];

const PERSON_CONTACT =
  /\b(?:call|calling|phone|phoning|contact|contacting|number|list)\b/i;
const PERSON = /\b(?:me|us|my|this number)\b/i;

const NOT_ABOUT_THE_PERSON = [
  /\b(?:stop )?calling it\b/i,
  /\bdon't call it\b/i,
  /\bdo not call it\b/i,
  /\bremove me from (?:the )?(?:tuesday|monday|wednesday|thursday|friday|saturday|sunday|meeting|invite)\b/i,
  /\btake me off speaker\b/i,
  /\bunsubscribe(?: me)? from (?:the |your )?(?:newsletter|emails?|mailing list)\b/i,
];

const YES =
  /^(?:yes(?: i do)?|yes please|yeah(?: stop)?|yep|please do|that's right|that is right|correct|sure|absolutely)$/i;
const NO = /^(?:no|nope|no thanks|no thank you|keep calling(?: me)?)$/i;

export function normalizeSpeech(text: string): string {
  return text
    .replaceAll(/[’‘]/g, "'")
    .replaceAll(/[“”]/g, '"')
    .replaceAll(/\s+/g, " ")
    .trim();
}

function mentionsPersonContact(text: string): boolean {
  return PERSON_CONTACT.test(text) && PERSON.test(text);
}

export function stopCallingIntent(text: string): StopCallingIntent {
  const value = normalizeSpeech(text).replace(/[.!?]+$/g, "");
  if (!value) {
    return "none";
  }
  if (
    CLEAR_STOP.some((pattern) => pattern.test(value)) &&
    !/\bcalling me (?:names|a liar|stupid)\b/i.test(value)
  ) {
    return "stop";
  }
  if (
    /\bcalling me (?:names|a liar|stupid)\b/i.test(value) &&
    /\b(?:stop calling me|never call me again)\b/i.test(value) &&
    /\bnever call me again\b/i.test(value)
  ) {
    return "stop";
  }
  if (
    NOT_ABOUT_THE_PERSON.some((pattern) => pattern.test(value)) &&
    !mentionsPersonContact(value)
  ) {
    return "none";
  }
  if (mentionsPersonContact(value) || /\bremove me\b/i.test(value)) {
    return "confirm";
  }
  return "none";
}

export function isStopCallingRequest(text: string): boolean {
  return stopCallingIntent(text) === "stop";
}

export function isStopCallingYes(text: string): boolean {
  return YES.test(normalizeSpeech(text).replace(/[.!?]+$/g, ""));
}

export function isStopCallingNo(text: string): boolean {
  return NO.test(normalizeSpeech(text).replace(/[.!?]+$/g, ""));
}

export function userTurns(
  turns: { role?: unknown; text?: unknown }[]
): string[] {
  return turns.flatMap((turn) =>
    turn.role === "user" && typeof turn.text === "string" ? [turn.text] : []
  );
}

export function latestUserText(
  turns: { role?: unknown; text?: unknown }[]
): string {
  return userTurns(turns).at(-1) ?? "";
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

export function turnsAskToStopCalling(
  turns: { role?: unknown; text?: unknown }[]
): boolean {
  return turnsStopCallingIntent(turns) === "stop";
}
