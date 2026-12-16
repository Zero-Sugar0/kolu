"use client";

import { Play, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// Plays one agent's greeting in its voice. Click to play, click again to stop. The
// audio is fetched once per click and dropped when it ends, so nothing is kept.
export function AgentSampleButton({
  agentId,
  agentName,
}: {
  agentId: string;
  agentName: string;
}) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const release = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  // Stop the sound when the row leaves the page.
  useEffect(() => release, [release]);

  const play = useCallback(async () => {
    setState("loading");
    try {
      const response = await fetch(`/api/voice/agents/${agentId}/sample`);
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "Sample unavailable.");
      }
      const url = URL.createObjectURL(await response.blob());
      urlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        release();
        setState("idle");
      };
      audio.onerror = () => {
        release();
        setState("idle");
        toast.error("The sample could not be played.");
      };
      await audio.play();
      setState("playing");
    } catch (error) {
      release();
      setState("idle");
      toast.error(
        error instanceof Error ? error.message : "Sample unavailable."
      );
    }
  }, [agentId, release]);

  const onClick = useCallback(() => {
    if (state === "playing") {
      release();
      setState("idle");
      return;
    }
    if (state === "idle") {
      play();
    }
  }, [play, release, state]);

  const label =
    state === "playing"
      ? `Stop the sample for ${agentName}`
      : `Play a sample of ${agentName}`;

  return (
    <button
      aria-busy={state === "loading"}
      aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-border/70 transition-colors hover:bg-accent/50 disabled:opacity-60"
      disabled={state === "loading"}
      onClick={onClick}
      title={label}
      type="button"
    >
      {state === "playing" ? (
        <Square className="size-4" />
      ) : (
        <Play className="size-4" />
      )}
    </button>
  );
}
