import { serve } from "@upstash/workflow/nextjs";
import { type MissionPayload, runMission } from "@/lib/missions/workflow";

// Called by QStash, not by a browser. Upstash verifies each request's signature
// with the QStash signing keys, so this route needs no session.
export const maxDuration = 300;

export const { POST } = serve<MissionPayload>((context) => runMission(context));
