// What the owner is told when an automation does not run, or stops part way. Pure, so the wording is
// tested. The reasons are the codes the credit gate and the monthly allowance return.

export function stoppedNotice(source: string, error: string): string {
  const reason = error.includes("credits")
    ? "Chat credits for this month are used up. It runs again when they reset."
    : "It stopped with an error before it finished.";
  return `An automation from ${source} did not finish. ${reason}`;
}

export function limitNotice(source: string): string {
  return `An automation from ${source} was not run: this month's automations are used up. It runs again when the allowance resets.`;
}
