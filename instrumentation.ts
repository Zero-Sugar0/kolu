import { OpenTelemetry } from "@ai-sdk/otel";
import { registerOTel } from "@vercel/otel";
import { registerTelemetry } from "ai";

// Tracing stays on, and the recurring schedules (daily check, monthly number billing)
// are created on startup so a deploy does not wait for someone to create them by hand.
export async function register() {
  registerOTel({ serviceName: "yed" });
  registerTelemetry(new OpenTelemetry());
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { canRegisterQstashSchedules } = await import("@/lib/qstash/origin");
  if (!canRegisterQstashSchedules()) {
    console.warn(
      "[qstash] skipping schedule registration because this is not a production deployment"
    );
    return;
  }
  const { ensureDailyCheckFromEnv } = await import("@/lib/agent-runs/schedule");
  await ensureDailyCheckFromEnv();
  const { ensureNumberBillingFromEnv } = await import(
    "@/lib/voice/number-billing-schedule"
  );
  await ensureNumberBillingFromEnv();
  const { ensureAutopilotFromEnv } = await import("@/lib/autopilot/schedule");
  await ensureAutopilotFromEnv();
  const { ensureWatchdogFromEnv } = await import(
    "@/lib/missions/watchdog-schedule"
  );
  await ensureWatchdogFromEnv();
  const { ensureRecipeTickFromEnv } = await import(
    "@/lib/recipes/tick-schedule"
  );
  await ensureRecipeTickFromEnv();
  const { ensureMemoryMaintainFromEnv } = await import("@/lib/memory/schedule");
  await ensureMemoryMaintainFromEnv();
  const { ensureAccountPurgeFromEnv } = await import("@/lib/account/schedule");
  await ensureAccountPurgeFromEnv();
  const { ensureChargeRetryFromEnv } = await import(
    "@/lib/billing/charge-retry-schedule"
  );
  await ensureChargeRetryFromEnv();
  const { retargetTimerCallbackSchedules } = await import(
    "@/lib/timers/service"
  );
  try {
    await retargetTimerCallbackSchedules();
  } catch (error) {
    console.error(
      "[timers] could not retarget callback schedules",
      error instanceof Error ? error.message : error
    );
  }
}
