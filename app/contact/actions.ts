"use server";

import { z } from "zod";

const contactTopics = ["sales", "support", "partnership", "other"] as const;

const contactSchema = z.object({
  company: z.string().trim().max(120).optional(),
  email: z.email("Enter a valid work email.").max(254),
  message: z
    .string()
    .trim()
    .min(10, "Share a little more detail, at least 10 characters.")
    .max(4000),
  name: z.string().trim().min(1, "Enter your name.").max(120),
  topic: z.enum(contactTopics),
});

type ContactField = "name" | "email" | "message";

export type ContactState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors: Partial<Record<ContactField, string>>;
    }
  | { status: "unavailable"; message: string };

// biome-ignore lint/suspicious/useAwait: Server Actions must be async for useActionState even when they only return a result.
export async function submitContactRequest(
  _previous: ContactState,
  formData: FormData
): Promise<ContactState> {
  const parsed = contactSchema.safeParse({
    company: formData.get("company") ?? undefined,
    email: formData.get("email"),
    message: formData.get("message"),
    name: formData.get("name"),
    topic: formData.get("topic"),
  });

  if (!parsed.success) {
    const fieldErrors: Partial<Record<ContactField, string>> = {};
    for (const issue of parsed.error.issues) {
      const [field] = issue.path;
      if (field === "name" || field === "email" || field === "message") {
        fieldErrors[field] ??= issue.message;
      }
    }
    return {
      fieldErrors,
      message: "Check the highlighted fields and try again.",
      status: "error",
    };
  }

  return {
    message:
      "Sending messages from this form isn't connected yet. Please try again later.",
    status: "unavailable",
  };
}
