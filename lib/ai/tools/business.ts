import { tool } from "ai";
import { z } from "zod";
import {
  createPlan,
  createTask,
  forgetMemory,
  getPlan,
  listMemory,
  listTasks,
  replanSteps,
  saveMemory,
  updatePlanStep,
  updateTask,
} from "@/lib/business/store";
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

export const getTime = tool({
  description:
    "Get the current date and time, optionally in a specific IANA time zone such as Africa/Accra or America/New_York.",
  execute: ({ timeZone }) => {
    const zone = timeZone ?? "UTC";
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
  inputSchema: z.object({
    timeZone: z.string().optional(),
  }),
});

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

export const dateMath = tool({
  description:
    "Add or subtract days, hours or minutes from a date (default: now) to calculate a deadline. Arithmetic is in UTC.",
  execute: ({ from, addDays, addHours, addMinutes, timeZone }) => {
    const start = parseDate(from);
    if (!start) {
      return { error: `"${from}" is not a valid date-time.` };
    }
    const zone = timeZone ?? "UTC";
    if (!isValidTimeZone(zone)) {
      return { error: `Unknown time zone "${zone}".` };
    }
    const offsetMs =
      (addDays ?? 0) * 86_400_000 +
      (addHours ?? 0) * 3_600_000 +
      (addMinutes ?? 0) * 60_000;
    const result = new Date(start.getTime() + offsetMs);
    return {
      formatted: formatInZone(result, zone),
      iso: result.toISOString(),
      timeZone: zone,
    };
  },
  inputSchema: z.object({
    addDays: z.number().optional(),
    addHours: z.number().optional(),
    addMinutes: z.number().optional(),
    from: z.string().optional(),
    timeZone: z.string().optional(),
  }),
});

// Business tools, bound to the signed-in user

const priorityEnum = z.enum(["low", "medium", "high", "urgent"]);
const taskStatusEnum = z.enum(["open", "in_progress", "done", "cancelled"]);
const stepStatusEnum = z.enum(["pending", "in_progress", "done", "skipped"]);
const memoryKindEnum = z.enum(["company", "preference", "project", "fact"]);

export function createBusinessTools(userId: string, userTimeZone?: string) {
  return {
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
          const { task, created } = await createTask({
            assignee: input.assignee,
            description: input.description,
            dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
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
        dueAt: z.string().optional(),
        idempotencyKey: z.string().trim().min(1).max(200),
        planId: z.uuid().optional(),
        priority: priorityEnum.optional(),
        title: z.string().min(1).max(200),
      }),
    }),
    dateMath: tool({
      description: "Add calendar days in the user's local time zone (respecting daylight-saving transitions), then add elapsed hours and minutes.",
      execute: ({ from, addDays, addHours, addMinutes, timeZone }) => {
        const start = parseDate(from);
        if (!start) return { error: `"${from}" is not a valid date-time.` };
        const zone = timeZone ?? userTimeZone;
        if (!zone) return { error: "Your time zone is not set. Set it in your account or provide an IANA time zone." };
        if (!isValidTimeZone(zone)) return { error: `Unknown time zone "${zone}".` };
        const calendarResult = addCalendarDaysInZone(start, addDays ?? 0, zone);
        const result = new Date(calendarResult.getTime() + (addHours ?? 0) * 3_600_000 + (addMinutes ?? 0) * 60_000);
        return { formatted: formatInZone(result, zone), iso: result.toISOString(), timeZone: zone };
      },
      inputSchema: z.object({ addDays: z.number().int().optional(), addHours: z.number().optional(), addMinutes: z.number().optional(), from: z.string().optional(), timeZone: z.string().optional() }),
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
      description: "Get the current time in the user's saved time zone, or an explicitly supplied IANA time zone.",
      execute: ({ timeZone }) => {
        const zone = timeZone ?? userTimeZone;
        if (!zone) return { error: "Your time zone is not set. Set it in your account or provide an IANA time zone." };
        if (!isValidTimeZone(zone)) return { error: `Unknown time zone "${zone}".` };
        const now = new Date();
        return { formatted: formatInZone(now, zone), iso: now.toISOString(), timeZone: zone };
      },
      inputSchema: z.object({ timeZone: z.string().optional() }),
    }),

    listMemory: tool({
      description:
        "Retrieve saved business memory, optionally filtered by kind.",
      execute: async (input) => {
        const items = await listMemory({ kind: input.kind, userId });
        return {
          items: items.map((item) => ({
            content: item.content,
            key: item.key,
            kind: item.kind,
          })),
        };
      },
      inputSchema: z.object({ kind: memoryKindEnum.optional() }),
    }),

    listTasks: tool({
      description:
        "List open tasks. Set overdueOnly to find tasks past their due date.",
      execute: async (input) => {
        const tasks = await listTasks({
          limit: input.limit,
          overdueOnly: input.overdueOnly,
          status: input.status,
          userId,
        });
        return { count: tasks.length, tasks: tasks.map(summarizeTask) };
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).optional(),
        overdueOnly: z.boolean().optional(),
        status: taskStatusEnum.optional(),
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
        kind: memoryKindEnum.optional(),
      }),
    }),

    updatePlanStep: tool({
      description: "Mark a plan step as pending, in progress, done or skipped.",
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
        const updated = await updateTask({
          patch: {
            ...patch,
            dueAt:
              patch.dueAt === undefined
                ? undefined
                : patch.dueAt === null
                  ? null
                  : new Date(patch.dueAt),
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
        dueAt: z.string().nullable().optional(),
        priority: priorityEnum.optional(),
        status: taskStatusEnum.optional(),
        taskId: z.uuid(),
        title: z.string().min(1).max(200).optional(),
      }),
    }),
  };
}

const BUSINESS_TOOL_NAMES = [
  "getTime",
  "convertTimeZone",
  "dateMath",
  "createTask",
  "updateTask",
  "listTasks",
  "createPlan",
  "getPlan",
  "updatePlanStep",
  "replanSteps",
  "saveMemory",
  "listMemory",
  "forgetMemory",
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

function addCalendarDaysInZone(date: Date, days: number, timeZone: string): Date {
  if (days === 0) return date;
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const values = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, Number(part.value)]));
  const target = new Date(Date.UTC(values.year, values.month - 1, values.day + days, values.hour, values.minute, values.second, date.getUTCMilliseconds()));
  const targetWallTime = target.getTime();
  let candidate = targetWallTime;
  for (let attempt = 0; attempt < 6; attempt++) {
    const observed = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, Number(part.value)]));
    const observedWallTime = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute, observed.second, date.getUTCMilliseconds());
    const adjustment = targetWallTime - observedWallTime;
    if (adjustment === 0) break;
    candidate += adjustment;
  }
  return new Date(candidate);
}
function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
