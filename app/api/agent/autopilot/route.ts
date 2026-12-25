import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { and, asc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { pickDue } from "@/lib/autopilot/due";
import { runAutopilotCycle } from "@/lib/autopilot/run";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { autopilot } from "@/lib/db/schema";
import { alertOwnerFailure } from "@/lib/recovery/alerts";

// Called hourly by QStash, which signs each request. Each active autopilot that has not run in the last
// twenty hours gets one cycle. A failure in one autopilot is logged and does not stop the others.
export const maxDuration = 300;
const BUDGET_MS = 240_000;
const MIN_GAP_MS = 20 * 60 * 60 * 1000;

async function handler(): Promise<Response> {
  const started = Date.now();
  const now = new Date();
  const waiting = await db
    .select({
      id: autopilot.id,
      lastRunAt: autopilot.lastRunAt,
      userId: autopilot.userId,
    })
    .from(autopilot)
    .where(
      and(
        eq(autopilot.status, "active"),
        or(
          isNull(autopilot.lastRunAt),
          lt(autopilot.lastRunAt, new Date(now.getTime() - MIN_GAP_MS))
        )
      )
    )
    .orderBy(sql`${autopilot.lastRunAt} ASC NULLS FIRST`, asc(autopilot.id))
    .limit(5000);
  // An owner without an active plan is not run. Each owner's plan is looked up once, and only as far as
  // the hour's limit needs. A plan lookup failure counts as no plan.
  const plans = new Map<string, Promise<boolean>>();
  const isEntitled = (userId: string) => {
    let known = plans.get(userId);
    if (!known) {
      known = entitledPlanFor(userId).then(Boolean, () => false);
      plans.set(userId, known);
    }
    return known;
  };
  const due = await pickDue(waiting, isEntitled, 20);

  let ran = 0;
  for (const item of due) {
    if (Date.now() - started > BUDGET_MS) {
      break;
    }
    try {
      // biome-ignore lint/performance/noAwaitInLoops: cycles run one after another, within the time budget
      const result = await runAutopilotCycle({
        autopilotId: item.id,
        now,
        userId: item.userId,
      });
      if (result.ran) {
        ran += 1;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("[autopilot] cycle failed", item.id, message);
      await alertOwnerFailure({
        critical: true,
        source: "autopilot",
        text: `Autopilot cycle failed: ${message.slice(0, 240)}`,
        userId: item.userId,
      }).catch(() => undefined);
    }
  }
  return Response.json({ due: due.length, ran });
}

export const POST = verifySignatureAppRouter(handler);
