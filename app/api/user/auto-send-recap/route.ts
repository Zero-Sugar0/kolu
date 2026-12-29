import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  loadPreferredMailApp,
  savePreferredMailApp,
} from "@/lib/followups/settings";

const bodySchema = z.object({
  preferredMailApp: z.enum(["gmail", "outlook"]),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({
    preferredMailApp: await loadPreferredMailApp(session.user.id),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid setting" }, { status: 400 });
  }
  return Response.json({
    preferredMailApp: await savePreferredMailApp(
      session.user.id,
      parsed.data.preferredMailApp
    ),
  });
}
