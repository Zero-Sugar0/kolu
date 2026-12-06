import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { createKnowledge, listKnowledge } from "@/lib/knowledge/store";

const createSchema = z.object({
  content: z.string().min(1).max(8000),
  tags: z.array(z.string().max(40)).max(10).optional(),
  title: z.string().min(1).max(160),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({ entries: await listKnowledge(session.user.id) });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid entry" }, { status: 400 });
  }
  try {
    const entry = await createKnowledge(session.user.id, parsed.data, "owner");
    return Response.json({ entry }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "could not save" },
      { status: 400 }
    );
  }
}
