// Email wording. Every value from a user is escaped before it reaches the HTML.

export type EmailContent = { subject: string; html: string; text: string };

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(
  heading: string,
  paragraphs: string[],
  action: { label: string; link: string }
) {
  const body = paragraphs
    .map((text) => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`)
    .join("");
  return [
    '<div style="font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">',
    `<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(heading)}</h1>`,
    body,
    `<p style="margin:24px 0"><a href="${escapeHtml(action.link)}" style="background:#111;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${escapeHtml(action.label)}</a></p>`,
    `<p style="font-size:13px;color:#666">If the button does not work, open this link: ${escapeHtml(action.link)}</p>`,
    "</div>",
  ].join("");
}

function textBody(paragraphs: string[], link: string): string {
  return [...paragraphs, link].join("\n\n");
}

export function verifyEmailContent(input: {
  name?: string | null;
  link: string;
}): EmailContent {
  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const paragraphs = [
    greeting,
    "Confirm your email address to finish setting up your Yed account. The link works for 24 hours.",
    "If you did not create an account, you can ignore this email.",
  ];
  return {
    html: layout("Confirm your email", paragraphs, {
      label: "Confirm email",
      link: input.link,
    }),
    subject: "Confirm your email for Yed",
    text: textBody(paragraphs, input.link),
  };
}

export function resetPasswordContent(input: {
  name?: string | null;
  link: string;
}): EmailContent {
  const greeting = input.name ? `Hi ${input.name},` : "Hi,";
  const paragraphs = [
    greeting,
    "Use this link to choose a new password for your Yed account. The link works for one hour and can be used once.",
    "If you did not ask for a reset, you can ignore this email. Your password stays the same.",
  ];
  return {
    html: layout("Reset your password", paragraphs, {
      label: "Choose a new password",
      link: input.link,
    }),
    subject: "Reset your Yed password",
    text: textBody(paragraphs, input.link),
  };
}

export function inviteContent(input: {
  inviterName: string;
  workspaceName: string;
  role: "admin" | "member";
  link: string;
}): EmailContent {
  const roleText = input.role === "admin" ? "as an admin" : "as a member";
  const paragraphs = [
    `${input.inviterName} invited you to join ${input.workspaceName} on Yed ${roleText}.`,
    "Open the link, sign in or create an account with this email address, and accept the invitation. It expires in 7 days.",
  ];
  return {
    html: layout("You're invited to Yed", paragraphs, {
      label: "Accept invitation",
      link: input.link,
    }),
    subject: `${input.inviterName} invited you to Yed`,
    text: textBody(paragraphs, input.link),
  };
}
