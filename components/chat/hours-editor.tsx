// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short form.
"use client";

import { cn } from "@/lib/utils";
import {
  formatClock,
  WEEK_DAYS,
  type WeekDay,
  type WeekHours,
} from "@/lib/voice/business";

// Every half hour, from midnight to 11:30 PM.
const TIMES = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  return `${String(hour).padStart(2, "0")}:${minute}`;
});

const selectClass =
  "h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

// Pick each day's opening and closing time from menus. Nothing is typed.
export function HoursEditor({
  onChange,
  value,
}: {
  onChange: (week: WeekHours) => void;
  value: WeekHours;
}) {
  function setDay(key: WeekDay, day: WeekHours[WeekDay]) {
    onChange({ ...value, [key]: day });
  }

  return (
    <div className="flex flex-col divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70">
      {WEEK_DAYS.map(([key, label]) => {
        const day = value[key];
        return (
          <div
            className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            key={key}
          >
            <div className="flex items-center justify-between gap-3 sm:w-40 sm:justify-start">
              <span className="font-medium text-sm">{label}</span>
              <button
                aria-checked={Boolean(day)}
                aria-label={`Open on ${label}`}
                className={cn(
                  "relative h-6 w-11 shrink-0 rounded-full transition-colors sm:order-last",
                  day ? "bg-primary" : "bg-muted"
                )}
                onClick={() =>
                  setDay(key, day ? null : { close: "17:00", open: "09:00" })
                }
                role="switch"
                type="button"
              >
                <span
                  className={cn(
                    "absolute top-0.5 left-0.5 size-5 rounded-full bg-background shadow transition-transform",
                    day && "translate-x-5"
                  )}
                />
              </button>
            </div>

            {day ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:w-72">
                <select
                  aria-label={`${label} opens at`}
                  className={selectClass}
                  onChange={(event) =>
                    setDay(key, { ...day, open: event.target.value })
                  }
                  value={day.open}
                >
                  {TIMES.map((time) => (
                    <option key={time} value={time}>
                      {formatClock(time)}
                    </option>
                  ))}
                </select>
                <span className="text-center text-muted-foreground text-xs">
                  to
                </span>
                <select
                  aria-label={`${label} closes at`}
                  className={selectClass}
                  onChange={(event) =>
                    setDay(key, { ...day, close: event.target.value })
                  }
                  value={day.close}
                >
                  {TIMES.map((time) => (
                    <option key={time} value={time}>
                      {formatClock(time)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="text-muted-foreground text-sm sm:w-72">
                Closed
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
