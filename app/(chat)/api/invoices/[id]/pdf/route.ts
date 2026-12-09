import { auth } from "@/app/(auth)/auth";
import { renderOwnersInvoice } from "@/lib/invoices/render";

// The invoice's PDF, for the owner only. Shown in a new tab from the invoice panel.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const rendered = await renderOwnersInvoice(session.user.id, id);
  if (!rendered) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return new Response(Buffer.from(rendered.bytes), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${rendered.number}.pdf"`,
      "Content-Type": "application/pdf",
    },
  });
}
