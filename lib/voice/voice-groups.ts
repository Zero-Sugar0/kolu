import type { VoiceAccent, VoiceOption } from "@/lib/voice/options";

// How the voice picker groups its list. Pure, so it can be tested without the UI.
// Featured voices come first. Then the common accents, each in its own group. The rest of
// English is in two groups: other English (South African, Singaporean, Filipino, Sri Lankan)
// and accented English (English spoken with another language's accent).

const ACCENT_GROUPS: { heading: string; accents: VoiceAccent[] }[] = [
  { accents: ["american"], heading: "American" },
  { accents: ["british"], heading: "British" },
  { accents: ["australian"], heading: "Australian" },
  { accents: ["canadian"], heading: "Canadian" },
  { accents: ["irish"], heading: "Irish" },
  { accents: ["indian"], heading: "Indian" },
  {
    accents: ["south-african", "singaporean", "filipino", "sri-lankan"],
    heading: "Other English",
  },
  { accents: ["accented"], heading: "Accented English" },
];

export function groupVoices(voices: readonly VoiceOption[]) {
  const groups: { heading: string; voices: VoiceOption[] }[] = [];
  const featured = voices.filter((voice) => voice.featured);
  if (featured.length > 0) {
    groups.push({ heading: "Featured", voices: featured });
  }
  for (const group of ACCENT_GROUPS) {
    const inGroup = voices.filter((voice) =>
      group.accents.includes(voice.accent)
    );
    if (inGroup.length > 0) {
      groups.push({ heading: group.heading, voices: inGroup });
    }
  }
  return groups;
}
