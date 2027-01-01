"use server";

import { compare } from "bcrypt-ts";
import { headers } from "next/headers";
import { z } from "zod";
import { safeNextPath } from "@/lib/auth/redirects";
import { normalizeEmail } from "@/lib/auth/token-core";
import { sendVerificationEmail } from "@/lib/auth/verification";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { createUser, getUser } from "@/lib/db/queries";
import type { User } from "@/lib/db/schema";
import { isUniqueViolation } from "@/lib/db/unique-violation";
import { rateLimit } from "@/lib/ratelimit";

import { signIn } from "./auth";

const authFormSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

export type LoginActionState = {
  status:
    | "idle"
    | "in_progress"
    | "success"
    | "failed"
    | "invalid_data"
    | "unverified"
    | "rate_limited";
  email?: string;
};

// An account that has not confirmed its address yet, with the right password.
// Such an account gets no session, and the sign-in page offers a new link.
async function unconfirmedAccountFor(
  email: string,
  password: string
): Promise<User | null> {
  const [found] = await getUser(normalizeEmail(email));
  if (!found || found.emailVerified || !found.password) {
    return null;
  }
  return (await compare(password, found.password)) ? found : null;
}

async function authAttemptAllowed(
  prefix: string,
  email: string | undefined,
  limit: number
): Promise<boolean> {
  const ip = clientIpFromHeaders(await headers()) ?? "unknown";
  const byIp = await rateLimit({
    identifier: ip,
    limit,
    prefix: `${prefix}-ip`,
    window: "15 m",
  });
  if (!byIp.success) {
    return false;
  }
  if (!email) {
    return true;
  }
  const byEmail = await rateLimit({
    identifier: email,
    limit: Math.max(3, Math.floor(limit / 2)),
    prefix: `${prefix}-email`,
    window: "15 m",
  });
  return byEmail.success;
}

export const login = async (
  _: LoginActionState,
  formData: FormData
): Promise<LoginActionState> => {
  try {
    const validatedData = authFormSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const email = normalizeEmail(validatedData.email);

    if (!(await authAttemptAllowed("login", email, 10))) {
      return { status: "rate_limited" };
    }

    if (await unconfirmedAccountFor(email, validatedData.password)) {
      return { email, status: "unverified" };
    }

    await signIn("credentials", {
      email,
      password: validatedData.password,
      redirect: false,
    });

    return { status: "success" };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: "invalid_data" };
    }

    return { status: "failed" };
  }
};

const registerFormSchema = authFormSchema.extend({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
});

export type RegisterActionState = {
  status:
    | "idle"
    | "in_progress"
    | "success"
    | "verify_email"
    | "failed"
    | "user_exists"
    | "invalid_data"
    | "rate_limited";
  email?: string;
  // False when the account was created but the confirmation email could not be
  // sent. The sign-in page can send a new link.
  emailSent?: boolean;
};

// Creates the account and emails a confirmation link. No session is opened until
// the address is confirmed.
export const register = async (
  _: RegisterActionState,
  formData: FormData
): Promise<RegisterActionState> => {
  try {
    const validatedData = registerFormSchema.parse({
      email: formData.get("email"),
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      password: formData.get("password"),
    });
    const email = normalizeEmail(validatedData.email);

    if (!(await authAttemptAllowed("register", email, 5))) {
      return { status: "rate_limited" };
    }

    const [existing] = await getUser(email);

    if (existing) {
      return { status: "user_exists" } as RegisterActionState;
    }
    try {
      await createUser(
        email,
        validatedData.password,
        `${validatedData.firstName} ${validatedData.lastName}`
      );
    } catch (error) {
      // Two concurrent sign-ups can both miss the check above. The unique
      // index on lower(email) makes the second insert fail.
      if (isUniqueViolation(error)) {
        return { status: "user_exists" } as RegisterActionState;
      }
      throw error;
    }

    const [created] = await getUser(email);
    let emailSent = false;
    if (created) {
      try {
        await sendVerificationEmail(
          created,
          safeNextPath(formData.get("next"))
        );
        emailSent = true;
      } catch (error) {
        // The account exists already, so a failure here must not look like a failed sign-up.
        console.error("[auth] confirmation email failed", error);
      }
    }

    return { email, emailSent, status: "verify_email" };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: "invalid_data" };
    }

    return { status: "failed" };
  }
};
