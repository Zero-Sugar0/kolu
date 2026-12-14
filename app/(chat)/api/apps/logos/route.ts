import { auth } from "@/app/(auth)/auth";
import { getToolkitLogos } from "@/lib/apps";

// The logos of up to 40 apps, by their slugs, for the recipe cards. Owner only.
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const slugs = (searchParams.get("slugs") ?? "")
    .split(",")
    .map((slug) => slug.trim().toLowerCase())
    .filter((slug) => /^[a-z0-9_]{1,60}$/.test(slug))
    .slice(0, 40);
  if (slugs.length === 0) {
    return Response.json({});
  }
  return Response.json(await getToolkitLogos(slugs));
}
