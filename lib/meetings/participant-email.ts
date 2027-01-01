import { normalizeEmail } from "@/lib/followups/contact-rules";

export function participantEmailFromRecall(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const { email } = value as { email?: unknown };
  return typeof email === "string" ? normalizeEmail(email) : null;
}

export function nameKey(name: string): string {
  return name.trim().toLowerCase().replaceAll(/\s+/g, " ");
}
