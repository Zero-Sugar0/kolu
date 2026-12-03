"use client";

import {
  CalendarDaysIcon,
  CheckIcon,
  CircleAlertIcon,
  Clock3Icon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  Mic2Icon,
  PlusIcon,
  VideoIcon,
} from "lucide-react";
import type { ChangeEvent, FormEvent, MouseEvent } from "react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";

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
type Meeting = {
  id: string;
  botName: string;
  meetingUrl: string;
  status: string;
  error: string | null;
  transcript: TranscriptLine[];
  activity: Activity[];
  aiModel: string;
  voiceModel: string;
  createdAt: string;
  endedAt?: string | null;
};
type MeetingsResponse = { meetings: Meeting[] };
type MeetingTab = "activity" | "transcript";

const activeStatuses = ["joining", "waiting_room", "in_meeting", "live"];
const terminalStatuses = ["done", "fatal", "call_ended", "left"];
const statusLabels: Record<string, string> = {
  call_ended: "Processing",
  done: "Completed",
  fatal: "Failed",
  in_meeting: "In meeting",
  joining: "Joining",
  left: "Left",
  live: "Live",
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

async function loadMeetings(url: string): Promise<MeetingsResponse> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Meetings could not be loaded.");
  }
  return response.json();
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function MeetingsPage() {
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
  const [botName, setBotName] = useState("Kolu — Business Assistant");
  const [aiModel, setAiModel] = useState<string>(MEETING_MODELS[0].id);
  const [voiceModel, setVoiceModel] = useState<string>(MEETING_VOICES[0].id);
  const [busy, setBusy] = useState(false);
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const [tabs, setTabs] = useState<Record<string, MeetingTab>>({});
  const meetings = data?.meetings ?? [];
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
  const handleModelChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      setAiModel(event.currentTarget.value);
    },
    []
  );
  const handleVoiceChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      setVoiceModel(event.currentTarget.value);
    },
    []
  );

  const handleJoin = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setBusy(true);
      try {
        const response = await fetch(`${base}/api/meetings`, {
          body: JSON.stringify({ aiModel, botName, meetingUrl, voiceModel }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error ?? "Could not join meeting.");
        }
        setMeetingUrl("");
        await mutate();
        toast.success("Kolu is preparing to join.");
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
    [aiModel, base, botName, meetingUrl, mutate, voiceModel]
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
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error ?? "Could not leave meeting.");
        }
        await mutate();
        toast.success("Kolu left the meeting.");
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
    if (meetingId && (tab === "activity" || tab === "transcript")) {
      setTabs((current) => ({ ...current, [meetingId]: tab }));
    }
  }, []);

  const handleRefresh = useCallback(() => mutate(), [mutate]);

  return (
    <main className="h-dvh min-w-0 overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-3 py-3 sm:gap-6 sm:px-5 sm:py-5 lg:px-8">
        <header className="flex min-w-0 items-start gap-3 border-b border-border/60 pb-4">
          <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground" />
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium tracking-wide text-muted-foreground">
              <CalendarDaysIcon className="size-3.5" />
              BUSINESS WORKSPACE
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
                Meetings
              </h1>
              <Badge className="h-5 px-2 text-[10px]" variant="secondary">
                {activeCount} active
              </Badge>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
              Bring Kolu into your meetings to listen, participate, capture
              decisions, and organize follow-up.
            </p>
          </div>
        </header>

        <section className="rounded-xl border border-border/70 bg-card p-3.5 shadow-[var(--shadow-card)] sm:p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <VideoIcon className="size-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Join a meeting</h2>
              <p className="text-xs text-muted-foreground">
                Choose how Kolu listens and responds.
              </p>
            </div>
          </div>

          <form className="grid gap-3" onSubmit={handleJoin}>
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
              <div className="grid min-w-0 gap-1.5">
                <Label className="text-xs" htmlFor="meeting-model">
                  AI reasoning model
                </Label>
                <select
                  className="h-9 min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  id="meeting-model"
                  onChange={handleModelChange}
                  value={aiModel}
                >
                  {MEETING_MODELS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground">
                  Powers Kolu’s reasoning and spoken responses.
                </p>
              </div>
              <div className="grid min-w-0 gap-1.5">
                <Label className="text-xs" htmlFor="meeting-voice">
                  Deepgram voice
                </Label>
                <select
                  className="h-9 min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  id="meeting-voice"
                  onChange={handleVoiceChange}
                  value={voiceModel}
                >
                  {MEETING_VOICES.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label} — {voice.detail}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground">
                  Choose the voice participants will hear.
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
            </div>
            <div className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xl text-[11px] leading-4 text-muted-foreground">
                Kolu identifies itself as an AI participant. The host may need
                to admit it. Notify attendees and follow applicable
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
                {busy ? "Joining…" : "Join meeting"}
              </Button>
            </div>
          </form>
        </section>

        <section className="flex min-w-0 flex-col gap-3">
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
              <CircleAlertIcon className="size-4 shrink-0" /> {error.message}
            </p>
          ) : null}
          {isLoading && !data ? (
            <div className="h-28 animate-pulse rounded-xl border border-border/60 bg-card/50" />
          ) : meetings.length === 0 ? (
            <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-card/40 px-4 text-center">
              <Mic2Icon className="size-5 text-muted-foreground" />
              <h3 className="mt-2 text-sm font-medium">No meetings yet</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Your recent meeting activity will appear here.
              </p>
            </div>
          ) : (
            <div className="grid min-w-0 gap-2.5">
              {meetings.map((item) => {
                const currentTab = tabs[item.id] ?? "activity";
                const isTerminal = terminalStatuses.includes(item.status);
                return (
                  <article
                    className="min-w-0 overflow-hidden rounded-xl border border-border/70 bg-card shadow-[var(--shadow-card)]"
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
                            variant={
                              item.status === "live"
                                ? "default"
                                : item.status === "fatal"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {statusLabels[item.status] ?? item.status}
                          </Badge>
                        </div>
                        <a
                          className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[11px] text-muted-foreground hover:text-foreground"
                          href={item.meetingUrl}
                          rel="noreferrer"
                          target="_blank"
                        >
                          <span className="truncate">{item.meetingUrl}</span>
                          <ExternalLinkIcon className="size-3 shrink-0" />
                        </a>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                          <span>{formatDate(item.createdAt)}</span>
                          <span>
                            {modelLabels[item.aiModel] ?? item.aiModel}
                          </span>
                          <span>
                            {voiceLabels[item.voiceModel] ?? item.voiceModel}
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

                    <div className="flex items-center gap-1 border-y border-border/60 bg-muted/20 px-2 py-1">
                      <Button
                        className="h-7 rounded-md px-2.5 text-[11px]"
                        data-meeting-id={item.id}
                        data-tab="activity"
                        onClick={handleTab}
                        size="sm"
                        variant={
                          currentTab === "activity" ? "secondary" : "ghost"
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
                          currentTab === "transcript" ? "secondary" : "ghost"
                        }
                      >
                        <Mic2Icon className="mr-1 size-3" /> Transcript
                        <span className="ml-1 text-muted-foreground">
                          {item.transcript.length}
                        </span>
                      </Button>
                      {isTerminal ? (
                        <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                          <CheckIcon className="size-3" /> Saved
                        </span>
                      ) : null}
                    </div>

                    <div className="min-w-0 p-3">
                      {currentTab === "activity" ? (
                        item.activity.length ? (
                          <ol className="space-y-2">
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
            </div>
          )}
        </section>

        <p className="pb-2 text-[10px] leading-4 text-muted-foreground">
          Meetings and transcripts are private to your account. Kolu is an AI
          participant and does not impersonate a human attendee.
        </p>
      </div>
    </main>
  );
}
