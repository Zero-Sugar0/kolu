"use server";

import { headers } from "next/headers";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { type ContactState, submitContact } from "@/lib/contact/submit";

export type { ContactState } from "@/lib/contact/submit";

export async function submitContactRequest(
  _previous: ContactState,
  formData: FormData
): Promise<ContactState> {
  return submitContact(formData, clientIpFromHeaders(await headers()));
}
