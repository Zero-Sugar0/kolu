import { auth } from "@/app/(auth)/auth";
import {
  formattedMeetingTranscript,
  formattedSpeakerTimeline,
  freshMeetingMediaUrl,
  streamMeetingMediaFile,
} from "@/lib/meetings/media";
import { isMeetingMediaKind } from "@/lib/meetings/media-shortcuts";

function attachmentName(meetingId: string, suffix: string): string {
  return `meeting-${meetingId}-${suffix}`;
}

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
    if (kind === "audio" || kind === "video") {
      const streamed = await streamMeetingMediaFile({
        kind,
        meetingId: id,
        range: request.headers.get("range"),
        userId: session.user.id,
      });
      if (!streamed) {
        return Response.json(
          { error: "That recording artifact is not ready yet." },
          { status: 404 }
        );
      }
      return streamed;
    }
    if (kind === "transcript") {
      const text = await formattedMeetingTranscript({
        meetingId: id,
        userId: session.user.id,
      });
      if (!text) {
        return Response.json(
          { error: "That recording artifact is not ready yet." },
          { status: 404 }
        );
      }
      return new Response(text, {
        headers: {
          "Content-Disposition": `attachment; filename="${attachmentName(id, "transcript.txt")}"`,
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }
    if (kind === "speaker_timeline") {
      const text = await formattedSpeakerTimeline({
        meetingId: id,
        userId: session.user.id,
      });
      if (!text) {
        return Response.json(
          { error: "That recording artifact is not ready yet." },
          { status: 404 }
        );
      }
      return new Response(text, {
        headers: {
          "Content-Disposition": `inline; filename="${attachmentName(id, "speaker-timeline.txt")}"`,
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }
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
