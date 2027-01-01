import { z } from "zod";
import {
  deleteMemoryFile,
  getMemoryFile,
  MAX_FILE_CHARS,
  writeMemoryFile,
} from "@/lib/business/memory-files";
import { clientSafeErrorResponse } from "@/lib/security/client-error";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const updateSchema = z.object({
  content: z.string().max(MAX_FILE_CHARS),
  description: z.string().max(300).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { name } = await params;
  try {
    const file = await getMemoryFile(userId, decodeURIComponent(name));
    if (!file) {
      return Response.json(
        { error: "Memory file not found." },
        { status: 404 }
      );
    }
    return Response.json({
      file: {
        content: file.content,
        description: file.description,
        name: file.name,
        updatedAt: file.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "That file could not be read.",
      "memory-files"
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { name } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput("Check the file content.");
  }
  try {
    const existing = await getMemoryFile(userId, decodeURIComponent(name));
    if (!existing) {
      return Response.json(
        { error: "Memory file not found." },
        { status: 404 }
      );
    }
    const saved = await writeMemoryFile({
      content: parsed.data.content,
      description: parsed.data.description ?? existing.description,
      mode: "replace",
      rawName: existing.name,
      userId,
      writtenBy: "owner",
    });
    return Response.json({
      file: {
        content: saved.content,
        description: saved.description,
        name: saved.name,
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "That file could not be saved.",
      "memory-files"
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { name } = await params;
  try {
    const deleted = await deleteMemoryFile(userId, decodeURIComponent(name), {
      protectDefaults: true,
    });
    if (!deleted) {
      return Response.json(
        { error: "Memory file not found." },
        { status: 404 }
      );
    }
    return Response.json({ ok: true });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "That file could not be deleted.",
      "memory-files"
    );
  }
}
