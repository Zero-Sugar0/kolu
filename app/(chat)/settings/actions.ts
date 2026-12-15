"use server";

import { compare } from "bcrypt-ts";
import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  getUserById,
  updateUserName,
  updateUserPassword,
} from "@/lib/db/queries";
import { generateHashedPassword } from "@/lib/db/utils";

const nameSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
});

const passwordSchema = z
  .object({
    confirmPassword: z.string(),
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(6, "Use at least 6 characters.")
      .max(64, "Use at most 64 characters."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "The new passwords do not match.",
    path: ["confirmPassword"],
  });

export type SettingsActionState = {
  status: "idle" | "success" | "failed" | "invalid_data";
  message?: string;
};

// Returns the signed-in person's own account id, or null for guests and
// signed-out visitors. Password and name belong to the person, not the workspace.
async function requireRegisteredUserId(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.actorId || session.user.type === "guest") {
    return null;
  }
  return session.user.actorId;
}

export async function updateProfileName(
  _: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  try {
    const userId = await requireRegisteredUserId();
    if (!userId) {
      return { message: "Sign in to change your profile.", status: "failed" };
    }

    const parsed = nameSchema.safeParse({ name: formData.get("name") });
    if (!parsed.success) {
      return {
        message: parsed.error.issues[0]?.message,
        status: "invalid_data",
      };
    }

    await updateUserName(userId, parsed.data.name);
    return { message: "Name updated.", status: "success" };
  } catch {
    return { message: "Could not update your name.", status: "failed" };
  }
}

export async function changeUserPassword(
  _: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  try {
    const userId = await requireRegisteredUserId();
    if (!userId) {
      return {
        message: "Guest accounts cannot change a password.",
        status: "failed",
      };
    }

    const parsed = passwordSchema.safeParse({
      confirmPassword: formData.get("confirmPassword"),
      currentPassword: formData.get("currentPassword"),
      newPassword: formData.get("newPassword"),
    });
    if (!parsed.success) {
      return {
        message: parsed.error.issues[0]?.message,
        status: "invalid_data",
      };
    }

    const current = await getUserById(userId);
    if (!current?.password) {
      return { message: "Could not verify your account.", status: "failed" };
    }

    const matches = await compare(
      parsed.data.currentPassword,
      current.password
    );
    if (!matches) {
      return {
        message: "Your current password is incorrect.",
        status: "invalid_data",
      };
    }

    await updateUserPassword(
      userId,
      generateHashedPassword(parsed.data.newPassword)
    );
    return { message: "Password changed.", status: "success" };
  } catch {
    return { message: "Could not change your password.", status: "failed" };
  }
}
