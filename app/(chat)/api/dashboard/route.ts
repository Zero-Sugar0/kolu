import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { buildDashboard } from "@/lib/dashboard/data";
import {
  DASHBOARD_SECTIONS,
  type DashboardRange,
  type DashboardSection,
} from "@/lib/dashboard/types";

// Refreshes a dashboard in the chat. Owner only; the same data the agent's tool builds.
const RANGES: DashboardRange[] = ["today", "week", "month"];

export async function GET(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const rangeParam = searchParams.get("range") as DashboardRange | null;
  const range: DashboardRange =
    rangeParam && RANGES.includes(rangeParam) ? rangeParam : "week";
  const requested = (searchParams.get("sections") ?? "")
    .split(",")
    .filter((value): value is DashboardSection =>
      (DASHBOARD_SECTIONS as readonly string[]).includes(value)
    );
  const data = await buildDashboard({
    range,
    sections: requested,
    userId: session.user.id,
  });
  return Response.json(data);
}
