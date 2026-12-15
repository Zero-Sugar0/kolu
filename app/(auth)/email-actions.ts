"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";

import { safeNextPath } from "@/lib/auth/redirects";
import { normalizeEmail } from "@/lib/auth/token-core";
import {
  consumeAuthToken,
  linkSentRecently,
  retireAuthTokens,
} from "@/lib/auth/tokens";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/auth/verification";
import { db, getUser } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import { generateHashedPassword } from "@/lib/db/utils";

// Each action below is a form action: it finishes with a redirect to a page that
// shows the result, so the forms need no client state.

function loginUrl(params: Record<string, string>) {
  return `/login?${new URLSearchParams(params).toString()}`;
}

export async function confirmEmail(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const next = safeNextPath(formData.get("next"));
  const userId = token ? await consumeAuthToken(token, "verify_email") : null;
  if (!userId) {
    redirect(
      `/verify-email?error=expired${next ? `&next=${encodeURIComponent(next)}` : ""}`
    );
  }

  await db
    .update(user)
    .set({ emailVerified: true, updatedAt: new Date() })
    .where(eq(user.id, userId));

  redirect(loginUrl({ verified: "1", ...(next ? { next } : {}) }));
}

// Sends a fresh confirmation link. The reply is the same whether or not the
// address has an account, so the form cannot be used to look accounts up.
export async function resendConfirmation(formData: FormData) {
  const parsed = z.email().safeParse(formData.get("email"));
  const next = safeNextPath(formData.get("next"));
  if (parsed.success) {
    const [account] = await getUser(normalizeEmail(parsed.data));
    if (
      account &&
      !account.emailVerified &&
      account.password &&
      !(await linkSentRecently(account.id, "verify_email"))
    ) {
      try {
        await sendVerificationEmail(account, next);
      } catch (error) {
        console.error("[auth] confirmation email failed", error);
      }
    }
  }
  redirect(loginUrl({ resent: "1", ...(next ? { next } : {}) }));
}

export async function requestPasswordReset(formData: FormData) {
  const parsed = z.email().safeParse(formData.get("email"));
  if (!parsed.success) {
    redirect("/forgot-password?error=invalid");
  }
  const [account] = await getUser(normalizeEmail(parsed.data));
  if (
    account?.password &&
    !account.deletionRequestedAt &&
    !(await linkSentRecently(account.id, "reset_password"))
  ) {
    try {
      await sendPasswordResetEmail(account);
    } catch (error) {
      console.error("[auth] reset email failed", error);
    }
  }
  redirect("/forgot-password?sent=1");
}

export async function resetPassword(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const parsed = z.string().min(6).safeParse(formData.get("password"));
  if (!parsed.success) {
    redirect(
      `/reset-password?token=${encodeURIComponent(token)}&error=password`
    );
  }
  const userId = token ? await consumeAuthToken(token, "reset_password") : null;
  if (!userId) {
    redirect("/reset-password?error=expired");
  }

  // Only one reset link is ever live, but retire any others to be sure.
  await retireAuthTokens(userId, "reset_password");
  await db
    .update(user)
    .set({
      // Whoever opened the reset link has proved the address, so it is confirmed too.
      emailVerified: true,
      password: generateHashedPassword(parsed.data),
      updatedAt: new Date(),
    })
    .where(eq(user.id, userId));

  redirect(loginUrl({ reset: "1" }));
}
