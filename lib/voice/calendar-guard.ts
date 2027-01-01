import type { ToolSet } from "ai";

const WRITE_CALENDAR =
  /CALENDAR.*(CREATE|INSERT|ADD|UPDATE|PATCH|MOVE).*EVENT|CREATE.*EVENT|BOOK.*MEETING/i;
const READ_CALENDAR =
  /CALENDAR.*(LIST|FIND|GET|SEARCH).*EVENT|EVENTS_LIST|FREE.?BUSY|LIST_CALENDAR/i;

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
  return {
    end: readTime(record, ["end", "endTime", "end_time", "timeMax", "until"]),
    start: readTime(record, [
      "start",
      "startTime",
      "start_time",
      "timeMin",
      "when",
    ]),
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
      "Busy";
    return [{ end: window.end, start: window.start, title }];
  });
}

// Before any calendar write, list events for that window. A conflict is returned
// to the model instead of creating the event.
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
    const slug = (item as { tool_slug?: unknown }).tool_slug;
    if (typeof slug === "string" && isCalendarWriteTool(slug)) {
      return {
        args: (item as { arguments?: unknown }).arguments ?? item,
        slug,
      };
    }
  }
  return null;
}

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
          const window = eventWindow(write.args);
          if (!window.start) {
            return {
              booked: false,
              error:
                "A calendar booking needs a start time. Check the calendar first, then book only a free slot.",
            };
          }
          const lookupSlug = write.slug.startsWith("OUTLOOK")
            ? "OUTLOOK_GET_CALENDAR_VIEW"
            : "GOOGLECALENDAR_FIND_EVENT";
          const lookup = await multi.execute?.(
            {
              tools: [
                {
                  arguments: {
                    calendarId: "primary",
                    timeMax: window.end ?? window.start,
                    timeMin: window.start,
                  },
                  tool_slug: lookupSlug,
                },
              ],
            },
            options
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
          return original.execute?.(input, options);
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
          return {
            booked: false,
            error:
              "A calendar booking needs a start time. Check the calendar first, then book only a free slot.",
          };
        }
        const lookupInput = {
          calendarId: "primary",
          timeMax: window.end ?? window.start,
          timeMin: window.start,
        };
        const lookup = await readTool.execute?.(
          lookupInput as never,
          options as never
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
        return original.execute?.(input, options);
      },
    } as ToolSet[string];
  }
  return guarded;
}
