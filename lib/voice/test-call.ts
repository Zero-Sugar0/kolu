import "server-only";

import { getConnectedToolkitSlugs } from "@/lib/apps";
import { getUserTimeZone } from "@/lib/business/store";
import { PublicError } from "@/lib/public-error";
import { parseBrief } from "@/lib/voice/brief";
import { encryptSecret } from "@/lib/voice/crypto";
import { appBaseUrl } from "@/lib/voice/env";
import { isWithinCallingHours } from "@/lib/voice/outbound-policy";
import { agentColumns, agentInputSchema } from "@/lib/voice/schemas";
import { bridgeBaseUrl } from "@/lib/voice/service";
import {
  deleteAgentNamed,
  deleteVoiceAccount,
  findNumberByE164,
  getAgent,
  getVoiceAccount,
  insertAgent,
  insertCall,
  insertVoiceAccount,
  listAgents,
  markCallFailed,
  setCallTwilioSid,
} from "@/lib/voice/store";
import { templateById, templateDraft } from "@/lib/voice/templates";
import {
  masterCredentials,
  placeCall as placeTwilioCall,
} from "@/lib/voice/twilio";

// A temporary test: one call from a number on the main Twilio account to a phone
// the owner types in. It needs only VOICE_TEST_CALL_ENABLED=true. The account
// credentials are the ones already in TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.
// When the call ends, the temporary account row and the test agent are removed.
export const TEST_AGENT_NAME = "Test agent";
export const TEST_CALL_PURPOSE =
  "Test call to check that calls and the agent work";

const E164 = /^\+[1-9]\d{6,14}$/;

export function testCallEnabled(): boolean {
  if (process.env.VOICE_TEST_CALL_ENABLED !== "true") {
    return false;
  }
  try {
    masterCredentials();
    return true;
  } catch {
    return false;
  }
}

// Removes what a test call left behind: the temporary account row for this owner
// and the test agent. Safe to run more than once.
export async function cleanupTestRows(userId: string): Promise<void> {
  const existing = await getVoiceAccount(userId);
  if (
    existing &&
    testCallEnabled() &&
    existing.twilioAccountSid === masterCredentials().accountSid
  ) {
    await deleteVoiceAccount(userId);
  }
  await deleteAgentNamed(userId, TEST_AGENT_NAME);
}

export async function placeTestCall(
  userId: string,
  input: { agentId?: string; appSlugs?: string[]; from: string; to: string }
): Promise<{ callId: string }> {
  if (!testCallEnabled()) {
    throw new PublicError("Test calls are not enabled.");
  }
  if (!(E164.test(input.from) && E164.test(input.to))) {
    throw new PublicError(
      "Both numbers must start with + and the country code."
    );
  }
  const zone = await getUserTimeZone(userId);
  if (!zone) {
    throw new PublicError("Set your time zone on the Calls page first.");
  }
  if (!isWithinCallingHours(new Date(), zone)) {
    throw new PublicError(
      "Test calls only go out between 08:00 and 21:00 in your time zone."
    );
  }

  const master = masterCredentials();
  // The bridge checks Twilio's signature with the account stored for this owner,
  // so the main account is stored for the owner while the test runs.
  const existing = await getVoiceAccount(userId);
  if (existing && existing.twilioAccountSid !== master.accountSid) {
    throw new PublicError(
      "This owner already has a Yed account, so the test cannot run for them."
    );
  }
  if (!existing) {
    await insertVoiceAccount({
      twilioAccountSid: master.accountSid,
      twilioAuthTokenEnc: encryptSecret(master.authToken),
      userId,
    });
  }

  // The owner can pick the agent that makes the call. Without a pick, the call uses
  // the temporary test agent, as before.
  let agent = input.agentId
    ? await getAgent(userId, input.agentId)
    : (await listAgents(userId)).find((item) => item.name === TEST_AGENT_NAME);
  if (input.agentId && !agent) {
    throw new PublicError("That agent does not exist on this account.");
  }
  const agentSlugs = new Set((agent?.apps ?? []).map((app) => app.slug));
  const chosenApps = input.appSlugs ?? [];
  if (chosenApps.some((slug) => !agentSlugs.has(slug))) {
    throw new PublicError("A chosen app is not one of that agent's apps.");
  }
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
    appSlugs: input.agentId && input.appSlugs ? chosenApps : undefined,
    endWhen: "The owner says goodbye, or after about two minutes.",
    mustNotSay: ["Do not promise prices, bookings, or availability."],
    mustSay: [
      "Introduce yourself by name. Before you answer anything else, call get_business_facts and say what the business does.",
      "Answer one or two questions from the owner, then say goodbye.",
      "Before you say goodbye, call log_outcome with one sentence about how the test went.",
    ],
    purpose: TEST_CALL_PURPOSE,
  });
  const call = await insertCall({
    agentId: agent.id,
    brief,
    direction: "outbound",
    fromNumber: input.from,
    phoneNumberId: null,
    purpose: brief.purpose,
    status: "queued",
    toNumber: input.to,
    twilioSid: null,
    userId,
  });
  try {
    const sid = await placeTwilioCall(master, {
      from: input.from,
      statusCallback: `${appBaseUrl()}/api/voice/status`,
      to: input.to,
      url: `${bridgeBaseUrl()}/twilio/voice?callId=${call.id}`,
    });
    await setCallTwilioSid(call.id, sid);
  } catch (error) {
    await markCallFailed(call.id);
    await cleanupTestRows(userId);
    throw error;
  }
  return { callId: call.id };
}

// The inbound test: the main account calls one of the owner's Yed numbers. The
// number's own webhook answers, so the call takes the same path as a customer's
// call, and the agent assigned to the number is the one that answers. No test
// agent or account is created, so an owner's own Yed account is left alone.
export async function placeInboundTestCall(
  userId: string,
  input: { from: string; to: string }
): Promise<{ callSid: string }> {
  if (!testCallEnabled()) {
    throw new PublicError("Test calls are not enabled.");
  }
  if (!(E164.test(input.from) && E164.test(input.to))) {
    throw new PublicError(
      "Both numbers must start with + and the country code."
    );
  }
  const number = await findNumberByE164(input.to);
  if (!number || number.userId !== userId) {
    throw new PublicError("Pick one of your Yed numbers.");
  }
  if (!number.agentId) {
    throw new PublicError(
      "Give this number an agent first, on the Numbers tab."
    );
  }
  const master = masterCredentials();
  const callSid = await placeTwilioCall(master, {
    from: input.from,
    statusCallback: `${appBaseUrl()}/api/voice/status`,
    to: input.to,
    url: `${bridgeBaseUrl()}/twilio/voice`,
  });
  return { callSid };
}

// What the test call will be able to reach: whether Composio is configured, and the
// apps this owner has connected. Shown in the test dialog.
export async function appStatus(userId: string): Promise<{
  composioConfigured: boolean;
  connected: string[];
}> {
  const composioConfigured = Boolean(process.env.COMPOSIO_API_KEY);
  if (!composioConfigured) {
    return { composioConfigured, connected: [] };
  }
  try {
    return {
      composioConfigured,
      connected: [...(await getConnectedToolkitSlugs(userId))],
    };
  } catch {
    return { composioConfigured, connected: [] };
  }
}
