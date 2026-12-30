import { tool } from "ai";
import { z } from "zod";
import { missionCreditEstimate } from "@/lib/billing/credit-rules";
import {
  editMissionRules,
  pauseMission,
  resumeMission,
  startMission,
  stopMission,
} from "@/lib/missions/service";
import { getMission, listMissions } from "@/lib/missions/store";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

// Missions run in the background across time, so the chat can start one and
// walk away. Each mission is scoped to the signed-in user, uses the model the
// owner picked in this chat, and reports back into this chat.
export function createMissionTools(
  userId: string,
  { chatId, modelId }: { chatId: string; modelId: string }
) {
  const ownedMission = async (missionId: string) => {
    const mission = await getMission(missionId);
    return mission && mission.userId === userId ? mission : null;
  };

  return {
    missionCreate: tool({
      description:
        "Start a mission: a goal that takes time, such as work that needs waiting between steps, a check later, or pausing and resuming. Do NOT use it for one-off tasks you can finish in this chat (listing or summarising emails, answering a question, drafting something). Those you just do. Missions report progress back into this chat. When decisions are on, payments, deletions, phone calls, meeting joins, and outbound sends follow the owner's approval mode (always ask, approve for me, or auto). Other ordinary writes run. When decisions are off, payments, deletions, calls, and meeting joins still wait.",
      execute: async ({
        cycleEveryMinutes,
        goal,
        maxCycles,
        startAt,
        title,
      }) => {
        try {
          const startsAt = startAt ? new Date(startAt) : null;
          if (startsAt && Number.isNaN(startsAt.getTime())) {
            return {
              error:
                "startAt must be a date and time, for example 2026-12-07T09:00:00+00:00.",
            };
          }
          const mission = await startMission({
            chatId,
            goal,
            modelId,
            rules: {
              cycleEveryMinutes,
              maxCycles,
            },
            startAt: startsAt,
            title,
            userId,
          });
          return {
            estimate: missionCreditEstimate({
              cycleEveryMinutes: mission.rules.cycleEveryMinutes,
              maxCycles: mission.rules.maxCycles,
              modelId,
            }),
            mission: {
              cycleEveryMinutes: mission.rules.cycleEveryMinutes,
              id: mission.id,
              maxCycles: mission.rules.maxCycles,
              status: mission.status,
              title,
            },
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        cycleEveryMinutes: z
          .number()
          .int()
          .min(1)
          .max(43_200)
          .optional()
          .describe("Minutes to wait between cycles. Use 3 for a short test."),
        goal: z.string().min(1).max(4000),
        maxCycles: z.number().int().min(1).max(200).optional(),
        startAt: z
          .string()
          .optional()
          .describe(
            "When the mission should start, as an ISO date and time with its offset. Leave it out to start now."
          ),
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
          if (!(await ownedMission(missionId))) {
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
          if (!(await ownedMission(missionId))) {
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
        "Stop a mission by id. It stops right away, even if it is waiting for the next cycle. Use it when the owner asks to stop a mission.",
      execute: async ({ missionId }) => {
        try {
          if (!(await ownedMission(missionId))) {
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
    missionUpdateRules: tool({
      description:
        "Change a live mission's rules: minutes between cycles, the number of cycles, daily send limit, or quiet hours (quietHours with startHour, endHour and an IANA timeZone; use null to turn them off). Takes effect from the next cycle.",
      execute: async ({ missionId, ...patch }) => {
        try {
          if (!(await ownedMission(missionId))) {
            return { error: "Mission not found." };
          }
          const result = await editMissionRules(missionId, patch);
          return result.ok ? { rules: result.rules } : { error: result.reason };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        cycleEveryMinutes: z.number().int().min(1).max(43_200).optional(),
        maxCycles: z.number().int().min(1).max(200).optional(),
        missionId: z.uuid(),
        quietHours: z
          .object({
            endHour: z.number().int().min(0).max(23),
            startHour: z.number().int().min(0).max(23),
            timeZone: z.string().min(1).max(64),
          })
          .nullable()
          .optional(),
      }),
    }),
  };
}
