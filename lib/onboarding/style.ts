// How Yed sounds to the owner's customers and team, from the owner's answers in the setup. Pure, so the
// dialog and the server use the same choices and the same wording, and the rules are tested.

export type ToneChoice = "friendly" | "professional" | "direct";

export type OwnerStyle = {
  // Words or promises Yed must not use, in the owner's own words.
  avoid?: string;
  // Languages customers and the team use, such as "English and Twi".
  languages?: string;
  tone?: ToneChoice;
};

export const TONE_OPTIONS: {
  hint: string;
  label: string;
  value: ToneChoice;
}[] = [
  {
    hint: "Warm and personal. Yed uses the customer's name and keeps it friendly.",
    label: "Friendly",
    value: "friendly",
  },
  {
    hint: "Formal and courteous. Full sentences, no slang.",
    label: "Professional",
    value: "professional",
  },
  {
    hint: "Brief and to the point. The answer comes in the first sentence.",
    label: "Direct",
    value: "direct",
  },
];

// Title of the knowledge entry that holds the style. Saving again replaces it.
export const COMMUNICATION_STYLE_TITLE = "Communication style";

const TONE_NOTE: Record<ToneChoice, string> = Object.fromEntries(
  TONE_OPTIONS.map((option) => [option.value, option.hint])
) as Record<ToneChoice, string>;

// The note Yed reads for its style, or null when the owner has not chosen anything.
export function communicationStyleNote(style: OwnerStyle): string | null {
  const lines: string[] = [];
  if (style.tone) {
    lines.push(`Tone: ${TONE_NOTE[style.tone]}`);
  }
  const languages = style.languages?.trim();
  if (languages) {
    lines.push(
      `Languages: ${languages}. Reply in the language the customer writes in when it is one of these.`
    );
  }
  const avoid = style.avoid?.trim();
  if (avoid) {
    lines.push(`Never say or promise: ${avoid}.`);
  }
  if (lines.length === 0) {
    return null;
  }
  return [
    "How Yed should sound to the owner's customers and team:",
    ...lines,
  ].join("\n");
}
