import { tool } from "ai";
import { z } from "zod";
import { describeInZone, resolveOwnerTime } from "@/lib/business/owner-time";
import {
  archivePlan as archivePlanRecord,
  archiveTask as archiveTaskRecord,
  createPlan,
  createTask,
  forgetMemory,
  getPlan,
  getUserTimeZone,
  listMemory,
  listPlans,
  listTasks,
  replanSteps,
  saveMemory,
  setUserTimeZone,
  updatePlanStep,
  updateTask,
} from "@/lib/business/store";
import { addCalendarDaysInZone } from "@/lib/business/time";
import type { PlanStep, Task } from "@/lib/db/schema";

// Time tools

function isValidTimeZone(timeZone: string) {
  try {
    return Boolean(
      new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone
    );
  } catch {
    return false;
  }
}

function formatInZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeStyle: "long",
    timeZone,
  }).format(date);
}

function parseDate(value: string | undefined): Date | null {
  if (!value) {
    return new Date();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const convertTimeZone = tool({
  description:
    "Convert an ISO 8601 date-time to another IANA time zone and return a readable string.",
  execute: ({ isoTime, toTimeZone }) => {
    const date = parseDate(isoTime);
    if (!date) {
      return { error: `"${isoTime}" is not a valid date-time.` };
    }
    if (!isValidTimeZone(toTimeZone)) {
      return { error: `Unknown time zone "${toTimeZone}".` };
    }
    return {
      formatted: formatInZone(date, toTimeZone),
      iso: date.toISOString(),
      timeZone: toTimeZone,
    };
  },
  inputSchema: z.object({
    isoTime: z.string(),
    toTimeZone: z.string(),
  }),
});

// Business tools, bound to the signed-in user

const priorityEnum = z.enum(["low", "medium", "high", "urgent"]);
const taskStatusEnum = z.enum(["open", "in_progress", "done", "cancelled"]);
const stepStatusEnum = z.enum(["pending", "in_progress", "done", "skipped"]);
const memoryKindEnum = z.enum(["company", "preference", "project", "fact"]);

// A date and time the database can store. Anything else is rejected with a
// message the model can fix, instead of failing the query.
const dueAtText = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "dueAt must be a date and time, such as 2026-12-10T09:00:00Z",
  });

// A due time read the way the owner means it: with their zone, or with its own offset.
// With no saved zone and no offset, the tool returns an error instead of using UTC.
function ownerDueAt(value: string, userTimeZone: string | undefined) {
  const resolved = resolveOwnerTime(value, userTimeZone);
  return resolved.date ? { date: resolved.date } : { error: resolved.error };
}

export function createBusinessTools(userId: string, userTimeZone?: string) {
  return {
    archivePlan: tool({
      description:
        "Archive a plan so it no longer shows as active. Its steps and history are kept. Use it when the owner no longer wants the plan, instead of deleting anything.",
      execute: async ({ planId }) => {
        try {
          const plan = await archivePlanRecord({ planId, userId });
          return plan
            ? { planId: plan.id, status: plan.status }
            : { error: "Plan not found." };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ planId: z.uuid() }),
    }),

    archiveTask: tool({
      description:
        "Archive a task by cancelling it, so it leaves the open list and its history is kept. Use it when the owner no longer needs the task, instead of deleting anything.",
      execute: async ({ taskId }) => {
        try {
          const task = await archiveTaskRecord({ taskId, userId });
          return task
            ? { task: summarizeTask(task) }
            : { error: "Task not found." };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ taskId: z.uuid() }),
    }),
    convertTimeZone,

    createPlan: tool({
      description:
        "Create a plan for an objective and break it into ordered steps.",
      execute: async (input) => {
        const result = await createPlan({
          objective: input.objective,
          steps: input.steps,
          userId,
        });
        return {
          planId: result.plan.id,
          steps: result.steps.map(summarizeStep),
        };
      },
      inputSchema: z.object({
        objective: z.string().min(1).max(500),
        steps: z.array(z.string().min(1).max(200)).min(1).max(30),
      }),
    }),

    createTask: tool({
      description:
        "Create a task. Pass an idempotencyKey when retrying so the same task is not created twice.",
      execute: async (input) => {
        try {
          let dueAt: Date | undefined;
          if (input.dueAt) {
            const due = ownerDueAt(input.dueAt, userTimeZone);
            if (!due.date) {
              return { error: due.error };
            }
            dueAt = due.date;
          }
          const { task, created } = await createTask({
            assignee: input.assignee,
            description: input.description,
            dueAt,
            idempotencyKey: input.idempotencyKey,
            planId: input.planId,
            priority: input.priority,
            title: input.title,
            userId,
          });
          return { created, task: summarizeTask(task) };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        assignee: z.string().optional(),
        description: z.string().optional(),
        dueAt: dueAtText.optional(),
        idempotencyKey: z.string().trim().min(1).max(200),
        planId: z.uuid().optional(),
        priority: priorityEnum.optional().catch(undefined),
        title: z.string().min(1).max(200),
      }),
    }),
    dateMath: tool({
      description:
        "Add calendar days in the user's local time zone (respecting daylight-saving transitions), then add elapsed hours and minutes.",
      execute: async ({ from, addDays, addHours, addMinutes, timeZone }) => {
        const start = parseDate(from);
        if (!start) {
          return { error: `"${from}" is not a valid date-time.` };
        }
        const zone =
          timeZone ?? (await getUserTimeZone(userId)) ?? userTimeZone;
        if (!zone) {
          return {
            error:
              "Your time zone is not set. Set it in your account or provide an IANA time zone.",
          };
        }
        if (!isValidTimeZone(zone)) {
          return { error: `Unknown time zone "${zone}".` };
        }
        const calendarResult = addCalendarDaysInZone(start, addDays ?? 0, zone);
        const result = new Date(
          calendarResult.getTime() +
            (addHours ?? 0) * 3_600_000 +
            (addMinutes ?? 0) * 60_000
        );
        return {
          formatted: formatInZone(result, zone),
          iso: result.toISOString(),
          timeZone: zone,
        };
      },
      inputSchema: z.object({
        addDays: z.number().int().optional(),
        addHours: z.number().optional(),
        addMinutes: z.number().optional(),
        from: z.string().optional(),
        timeZone: z.string().optional(),
      }),
    }),

    forgetMemory: tool({
      description: "Delete a saved business memory entry by its key.",
      execute: async ({ key }) => {
        const removed = await forgetMemory({ key, userId });
        return removed
          ? { removed: true }
          : { error: "No memory with that key." };
      },
      inputSchema: z.object({ key: z.string().min(1).max(100) }),
    }),

    getPlan: tool({
      description: "Get a plan and its steps with their current progress.",
      execute: async ({ planId }) => {
        const result = await getPlan({ planId, userId });
        if (!result) {
          return { error: "Plan not found." };
        }
        return {
          objective: result.plan.objective,
          status: result.plan.status,
          steps: result.steps.map(summarizeStep),
        };
      },
      inputSchema: z.object({ planId: z.uuid() }),
    }),
    getTime: tool({
      description:
        "Get the current time in the user's saved time zone, or an explicitly supplied IANA time zone.",
      execute: async ({ timeZone }) => {
        const zone =
          timeZone ?? (await getUserTimeZone(userId)) ?? userTimeZone;
        if (!zone) {
          return {
            error:
              "Your time zone is not set. Set it in your account or provide an IANA time zone.",
          };
        }
        if (!isValidTimeZone(zone)) {
          return { error: `Unknown time zone "${zone}".` };
        }
        const now = new Date();
        return {
          formatted: formatInZone(now, zone),
          iso: now.toISOString(),
          timeZone: zone,
        };
      },
      inputSchema: z.object({ timeZone: z.string().optional() }),
    }),

    listMemory: tool({
      description:
        "Retrieve saved business memory, optionally filtered by kind or a search query.",
      execute: async (input) => {
        if (input.query?.trim()) {
          const { searchBusinessMemoryHybrid } = await import(
            "@/lib/memory/search"
          );
          const items = await searchBusinessMemoryHybrid(
            userId,
            input.query.trim()
          );
          return {
            items: items.map((item) => ({
              content: item.content,
              key: item.key,
              kind: item.kind,
            })),
          };
        }
        const items = await listMemory({ kind: input.kind, userId });
        return {
          items: items.map((item) => ({
            content: item.content,
            key: item.key,
            kind: item.kind,
          })),
        };
      },
      // A kind the model made up (for example "None") lists everything instead
      // of failing the call.
      inputSchema: z.object({
        kind: memoryKindEnum.optional().catch(undefined),
        query: z.string().max(200).optional(),
      }),
    }),

    listPlans: tool({
      description:
        "List plans with id, objective, status, and a step summary. Use this before creating a plan, so existing work is resumed instead of duplicated.",
      execute: async (input) => {
        const plans = await listPlans({
          limit: input.limit,
          status: input.status,
          userId,
        });
        return { count: plans.length, plans };
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).optional(),
        status: z.enum(["active", "completed", "archived"]).optional(),
      }),
    }),

    listTasks: tool({
      description:
        "List open tasks, most urgent first (urgent, high, medium, low), then by due date. Filter by priority or status. Set overdueOnly to find tasks past their due date, oldest first.",
      execute: async (input) => {
        const tasks = await listTasks({
          limit: input.limit,
          overdueOnly: input.overdueOnly,
          priority: input.priority,
          status: input.status,
          userId,
        });
        return { count: tasks.length, tasks: tasks.map(summarizeTask) };
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).optional(),
        overdueOnly: z.boolean().optional(),
        priority: priorityEnum.optional().catch(undefined),
        status: taskStatusEnum.optional().catch(undefined),
      }),
    }),

    replanSteps: tool({
      description:
        "Re-plan a plan: replace its open steps with new ones. Finished and skipped steps are kept.",
      execute: async ({ planId, steps }) => {
        const result = await replanSteps({ planId, steps, userId });
        return result
          ? { steps: result.steps.map(summarizeStep) }
          : { error: "Plan not found." };
      },
      inputSchema: z.object({
        planId: z.uuid(),
        steps: z.array(z.string().min(1).max(200)).min(1).max(30),
      }),
    }),

    resolveDateTime: tool({
      description:
        "Read a date and time the owner gave, such as 2027-01-05 09:00 or 2027-01-05T09:00:00+02:00, as an exact instant. Returns the ISO time and a readable line in the owner's time zone. Call it before saving a time you are unsure about. With no saved time zone and no UTC offset, it returns an error instead of assuming UTC.",
      execute: ({ value, timeZone }) => {
        const zone = timeZone ?? userTimeZone;
        if (zone && !isValidTimeZone(zone)) {
          return { error: `Unknown time zone "${zone}".` };
        }
        const resolved = resolveOwnerTime(value, zone);
        if (!resolved.date) {
          return { error: resolved.error };
        }
        return {
          iso: resolved.date.toISOString(),
          readable: describeInZone(resolved.date, zone ?? "UTC"),
          timeZone: zone ?? "UTC",
        };
      },
      inputSchema: z.object({
        timeZone: z.string().min(1).max(100).optional(),
        value: z.string().min(1).max(60),
      }),
    }),

    saveMemory: tool({
      description:
        "Save a company fact, preference or project context so it can be recalled later. Reusing a key updates the saved value.",
      execute: async (input) => {
        const saved = await saveMemory({
          content: input.content,
          key: input.key,
          kind: input.kind,
          userId,
        });
        return { key: saved.key, kind: saved.kind };
      },
      inputSchema: z.object({
        content: z.string().min(1).max(2000),
        key: z.string().min(1).max(100),
        kind: memoryKindEnum.optional().catch(undefined),
      }),
    }),

    setTimeZone: tool({
      description:
        "Save the user's preferred IANA time zone for future date and time calculations.",
      execute: async ({ timeZone }) => {
        if (!isValidTimeZone(timeZone)) {
          return { error: `Unknown time zone "${timeZone}".` };
        }
        await setUserTimeZone(userId, timeZone);
        return { saved: true, timeZone };
      },
      inputSchema: z.object({ timeZone: z.string().min(1).max(100) }),
    }),

    updatePlanStep: tool({
      description:
        "Mark a plan step as pending, in progress, done or skipped. Call it as you work: in_progress when you start a step, done when it is finished, in the same turn. Returns the step so you can see what is next.",
      execute: async ({ stepId, status }) => {
        const updated = await updatePlanStep({ status, stepId, userId });
        return updated
          ? { step: summarizeStep(updated) }
          : { error: "Step not found." };
      },
      inputSchema: z.object({
        status: stepStatusEnum,
        stepId: z.uuid(),
      }),
    }),

    updateTask: tool({
      description:
        "Update a task's title, status, priority, due date or assignee. Set status to done to complete it.",
      execute: async ({ taskId, ...patch }) => {
        let dueAt: Date | null | undefined;
        if (patch.dueAt === null) {
          dueAt = null;
        } else if (patch.dueAt !== undefined) {
          const due = ownerDueAt(patch.dueAt, userTimeZone);
          if (!due.date) {
            return { error: due.error };
          }
          dueAt = due.date;
        }
        const updated = await updateTask({
          patch: {
            ...patch,
            dueAt,
          },
          taskId,
          userId,
        });
        return updated
          ? { task: summarizeTask(updated) }
          : { error: "Task not found." };
      },
      inputSchema: z.object({
        assignee: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        dueAt: dueAtText.nullable().optional(),
        priority: priorityEnum.optional().catch(undefined),
        status: taskStatusEnum.optional().catch(undefined),
        taskId: z.uuid(),
        title: z.string().min(1).max(200).optional(),
      }),
    }),
  };
}

const BUSINESS_TOOL_NAMES = [
  "getTime",
  "convertTimeZone",
  "resolveDateTime",
  "archiveTask",
  "archivePlan",
  "dateMath",
  "createTask",
  "updateTask",
  "listTasks",
  "createPlan",
  "getPlan",
  "listPlans",
  "updatePlanStep",
  "replanSteps",
  "saveMemory",
  "listMemory",
  "forgetMemory",
  "setTimeZone",
] as const;

export { BUSINESS_TOOL_NAMES };

function summarizeTask(row: Task) {
  return {
    assignee: row.assignee,
    dueAt: row.dueAt?.toISOString() ?? null,
    id: row.id,
    priority: row.priority,
    status: row.status,
    title: row.title,
  };
}

function summarizeStep(row: PlanStep) {
  return {
    id: row.id,
    position: row.position,
    status: row.status,
    title: row.title,
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
