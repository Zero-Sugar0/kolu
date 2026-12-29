import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  loadAutoSendRecap,
  loadPreferredMailApp,
  saveAutoSendRecap,
  savePreferredMailApp,
} from "@/lib/followups/settings";

const bodySchema = z.object({
  autoSendRecap: z.boolean().optional(),
  preferredMailApp: z.enum(["gmail", "outlook"]).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({
    autoSendRecap: await loadAutoSendRecap(session.user.id),
    preferredMailApp: await loadPreferredMailApp(session.user.id),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (
    !parsed.success ||
    (parsed.data.autoSendRecap === undefined &&
      parsed.data.preferredMailApp === undefined)
  ) {
    return Response.json({ error: "invalid setting" }, { status: 400 });
  }
  const autoSendRecap =
    parsed.data.autoSendRecap === undefined
      ? await loadAutoSendRecap(session.user.id)
      : await saveAutoSendRecap(session.user.id, parsed.data.autoSendRecap);
  const preferredMailApp =
    parsed.data.preferredMailApp === undefined
      ? await loadPreferredMailApp(session.user.id)
      : await savePreferredMailApp(
          session.user.id,
          parsed.data.preferredMailApp
        );
  return Response.json({ autoSendRecap, preferredMailApp });
}
