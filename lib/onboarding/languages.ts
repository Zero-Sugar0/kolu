// Languages the setup dialog offers. The owner can pick more than one; the
// saved value stays a short readable string so the rest of the app is unchanged.

export const ONBOARDING_LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "Arabic",
  "Portuguese",
  "Chinese",
  "Hindi",
  "German",
  "Japanese",
  "Korean",
  "Italian",
  "Dutch",
  "Turkish",
  "Russian",
  "Indonesian",
  "Vietnamese",
  "Polish",
  "Swahili",
  "Twi",
  "Hausa",
  "Yoruba",
  "Bengali",
  "Urdu",
  "Thai",
] as const;

export type OnboardingLanguage = (typeof ONBOARDING_LANGUAGES)[number];

const LANGUAGE_SET = new Set<string>(ONBOARDING_LANGUAGES);

export function isOnboardingLanguage(
  value: string
): value is OnboardingLanguage {
  return LANGUAGE_SET.has(value);
}

// "English", "English and Twi", or "English, Spanish, and Twi".
export function formatLanguageList(languages: readonly string[]): string {
  const unique = [
    ...new Set(languages.map((item) => item.trim()).filter(Boolean)),
  ];
  if (unique.length === 0) {
    return "";
  }
  if (unique.length === 1) {
    return unique[0] ?? "";
  }
  if (unique.length === 2) {
    return `${unique[0]} and ${unique[1]}`;
  }
  return `${unique.slice(0, -1).join(", ")}, and ${unique.at(-1)}`;
}

// Reads a previously saved free-text value back into known language names.
export function parseLanguageList(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) {
    return [];
  }
  const parts = trimmed
    .split(/\s*(?:,|\/|&|\band\b)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);
  const matched: string[] = [];
  for (const part of parts) {
    const found = ONBOARDING_LANGUAGES.find(
      (language) => language.toLowerCase() === part.toLowerCase()
    );
    if (found && !matched.includes(found)) {
      matched.push(found);
    }
  }
  return matched;
}
