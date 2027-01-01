import { appUrl } from "@/lib/auth/app-url";

// Polar sends the buyer here after payment. The origin comes from APP_URL
// (then PUBLIC_API_BASE_URL), never from the request Host header.
export function checkoutSuccessUrl(): string {
  return appUrl("/usage?tab=billing&checkout=success");
}
