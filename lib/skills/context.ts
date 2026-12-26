// A skill counts as loaded only while its steps are still in the text the
// model can see. Compaction and a new run both drop that text.

export function skillVisibleInContext(
  skillName: string,
  contextText: string
): boolean {
  if (contextText.includes(`## Pre-loaded skill: ${skillName}`)) {
    return true;
  }
  if (
    contextText.includes(`"skill":"${skillName}"`) ||
    contextText.includes(`"skill": "${skillName}"`)
  ) {
    return true;
  }
  return false;
}

export function contextTextFromMessages(messages: unknown[]): string {
  return JSON.stringify(messages);
}
