import { auth } from "@/app/(auth)/auth";
import { freshMeetingMediaUrl } from "@/lib/meetings/media";
import { isMeetingMediaKind } from "@/lib/meetings/media-shortcuts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const kind = new URL(request.url).searchParams.get("kind") ?? "video";
  if (!isMeetingMediaKind(kind)) {
    return Response.json({ error: "Unknown media kind." }, { status: 400 });
  }
  try {
    const downloadUrl = await freshMeetingMediaUrl({
      kind,
      meetingId: id,
      userId: session.user.id,
    });
    if (!downloadUrl) {
      return Response.json(
        { error: "That recording artifact is not ready yet." },
        { status: 404 }
      );
    }
    return Response.redirect(downloadUrl);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not fetch meeting media.",
      },
      { status: 400 }
    );
  }
}
