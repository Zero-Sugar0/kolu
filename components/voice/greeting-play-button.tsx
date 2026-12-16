"use client";

import { LoaderCircleIcon, PauseIcon, PlayIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

// Plays the opening line in the chosen voice, as it is written, so the owner can hear the agent before
// saving. Pressing it again pauses. The audio is made once per voice and text, then replayed.

type Status = "idle" | "loading" | "playing" | "error";

export function GreetingPlayButton({
  greeting,
  voice,
}: {
  greeting: string;
  voice: string;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    if (url.current) {
      URL.revokeObjectURL(url.current);
      url.current = null;
    }
  }, []);

  useEffect(() => stop, [stop]);

  const onClick = useCallback(async () => {
    if (status === "playing") {
      stop();
      setStatus("idle");
      return;
    }
    setStatus("loading");
    try {
      const response = await fetch("/api/voice/greeting", {
        body: JSON.stringify({ greeting, voice }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        throw new Error("unavailable");
      }
      const blob = await response.blob();
      stop();
      url.current = URL.createObjectURL(blob);
      const player = new Audio(url.current);
      audio.current = player;
      player.onended = () => {
        setStatus("idle");
        stop();
      };
      await player.play();
      setStatus("playing");
    } catch {
      stop();
      setStatus("error");
    }
  }, [greeting, status, stop, voice]);

  return (
    <div className="flex items-center gap-2">
      {status === "error" ? (
        <span className="text-destructive text-xs">Could not play it</span>
      ) : null}
      <Button
        aria-label={status === "playing" ? "Pause greeting" : "Play greeting"}
        disabled={status === "loading" || greeting.trim() === ""}
        onClick={onClick}
        size="sm"
        type="button"
        variant="outline"
      >
        {status === "loading" ? (
          <LoaderCircleIcon className="size-3.5 animate-spin" />
        ) : status === "playing" ? (
          <PauseIcon className="size-3.5" />
        ) : (
          <PlayIcon className="size-3.5" />
        )}
        {status === "playing" ? "Pause" : "Play"}
      </Button>
    </div>
  );
}
