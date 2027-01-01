import "server-only";

import { Resend } from "resend";

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Email is not configured. Set RESEND_API_KEY and EMAIL_FROM.");
    this.name = "EmailNotConfiguredError";
  }
}

// Sends through Resend. Outside production, with no key set, the message is
// written to the server log instead, so local sign-up and invites can be tested.
export async function sendEmail(message: OutgoingEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!(apiKey && from)) {
    if (process.env.NODE_ENV === "production") {
      throw new EmailNotConfiguredError();
    }
    console.info(
      `[email] not sent (no RESEND_API_KEY). To: ${message.to}. Subject: ${message.subject}\n${message.text}`
    );
    return;
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    html: message.html,
    ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    subject: message.subject,
    text: message.text,
    to: message.to,
  });

  if (error) {
    // The provider's message can echo parts of the request, so only the name is logged.
    throw new Error(`Resend rejected the email: ${error.name}`);
  }
}
