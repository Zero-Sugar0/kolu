import { auth } from "@/app/(auth)/auth";
import { buildAccountExport } from "@/lib/account/export";

// Downloads everything Yed holds about the signed-in owner, as JSON.
export async function GET() {
  const session = await auth();
  if (
    !session?.user?.id ||
    session.user.type === "guest" ||
    session.user.role !== "owner"
  ) {
    return Response.json(
      { error: "Sign in to export your data." },
      { status: 401 }
    );
  }
  const data = await buildAccountExport(session.user.id);
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="yed-data-${date}.json"`,
      "Content-Type": "application/json",
    },
  });
}
