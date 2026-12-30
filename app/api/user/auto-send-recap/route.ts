import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { getConnectedAccountsByToolkit } from "@/lib/apps";
import {
  loadFollowupPhase3Settings,
  loadPreferredMailAccountId,
  loadPreferredMailApp,
  saveFollowupPhase3Settings,
  savePreferredMailAccountId,
  savePreferredMailApp,
} from "@/lib/followups/settings";

const bodySchema = z.object({
  followupCallRetriesEnabled: z.boolean().optional(),
  followupChaseCadence: z.enum(["standard", "relaxed"]).optional(),
  followupChasersEnabled: z.boolean().optional(),
  followupVoicemailBehavior: z
    .enum(["hangup_draft", "leave_message"])
    .optional(),
  preferredGmailAccountId: z.string().trim().max(80).nullable().optional(),
  preferredMailApp: z.enum(["gmail", "outlook"]).optional(),
  preferredOutlookAccountId: z.string().trim().max(80).nullable().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const accounts = await getConnectedAccountsByToolkit(session.user.id).catch(
    () => new Map()
  );
  const phase3 = await loadFollowupPhase3Settings(session.user.id);
  return Response.json({
    ...phase3,
    gmailAccounts: accounts.get("gmail") ?? [],
    outlookAccounts: accounts.get("outlook") ?? [],
    preferredGmailAccountId: await loadPreferredMailAccountId(
      session.user.id,
      "gmail"
    ),
    preferredMailApp: await loadPreferredMailApp(session.user.id),
    preferredOutlookAccountId: await loadPreferredMailAccountId(
      session.user.id,
      "outlook"
    ),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (
    !parsed.success ||
    (parsed.data.preferredMailApp === undefined &&
      parsed.data.preferredGmailAccountId === undefined &&
      parsed.data.preferredOutlookAccountId === undefined &&
      parsed.data.followupChasersEnabled === undefined &&
      parsed.data.followupChaseCadence === undefined &&
      parsed.data.followupCallRetriesEnabled === undefined &&
      parsed.data.followupVoicemailBehavior === undefined)
  ) {
    return Response.json({ error: "invalid setting" }, { status: 400 });
  }
  if (parsed.data.preferredMailApp) {
    await savePreferredMailApp(session.user.id, parsed.data.preferredMailApp);
  }
  if (parsed.data.preferredGmailAccountId !== undefined) {
    await savePreferredMailAccountId(
      session.user.id,
      "gmail",
      parsed.data.preferredGmailAccountId
    );
  }
  if (parsed.data.preferredOutlookAccountId !== undefined) {
    await savePreferredMailAccountId(
      session.user.id,
      "outlook",
      parsed.data.preferredOutlookAccountId
    );
  }
  await saveFollowupPhase3Settings(session.user.id, {
    followupCallRetriesEnabled: parsed.data.followupCallRetriesEnabled,
    followupChaseCadence: parsed.data.followupChaseCadence,
    followupChasersEnabled: parsed.data.followupChasersEnabled,
    followupVoicemailBehavior: parsed.data.followupVoicemailBehavior,
  });
  const accounts = await getConnectedAccountsByToolkit(session.user.id).catch(
    () => new Map()
  );
  const phase3 = await loadFollowupPhase3Settings(session.user.id);
  return Response.json({
    ...phase3,
    gmailAccounts: accounts.get("gmail") ?? [],
    outlookAccounts: accounts.get("outlook") ?? [],
    preferredGmailAccountId: await loadPreferredMailAccountId(
      session.user.id,
      "gmail"
    ),
    preferredMailApp: await loadPreferredMailApp(session.user.id),
    preferredOutlookAccountId: await loadPreferredMailAccountId(
      session.user.id,
      "outlook"
    ),
  });
}
