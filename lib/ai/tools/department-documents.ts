import { tool } from "ai";
import { z } from "zod";
import type { DepartmentId } from "@/lib/ai/subagents/departments";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { placementFor } from "@/lib/documents/placement";
import {
  createDepartmentDocument,
  DOCUMENT_BODY_LIMIT,
} from "@/lib/documents/store";
import { appBaseUrl } from "@/lib/voice/env";

// Saves a department's full output as a document, and returns a link. The task then holds
// only the title, a short summary and the link. The Yed store is used only when Notion and
// Google are not connected: otherwise the specialist must create the page in that app.
export function createDepartmentDocumentTools(input: {
  department: DepartmentId;
  userId: string;
  // Injected in tests. Defaults to the owner's connected apps.
  connected?: () => Promise<ReadonlySet<string>>;
}) {
  const connected =
    input.connected ?? (() => getConnectedToolkitSlugs(input.userId));
  return {
    saveDocument: tool({
      description:
        "Save a long output as a document and get its link. Use it for any draft, report or table longer than a few sentences, and put the link in the task, not the text. Only when Notion or Google is not connected; otherwise create the page there.",
      execute: async ({ body, kind, title }) => {
        const placement = placementFor(kind, await connected());
        if (placement.home !== "yed") {
          return {
            message: `${placement.reason} Create the ${kind === "table" ? "table" : "page"} there with the connected app, then pass its link to the task. Nothing was saved in Yed.`,
            saved: false,
          };
        }
        const { id } = await createDepartmentDocument({
          body,
          department: input.department,
          kind,
          title,
          userId: input.userId,
        });
        return {
          id,
          saved: true,
          url: `${appBaseUrl()}/api/documents/${id}`,
        };
      },
      inputSchema: z.object({
        body: z.string().min(1).max(DOCUMENT_BODY_LIMIT),
        kind: z.enum(["document", "table"]),
        title: z.string().trim().min(1).max(200),
      }),
    }),
  };
}
