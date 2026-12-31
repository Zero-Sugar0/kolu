import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { getConnectedAccountsByToolkit } from "@/lib/apps";
import {
  forbiddenManager,
  memberUserId,
  unauthorizedMember,
  workspaceManagerId,
} from "@/lib/auth/member-access";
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
  const userId = memberUserId(session);
  if (!userId) {
    return unauthorizedMember();
  }
  const accounts = await getConnectedAccountsByToolkit(userId).catch(
    () => new Map()
  );
  const phase3 = await loadFollowupPhase3Settings(userId);
  return Response.json({
    ...phase3,
    gmailAccounts: accounts.get("gmail") ?? [],
    outlookAccounts: accounts.get("outlook") ?? [],
    preferredGmailAccountId: await loadPreferredMailAccountId(userId, "gmail"),
    preferredMailApp: await loadPreferredMailApp(userId),
    preferredOutlookAccountId: await loadPreferredMailAccountId(
      userId,
      "outlook"
    ),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!memberUserId(session)) {
    return unauthorizedMember();
  }
  const userId = workspaceManagerId(session);
  if (!userId) {
    return forbiddenManager();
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
    await savePreferredMailApp(userId, parsed.data.preferredMailApp);
  }
  if (parsed.data.preferredGmailAccountId !== undefined) {
    await savePreferredMailAccountId(
      userId,
      "gmail",
      parsed.data.preferredGmailAccountId
    );
  }
  if (parsed.data.preferredOutlookAccountId !== undefined) {
    await savePreferredMailAccountId(
      userId,
      "outlook",
      parsed.data.preferredOutlookAccountId
    );
  }
  await saveFollowupPhase3Settings(userId, {
    followupCallRetriesEnabled: parsed.data.followupCallRetriesEnabled,
    followupChaseCadence: parsed.data.followupChaseCadence,
    followupChasersEnabled: parsed.data.followupChasersEnabled,
    followupVoicemailBehavior: parsed.data.followupVoicemailBehavior,
  });
  const accounts = await getConnectedAccountsByToolkit(userId).catch(
    () => new Map()
  );
  const phase3 = await loadFollowupPhase3Settings(userId);
  return Response.json({
    ...phase3,
    gmailAccounts: accounts.get("gmail") ?? [],
    outlookAccounts: accounts.get("outlook") ?? [],
    preferredGmailAccountId: await loadPreferredMailAccountId(userId, "gmail"),
    preferredMailApp: await loadPreferredMailApp(userId),
    preferredOutlookAccountId: await loadPreferredMailAccountId(
      userId,
      "outlook"
    ),
  });
}
