import "server-only";

import { getUserTimeZone } from "@/lib/business/store";
import { parseBrief } from "@/lib/voice/brief";
import { encryptSecret } from "@/lib/voice/crypto";
import { appBaseUrl } from "@/lib/voice/env";
import { isWithinCallingHours } from "@/lib/voice/outbound-policy";
import { agentColumns, agentInputSchema } from "@/lib/voice/schemas";
import { bridgeBaseUrl } from "@/lib/voice/service";
import {
  deleteVoiceAccount,
  getVoiceAccount,
  insertAgent,
  insertCall,
  insertVoiceAccount,
  listAgents,
  markCallFailed,
  setCallTwilioSid,
} from "@/lib/voice/store";
import { templateById, templateDraft } from "@/lib/voice/templates";
import { placeCall as placeTwilioCall } from "@/lib/voice/twilio";

// A temporary test that calls from one existing number on the main Twilio account,
// with no sub-account. It is switched on by env vars and removed afterwards.
// Remove it by unsetting VOICE_TEST_CALL_ENABLED and calling DELETE on the test route.
export const TEST_AGENT_NAME = "Test agent";

type TestConfig = {
  accountSid: string;
  authToken: string;
  from: string;
  to: string;
};

export function testCallConfig(): TestConfig | null {
  if (process.env.VOICE_TEST_CALL_ENABLED !== "true") {
    return null;
  }
  const accountSid = process.env.VOICE_TEST_ACCOUNT_SID ?? "";
  const authToken = process.env.VOICE_TEST_AUTH_TOKEN ?? "";
  const from = process.env.VOICE_TEST_FROM_NUMBER ?? "";
  const to = process.env.VOICE_TEST_TO_NUMBER ?? "";
  if (!(accountSid && authToken && from && to)) {
    return null;
  }
  return { accountSid, authToken, from, to };
}

export async function placeTestCall(
  userId: string
): Promise<{ callId: string }> {
  const config = testCallConfig();
  if (!config) {
    throw new Error("Test calls are not enabled.");
  }
  const zone = await getUserTimeZone(userId);
  if (!zone) {
    throw new Error("Set your time zone on the Calls page first.");
  }
  if (!isWithinCallingHours(new Date(), zone)) {
    throw new Error(
      "Test calls only go out between 08:00 and 21:00 in your time zone."
    );
  }

  // The bridge checks Twilio's signature with the account stored for this user,
  // so the test account is stored for the owner while the test runs.
  const existing = await getVoiceAccount(userId);
  if (existing && existing.twilioAccountSid !== config.accountSid) {
    throw new Error(
      "This owner already has a Kolu account. Test with a different owner."
    );
  }
  if (!existing) {
    await insertVoiceAccount({
      twilioAccountSid: config.accountSid,
      twilioAuthTokenEnc: encryptSecret(config.authToken),
      userId,
    });
  }

  let agent = (await listAgents(userId)).find(
    (item) => item.name === TEST_AGENT_NAME
  );
  if (!agent) {
    const template = templateById("customer-support");
    if (!template) {
      throw new Error("Starting template is missing.");
    }
    const parsed = agentInputSchema.parse({
      ...templateDraft(template),
      name: TEST_AGENT_NAME,
    });
    agent = await insertAgent({ ...agentColumns(parsed), userId });
  }

  const brief = parseBrief({
    endWhen: "The owner says goodbye, or after about two minutes.",
    mustNotSay: ["Do not promise prices, bookings, or availability."],
    mustSay: [
      "Introduce yourself by name and say what you can help with.",
      "Answer one or two questions from the owner, then say goodbye.",
    ],
    purpose: "Test call to check that calls and the agent work",
  });
  const call = await insertCall({
    agentId: agent.id,
    brief,
    direction: "outbound",
    fromNumber: config.from,
    phoneNumberId: null,
    purpose: brief.purpose,
    status: "queued",
    toNumber: config.to,
    twilioSid: null,
    userId,
  });
  try {
    const sid = await placeTwilioCall(
      { accountSid: config.accountSid, authToken: config.authToken },
      {
        from: config.from,
        statusCallback: `${appBaseUrl()}/api/voice/status`,
        to: config.to,
        url: `${bridgeBaseUrl()}/twilio/voice?callId=${call.id}`,
      }
    );
    await setCallTwilioSid(call.id, sid);
  } catch (error) {
    await markCallFailed(call.id);
    throw error;
  }
  return { callId: call.id };
}

// Removes the temporary account row for this owner, so no test credentials stay stored.
export async function removeTestAccount(userId: string): Promise<boolean> {
  const config = testCallConfig();
  const existing = await getVoiceAccount(userId);
  if (
    !(existing && config && existing.twilioAccountSid === config.accountSid)
  ) {
    return false;
  }
  await deleteVoiceAccount(userId);
  return true;
}
