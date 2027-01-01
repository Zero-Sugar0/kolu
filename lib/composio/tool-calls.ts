import { COMPOSIO_TOOLKIT_NAMES } from "@/lib/recipes/composio-toolkits";

// Reads which app and which action a Composio call uses, so the activity log can show the app's logo and a
// readable action name instead of the generic wrapper. Pure, so it is tested.

export type ComposioCall = {
  // The app's slug, as the logos route knows it, or null when the app is not in Composio's list.
  toolkitSlug: string | null;
  // The app's name as Composio publishes it, for the second line of the row.
  toolkitName: string | null;
  // The row's title, for example "Batch modify messages".
  label: string;
  // The action as Composio names it, for example GMAIL_BATCH_MODIFY_MESSAGES.
  toolSlug: string;
};

const WRAPPER = "COMPOSIO_MULTI_EXECUTE_TOOL";

// Toolkit slug to name: the same form as the recipes' slugs (lowercase, letters and digits only).
const TOOLKITS = new Map<string, string>();
for (const name of COMPOSIO_TOOLKIT_NAMES) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (slug && !TOOLKITS.has(slug)) {
    TOOLKITS.set(slug, name);
  }
}

// GMAIL_BATCH_MODIFY_MESSAGES -> toolkit gmail. Tries the longest run of leading words first, so
// GOOGLESHEETS_ADD_ROW reads as googlesheets rather than a shorter, wrong name.
export function toolkitForToolSlug(
  toolSlug: string
): { slug: string; name: string; action: string } | null {
  const parts = toolSlug.trim().split("_").filter(Boolean);
  for (let count = parts.length - 1; count >= 1; count -= 1) {
    const slug = parts.slice(0, count).join("").toLowerCase();
    const name = TOOLKITS.get(slug);
    if (name) {
      return { action: parts.slice(count).join("_"), name, slug };
    }
  }
  return null;
}

// GMAIL_NEW_GMAIL_MESSAGE -> gmail. SLACK_RECEIVE_MESSAGE -> slack.
export function toolkitSlugFromTrigger(triggerSlug: string): string | null {
  return toolkitForToolSlug(triggerSlug)?.slug ?? null;
}

// BATCH_MODIFY_MESSAGES -> "Batch modify messages".
export function actionLabel(action: string): string {
  const words = action.toLowerCase().split("_").filter(Boolean).join(" ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Action";
}

function callFor(toolSlug: string): ComposioCall {
  const found = toolkitForToolSlug(toolSlug);
  if (!found) {
    return {
      label: actionLabel(toolSlug),
      toolkitName: null,
      toolkitSlug: null,
      toolSlug,
    };
  }
  return {
    label: actionLabel(found.action),
    toolkitName: found.name,
    toolkitSlug: found.slug,
    toolSlug,
  };
}

// The calls a tool part stands for. The wrapper holds one call per action it runs; a direct call to an
// app's action (GMAIL_SEND_EMAIL) is one call. Anything else is not a Composio call.
export function composioCallsFromTool(
  toolName: string,
  input: unknown
): ComposioCall[] {
  if (toolName === WRAPPER) {
    const tools = (input as { tools?: unknown } | null)?.tools;
    if (!Array.isArray(tools)) {
      return [];
    }
    return tools.flatMap((tool) => {
      const slug = (tool as { tool_slug?: unknown } | null)?.tool_slug;
      return typeof slug === "string" && /^[A-Z0-9_]{3,100}$/.test(slug)
        ? [callFor(slug)]
        : [];
    });
  }
  if (/^[A-Z0-9]+_[A-Z0-9_]+$/.test(toolName) && toolkitForToolSlug(toolName)) {
    return [callFor(toolName)];
  }
  return [];
}
