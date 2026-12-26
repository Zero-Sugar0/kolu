// Production step budgets for every agent loop. Caps are safety rails: when a
// loop hits one, the run checkpoints what is done and what remains instead of
// claiming the work finished.

export const CHAT_MAX_STEPS = 48;
export const EVENT_MAX_STEPS = 40;
export const RECIPE_MAX_STEPS = 28;
export const TIMER_MAX_STEPS = 16;
export const DAILY_CHECK_MAX_STEPS = 16;
export const AUTOPILOT_MAX_STEPS = 20;
export const COMMUNICATION_SPECIALIST_MAX_STEPS = 16;
export const COMMUNICATION_MANAGER_MAX_STEPS = 16;

export type LoopSurface =
  | "chat"
  | "channel"
  | "event"
  | "recipe"
  | "timer"
  | "daily-check"
  | "autopilot"
  | "mission"
  | "subagent";

export function maxStepsFor(surface: LoopSurface): number {
  switch (surface) {
    case "chat":
    case "channel":
      return CHAT_MAX_STEPS;
    case "event":
      return EVENT_MAX_STEPS;
    case "recipe":
      return RECIPE_MAX_STEPS;
    case "timer":
      return TIMER_MAX_STEPS;
    case "daily-check":
      return DAILY_CHECK_MAX_STEPS;
    case "autopilot":
      return AUTOPILOT_MAX_STEPS;
    case "mission":
      return 60;
    case "subagent":
      return COMMUNICATION_SPECIALIST_MAX_STEPS;
    default: {
      const exhaustive: never = surface;
      return exhaustive;
    }
  }
}
