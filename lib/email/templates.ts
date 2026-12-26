// Email wording and layout. Every value from a user is escaped before it reaches the HTML. The layout uses
// the homepage palette and the Yed logo, centred at the top. Emails use inline styles, which mail apps need.

import { appUrl } from "@/lib/auth/app-url";

export type EmailContent = { subject: string; html: string; text: string };

// Homepage palette, as in app/globals.css.
const COLOR = {
  background: "#f4f3ef",
  border: "#d6d5cf",
  card: "#faf9f6",
  faint: "#71717a",
  ink: "#18181b",
  muted: "#52525b",
};

const FONT = "Inter,Arial,Helvetica,sans-serif";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// The logo is served from the app's public folder, so an email app can load it from the live address.
function logoUrl(): string {
  return appUrl("/yed-logo.png");
}

function layout(
  heading: string,
  paragraphs: string[],
  action: { label: string; link: string }
): string {
  const body = paragraphs
    .map(
      (text) =>
        `<p style="margin:0 0 14px;font-family:${FONT};font-size:15px;line-height:1.6;color:${COLOR.ink}">${escapeHtml(text)}</p>`
    )
    .join("");
  return [
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.background};padding:32px 16px">`,
    '<tr><td align="center">',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${COLOR.card};border:1px solid ${COLOR.border};border-radius:16px">`,
    `<tr><td align="center" style="padding:32px 32px 8px"><img src="${escapeHtml(logoUrl())}" width="48" height="48" alt="Yed" style="display:block;margin:0 auto;border-radius:12px"></td></tr>`,
    `<tr><td align="center" style="padding:12px 32px 0"><h1 style="margin:0;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:600;color:${COLOR.ink}">${escapeHtml(heading)}</h1></td></tr>`,
    `<tr><td style="padding:18px 32px 0">${body}</td></tr>`,
    `<tr><td align="center" style="padding:8px 32px 24px"><a href="${escapeHtml(action.link)}" style="display:inline-block;background:${COLOR.ink};color:${COLOR.card};padding:12px 22px;border-radius:10px;font-family:${FONT};font-size:15px;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a></td></tr>`,
    `<tr><td align="center" style="padding:0 32px 28px;font-family:${FONT};font-size:12px;line-height:1.5;color:${COLOR.muted}">If the button does not work, open this link:<br><a href="${escapeHtml(action.link)}" style="color:${COLOR.muted};word-break:break-all">${escapeHtml(action.link)}</a></td></tr>`,
    "</table>",
    `<p style="margin:16px 0 0;font-family:${FONT};font-size:12px;color:${COLOR.faint}">Yed · You are receiving this because you have a Yed account.</p>`,
    "</td></tr></table>",
  ].join("");
}

function textBody(paragraphs: string[], link: string): string {
  return [...paragraphs, link].join("\n\n");
}

function greetingFor(name?: string | null): string {
  return name ? `Hi ${name},` : "Hi,";
}

export function verifyEmailContent(input: {
  name?: string | null;
  link: string;
}): EmailContent {
  const paragraphs = [
    greetingFor(input.name),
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
  const paragraphs = [
    greetingFor(input.name),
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

// A new subscription is active.
export function welcomeContent(input: {
  name?: string | null;
  planName: string;
  link: string;
}): EmailContent {
  const paragraphs = [
    greetingFor(input.name),
    `Thanks for subscribing to ${input.planName}. Your subscription is active, and Yed is ready for you.`,
  ];
  return {
    html: layout(`Welcome to Yed ${input.planName}`, paragraphs, {
      label: "Open Yed",
      link: input.link,
    }),
    subject: `Welcome to Yed ${input.planName}`,
    text: textBody(paragraphs, input.link),
  };
}

// The plan was changed: upgraded, downgraded or moved to another billing period.
export function planChangedContent(input: {
  name?: string | null;
  previousPlan: string;
  planName: string;
  effectiveDate: string;
  link: string;
}): EmailContent {
  const paragraphs = [
    greetingFor(input.name),
    `Your plan changed from ${input.previousPlan} to ${input.planName}, effective ${input.effectiveDate}.`,
    "If you did not make this change, open your billing page and contact us.",
  ];
  return {
    html: layout("Your plan changed", paragraphs, {
      label: "View your plan",
      link: input.link,
    }),
    subject: `Your Yed plan is now ${input.planName}`,
    text: textBody(paragraphs, input.link),
  };
}

// The monthly charge went through.
export function paymentReceiptContent(input: {
  name?: string | null;
  amount: string;
  planName: string;
  chargedOn: string;
  renewsOn: string;
  link: string;
}): EmailContent {
  const paragraphs = [
    greetingFor(input.name),
    `We charged ${input.amount} for ${input.planName} on ${input.chargedOn}.`,
    `Your plan renews on ${input.renewsOn}. Your receipt is on your billing page.`,
  ];
  return {
    html: layout("Payment received", paragraphs, {
      label: "View receipt",
      link: input.link,
    }),
    subject: `Your Yed receipt: ${input.amount}`,
    text: textBody(paragraphs, input.link),
  };
}

// The monthly charge did not go through.
export function paymentFailedContent(input: {
  name?: string | null;
  amount: string;
  retryBy: string;
  link: string;
}): EmailContent {
  const paragraphs = [
    greetingFor(input.name),
    `We could not take the ${input.amount} payment for your Yed plan.`,
    `Update your payment method by ${input.retryBy}, so your plan keeps running. We will try again before then.`,
  ];
  return {
    html: layout("We could not take your payment", paragraphs, {
      label: "Update payment method",
      link: input.link,
    }),
    subject: "Action needed: your Yed payment did not go through",
    text: textBody(paragraphs, input.link),
  };
}
