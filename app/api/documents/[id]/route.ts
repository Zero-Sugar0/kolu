import { getDepartmentDocument } from "@/lib/documents/store";
import { currentOwner, unauthorized } from "@/lib/voice/api-auth";

// Opens a document a department wrote. Only the owner who owns it can read it.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const row = await getDepartmentDocument(userId, (await params).id);
  if (!row) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const text = `# ${row.title}\n\n_${row.department} · ${row.createdAt.toISOString()}_\n\n${row.body}\n`;
  return new Response(text, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
}
