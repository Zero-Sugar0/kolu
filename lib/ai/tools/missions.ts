import { tool } from "ai";
import { z } from "zod";
import {
  pauseMission,
  resumeMission,
  startMission,
  stopMission,
} from "@/lib/missions/service";
import { getMission, listMissions } from "@/lib/missions/store";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

// Missions run in the background, so the chat can start one and walk away.
// Every mission is scoped to the signed-in user.
export function createMissionTools(userId: string) {
  return {
    missionCreate: tool({
      description:
        "Start a mission: a goal Kolu works toward over several days, checking in on a schedule. Use it when the owner asks Kolu to keep working on something. Outbound messages wait for the owner's approval unless the rules allow them. Give a short title and a clear goal.",
      execute: async ({
        autoApprove,
        cycleEveryHours,
        goal,
        maxSendsPerDay,
        title,
      }) => {
        try {
          const mission = await startMission({
            goal,
            rules: { autoApprove, cycleEveryHours, maxSendsPerDay },
            title,
            userId,
          });
          return { mission: { id: mission.id, status: mission.status, title } };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        autoApprove: z
          .array(z.enum(["send_outreach", "send_followup", "book_meeting"]))
          .optional()
          .describe(
            "Actions Kolu may do without asking. Leave empty to ask for each one."
          ),
        cycleEveryHours: z.number().int().min(1).max(720).optional(),
        goal: z.string().min(1).max(4000),
        maxSendsPerDay: z.number().int().min(0).max(500).optional(),
        title: z.string().min(1).max(200),
      }),
    }),
    missionList: tool({
      description: "List the owner's missions and their status.",
      execute: async () => {
        try {
          const rows = await listMissions(userId);
          return {
            missions: rows.map((row) => ({
              cycles: row.cycles,
              id: row.id,
              status: row.status,
              title: row.title,
            })),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({}),
    }),
    missionPause: tool({
      description:
        "Pause a mission by id. It stops planning until it is resumed. Use it when the owner asks to hold or pause a mission.",
      execute: async ({ missionId }) => {
        try {
          const mission = await getMission(missionId);
          if (!mission || mission.userId !== userId) {
            return { error: "Mission not found." };
          }
          const result = await pauseMission(missionId);
          return result.ok
            ? { status: result.status }
            : { error: result.reason };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ missionId: z.uuid() }),
    }),
    missionResume: tool({
      description: "Resume a paused mission by id.",
      execute: async ({ missionId }) => {
        try {
          const mission = await getMission(missionId);
          if (!mission || mission.userId !== userId) {
            return { error: "Mission not found." };
          }
          const result = await resumeMission(missionId);
          return result.ok
            ? { status: result.status }
            : { error: result.reason };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ missionId: z.uuid() }),
    }),
    missionStop: tool({
      description:
        "Stop a mission by id. It stops right away, even if it is waiting for the next cycle. Use it when the owner asks to stop or pause a mission.",
      execute: async ({ missionId }) => {
        try {
          const mission = await getMission(missionId);
          if (!mission || mission.userId !== userId) {
            return { error: "Mission not found." };
          }
          const result = await stopMission(missionId, "Stopped from chat.");
          return result.ok
            ? { status: result.status }
            : { error: result.reason };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ missionId: z.uuid() }),
    }),
  };
}
