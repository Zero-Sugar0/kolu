// Whether chat turns run as durable workflow runs. Only DURABLE_CHAT=1 turns it
// on. Any other value, or no value at all, keeps the legacy inline path, so the
// flag can be changed or removed without touching code.
export function isDurableChatEnabled(): boolean {
  return process.env.DURABLE_CHAT === "1";
}

// Steps per durable turn. The legacy path stops after 5 steps; a durable turn
// can run longer because each step is saved and retried on its own.
export function durableChatMaxSteps(): number {
  const configured = Number(process.env.DURABLE_CHAT_MAX_STEPS);
  return Number.isInteger(configured) && configured > 0 ? configured : 40;
}
