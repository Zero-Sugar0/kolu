import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import {
  entriesForDocument,
  extractDocumentText,
  UPLOAD_MAX_BYTES,
  UploadError,
  uploadKindFor,
} from "@/lib/knowledge/documents";
import { KNOWLEDGE_LIMIT_PER_OWNER } from "@/lib/knowledge/rules";
import { createKnowledgeBatch, listKnowledge } from "@/lib/knowledge/store";

// Adds a TXT, Markdown or PDF file to the business's knowledge base, as entries
// the agent can search. Nothing is saved unless the whole file fits.
export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json(
      { error: "Choose a file to upload." },
      { status: 400 }
    );
  }
  const kind = uploadKindFor(file.name);
  if (!kind) {
    return Response.json(
      { error: "Upload a .txt, .md or .pdf file." },
      { status: 400 }
    );
  }
  if (file.size > UPLOAD_MAX_BYTES) {
    return Response.json(
      { error: "That file is larger than 10 MB." },
      { status: 413 }
    );
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = await extractDocumentText(kind, bytes);
    const entries = entriesForDocument(file.name, text);

    const existing = await listKnowledge(session.user.id);
    if (existing.length + entries.length > KNOWLEDGE_LIMIT_PER_OWNER) {
      return Response.json(
        {
          error: `This file needs ${entries.length} entries, but the knowledge base holds ${KNOWLEDGE_LIMIT_PER_OWNER}. Remove some entries first.`,
        },
        { status: 400 }
      );
    }

    await createKnowledgeBatch(
      session.user.id,
      entries.map((entry) => ({
        content: entry.content,
        tags: ["upload"],
        title: entry.title,
      })),
      "owner"
    );
    return Response.json({ added: entries.length }, { status: 201 });
  } catch (error) {
    if (error instanceof UploadError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("[knowledge] upload failed", error);
    return Response.json(
      { error: "We couldn't read that file. Try again, or paste the text." },
      { status: 500 }
    );
  }
}
