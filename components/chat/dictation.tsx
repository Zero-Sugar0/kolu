"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

// Live dictation into the chat input. Audio goes to Deepgram over a WebSocket
// that uses a short-lived token from /api/transcribe/token. Partial results fill
// the textarea as the user speaks. Confirming flushes the last words and leaves
// the text in the box, so the user still sends it themselves.

type Phase = "idle" | "connecting" | "recording" | "finalizing";

const DEEPGRAM_LISTEN_URL = "wss://api.deepgram.com/v1/listen";
const DEEPGRAM_QUERY = new URLSearchParams({
  endpointing: "300",
  interim_results: "true",
  language: "en",
  model: "nova-3",
  punctuate: "true",
  smart_format: "true",
}).toString();
// Subprotocol that carries a temporary token in the browser handshake.
const TOKEN_SUBPROTOCOL = "bearer";
const FINALIZE_TIMEOUT_MS = 2500;
const MAX_RECORDING_MS = 120_000;

type DeepgramResults = {
  channel?: { alternatives?: { transcript?: string }[] };
  from_finalize?: boolean;
  is_final?: boolean;
  type?: string;
};

type Session = {
  base: string;
  committed: string[];
  generation: number;
  interim: string;
  onFinalized: (() => void) | null;
  open: boolean;
  pending: Blob[];
  recorder: MediaRecorder | null;
  socket: WebSocket | null;
  stream: MediaStream | null;
  timers: ReturnType<typeof setTimeout>[];
};

function emptySession(): Session {
  return {
    base: "",
    committed: [],
    generation: 0,
    interim: "",
    onFinalized: null,
    open: false,
    pending: [],
    recorder: null,
    socket: null,
    stream: null,
    timers: [],
  };
}

function composeText(base: string, committed: string[], interim: string) {
  return [base.trimEnd(), committed.join(" "), interim]
    .filter((part) => part.length > 0)
    .join(" ");
}

function stopStream(stream: MediaStream | null | undefined) {
  if (!stream) {
    return;
  }
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

function pickRecorderType(): string | undefined {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export function useDictation({
  setValue,
  onError,
}: {
  setValue: (text: string) => void;
  onError: (message: string) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  // The words Deepgram is still refining. They are shown faintly, not saved.
  const [interim, setInterim] = useState("");
  const session = useRef<Session>(emptySession());
  const phaseRef = useRef<Phase>("idle");
  const confirmRef = useRef<() => void>(() => undefined);
  const setValueRef = useRef(setValue);
  const onErrorRef = useRef(onError);
  setValueRef.current = setValue;
  onErrorRef.current = onError;

  // The input holds only the confirmed words. The interim words are drawn
  // separately, so they can look different until the owner confirms.
  const render = useCallback(() => {
    const s = session.current;
    setValueRef.current(composeText(s.base, s.committed, ""));
    setInterim(s.interim);
  }, []);

  const updatePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const teardown = useCallback(() => {
    const s = session.current;
    // Bumping the generation makes any in-flight start() or socket handler stop.
    s.generation += 1;
    for (const timer of s.timers) {
      clearTimeout(timer);
    }
    if (s.recorder && s.recorder.state !== "inactive") {
      s.recorder.onstop = null;
      s.recorder.stop();
    }
    stopStream(s.stream);
    if (
      s.socket &&
      (s.socket.readyState === WebSocket.OPEN ||
        s.socket.readyState === WebSocket.CONNECTING)
    ) {
      s.socket.close();
    }
    session.current = emptySession();
    session.current.generation = s.generation;
    setStream(null);
    setInterim("");
    updatePhase("idle");
  }, [updatePhase]);

  const handleMessage = useCallback(
    (event: MessageEvent<string>) => {
      const s = session.current;
      let message: DeepgramResults;
      try {
        message = JSON.parse(event.data) as DeepgramResults;
      } catch {
        return;
      }
      if (message.type !== "Results") {
        return;
      }
      const transcript = message.channel?.alternatives?.[0]?.transcript ?? "";
      if (message.is_final) {
        if (transcript) {
          s.committed.push(transcript.trim());
        }
        s.interim = "";
      } else {
        s.interim = transcript;
      }
      render();
      if (message.from_finalize) {
        s.onFinalized?.();
      }
    },
    [render]
  );

  const start = useCallback(
    async (currentText: string) => {
      if (session.current.recorder || phaseRef.current !== "idle") {
        return;
      }
      const s = session.current;
      s.generation += 1;
      const { generation } = s;
      s.base = currentText;
      updatePhase("connecting");

      const isCurrent = () => session.current.generation === generation;

      try {
        const tokenResponse = await fetch(
          `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/transcribe/token`,
          { method: "POST" }
        );
        const tokenBody = (await tokenResponse.json().catch(() => null)) as {
          error?: string;
          token?: string;
        } | null;
        if (!(tokenResponse.ok && tokenBody?.token)) {
          throw new Error(tokenBody?.error ?? "Could not start transcription.");
        }
        if (!isCurrent()) {
          return;
        }

        const mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (!isCurrent()) {
          stopStream(mic);
          return;
        }
        s.stream = mic;
        setStream(mic);

        const socket = new WebSocket(
          `${DEEPGRAM_LISTEN_URL}?${DEEPGRAM_QUERY}`,
          [TOKEN_SUBPROTOCOL, tokenBody.token]
        );
        s.socket = socket;

        // Audio is captured from the moment the mic opens. Chunks wait here until
        // the socket is open. The first chunk carries the container header, so
        // nothing may be dropped.
        const type = pickRecorderType();
        const recorder = new MediaRecorder(mic, type ? { mimeType: type } : {});
        s.recorder = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data.size === 0) {
            return;
          }
          if (s.open && socket.readyState === WebSocket.OPEN) {
            socket.send(event.data);
          } else {
            s.pending.push(event.data);
          }
        };

        socket.onopen = () => {
          if (!isCurrent()) {
            return;
          }
          s.open = true;
          for (const chunk of s.pending) {
            socket.send(chunk);
          }
          s.pending = [];
        };
        socket.onmessage = handleMessage;
        socket.onerror = () => {
          if (isCurrent() && session.current.recorder) {
            onErrorRef.current("Lost the transcription connection.");
            teardown();
          }
        };
        socket.onclose = () => {
          if (isCurrent() && session.current.recorder) {
            onErrorRef.current("Lost the transcription connection.");
            teardown();
          }
        };

        recorder.start(250);
        s.timers.push(
          setTimeout(() => {
            if (isCurrent()) {
              confirmRef.current();
            }
          }, MAX_RECORDING_MS)
        );
        updatePhase("recording");
      } catch (error) {
        if (isCurrent()) {
          const denied =
            error instanceof DOMException && error.name === "NotAllowedError";
          onErrorRef.current(
            denied
              ? "Allow microphone access to dictate."
              : error instanceof Error
                ? error.message
                : "Could not start transcription."
          );
          teardown();
        }
      }
    },
    [handleMessage, teardown, updatePhase]
  );

  const confirm = useCallback(() => {
    const s = session.current;
    if (!(s.recorder && s.socket) || s.recorder.state === "inactive") {
      return;
    }
    const { socket } = s;
    const { recorder } = s;
    updatePhase("finalizing");

    const finish = () => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "CloseStream" }));
      }
      const { committed } = session.current;
      const { base } = session.current;
      teardown();
      setValueRef.current(composeText(base, committed, ""));
    };

    // Stop the mic, let the last chunk reach the socket, then ask for a final result.
    recorder.onstop = () => {
      if (socket.readyState !== WebSocket.OPEN) {
        finish();
        return;
      }
      let done = false;
      const complete = () => {
        if (!done) {
          done = true;
          finish();
        }
      };
      session.current.onFinalized = complete;
      session.current.timers.push(setTimeout(complete, FINALIZE_TIMEOUT_MS));
      socket.send(JSON.stringify({ type: "Finalize" }));
    };
    recorder.stop();
    session.current.recorder = null;
  }, [teardown, updatePhase]);

  confirmRef.current = confirm;

  const cancel = useCallback(() => {
    const { base } = session.current;
    teardown();
    setValueRef.current(base);
  }, [teardown]);

  useEffect(() => () => teardown(), [teardown]);

  return {
    active: phase !== "idle",
    cancel,
    confirm,
    interim,
    phase,
    start,
    stream,
  };
}

export function Waveform({
  stream,
  className,
}: {
  stream: MediaStream | null;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(canvas && stream)) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    const audio = new AudioContext();
    const source = audio.createMediaStreamSource(stream);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);

    const levels: number[] = [];
    let smoothed = 0;
    let lastPush = 0;
    let frame = 0;
    let width = 0;
    let height = 0;
    const BAR = 3;
    const GAP = 2.5;
    const PUSH_EVERY_MS = 55;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      ({ width, height } = rect);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) {
        const v = (sample - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / samples.length);
      // Speech sits well below full scale, so lift it and compress the top end.
      const target = Math.min(1, (rms * 5) ** 0.7);
      smoothed += (target - smoothed) * 0.5;

      if (now - lastPush >= PUSH_EVERY_MS) {
        lastPush = now;
        levels.push(smoothed);
        const capacity = Math.floor(width / (BAR + GAP));
        while (levels.length > capacity) {
          levels.shift();
        }
      }

      context.clearRect(0, 0, width, height);
      const { color } = getComputedStyle(canvas);
      const mid = height / 2;
      const offset = width - levels.length * (BAR + GAP);
      for (let i = 0; i < levels.length; i += 1) {
        const level = levels[i] ?? 0;
        const age = levels.length > 1 ? i / (levels.length - 1) : 1;
        const barHeight = Math.max(2, level * (height - 4));
        const x = offset + i * (BAR + GAP);
        context.globalAlpha = 0.18 + 0.82 * age;
        context.fillStyle = color;
        context.beginPath();
        context.roundRect(x, mid - barHeight / 2, BAR, barHeight, BAR / 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      source.disconnect();
      audio.close().catch(() => undefined);
    };
  }, [stream]);

  return (
    <canvas className={cn("block h-full w-full", className)} ref={canvasRef} />
  );
}

// Icons: stroked, 16px grid, rounded caps. Kept small to match the composer.
const iconProps = {
  fill: "none",
  height: 14,
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  strokeWidth: 1.5,
  viewBox: "0 0 16 16",
  width: 14,
};

export function MicGlyph() {
  return (
    <svg aria-hidden="true" {...iconProps}>
      <rect height="7.5" rx="2.5" width="4.5" x="5.75" y="1.75" />
      <path d="M3.5 7.25a4.5 4.5 0 0 0 9 0" />
      <path d="M8 11.75v2.5" />
    </svg>
  );
}

export function CheckGlyph() {
  return (
    <svg aria-hidden="true" {...iconProps} strokeWidth={1.75}>
      <path d="M3.25 8.5 6.5 11.75 12.75 4.75" />
    </svg>
  );
}

export function CloseGlyph() {
  return (
    <svg aria-hidden="true" {...iconProps} strokeWidth={1.75}>
      <path d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75" />
    </svg>
  );
}

export function SpinnerGlyph() {
  return (
    <svg aria-hidden="true" {...iconProps} className="animate-spin">
      <path d="M8 2.25a5.75 5.75 0 1 1-5.75 5.75" />
    </svg>
  );
}

function IconButton({
  children,
  label,
  onClick,
  disabled,
  className,
  testId,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  testId?: string;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 active:scale-95",
        className
      )}
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

export function MicButton({
  busy,
  disabled,
  onClick,
}: {
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <IconButton
      className="text-muted-foreground hover:bg-accent hover:text-foreground"
      disabled={disabled || busy}
      label="Dictate"
      onClick={onClick}
      testId="mic-button"
    >
      {busy ? <SpinnerGlyph /> : <MicGlyph />}
    </IconButton>
  );
}

export function DictationBar({
  phase,
  stream,
  onCancel,
  onConfirm,
}: {
  phase: Phase;
  stream: MediaStream | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const finalizing = phase === "finalizing";
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <IconButton
        className="text-muted-foreground hover:bg-accent hover:text-foreground"
        disabled={false}
        label="Discard dictation"
        onClick={onCancel}
        testId="dictation-cancel"
      >
        <CloseGlyph />
      </IconButton>
      <div
        aria-label="Listening"
        className="relative h-7 min-w-0 flex-1 text-foreground/70"
        role="img"
      >
        <Waveform stream={stream} />
      </div>
      <IconButton
        className="bg-foreground text-background hover:opacity-85"
        disabled={finalizing}
        label="Use transcript"
        onClick={onConfirm}
        testId="dictation-confirm"
      >
        {finalizing ? <SpinnerGlyph /> : <CheckGlyph />}
      </IconButton>
    </div>
  );
}
