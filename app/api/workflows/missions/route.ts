import { serve } from "@upstash/workflow/nextjs";
import { failMissionStep } from "@/lib/missions/steps";
import { type MissionPayload, runMission } from "@/lib/missions/workflow";
import { resolveQStashServeBaseUrl } from "@/lib/qstash/verify-url";

// Called by QStash, not by a browser. Upstash verifies each request's signature
// with the QStash signing keys, so this route needs no session.
export const maxDuration = 300;

const workflowBaseUrl = resolveQStashServeBaseUrl();

export const { POST } = serve<MissionPayload>(
  (context) => runMission(context),
  {
    // Step callbacks must hit the same public host QStash used to start the
    // run. Behind Railway, request.url is localhost and cannot be used.
    ...(workflowBaseUrl ? { baseUrl: workflowBaseUrl } : {}),
    // Runs once when a step has failed after all its retries.
    failureFunction: async ({ context, failResponse }) => {
      await failMissionStep(
        context.requestPayload.missionId,
        context.workflowRunId,
        typeof failResponse === "string" ? failResponse : "unknown error"
      );
    },
  }
);
