// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import {
  BotIcon,
  CalendarDaysIcon,
  CheckIcon,
  CircleAlertIcon,
  Clock3Icon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  MessageSquareIcon,
  Mic2Icon,
  PlusIcon,
  UsersIcon,
  VideoIcon,
  Volume2Icon,
} from "lucide-react";
import type { ChangeEvent, FormEvent, MouseEvent } from "react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  GENERAL_AGENT_ID,
  type MeetingAgentRow,
  MeetingAgentsPanel,
} from "@/components/meetings/agents-panel";
import { MeetingCalendarPanel } from "@/components/meetings/calendar-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ListPager,
  PAGE_SIZE_MEETINGS,
  pageOf,
} from "@/components/ui/list-pager";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";
import {
  MEETING_PURPOSE_INSTRUCTIONS_MAX,
  MEETING_PURPOSE_MAX,
} from "@/lib/meetings/purpose";
import { cn, fetcher } from "@/lib/utils";

type TranscriptLine = {
  id: string;
  speaker: string;
  text: string;
  receivedAt?: string;
};
type Activity = {
  id: string;
  type: string;
  message: string;
  createdAt: string;
};
type ChatMessage = {
  id: string;
  speaker: string;
  text: string;
  to?: string | null;
  receivedAt?: string;
};
type Participant = {
  id: number;
  name: string;
  present: boolean;
  screenshareOn?: boolean;
  speaking?: boolean;
  webcamOn?: boolean;
};
type Meeting = {
  id: string;
  botName: string;
  meetingUrl: string;
  status: string;
  error: string | null;
  transcript: TranscriptLine[];
  activity: Activity[];
  chat?: ChatMessage[];
  participants?: Participant[];
  aiModel: string;
  voiceModel: string;
  createdAt: string;
  endedAt?: string | null;
  joinAt?: string | null;
  purpose?: string | null;
  media?: {
    audioMixed?: boolean;
    speakerTimeline?: boolean;
    transcript?: boolean;
    videoMixed?: boolean;
  } | null;
};
type MeetingsResponse = { meetings: Meeting[] };
type MeetingTab = "activity" | "transcript" | "chat";
type MeetingPlayer = "audio" | "video";
type Section = "meetings" | "agents";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "meetings", label: "Meetings" },
  { id: "agents", label: "Agents" },
];

const activeStatuses = [
  "scheduled",
  "joining",
  "waiting_room",
  "in_meeting",
  "live",
  "recording_denied",
];
const terminalStatuses = ["done", "fatal", "call_ended", "left"];
function statusVariant(
  status: string
): "default" | "destructive" | "secondary" {
  if (status === "live") {
    return "default";
  }
  if (status === "fatal" || status === "recording_denied") {
    return "destructive";
  }
  return "secondary";
}
const statusLabels: Record<string, string> = {
  call_ended: "Processing",
  done: "Completed",
  fatal: "Failed",
  in_meeting: "In meeting",
  joining: "Joining",
  left: "Left",
  live: "Live",
  recording_denied: "Recording denied",
  scheduled: "Scheduled",
  waiting_room: "Waiting room",
};
const modelLabels = Object.fromEntries(
  MEETING_MODELS.map((model) => [model.id, model.label])
);
const voiceLabels = Object.fromEntries(
  MEETING_VOICES.map((voice) => [voice.id, voice.label])
);

function isActive(status: string): boolean {
  return activeStatuses.includes(status);
}

function MeetingArtifactActions({
  base,
  meetingId,
  onTogglePlayer,
  player,
}: {
  base: string;
  meetingId: string;
  onTogglePlayer: (event: MouseEvent<HTMLButtonElement>) => void;
  player: MeetingPlayer | null;
}) {
  const mediaBase = `${base}/api/meetings/${meetingId}/media`;
  return (
    <div className="flex w-full flex-wrap items-center gap-1 sm:ml-auto sm:w-auto sm:justify-end">
      <Button
        className="h-7 rounded-full px-2.5 text-[11px]"
        data-meeting-id={meetingId}
        data-player="video"
        onClick={onTogglePlayer}
        size="sm"
        type="button"
        variant={player === "video" ? "secondary" : "outline"}
      >
        <VideoIcon className="mr-1 size-3" /> Watch video
      </Button>
      <Button
        className="h-7 rounded-full px-2.5 text-[11px]"
        data-meeting-id={meetingId}
        data-player="audio"
        onClick={onTogglePlayer}
        size="sm"
        type="button"
        variant={player === "audio" ? "secondary" : "outline"}
      >
        <Volume2Icon className="mr-1 size-3" /> Listen audio
      </Button>
      <a
        className="inline-flex h-7 items-center rounded-full border border-border px-2.5 text-[11px] hover:bg-accent"
        download={`meeting-${meetingId}-transcript.txt`}
        href={`${mediaBase}?kind=transcript`}
      >
        Download transcript
      </a>
      <a
        className="inline-flex h-7 items-center rounded-full border border-border px-2.5 text-[11px] hover:bg-accent"
        href={`${mediaBase}?kind=speaker_timeline`}
        rel="noreferrer"
        target="_blank"
      >
        Speaker timeline
      </a>
    </div>
  );
}

function MeetingInlinePlayer({
  base,
  meetingId,
  player,
}: {
  base: string;
  meetingId: string;
  player: MeetingPlayer | null;
}) {
  const mediaBase = `${base}/api/meetings/${meetingId}/media`;
  if (player === "audio") {
    return (
      <div className="border-b border-border px-3 py-2">
        <audio
          className="w-full"
          controls
          preload="metadata"
          src={`${mediaBase}?kind=audio`}
        >
          <track kind="captions" />
        </audio>
      </div>
    );
  }
  if (player === "video") {
    return (
      <div className="grid gap-1.5 border-b border-border px-3 py-2">
        <video
          className="max-h-72 w-full rounded-lg bg-black"
          controls
          playsInline
          preload="metadata"
          src={`${mediaBase}?kind=video`}
        >
          <track kind="captions" />
        </video>
        <a
          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
          href={`${mediaBase}?kind=video`}
          rel="noreferrer"
          target="_blank"
        >
          Open in new tab
          <ExternalLinkIcon className="size-3" />
        </a>
      </div>
    );
  }
  return null;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function loadMeetings(url: string): Promise<MeetingsResponse> {
  const response = await fetch(url);
  const payload = await readJson(response);
  if (
    !response.ok ||
    !payload ||
    typeof payload !== "object" ||
    !("meetings" in payload) ||
    !Array.isArray(payload.meetings)
  ) {
    throw new Error("Meetings could not be loaded.");
  }
  return payload as MeetingsResponse;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Time unknown";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function MeetingsPage({
  calendarAutoJoinEnabled = false,
}: {
  calendarAutoJoinEnabled?: boolean;
}) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const { data, error, isLoading, mutate } = useSWR<MeetingsResponse>(
    `${base}/api/meetings`,
    loadMeetings,
    {
      refreshInterval: (response) =>
        response?.meetings.some((item) => isActive(item.status))
          ? 3000
          : 15_000,
    }
  );
  const [meetingUrl, setMeetingUrl] = useState("");
  const [botName, setBotName] = useState("Yed — Business Teammate");
  const [joinAt, setJoinAt] = useState("");
  const [inspectScreen, setInspectScreen] = useState(false);
  const [cameraPageUrl, setCameraPageUrl] = useState("");
  const [purpose, setPurpose] = useState("");
  const [purposeInstructions, setPurposeInstructions] = useState("");
  const [section, setSection] = useState<Section>("meetings");
  const [chosenAgentId, setChosenAgentId] = useState<string>("");
  const { data: agentsData } = useSWR<{ agents: MeetingAgentRow[] }>(
    `${base}/api/meetings/agents`,
    fetcher
  );
  const agents = agentsData?.agents ?? [];
  // The General assistant is always there, so the join form never waits on
  // agents to load. A custom agent is picked from the same list.
  const selectedAgent = agents.find((agent) => agent.id === chosenAgentId);
  const [busy, setBusy] = useState(false);
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const [tabs, setTabs] = useState<Record<string, MeetingTab>>({});
  const [players, setPlayers] = useState<Record<string, MeetingPlayer | null>>(
    {}
  );
  const meetings = data?.meetings ?? [];
  const [meetingPage, setMeetingPage] = useState(1);
  const meetingPaging = pageOf(meetings, meetingPage, PAGE_SIZE_MEETINGS);
  const activeCount = useMemo(
    () => meetings.filter((item) => isActive(item.status)).length,
    [meetings]
  );

  const handleUrlChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setMeetingUrl(event.currentTarget.value);
    },
    []
  );
  const handleNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setBotName(event.currentTarget.value);
    },
    []
  );
  const handleAgentChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      setChosenAgentId(event.currentTarget.value);
    },
    []
  );

  const handleJoin = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setBusy(true);
      try {
        const response = await fetch(`${base}/api/meetings`, {
          body: JSON.stringify({
            // Without a custom agent, the General assistant joins with the
            // default brain and voice.
            agentId: selectedAgent?.id ?? null,
            aiModel: MEETING_MODELS[0].id,
            botName,
            cameraPageUrl: cameraPageUrl.trim() || undefined,
            inspectScreen,
            joinAt: joinAt ? new Date(joinAt).toISOString() : undefined,
            meetingUrl,
            purpose: purpose.trim() || undefined,
            purposeInstructions: purposeInstructions.trim() || undefined,
            voiceModel: MEETING_VOICES[0].id,
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        const body = (await readJson(response)) as { error?: string } | null;
        if (!response.ok) {
          throw new Error(body?.error ?? "Could not join meeting.");
        }
        setMeetingUrl("");
        setJoinAt("");
        setPurpose("");
        setPurposeInstructions("");
        await mutate();
        toast.success(
          joinAt
            ? "Yed is scheduled to join at that time."
            : "Yed is preparing to join."
        );
      } catch (requestError) {
        toast.error(
          requestError instanceof Error
            ? requestError.message
            : "Could not join meeting."
        );
      } finally {
        setBusy(false);
      }
    },
    [
      base,
      botName,
      cameraPageUrl,
      inspectScreen,
      joinAt,
      meetingUrl,
      mutate,
      purpose,
      purposeInstructions,
      selectedAgent?.id,
    ]
  );

  const leaveMeeting = useCallback(
    async (id: string) => {
      setLeavingId(id);
      try {
        const response = await fetch(`${base}/api/meetings`, {
          body: JSON.stringify({ action: "leave", meetingId: id }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        const body = (await readJson(response)) as { error?: string } | null;
        if (!response.ok) {
          throw new Error(body?.error ?? "Could not leave meeting.");
        }
        await mutate();
        toast.success("Yed left the meeting.");
      } catch (requestError) {
        toast.error(
          requestError instanceof Error
            ? requestError.message
            : "Could not leave meeting."
        );
      } finally {
        setLeavingId(null);
      }
    },
    [base, mutate]
  );

  const handleLeave = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const id = event.currentTarget.dataset.meetingId;
      if (id) {
        leaveMeeting(id);
      }
    },
    [leaveMeeting]
  );

  const handleTab = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const { meetingId, tab } = event.currentTarget.dataset;
    if (
      meetingId &&
      (tab === "activity" || tab === "transcript" || tab === "chat")
    ) {
      setTabs((current) => ({ ...current, [meetingId]: tab }));
    }
  }, []);

  const handleTogglePlayer = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { meetingId, player } = event.currentTarget.dataset;
      if (meetingId && (player === "audio" || player === "video")) {
        setPlayers((current) => ({
          ...current,
          [meetingId]: current[meetingId] === player ? null : player,
        }));
      }
    },
    []
  );

  const handleRefresh = useCallback(() => mutate(), [mutate]);

  return (
    <main className="h-dvh min-w-0 overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6">
        <header className="flex min-w-0 items-start gap-3 border-b border-border pb-3">
          <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground" />
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium tracking-wide text-muted-foreground">
              <CalendarDaysIcon className="size-3.5" />
              BUSINESS WORKSPACE
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-semibold text-2xl tracking-[-0.025em]">
                Meetings
              </h1>
              <span className="inline-flex h-5 items-center rounded-full bg-sky-500/10 px-2 font-medium text-[10px] text-sky-800 ring-1 ring-sky-500/20 dark:text-sky-300">
                {activeCount} active
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
              Bring Yed into your meetings to listen, participate, capture
              decisions, and organize follow-up.
            </p>
          </div>
        </header>

        <div
          aria-label="Meetings sections"
          className="grid grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1 sm:max-w-sm"
          role="tablist"
        >
          {SECTIONS.map(({ id, label }) => {
            const active = section === id;
            return (
              <button
                aria-selected={active}
                className={cn(
                  "flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 font-medium text-sm transition-colors",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
                key={id}
                onClick={() => setSection(id)}
                role="tab"
                type="button"
              >
                {id === "agents" ? (
                  <BotIcon className="size-4 shrink-0" />
                ) : (
                  <VideoIcon className="size-4 shrink-0" />
                )}
                {label}
              </button>
            );
          })}
        </div>

        {section === "agents" ? <MeetingAgentsPanel base={base} /> : null}

        {section === "meetings" ? (
          <>
            {calendarAutoJoinEnabled ? (
              <MeetingCalendarPanel base={base} />
            ) : null}
            <section className="rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <VideoIcon className="size-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">Join a meeting</h2>
                  <p className="text-xs text-muted-foreground">
                    Choose how Yed listens and responds.
                  </p>
                </div>
              </div>

              <form className="grid gap-2.5" onSubmit={handleJoin}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid min-w-0 gap-1.5 sm:col-span-2">
                    <Label className="text-xs" htmlFor="meeting-url">
                      Meeting link
                    </Label>
                    <Input
                      autoComplete="url"
                      className="h-9 text-sm"
                      id="meeting-url"
                      onChange={handleUrlChange}
                      placeholder="Paste a Zoom, Google Meet, Teams, or Webex link"
                      required
                      type="url"
                      value={meetingUrl}
                    />
                  </div>
                  <div className="grid min-w-0 gap-1.5 sm:col-span-2">
                    <Label className="text-xs" htmlFor="meeting-topic">
                      Meeting topic
                    </Label>
                    <Input
                      className="h-9 text-sm"
                      id="meeting-topic"
                      maxLength={MEETING_PURPOSE_MAX}
                      onChange={(event) =>
                        setPurpose(event.currentTarget.value)
                      }
                      placeholder="last quarter's losses"
                      value={purpose}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Spoken when Yed joins, for example: last quarter's losses
                    </p>
                  </div>
                  <div className="grid min-w-0 gap-1.5 sm:col-span-2">
                    <Label className="text-xs" htmlFor="meeting-instructions">
                      Instructions for Yed
                    </Label>
                    <Textarea
                      className="min-h-16 text-sm"
                      id="meeting-instructions"
                      maxLength={MEETING_PURPOSE_INSTRUCTIONS_MAX}
                      onChange={(event) =>
                        setPurposeInstructions(event.currentTarget.value)
                      }
                      placeholder="Private notes for Yed. These are not read out."
                      rows={3}
                      value={purposeInstructions}
                    />
                  </div>
                  <div className="grid min-w-0 gap-1.5 sm:col-span-2">
                    <Label className="text-xs" htmlFor="meeting-agent">
                      Agent
                    </Label>
                    <select
                      className="h-9 min-w-0 max-w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:max-w-md"
                      id="meeting-agent"
                      onChange={handleAgentChange}
                      value={selectedAgent?.id ?? GENERAL_AGENT_ID}
                    >
                      <option value={GENERAL_AGENT_ID}>
                        General assistant (any meeting)
                      </option>
                      {agents.map((agent) => (
                        <option key={agent.id} value={agent.id}>
                          {agent.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-muted-foreground">
                      {selectedAgent
                        ? `Brain: ${modelLabels[selectedAgent.aiModel] ?? selectedAgent.aiModel} · Voice: ${voiceLabels[selectedAgent.voiceModel] ?? selectedAgent.voiceModel} · ${selectedAgent.apps.length} app${selectedAgent.apps.length === 1 ? "" : "s"}`
                        : "Brain and voice by default · every app you have connected"}
                    </p>
                  </div>
                  <div className="grid min-w-0 gap-1.5 sm:col-span-2">
                    <Label className="text-xs" htmlFor="meeting-name">
                      Participant name
                    </Label>
                    <Input
                      className="h-9 max-w-full text-sm sm:max-w-md"
                      id="meeting-name"
                      maxLength={100}
                      onChange={handleNameChange}
                      value={botName}
                    />
                  </div>
                  <div className="grid min-w-0 gap-1.5">
                    <Label className="text-xs" htmlFor="meeting-join-at">
                      Join at (optional)
                    </Label>
                    <Input
                      className="h-9 text-sm"
                      id="meeting-join-at"
                      onChange={(event) => setJoinAt(event.currentTarget.value)}
                      type="datetime-local"
                      value={joinAt}
                    />
                  </div>
                  <div className="grid min-w-0 gap-1.5">
                    <Label className="text-xs" htmlFor="meeting-camera-url">
                      Camera webpage (optional)
                    </Label>
                    <Input
                      className="h-9 text-sm"
                      id="meeting-camera-url"
                      onChange={(event) =>
                        setCameraPageUrl(event.currentTarget.value)
                      }
                      placeholder="https://"
                      type="url"
                      value={cameraPageUrl}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs sm:col-span-2">
                    <input
                      checked={inspectScreen}
                      onChange={(event) =>
                        setInspectScreen(event.currentTarget.checked)
                      }
                      type="checkbox"
                    />
                    Let Yed see screenshare frames during the meeting
                  </label>
                </div>
                <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-xl text-[11px] leading-4 text-muted-foreground">
                    Yed identifies itself as an AI participant. The host may
                    need to admit it. Notify attendees and follow applicable
                    recording-consent rules.
                  </p>
                  <Button
                    className="h-8 w-full px-3 text-xs sm:w-auto"
                    disabled={busy || !meetingUrl.trim()}
                    type="submit"
                  >
                    {busy ? (
                      <LoaderCircleIcon className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <PlusIcon className="mr-1.5 size-3.5" />
                    )}
                    {busy
                      ? "Joining…"
                      : joinAt
                        ? "Schedule join"
                        : "Join meeting"}
                  </Button>
                </div>
              </form>
            </section>

            <section className="flex min-w-0 flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">Recent meetings</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Meeting activity and transcripts.
                  </p>
                </div>
                <Button
                  className="h-7 shrink-0 px-2.5 text-xs"
                  onClick={handleRefresh}
                  size="sm"
                  variant="outline"
                >
                  Refresh
                </Button>
              </div>

              {error ? (
                <p className="flex items-center gap-2 rounded-lg border border-destructive/30 p-3 text-xs text-destructive">
                  <CircleAlertIcon className="size-4 shrink-0" />{" "}
                  {error.message}
                </p>
              ) : null}
              {isLoading && !data ? (
                <div className="h-28 animate-pulse rounded-xl border border-border bg-card/50" />
              ) : meetings.length === 0 ? (
                <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-4 text-center">
                  <Mic2Icon className="size-5 text-muted-foreground" />
                  <h3 className="mt-2 text-sm font-medium">No meetings yet</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your recent meeting activity will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid min-w-0 gap-2">
                  {meetingPaging.items.map((item) => {
                    const currentTab = tabs[item.id] ?? "activity";
                    const isTerminal = terminalStatuses.includes(item.status);
                    return (
                      <article
                        className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)] transition-[background-color,border-color,box-shadow] duration-150 hover:border-foreground/15"
                        key={item.id}
                      >
                        <div className="flex min-w-0 flex-col gap-2.5 p-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="max-w-full truncate text-sm font-semibold">
                                {item.botName}
                              </h3>
                              <Badge
                                className="h-5 px-1.5 text-[10px]"
                                variant={statusVariant(item.status)}
                              >
                                {statusLabels[item.status] ?? item.status}
                              </Badge>
                            </div>
                            {item.purpose ? (
                              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                                {item.purpose}
                              </p>
                            ) : null}
                            <a
                              className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[11px] text-muted-foreground hover:text-foreground"
                              href={item.meetingUrl}
                              rel="noreferrer"
                              target="_blank"
                            >
                              <span className="truncate">
                                {item.meetingUrl}
                              </span>
                              <ExternalLinkIcon className="size-3 shrink-0" />
                            </a>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                              <span>
                                {item.joinAt
                                  ? `Join ${formatDate(item.joinAt)}`
                                  : formatDate(item.createdAt)}
                              </span>
                              <span>
                                {modelLabels[item.aiModel] ?? item.aiModel}
                              </span>
                              <span>
                                {voiceLabels[item.voiceModel] ??
                                  item.voiceModel}
                              </span>
                            </div>
                          </div>
                          {isActive(item.status) ? (
                            <Button
                              className="h-7 shrink-0 self-start px-2.5 text-[11px]"
                              data-meeting-id={item.id}
                              disabled={leavingId === item.id}
                              onClick={handleLeave}
                              size="sm"
                              variant="outline"
                            >
                              {leavingId === item.id ? "Leaving…" : "Leave"}
                            </Button>
                          ) : null}
                        </div>

                        {item.error ? (
                          <p className="mx-3 mb-2 flex items-start gap-1.5 text-[11px] text-destructive">
                            <CircleAlertIcon className="mt-0.5 size-3.5 shrink-0" />{" "}
                            {item.error}
                          </p>
                        ) : null}

                        {(item.participants ?? []).some(
                          (person) => person.present
                        ) ? (
                          <div className="mx-3 mb-2 rounded-lg border border-border bg-muted/20 px-2.5 py-2">
                            <p className="mb-1.5 flex items-center gap-1 text-[10px] font-medium tracking-wide text-muted-foreground">
                              <UsersIcon className="size-3" />
                              IN THE MEETING
                            </p>
                            <ul className="flex flex-wrap gap-1.5">
                              {(item.participants ?? [])
                                .filter((person) => person.present)
                                .map((person) => (
                                  <li key={person.id}>
                                    <Badge
                                      className="h-5 px-1.5 text-[10px]"
                                      variant={
                                        person.speaking
                                          ? "default"
                                          : "secondary"
                                      }
                                    >
                                      {person.name}
                                      {person.speaking ? " · speaking" : ""}
                                      {person.webcamOn ? " · camera" : ""}
                                      {person.screenshareOn ? " · sharing" : ""}
                                    </Badge>
                                  </li>
                                ))}
                            </ul>
                          </div>
                        ) : null}

                        <div className="flex flex-col gap-2 border-y border-border bg-muted/20 px-2 py-1 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 flex-wrap items-center gap-1">
                            <Button
                              className="h-7 rounded-md px-2.5 text-[11px]"
                              data-meeting-id={item.id}
                              data-tab="activity"
                              onClick={handleTab}
                              size="sm"
                              variant={
                                currentTab === "activity"
                                  ? "secondary"
                                  : "ghost"
                              }
                            >
                              <Clock3Icon className="mr-1 size-3" /> Activity
                            </Button>
                            <Button
                              className="h-7 rounded-md px-2.5 text-[11px]"
                              data-meeting-id={item.id}
                              data-tab="transcript"
                              onClick={handleTab}
                              size="sm"
                              variant={
                                currentTab === "transcript"
                                  ? "secondary"
                                  : "ghost"
                              }
                            >
                              <Mic2Icon className="mr-1 size-3" /> Transcript
                              <span className="ml-1 text-muted-foreground">
                                {item.transcript.length}
                              </span>
                            </Button>
                            <Button
                              className="h-7 rounded-md px-2.5 text-[11px]"
                              data-meeting-id={item.id}
                              data-tab="chat"
                              onClick={handleTab}
                              size="sm"
                              variant={
                                currentTab === "chat" ? "secondary" : "ghost"
                              }
                            >
                              <MessageSquareIcon className="mr-1 size-3" /> Chat
                              <span className="ml-1 text-muted-foreground">
                                {(item.chat ?? []).length}
                              </span>
                            </Button>
                          </div>
                          {item.status === "done" ? (
                            <MeetingArtifactActions
                              base={base}
                              meetingId={item.id}
                              onTogglePlayer={handleTogglePlayer}
                              player={players[item.id] ?? null}
                            />
                          ) : isTerminal ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground sm:ml-auto">
                              <CheckIcon className="size-3" /> Saved
                            </span>
                          ) : null}
                        </div>

                        {item.status === "done" ? (
                          <MeetingInlinePlayer
                            base={base}
                            meetingId={item.id}
                            player={players[item.id] ?? null}
                          />
                        ) : null}

                        <div className="min-h-28 min-w-0 p-3">
                          {currentTab === "chat" ? (
                            (item.chat ?? []).length ? (
                              <div className="max-h-72 space-y-3 overflow-y-auto overscroll-contain pr-1">
                                {(item.chat ?? []).map((message) => (
                                  <div
                                    className="grid min-w-0 grid-cols-[minmax(76px,104px)_minmax(0,1fr)] gap-2 text-xs"
                                    key={message.id}
                                  >
                                    <span className="truncate font-medium text-muted-foreground">
                                      {message.speaker}
                                    </span>
                                    <p className="min-w-0 whitespace-pre-wrap leading-5">
                                      {message.text}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {isActive(item.status)
                                  ? "Chat messages will appear here as people type."
                                  : "No chat messages were captured for this meeting."}
                              </p>
                            )
                          ) : currentTab === "activity" ? (
                            item.activity.length ? (
                              <ol className="max-h-72 space-y-2 overflow-y-auto overscroll-contain pr-1">
                                {item.activity
                                  .slice()
                                  .reverse()
                                  .map((activity) => (
                                    <li
                                      className="flex min-w-0 items-start gap-2"
                                      key={activity.id}
                                    >
                                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs leading-5">
                                          {activity.message}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground">
                                          {formatDate(activity.createdAt)}
                                        </p>
                                      </div>
                                    </li>
                                  ))}
                              </ol>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                Meeting activity will appear here.
                              </p>
                            )
                          ) : item.transcript.length ? (
                            <div className="max-h-72 space-y-3 overflow-y-auto overscroll-contain pr-1">
                              {item.transcript.map((line) => (
                                <div
                                  className="grid min-w-0 grid-cols-[minmax(76px,104px)_minmax(0,1fr)] gap-2 text-xs"
                                  key={line.id}
                                >
                                  <span className="truncate font-medium text-muted-foreground">
                                    {line.speaker}
                                  </span>
                                  <p className="min-w-0 whitespace-pre-wrap leading-5">
                                    {line.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              {isActive(item.status)
                                ? "The transcript will appear here as people speak."
                                : "No transcript was captured for this meeting."}
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                  <ListPager
                    label="Recent meetings"
                    onPage={setMeetingPage}
                    page={meetingPaging.current}
                    pageCount={meetingPaging.pageCount}
                  />
                </div>
              )}
            </section>

            <p className="pb-2 text-[10px] leading-4 text-muted-foreground">
              Meetings and transcripts are private to your account. Yed is an AI
              participant and does not impersonate a human attendee.
            </p>
          </>
        ) : null}
      </div>
    </main>
  );
}
