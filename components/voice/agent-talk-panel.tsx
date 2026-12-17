"use client";

import { AlertTriangle, Mic, MicOff, PhoneOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  floatToInt16,
  int16ToFloat,
  parseTalkEvent,
  TALK_SAMPLE_RATE,
  type TalkFunctionCall,
} from "@/lib/voice/talk";

// Talk to an agent in the browser, with the microphone and speakers. The agent runs
// its own call configuration with its real tools, so its actions are real. The owner
// confirms that before the test starts. Audio goes to Deepgram over a WebSocket that
// uses a short-lived token from the server, the same way voice input in chat does.

type Line = { role: "user" | "assistant"; text: string };
type Status = "idle" | "confirming" | "starting" | "live";

// Turns microphone frames into messages for the page. Runs on the audio thread.
const MIC_WORKLET = `
class MicToPcm extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel && channel.length) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor("mic-to-pcm", MicToPcm);
`;

type Session = {
  callId: string;
  context: AudioContext;
  micTrack: MediaStreamTrack;
  nextStart: number;
  socket: WebSocket;
  sources: AudioBufferSourceNode[];
};

export function AgentTalkPanel({
  agentId,
  agentName,
  onClose,
  open,
}: {
  agentId: string;
  agentName: string;
  onClose: () => void;
  open: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const session = useRef<Session | null>(null);
  const mutedRef = useRef(false);

  // Ends the test on the page, and closes its call record on the server.
  const stop = useCallback(() => {
    const { current } = session;
    session.current = null;
    if (current) {
      const { callId, context, micTrack, socket, sources } = current;
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      socket.close();
      micTrack.stop();
      for (const source of sources) {
        source.stop();
      }
      context.close().catch(() => undefined);
      fetch(`/api/voice/agents/${agentId}/talk/end`, {
        body: JSON.stringify({ callId }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      }).catch(() => undefined);
    }
    setStatus("idle");
  }, [agentId]);

  // Closing the panel ends the test, and so does leaving the page.
  useEffect(() => {
    if (!open) {
      stop();
    }
  }, [open, stop]);
  useEffect(() => stop, [stop]);

  const handleOpenChange = useCallback(
    (value: boolean) => {
      if (!value) {
        onClose();
      }
    },
    [onClose]
  );

  const interrupt = useCallback(() => {
    const { current } = session;
    if (!current) {
      return;
    }
    for (const source of current.sources) {
      source.stop();
    }
    current.sources = [];
    current.nextStart = 0;
  }, []);

  const play = useCallback((buffer: ArrayBuffer) => {
    const { current } = session;
    if (!current) {
      return;
    }
    const { context } = current;
    const usable = buffer.byteLength - (buffer.byteLength % 2);
    const samples = int16ToFloat(new Int16Array(buffer.slice(0, usable)));
    const audio = context.createBuffer(1, samples.length, TALK_SAMPLE_RATE);
    audio.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = audio;
    source.connect(context.destination);
    const startAt = Math.max(context.currentTime, current.nextStart);
    source.start(startAt);
    current.nextStart = startAt + audio.duration;
    current.sources.push(source);
    source.onended = () => {
      if (session.current) {
        session.current.sources = session.current.sources.filter(
          (item) => item !== source
        );
      }
    };
  }, []);

  // Runs the agent's tool on the server, then returns the result to the agent. Every
  // request gets an answer, even a failed one, so the agent is never left waiting.
  const answerCalls = useCallback(
    (calls: TalkFunctionCall[]) => {
      const { current } = session;
      if (!current) {
        return;
      }
      const answer = async (call: TalkFunctionCall) => {
        let content = "The tool could not run.";
        try {
          const response = await fetch(
            `/api/voice/agents/${agentId}/talk/tool`,
            {
              body: JSON.stringify({
                arguments: call.arguments,
                callId: current.callId,
                name: call.name,
              }),
              headers: { "Content-Type": "application/json" },
              method: "POST",
            }
          );
          const body = (await response.json().catch(() => null)) as {
            message?: string;
          } | null;
          if (body?.message) {
            content = body.message;
          }
        } catch {
          content = "The tool could not run.";
        }
        if (current.socket.readyState === WebSocket.OPEN) {
          current.socket.send(
            JSON.stringify({
              content,
              id: call.id,
              name: call.name,
              type: "FunctionCallResponse",
            })
          );
        }
      };
      Promise.all(calls.map(answer));
    },
    [agentId]
  );

  const start = useCallback(async () => {
    setStatus("starting");
    setError(null);
    setLines([]);
    try {
      const response = await fetch(`/api/voice/agents/${agentId}/talk`, {
        method: "POST",
      });
      const body = (await response.json().catch(() => null)) as {
        callId?: string;
        error?: string;
        settings?: unknown;
        token?: string;
        url?: string;
      } | null;
      if (
        !(
          response.ok &&
          body?.callId &&
          body.token &&
          body.url &&
          body.settings
        )
      ) {
        throw new Error(body?.error ?? "The live test could not start.");
      }

      // The test runs at the agent's sample rate. Browsers that cannot do that cannot
      // run a live test.
      const context = new AudioContext({ sampleRate: TALK_SAMPLE_RATE });
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      const [micTrack] = micStream.getAudioTracks();
      if (!micTrack) {
        await context.close();
        throw new Error("No microphone was found.");
      }

      const workletUrl = URL.createObjectURL(
        new Blob([MIC_WORKLET], { type: "application/javascript" })
      );
      try {
        await context.audioWorklet.addModule(workletUrl);
      } finally {
        URL.revokeObjectURL(workletUrl);
      }
      const source = context.createMediaStreamSource(micStream);
      const mic = new AudioWorkletNode(context, "mic-to-pcm");
      // The node has to be connected for the browser to run it, but at zero volume, so
      // the owner does not hear their own voice.
      const silence = context.createGain();
      silence.gain.value = 0;
      source.connect(mic);
      mic.connect(silence);
      silence.connect(context.destination);

      const socket = new WebSocket(body.url, ["bearer", body.token]);
      socket.binaryType = "arraybuffer";
      const current: Session = {
        callId: body.callId,
        context,
        micTrack,
        nextStart: 0,
        socket,
        sources: [],
      };
      session.current = current;

      mic.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (mutedRef.current || socket.readyState !== WebSocket.OPEN) {
          return;
        }
        socket.send(floatToInt16(event.data).buffer);
      };
      socket.onopen = () => {
        socket.send(JSON.stringify(body.settings));
        setStatus("live");
      };
      socket.onmessage = (event: MessageEvent<unknown>) => {
        if (typeof event.data !== "string") {
          play(event.data as ArrayBuffer);
          return;
        }
        const parsed = parseTalkEvent(event.data);
        if (!parsed) {
          return;
        }
        if (parsed.kind === "transcript") {
          setLines((previous) => [
            ...previous,
            { role: parsed.role, text: parsed.text },
          ]);
        } else if (parsed.kind === "interrupt") {
          interrupt();
        } else if (parsed.kind === "functionCall") {
          answerCalls(parsed.calls);
        } else {
          setError(parsed.message);
        }
      };
      socket.onerror = () => {
        setError("The live test lost its connection.");
        stop();
      };
      socket.onclose = () => {
        if (session.current === current) {
          setError((previous) => previous ?? "The live test ended.");
          stop();
        }
      };
    } catch (caught) {
      stop();
      setError(
        caught instanceof Error
          ? caught.message
          : "This browser cannot run a live test."
      );
    }
  }, [agentId, answerCalls, interrupt, play, stop]);

  const openConfirm = useCallback(() => setStatus("confirming"), []);
  const cancelConfirm = useCallback(() => setStatus("idle"), []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
  }, []);

  const who = useCallback(
    (role: Line["role"]) => (role === "user" ? "You" : agentName),
    [agentName]
  );

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Talk to {agentName}</DialogTitle>
          <DialogDescription>
            Speak into your microphone and hear the agent answer, with its own
            greeting, instructions, voice and tools.
          </DialogDescription>
        </DialogHeader>

        {status === "idle" ? (
          <Button className="min-h-11" onClick={openConfirm} type="button">
            <Mic className="mr-2 size-4" />
            Start talking
          </Button>
        ) : null}

        {status === "confirming" ? (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
              <p className="text-sm">
                This test uses real tools. If the agent acts, the action happens
                for real: it can create tasks, send notifications to you, and
                act in your connected apps, such as your calendar. Ending the
                test does not undo those actions.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                className="min-h-11 flex-1"
                onClick={cancelConfirm}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button className="min-h-11 flex-1" onClick={start} type="button">
                Continue
              </Button>
            </div>
          </div>
        ) : null}

        {status === "starting" || status === "live" ? (
          <div className="flex items-center gap-2">
            <Button
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              className="min-h-11 flex-1"
              disabled={status !== "live"}
              onClick={toggleMute}
              type="button"
              variant="outline"
            >
              {muted ? (
                <MicOff className="mr-2 size-4" />
              ) : (
                <Mic className="mr-2 size-4" />
              )}
              {status === "starting"
                ? "Connecting…"
                : muted
                  ? "Muted"
                  : "Listening"}
            </Button>
            <Button
              aria-label="End the live test"
              className="min-h-11"
              onClick={stop}
              type="button"
              variant="destructive"
            >
              <PhoneOff className="mr-2 size-4" />
              End
            </Button>
          </div>
        ) : null}

        {error ? (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-destructive text-sm">
            {error}
          </p>
        ) : null}

        <div className="flex min-h-40 flex-col gap-2 overflow-y-auto rounded-xl border border-border/70 p-3 text-sm">
          {lines.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              The conversation appears here as you talk.
            </p>
          ) : (
            lines.map((line, index) => (
              // The transcript is append-only, so position is a stable key.
              // biome-ignore lint/suspicious/noArrayIndexKey: append-only list
              <p className="break-words" key={index}>
                <span className="font-medium">{who(line.role)}: </span>
                {line.text}
              </p>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
