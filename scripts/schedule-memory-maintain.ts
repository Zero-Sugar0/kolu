// Creates the QStash schedule that runs memory maintain. Run once per deployment, after
// PUBLIC_API_BASE_URL and QSTASH_TOKEN are set:
//   pnpm exec tsx --conditions=react-server scripts/schedule-memory-maintain.ts
import { ensureMemoryMaintainSchedule } from "../lib/memory/schedule";
import { qstashCallbackOrigin } from "../lib/qstash/origin";

const origin = qstashCallbackOrigin();
if (!origin) {
  console.error(
    "Set PUBLIC_API_BASE_URL or QSTASH_WORKER_BASE_URL to this app's https address first."
  );
  process.exit(1);
}
ensureMemoryMaintainSchedule(origin)
  .then((result) =>
    console.log(
      result.created
        ? `Created schedule ${result.scheduleId}.`
        : `Schedule ${result.scheduleId} already exists.`
    )
  )
  .catch((error: unknown) => {
    console.error(
      "Could not create the schedule:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
