import "server-only";

import { z } from "zod";
import { requestIsBot } from "@/lib/botid";
import { contactInboxEmail } from "@/lib/contact/inbox";
import { allowContactSubmission } from "@/lib/contact/rate-limit";
import { EmailNotConfiguredError, sendEmail } from "@/lib/email/send";

const contactTopics = ["sales", "support", "partnership", "other"] as const;

const topicLabels: Record<(typeof contactTopics)[number], string> = {
  other: "Something else",
  partnership: "Partnerships",
  sales: "Sales",
  support: "Support",
};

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
  website: z.string().optional(),
});

type ContactField = "name" | "email" | "message";

export type ContactState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors: Partial<Record<ContactField, string>>;
    }
  | { status: "unavailable"; message: string }
  | { status: "sent"; message: string };

const UNAVAILABLE_MESSAGE =
  "This form cannot send messages right now. Please try again later.";
const SENT_MESSAGE =
  "Thanks. We received your message and will get back to you.";
const RATE_LIMIT_MESSAGE =
  "Please wait a while before sending another message.";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value !== "string") {
    return;
  }
  return value;
}

export type ContactSubmitDeps = {
  allowSubmission?: (ip: string | undefined) => Promise<boolean>;
  inboxEmail?: () => string | undefined;
  isBot?: () => Promise<boolean>;
  send?: (message: Parameters<typeof sendEmail>[0]) => Promise<void>;
};

export async function submitContact(
  formData: FormData,
  ip: string | undefined,
  deps: ContactSubmitDeps = {}
): Promise<ContactState> {
  const parsed = contactSchema.safeParse({
    company: formString(formData, "company") ?? undefined,
    email: formString(formData, "email"),
    message: formString(formData, "message"),
    name: formString(formData, "name"),
    topic: formString(formData, "topic"),
    website: formString(formData, "website") ?? undefined,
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

  // Hidden field bots fill in. Pretend the message was sent so the trap stays quiet.
  if (parsed.data.website?.trim()) {
    return { message: SENT_MESSAGE, status: "sent" };
  }

  if (await (deps.isBot ?? requestIsBot)()) {
    return { message: UNAVAILABLE_MESSAGE, status: "unavailable" };
  }

  const allowSubmission = deps.allowSubmission ?? allowContactSubmission;
  if (!(await allowSubmission(ip))) {
    return { message: RATE_LIMIT_MESSAGE, status: "unavailable" };
  }

  const inbox = (deps.inboxEmail ?? contactInboxEmail)();
  if (!inbox) {
    console.error(
      "[contact] no destination address. Set LEGAL_CONTACT_EMAIL or PLATFORM_OWNER_EMAIL."
    );
    return { message: UNAVAILABLE_MESSAGE, status: "unavailable" };
  }

  const { company, email, message, name, topic } = parsed.data;
  const topicLabel = topicLabels[topic];
  const companyLine = company ? `Company: ${company}\n` : "";
  const text = `Name: ${name}\nEmail: ${email}\n${companyLine}Topic: ${topicLabel}\n\n${message}`;
  const html = `<p><strong>Name:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p>${company ? `<p><strong>Company:</strong> ${escapeHtml(company)}</p>` : ""}<p><strong>Topic:</strong> ${escapeHtml(topicLabel)}</p><p>${escapeHtml(message).replaceAll("\n", "<br>")}</p>`;

  try {
    await (deps.send ?? sendEmail)({
      html,
      replyTo: email,
      subject: `Yed contact: ${topicLabel}`,
      text,
      to: inbox,
    });
  } catch (error) {
    if (error instanceof EmailNotConfiguredError) {
      console.error(
        "[contact] email is not configured. Set RESEND_API_KEY and EMAIL_FROM."
      );
    } else {
      console.error("[contact] could not send the message", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
    return { message: UNAVAILABLE_MESSAGE, status: "unavailable" };
  }

  return { message: SENT_MESSAGE, status: "sent" };
}
