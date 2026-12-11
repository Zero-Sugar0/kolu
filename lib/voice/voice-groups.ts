import type { VoiceAccent, VoiceOption } from "@/lib/voice/options";

// How the voice picker groups its list. Pure, so it can be tested without the UI.

const ACCENT_ORDER: VoiceAccent[] = [
  "american",
  "british",
  "australian",
  "canadian",
  "irish",
  "indian",
];

const ACCENT_HEADING: Record<VoiceAccent, string> = {
  american: "American",
  australian: "Australian",
  british: "British",
  canadian: "Canadian",
  indian: "Indian",
  irish: "Irish",
};

// The voices grouped for the list: the featured ones first, then each accent. A voice
// can appear under both, so a featured voice is easy to find in its accent too.
export function groupVoices(voices: readonly VoiceOption[]) {
  const groups: { heading: string; voices: VoiceOption[] }[] = [];
  const featured = voices.filter((voice) => voice.featured);
  if (featured.length > 0) {
    groups.push({ heading: "Featured", voices: featured });
  }
  for (const accent of ACCENT_ORDER) {
    const inAccent = voices.filter((voice) => voice.accent === accent);
    if (inAccent.length > 0) {
      groups.push({ heading: ACCENT_HEADING[accent], voices: inAccent });
    }
  }
  return groups;
}
