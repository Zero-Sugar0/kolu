import "server-only";

import type { User } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email/send";
import {
  resetPasswordContent,
  verifyEmailContent,
} from "@/lib/email/templates";
import { appUrl } from "./app-url";
import { issueAuthToken } from "./tokens";

export async function sendVerificationEmail(
  account: User,
  next?: string | null
) {
  const token = await issueAuthToken(account.id, "verify_email");
  const params = new URLSearchParams({ token });
  if (next) {
    params.set("next", next);
  }
  const content = verifyEmailContent({
    link: appUrl(`/verify-email?${params.toString()}`),
    name: account.name,
  });
  await sendEmail({ to: account.email, ...content });
}

export async function sendPasswordResetEmail(account: User) {
  const token = await issueAuthToken(account.id, "reset_password");
  const content = resetPasswordContent({
    link: appUrl(`/reset-password?token=${encodeURIComponent(token)}`),
    name: account.name,
  });
  await sendEmail({ to: account.email, ...content });
}
