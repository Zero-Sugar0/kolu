import { workflowIdFor } from "@/lib/missions/run-id";
import "server-only";

import { Client } from "@upstash/workflow";
import {
  missionApprovalsToken,
  missionApprovalToken,
  missionSignalToken,
} from "@/lib/missions/rules";
import { qstashId } from "@/lib/qstash/ids";

// Mission runs are Upstash Workflow runs on QStash. Chat turns stay on Vercel
// Workflow and are not touched by this file.

let workflowClient: Client | undefined;

function client(): Client {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  workflowClient ??= new Client({ token: process.env.QSTASH_TOKEN });
  return workflowClient;
}

export const MISSION_WORKFLOW_PATH = "/api/workflows/missions";

// Starts a run with a fixed id, so a retried start cannot create a second run. A start
// time in the future becomes notBefore: QStash holds the run until then.
export async function startMissionRun(
  missionId: string,
  options: { runId: string; startAt?: Date | null; startCycle?: number }
): Promise<string> {
  const base = process.env.PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!base) {
    throw new Error("PUBLIC_API_BASE_URL is required to run missions.");
  }
  const notBefore =
    options.startAt && options.startAt.getTime() > Date.now()
      ? Math.floor(options.startAt.getTime() / 1000)
      : undefined;
  const { workflowRunId } = await client().trigger({
    body: { missionId, startCycle: options.startCycle },
    notBefore,
    retries: 3,
    url: `${base}${MISSION_WORKFLOW_PATH}`,
    workflowRunId: qstashId(options.runId),
  });
  return workflowRunId;
}

// Signals pass the run id, so QStash keeps them even when the run is not
// waiting yet (lookback). The run re-reads the database after each signal,
// so a signal that arrives early is harmless.
export async function signalMission(
  runId: string | null,
  missionId: string,
  data: unknown
) {
  if (!runId) {
    return;
  }
  await client().notify({
    eventData: data,
    eventId: missionSignalToken(missionId),
    workflowRunId: qstashId(runId),
  });
}

export async function signalApproval(
  runId: string | null,
  approvalId: string,
  data: unknown,
  missionId?: string | null
) {
  if (!runId) {
    return;
  }
  await client().notify({
    eventData: data,
    eventId: missionApprovalToken(approvalId),
    workflowRunId: qstashId(runId),
  });
  // Wake the batch wait as well, so approving a later action is not stuck
  // behind an earlier one. In-flight runs still listen on the per-approval token.
  if (missionId) {
    await client().notify({
      eventData: data,
      eventId: missionApprovalsToken(missionId),
      workflowRunId: qstashId(runId),
    });
  }
}

export async function cancelMissionRun(runId: string | null) {
  if (!runId) {
    return;
  }
  await client().cancel({ ids: qstashId(workflowIdFor(runId)) });
}
