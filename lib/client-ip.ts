// First hop of X-Forwarded-For, then X-Real-IP. Used as the rate-limit key for
// unauthenticated requests. The value is not authenticated; it only buckets
// abuse from one address.
export function clientIpFromHeaders(headerStore: Headers): string | undefined {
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
