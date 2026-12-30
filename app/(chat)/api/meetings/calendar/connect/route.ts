import { auth } from "@/app/(auth)/auth";
import {
  calendarAuthorizeUrl,
  calendarPlatformConfigured,
  isCalendarPlatform,
  signCalendarOAuthState,
} from "@/lib/meetings/calendar-oauth";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const platform = new URL(request.url).searchParams.get("platform");
  if (!isCalendarPlatform(platform)) {
    return Response.json(
      { error: "Choose Google Calendar or Microsoft Outlook." },
      { status: 400 }
    );
  }
  if (!calendarPlatformConfigured(platform)) {
    return Response.json(
      {
        error:
          "Calendar OAuth is not configured yet. Add the Google or Microsoft client ID and secret.",
      },
      { status: 503 }
    );
  }
  const state = signCalendarOAuthState({
    platform,
    userId: session.user.id,
  });
  return Response.redirect(calendarAuthorizeUrl({ platform, state }));
}
