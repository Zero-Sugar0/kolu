// Whether chat turns run as durable workflow runs. Durable chat is the
// production default. Set DURABLE_CHAT=0 to opt out and use the inline path.
export function isDurableChatEnabled(): boolean {
  return process.env.DURABLE_CHAT !== "0";
}

// Steps per durable turn. The inline path uses the same budget so opting out
// does not drop the agent back to a short loop.
export function durableChatMaxSteps(): number {
  const configured = Number(process.env.DURABLE_CHAT_MAX_STEPS);
  return Number.isInteger(configured) && configured > 0 ? configured : 48;
}
