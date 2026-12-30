// One memory policy for every agent surface. Chat, channels, events, recipes,
// missions, autopilot, the daily check, voice, and meetings all inject this
// text so the stores stay distinct.

export const MEMORY_POLICY = `Memory policy. Three stores, and they are not interchangeable.
- Business memory (saveMemory, listMemory, forgetMemory): short durable facts. Preferences, people and their roles, standing rules, company facts. One fact per key. Before adding a key, listMemory and update the existing key when it is the same fact. Keep each entry short.
- Memory files (listMemoryFiles, readMemoryFile, searchMemoryFiles, writeMemoryFile, editMemoryFile): longer living documents. Defaults: instructions, profile, notes, business, brand-voice, team, goals, customers-notes. Read the file that matches the task. Use writeMemoryFile with mode append to add text, editMemoryFile to change a passage, and writeMemoryFile replace only for a full rewrite. Update the matching file instead of creating a near-duplicate. customers-notes holds segments and recurring patterns, never a CRM record for one person.
- Knowledge base (knowledgeSearch, knowledgeRead): policies, prices, hours, and FAQ answers. Search it before stating one of those. Do not copy those entries into memory. Memory files may summarize and point at the knowledge base.
Never save secrets, passwords, API keys, card or account numbers, one-time codes, raw message bodies, one-off task chatter, or approval logs. Owner decisions live on the approval record, not in business memory.
When the owner corrects you, or says always or never, save that as a standing rule and follow it. Newer owner-stated facts beat older or auto-saved ones. Confirm an auto-saved fact before relying on it for a consequential action. Forget a memory only when the owner asks, and only after the owner approves the deletion.`;

export const DECISION_MEMORY_KEY_PREFIX = "decision:";

export function isDecisionMemoryKey(key: string): boolean {
  return key.startsWith(DECISION_MEMORY_KEY_PREFIX);
}
