import { auth } from "@/app/(auth)/auth";
import { appUrl } from "@/lib/auth/app-url";
import { connectMeetingCalendar } from "@/lib/meetings/calendar";
import { readCalendarOAuthState } from "@/lib/meetings/calendar-oauth";

export async function GET(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const meetingsUrl = appUrl("/meetings");
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.redirect(appUrl("/login"));
  }
  if (!code || !state) {
    return Response.redirect(`${meetingsUrl}?calendar=error`);
  }
  try {
    const parsed = readCalendarOAuthState(state);
    if (parsed.userId !== session.user.id) {
      throw new Error("Calendar OAuth state does not match this account.");
    }
    await connectMeetingCalendar({
      code,
      platform: parsed.platform,
      userId: session.user.id,
    });
    return Response.redirect(`${meetingsUrl}?calendar=connected`);
  } catch {
    return Response.redirect(`${meetingsUrl}?calendar=error`);
  }
}
