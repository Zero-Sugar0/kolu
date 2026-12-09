import { auth } from "@/app/(auth)/auth";
import { requestInvoiceSend } from "@/lib/invoices/send";

// Asks the owner to approve sending an invoice. Nothing is sent by this request.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const result = await requestInvoiceSend(session.user.id, id);
  return "error" in result
    ? Response.json(result, { status: 400 })
    : Response.json(result, { status: 201 });
}
