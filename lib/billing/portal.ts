import "server-only";
import { createAppPolar } from "@/lib/billing/polar-client";

// A Polar customer-portal link for this owner, where they can cancel or change
// their subscription. Null when billing is not configured or Polar refuses.
export async function customerPortalUrl(
  userId: string
): Promise<string | null> {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    return null;
  }
  try {
    const polar = createAppPolar(accessToken);
    const session = await polar.customerSessions.create({
      external_customer_id: userId,
    });
    return session.customer_portal_url;
  } catch (error) {
    console.warn("[billing] could not open the customer portal", error);
    return null;
  }
}
