"use server";

import { headers } from "next/headers";
import { type ContactState, submitContact } from "@/lib/contact/submit";

export type { ContactState } from "@/lib/contact/submit";

function clientIp(headerStore: Headers): string | undefined {
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const [first] = forwarded.split(",");
    const ip = first?.trim();
    if (ip) {
      return ip;
    }
  }
  const realIp = headerStore.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
}

export async function submitContactRequest(
  _previous: ContactState,
  formData: FormData
): Promise<ContactState> {
  return submitContact(formData, clientIp(await headers()));
}
