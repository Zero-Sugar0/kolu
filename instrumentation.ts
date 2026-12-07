// Turns the daily check on when the server starts, so a deploy does not wait
// for someone to create the QStash schedule by hand.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { ensureDailyCheckFromEnv } = await import("@/lib/agent-runs/schedule");
  await ensureDailyCheckFromEnv();
}
