import { OpenTelemetry } from "@ai-sdk/otel";
import { registerOTel } from "@vercel/otel";
import { registerTelemetry } from "ai";

// Tracing stays on, and the daily check schedule is created on startup so a
// deploy does not wait for someone to create it by hand.
export async function register() {
  registerOTel({ serviceName: "kolu" });
  registerTelemetry(new OpenTelemetry());
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { ensureDailyCheckFromEnv } = await import("@/lib/agent-runs/schedule");
  await ensureDailyCheckFromEnv();
}
