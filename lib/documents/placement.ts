// Where a department's output is kept. Long output is never pasted into a task: it is kept in
// a document, and the task holds only the title, a short summary and the link.
//
// Priority: Notion first, then Google Docs for writing and Google Sheets for tables, and the
// Yed document store when none of those is connected. The Yed store always works, so output
// is never lost.

export const LONG_OUTPUT_WORDS = 300;

export function isLongOutput(text: string): boolean {
  return text.trim().split(/\s+/).filter(Boolean).length > LONG_OUTPUT_WORDS;
}

export type OutputKind = "document" | "table";

export type Placement =
  | { home: "notion"; reason: string }
  | { home: "google-docs"; reason: string }
  | { home: "google-sheets"; reason: string }
  | { home: "yed"; reason: string };

// `connected` holds Composio toolkit slugs, as the app list reports them.
export function placementFor(
  kind: OutputKind,
  connected: ReadonlySet<string>
): Placement {
  if (connected.has("notion")) {
    return {
      home: "notion",
      reason:
        "Notion is connected, so the output goes on a department page in Notion.",
    };
  }
  if (kind === "table" && connected.has("googlesheets")) {
    return {
      home: "google-sheets",
      reason: "Google Sheets is connected, and the output is a table.",
    };
  }
  if (
    kind === "document" &&
    (connected.has("googledocs") || connected.has("googledrive"))
  ) {
    return {
      home: "google-docs",
      reason: "Google Docs is connected, so the output goes in a Google Doc.",
    };
  }
  return {
    home: "yed",
    reason:
      "No Notion or Google app is connected, so the output is kept in Yed.",
  };
}
