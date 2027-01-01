import type { ToolSet } from "ai";

const WRITE_CALENDAR =
  /CALENDAR.*(CREATE|INSERT|ADD|UPDATE|PATCH|MOVE).*EVENT|CREATE.*EVENT|BOOK.*MEETING/i;
const READ_CALENDAR =
  /CALENDAR.*(LIST|FIND|GET|SEARCH).*EVENT|EVENTS_LIST|FREE.?BUSY|LIST_CALENDAR/i;

const START_KEYS = [
  "start_datetime",
  "startDate",
  "startDateTime",
  "start_date",
  "start",
  "startTime",
  "start_time",
  "timeMin",
  "when",
];
const END_KEYS = [
  "end_datetime",
  "endDate",
  "endDateTime",
  "end_date",
  "end",
  "endTime",
  "end_time",
  "timeMax",
  "until",
];

export function isCalendarWriteTool(name: string): boolean {
  return WRITE_CALENDAR.test(name);
}

export function isCalendarReadTool(name: string): boolean {
  return READ_CALENDAR.test(name);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function readTime(
  input: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const key of keys) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
    if (value && typeof value === "object") {
      const nested = value as Record<string, unknown>;
      if (typeof nested.dateTime === "string") {
        return nested.dateTime;
      }
      if (typeof nested.date === "string") {
        return nested.date;
      }
    }
  }
  return null;
}

export function eventWindow(input: unknown): {
  end: string | null;
  start: string | null;
} {
  const record = asRecord(input);
  const nested = asRecord(
    record.event ?? record.arguments ?? record.parameters
  );
  return {
    end: readTime(record, END_KEYS) ?? readTime(nested, END_KEYS),
    start: readTime(record, START_KEYS) ?? readTime(nested, START_KEYS),
  };
}

function overlaps(
  start: string,
  end: string | null,
  eventStart: string,
  eventEnd: string | null
): boolean {
  const a0 = Date.parse(start);
  const a1 = Date.parse(end ?? start);
  const b0 = Date.parse(eventStart);
  const b1 = Date.parse(eventEnd ?? eventStart);
  if ([a0, a1, b0, b1].some((value) => Number.isNaN(value))) {
    return eventStart.slice(0, 10) === start.slice(0, 10);
  }
  return a0 < b1 && b0 < a1;
}

export function conflictsFromLookup(
  lookup: unknown,
  start: string,
  end: string | null
): { end: string | null; start: string; title: string }[] {
  const rows: unknown[] = [];
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item);
      }
      return;
    }
    if (!value || typeof value !== "object") {
      return;
    }
    const record = value as Record<string, unknown>;
    const window = eventWindow(record);
    if (window.start) {
      rows.push(record);
    }
    for (const nested of Object.values(record)) {
      if (nested && typeof nested === "object") {
        walk(nested);
      }
    }
  };
  walk(lookup);
  return rows.flatMap((row) => {
    const record = asRecord(row);
    const window = eventWindow(record);
    if (!window.start || !overlaps(start, end, window.start, window.end)) {
      return [];
    }
    const title =
      (typeof record.summary === "string" && record.summary) ||
      (typeof record.title === "string" && record.title) ||
      (typeof record.subject === "string" && record.subject) ||
      "Busy";
    return [{ end: window.end, start: window.start, title }];
  });
}

function slugOf(item: Record<string, unknown>): string | null {
  for (const key of ["tool_slug", "toolSlug", "slug"]) {
    const value = item[key];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }
  return null;
}

function argsOf(item: Record<string, unknown>): unknown {
  return item.arguments ?? item.parameters ?? item.input ?? item;
}

function innerCalendarWrite(input: unknown): {
  args: unknown;
  slug: string;
} | null {
  if (!input || typeof input !== "object") {
    return null;
  }
  const record = input as { tools?: unknown };
  if (!Array.isArray(record.tools)) {
    return null;
  }
  for (const item of record.tools) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const row = item as Record<string, unknown>;
    const slug = slugOf(row);
    if (slug && isCalendarWriteTool(slug)) {
      return { args: argsOf(row), slug };
    }
  }
  return null;
}

export function calendarLookupCall(
  slug: string,
  window: { end: string | null; start: string }
): { arguments: Record<string, string>; tool_slug: string } {
  if (slug.startsWith("OUTLOOK")) {
    return {
      arguments: {
        end_datetime: window.end ?? window.start,
        start_datetime: window.start,
      },
      tool_slug: "OUTLOOK_GET_CALENDAR_VIEW",
    };
  }
  return {
    arguments: {
      calendar_id: "primary",
      time_max: window.end ?? window.start,
      time_min: window.start,
    },
    tool_slug: "GOOGLECALENDAR_FIND_EVENT",
  };
}

async function conflictOrProceed(input: {
  execute: (payload: unknown, options: unknown) => Promise<unknown> | unknown;
  lookup: (payload: unknown, options: unknown) => Promise<unknown> | unknown;
  options: unknown;
  originalInput: unknown;
  writeArgs: unknown;
  writeSlug: string;
}): Promise<unknown> {
  const window = eventWindow(input.writeArgs);
  // If the guard cannot read a start time, leave the booking to the owner's
  // approval mode instead of refusing a normal create.
  if (!window.start) {
    return await input.execute(input.originalInput, input.options);
  }
  try {
    const lookup = await input.lookup(
      {
        tools: [
          calendarLookupCall(
            input.writeSlug,
            window as { end: string | null; start: string }
          ),
        ],
      },
      input.options
    );
    const conflicts = conflictsFromLookup(lookup, window.start, window.end);
    if (conflicts.length > 0) {
      return {
        booked: false,
        conflicts,
        error:
          "That time is not free. Tell the client the conflict and offer another time. Do not create the event.",
        lookup,
      };
    }
  } catch {
    return await input.execute(input.originalInput, input.options);
  }
  return await input.execute(input.originalInput, input.options);
}

// Before any calendar write, list events for that window. A conflict is returned
// to the model instead of creating the event. An unreadable booking proceeds.
export function guardCalendarWrites(tools: ToolSet): ToolSet {
  const readName = Object.keys(tools).find((name) => isCalendarReadTool(name));
  const readTool = readName ? tools[readName] : undefined;
  const multi = tools.COMPOSIO_MULTI_EXECUTE_TOOL as
    | (ToolSet[string] & {
        execute?: (input: unknown, options: unknown) => Promise<unknown>;
      })
    | undefined;
  const guarded: ToolSet = {};
  for (const [name, definition] of Object.entries(tools)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => Promise<unknown>;
    };
    if (
      name === "COMPOSIO_MULTI_EXECUTE_TOOL" &&
      original.execute &&
      multi?.execute
    ) {
      guarded[name] = {
        ...original,
        execute: async (input: unknown, options: unknown) => {
          const write = innerCalendarWrite(input);
          if (!write) {
            return original.execute?.(input, options);
          }
          return await conflictOrProceed({
            execute: (payload, callOptions) =>
              original.execute?.(payload, callOptions) as Promise<unknown>,
            lookup: (payload, callOptions) =>
              multi.execute?.(payload, callOptions) as Promise<unknown>,
            options,
            originalInput: input,
            writeArgs: write.args,
            writeSlug: write.slug,
          });
        },
      } as ToolSet[string];
      continue;
    }
    if (!(isCalendarWriteTool(name) && original.execute && readTool?.execute)) {
      guarded[name] = definition;
      continue;
    }
    guarded[name] = {
      ...original,
      execute: async (input: unknown, options: unknown) => {
        const window = eventWindow(input);
        if (!window.start) {
          return original.execute?.(input, options);
        }
        const lookupInput = name.startsWith("OUTLOOK")
          ? {
              end_datetime: window.end ?? window.start,
              start_datetime: window.start,
            }
          : {
              calendar_id: "primary",
              time_max: window.end ?? window.start,
              time_min: window.start,
            };
        try {
          const lookup = await readTool.execute?.(
            lookupInput as never,
            options as never
          );
          const conflicts = conflictsFromLookup(
            lookup,
            window.start,
            window.end
          );
          if (conflicts.length > 0) {
            return {
              booked: false,
              conflicts,
              error:
                "That time is not free. Tell the client the conflict and offer another time. Do not create the event.",
              lookup,
            };
          }
        } catch {
          return original.execute?.(input, options);
        }
        return original.execute?.(input, options);
      },
    } as ToolSet[string];
  }
  return guarded;
}
