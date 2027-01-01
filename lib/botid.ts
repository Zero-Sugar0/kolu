import "server-only";

import { checkBotId } from "botid/server";

// BotID returns HUMAN in development and test. A check that throws is treated
// as human so a BotID outage does not take chat or the contact form down.
export async function requestIsBot(): Promise<boolean> {
  try {
    const verification = await checkBotId();
    return verification.isBot;
  } catch {
    return false;
  }
}
