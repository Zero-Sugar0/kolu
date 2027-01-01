import { type NextRequest, NextResponse } from "next/server";
import { GET as authGet, POST as authPost } from "@/app/(auth)/auth";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { rateLimit } from "@/lib/ratelimit";

export const GET = authGet;

export async function POST(request: NextRequest) {
  const ip = clientIpFromHeaders(request.headers) ?? "unknown";
  const allowed = await rateLimit({
    identifier: ip,
    limit: 20,
    prefix: "nextauth-post",
    window: "15 m",
  });
  if (!allowed.success) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  return authPost(request);
}
