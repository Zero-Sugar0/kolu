import { fileNamesFromPayload } from "@/lib/files/handles";
import { classifyBackgroundTool } from "@/lib/policy/classify";

function appFromTool(name: string): string {
  if (name.startsWith("COMPOSIO_")) {
    return "Connected apps";
  }
  const [app] = name.split("_");
  return app && app !== name ? app : "Yed";
}

export function approvalSummary(input: {
  contact?: string | null;
  payload: unknown;
  toolName: string;
}): string {
  const action = classifyBackgroundTool(input.toolName, input.payload);
  const app = appFromTool(input.toolName);
  const detail = input.contact ? ` for ${input.contact}` : "";
  const files = fileNamesFromPayload(input.payload);
  const fileNote = files.length > 0 ? ` Files: ${files.join(", ")}.` : "";
  switch (action) {
    case "research":
      return `Read ${app} data${detail}.${fileNote}`;
    case "draft":
      return `Prepare a draft in ${app}${detail}.${fileNote}`;
    case "send_outreach":
    case "send_followup":
      return `Send a message from ${app}${detail}.${fileNote}`;
    case "book_meeting":
      return `Book a meeting in ${app}${detail}.${fileNote}`;
    case "place_call":
      return `Place a phone call${detail}.${fileNote}`;
    case "join_meeting":
      return `Join a meeting.${fileNote}`;
    case "pay":
      return `Make a payment in ${app}${detail}.${fileNote}`;
    case "delete":
      return `Delete data in ${app}${detail}.${fileNote}`;
    case "knowledge_update":
      return `Update saved knowledge.${fileNote}`;
    default:
      return `Change ${app} data${detail}.${fileNote}`;
  }
}

export function isHarmlessApproval(input: {
  payload: unknown;
  toolName: string;
}): boolean {
  const action = classifyBackgroundTool(input.toolName, input.payload);
  return action === "research" || action === "draft";
}
