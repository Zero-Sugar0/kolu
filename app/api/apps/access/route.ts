import { getConnectedToolkitSlugs } from "@/lib/apps";
import { currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

// The apps Yed can act in for the owner. Each connected app gives the agent full
// access to what the app allows, and every action Yed takes is recorded in the
// audit export. Read-only limits are not yet enforced per app.
export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const connected = await getConnectedToolkitSlugs(userId);
  const apps = [...connected].sort().map((slug) => ({
    access: "full",
    app: slug,
    status: "connected",
  }));
  return Response.json({
    apps,
    note: "Access is full for connected apps. Payments and deletions wait for the owner. Calls and meeting joins wait for the owner. Every action is in the audit export.",
  });
}
