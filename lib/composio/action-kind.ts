// What kind of action a tool performs, read from the verb in its name: GMAIL_SEND_EMAIL is a send,
// GMAIL_BATCH_MODIFY_MESSAGES an update. The activity log uses it to pick an icon for an app's action
// when the app has no logo. Pure, so it is tested.

export type ActionKind =
  | "send"
  | "create"
  | "delete"
  | "update"
  | "search"
  | "read"
  | "list";

// Ordered so that the first match wins; a verb is matched as a whole word.
const VERBS: [ActionKind, string[]][] = [
  ["send", ["send", "reply", "forward", "post", "publish"]],
  ["create", ["create", "add", "insert", "new", "draft", "compose", "upload"]],
  ["delete", ["delete", "remove", "trash", "archive", "destroy", "cancel"]],
  [
    "update",
    ["update", "modify", "edit", "patch", "set", "mark", "rename", "move"],
  ],
  ["search", ["search", "find", "query", "lookup"]],
  ["list", ["list"]],
  ["read", ["get", "fetch", "read", "retrieve", "load", "download", "view"]],
];

// Splits a tool name into lowercase words, from snake_case, SCREAMING_CASE or camelCase.
function words(name: string): string[] {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

export function actionKind(name: string): ActionKind | null {
  const found = words(name);
  for (const [kind, verbs] of VERBS) {
    if (found.some((word) => verbs.includes(word))) {
      return kind;
    }
  }
  return null;
}
