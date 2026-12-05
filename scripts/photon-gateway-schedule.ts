// Creates the QStash schedule that keeps the Photon gateway listening.
// Run once per deployment, after PUBLIC_API_BASE_URL and QSTASH_TOKEN are set:
//   pnpm exec tsx --conditions=react-server scripts/photon-gateway-schedule.ts
import { ensurePhotonGatewaySchedule } from "../lib/channels/photon-gateway";

const origin = (process.env.PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
if (!origin.startsWith("https://")) {
  console.error("Set PUBLIC_API_BASE_URL to this app's https address first.");
  process.exit(1);
}

ensurePhotonGatewaySchedule(origin)
  .then((result) => {
    console.log(
      result.created
        ? `Created schedule ${result.scheduleId}.`
        : `Schedule ${result.scheduleId} already exists.`
    );
  })
  .catch((error: unknown) => {
    console.error(
      "Could not create the schedule:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
