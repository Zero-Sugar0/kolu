// Finds the skills that match a tool name or a task. Pure, so the ranking is tested. A matching tool
// name ranks highest, then a word in the skill's name, then a word in its description. Always-on skills
// are not searched: they are already in every prompt.

export type SearchableSkill = {
  description: string;
  name: string;
  tools: string[];
  always: boolean;
};

const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "use",
  "when",
  "your",
  "you",
]);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
}

export function searchSkills<T extends SearchableSkill>(
  skills: T[],
  query: string,
  limit = 8
): T[] {
  const words = new Set(tokens(query));
  const scored = skills
    .filter((skill) => !skill.always)
    .map((skill) => {
      let score = 0;
      for (const tool of skill.tools) {
        if (words.has(tool.toLowerCase())) {
          score += 10;
        }
      }
      const nameWords = new Set(skill.name.split("-"));
      for (const word of words) {
        if (nameWords.has(word)) {
          score += 5;
        }
      }
      const descriptionWords = new Set(tokens(skill.description));
      for (const word of words) {
        if (descriptionWords.has(word)) {
          score += 1;
        }
      }
      return { score, skill };
    })
    .filter((item) => item.score > 0)
    .sort(
      (a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name)
    );
  return scored.slice(0, limit).map((item) => item.skill);
}
