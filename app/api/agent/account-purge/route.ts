import {
  accountPurgeDryRun,
  accountPurgeEnabled,
  purgeDueAccounts,
} from "@/lib/account/purge";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

export const maxDuration = 300;

async function handler(request: Request) {
  const requestedDryRun =
    new URL(request.url).searchParams.get("dryRun") === "1";
  const dryRun = accountPurgeDryRun(requestedDryRun);
  const results = await purgeDueAccounts({ dryRun });
  if (dryRun) {
    console.info("[account] purge dry-run", {
      accounts: results.map((result) => result.userId),
      enabled: accountPurgeEnabled(),
    });
  }
  return Response.json({
    dryRun,
    enabled: accountPurgeEnabled(),
    purged: results.filter((result) => result.deleted).length,
    results,
  });
}

export const POST = verifyQStashAppRouter(handler);
