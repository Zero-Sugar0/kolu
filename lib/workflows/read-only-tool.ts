// Names that say a tool only reads. Any other tool name is treated as a write, so a
// retried step never repeats it (see tool-ledger.ts). Kept free of server imports so
// the test suite can load it.
const READ_ONLY =
  /(^|_)(get|list|search|find|read|fetch|retrieve|view|check|lookup|query|describe|count|status|preview|show|verify|validate|resolve|exists|test|ping|summarize|analyze|inspect|browse|open|watch|subscribe)(_|$)/i;

export function isReadOnlyTool(toolName: string): boolean {
  return READ_ONLY.test(toolName);
}
