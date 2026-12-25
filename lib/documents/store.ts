import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { departmentDocument } from "@/lib/db/schema";
import type { OutputKind } from "@/lib/documents/placement";

// The most a single document may hold. Longer output is split across documents, not stored whole.
export const DOCUMENT_BODY_LIMIT = 200_000;

export async function createDepartmentDocument(input: {
  body: string;
  department: string;
  kind: OutputKind;
  title: string;
  userId: string;
}): Promise<{ id: string }> {
  const [row] = await db
    .insert(departmentDocument)
    .values({
      body: input.body.slice(0, DOCUMENT_BODY_LIMIT),
      department: input.department,
      kind: input.kind,
      title: input.title.slice(0, 200),
      userId: input.userId,
    })
    .returning({ id: departmentDocument.id });
  if (!row) {
    throw new Error("The document could not be saved.");
  }
  return { id: row.id };
}

export async function getDepartmentDocument(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(departmentDocument)
    .where(
      and(eq(departmentDocument.id, id), eq(departmentDocument.userId, userId))
    )
    .limit(1);
  return row;
}
