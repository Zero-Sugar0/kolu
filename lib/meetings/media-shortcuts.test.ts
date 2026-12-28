import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { downloadUrlForKind, extractMeetingMedia } from "./media-shortcuts";

const bot = {
  recordings: [
    {
      id: "rec-1",
      media_shortcuts: {
        audio_mixed: {
          data: { download_url: "https://recall.example/audio.mp3" },
          status: { code: "done" },
        },
        participant_events: {
          data: {
            participant_events_download_url:
              "https://recall.example/events.json",
            participants_download_url: "https://recall.example/people.json",
            speaker_timeline_download_url:
              "https://recall.example/timeline.json",
          },
        },
        transcript: {
          data: { download_url: "https://recall.example/transcript.json" },
        },
        video_mixed: {
          data: { download_url: "https://recall.example/video.mp4" },
        },
      },
    },
  ],
};

describe("post-meeting media shortcuts", () => {
  it("records which artifacts are ready without keeping signed URLs", () => {
    assert.deepEqual(extractMeetingMedia(bot), {
      audioMixed: true,
      participantEvents: true,
      recordingId: "rec-1",
      speakerTimeline: true,
      transcript: true,
      videoMixed: true,
    });
  });

  it("returns a fresh download URL for each media kind", () => {
    assert.equal(
      downloadUrlForKind(bot, "video"),
      "https://recall.example/video.mp4"
    );
    assert.equal(
      downloadUrlForKind(bot, "audio"),
      "https://recall.example/audio.mp3"
    );
    assert.equal(
      downloadUrlForKind(bot, "transcript"),
      "https://recall.example/transcript.json"
    );
    assert.equal(
      downloadUrlForKind(bot, "speaker_timeline"),
      "https://recall.example/timeline.json"
    );
  });
});
