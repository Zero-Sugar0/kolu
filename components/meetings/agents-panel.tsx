// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import {
  BotIcon,
  CheckIcon,
  ChevronLeftIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { type AppChoice, AppPicker } from "@/components/apps/app-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoicePicker } from "@/components/voice/voice-picker";
import {
  MEETING_AGENT_TEMPLATES,
  type MeetingAgentTemplate,
  meetingAgentTemplate,
} from "@/lib/meetings/agent-input";
import { MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";
import { cn, fetcher } from "@/lib/utils";
import { VOICE_OPTIONS } from "@/lib/voice/options";

export type MeetingAgentRow = {
  aiModel: string;
  apps: AppChoice[];
  audience: string;
  background: string;
  createdAt: string;
  escalation: string;
  greeting: string;
  id: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  role: string;
  tone: string;
  voiceModel: string;
};

type Draft = {
  aiModel: string;
  apps: AppChoice[];
  audience: string;
  background: string;
  escalation: string;
  greeting: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  role: string;
  tone: string;
  voiceModel: string;
};

const EMPTY_DRAFT: Draft = {
  aiModel: MEETING_MODELS[0].id,
  apps: [],
  audience: "",
  background: "",
  escalation: "",
  greeting: "",
  mayDo: "",
  mayNotDo: "",
  name: "",
  role: "",
  tone: "",
  voiceModel: MEETING_VOICES[0].id,
};

// Fixed-height text areas: they never grow as someone types, so the page does
// not move under them. They can still be resized by hand. Text is 16px on phones
// because iOS Safari zooms the whole page when a field under 16px is focused.
const AREA = "field-sizing-fixed resize-y text-base leading-6 md:text-sm";
// Phones get 44px touch targets, like the voice agent editor. Desktop is denser.
const SELECT =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10 md:text-sm";
const TOUCH_BUTTON = "min-h-11 md:h-9 md:min-h-0 md:text-xs";

// The voices a meeting agent can use: the full voice list, narrowed to the ones
// the meeting bot accepts. Every meeting voice is in the full list.
const MEETING_VOICE_OPTIONS = VOICE_OPTIONS.filter((voice) =>
  MEETING_VOICES.some((meetingVoice) => meetingVoice.id === voice.id)
);

export const GENERAL_AGENT_ID = "general";

export const modelLabel = (id: string) =>
  MEETING_MODELS.find((model) => model.id === id)?.label ?? id;
export const voiceLabel = (id: string) =>
  MEETING_VOICES.find((voice) => voice.id === id)?.label ?? id;

function draftFrom(agent: MeetingAgentRow): Draft {
  return {
    aiModel: agent.aiModel,
    apps: agent.apps ?? [],
    audience: agent.audience ?? "",
    background: agent.background ?? "",
    escalation: agent.escalation ?? "",
    greeting: agent.greeting,
    mayDo: agent.mayDo,
    mayNotDo: agent.mayNotDo,
    name: agent.name,
    role: agent.role,
    tone: agent.tone ?? "",
    voiceModel: agent.voiceModel,
  };
}

// The rules and wording of a template, without the name or apps, so applying
// one to an agent keeps what is already chosen for it.
function applyTemplate(draft: Draft, template: MeetingAgentTemplate): Draft {
  return {
    ...draft,
    audience: template.audience,
    background: template.background,
    escalation: template.escalation,
    greeting: template.greeting,
    mayDo: template.mayDo,
    mayNotDo: template.mayNotDo,
    role: template.role,
    tone: template.tone,
  };
}

export function MeetingAgentsPanel({ base }: { base: string }) {
  const key = `${base}/api/meetings/agents`;
  const { data, isLoading } = useSWR<{ agents: MeetingAgentRow[] }>(
    key,
    fetcher
  );
  const agents = data?.agents ?? [];
  // "new" opens a blank form, an id opens that agent, null shows the list.
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  // Switching between the list and the editor starts the new view at its top.
  // Without this, the page keeps the old scroll position, so the editor opens
  // partway down and seems to jump.
  const topRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef<string | null>(null);
  useEffect(() => {
    if (shownRef.current === editing) {
      return;
    }
    shownRef.current = editing;
    topRef.current?.scrollIntoView({ block: "start" });
  }, [editing]);

  if (editing) {
    return (
      <div ref={topRef}>
        <AgentEditor
          agentId={editing === "new" ? null : editing}
          base={base}
          initial={draft}
          onClose={() => setEditing(null)}
          onDone={() => setEditing(null)}
        />
      </div>
    );
  }

  return (
    <section
      aria-label="Meeting agents"
      className="flex flex-col gap-6"
      ref={topRef}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-sm">Agents</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Each agent has its own role, voice, rules and apps. Pick one when
            Yed joins a meeting.
          </p>
        </div>
        <Button
          className={cn("shrink-0 px-3", TOUCH_BUTTON)}
          onClick={() => {
            setDraft(EMPTY_DRAFT);
            setEditing("new");
          }}
          type="button"
        >
          <PlusIcon className="mr-1.5 size-3.5" /> New agent
        </Button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <GeneralCard />
        {isLoading && !data
          ? [0, 1].map((index) => (
              <div
                className="h-36 animate-pulse rounded-xl border border-border/60 bg-card/50"
                key={index}
              />
            ))
          : agents.map((agent) => (
              <AgentCard
                agent={agent}
                key={agent.id}
                onOpen={() => {
                  setDraft(draftFrom(agent));
                  setEditing(agent.id);
                }}
              />
            ))}
      </div>

      {!isLoading && data && agents.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-3 text-xs text-muted-foreground">
          You have no custom agents yet. The General assistant can join any
          meeting, and a custom agent lets you limit its apps and rules.
        </p>
      ) : null}

      <section
        aria-label="Start from a template"
        className="flex flex-col gap-3"
      >
        <div>
          <h2 className="font-semibold text-sm">Start from a template</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            A starting point for a kind of meeting. You can change everything
            before you save.
          </p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {MEETING_AGENT_TEMPLATES.map((template) => (
            <button
              className="flex h-full min-h-24 flex-col gap-1.5 rounded-xl border border-border/70 bg-card p-3.5 text-left transition-colors hover:bg-accent/50"
              key={template.id}
              onClick={() => {
                setDraft(
                  applyTemplate(
                    { ...EMPTY_DRAFT, name: template.name },
                    template
                  )
                );
                setEditing("new");
              }}
              type="button"
            >
              <span className="font-medium text-sm">{template.name}</span>
              <span className="text-muted-foreground text-xs leading-5">
                {template.summary}
              </span>
              <span className="mt-auto pt-1 text-[11px] text-primary">
                Use this template
              </span>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}

function GeneralCard() {
  return (
    <div className="flex h-full min-h-36 flex-col gap-2.5 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <BotIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium text-sm">General assistant</p>
          <p className="truncate text-[11px] text-muted-foreground">
            Built in · any meeting · all your connected apps
          </p>
        </div>
      </div>
      <p className="text-muted-foreground text-xs leading-5">
        A general teammate for any meeting. It has no extra rules, and it can
        use every app you have connected. Use a custom agent when a meeting
        needs narrower limits.
      </p>
    </div>
  );
}

function AgentCard({
  agent,
  onOpen,
}: {
  agent: MeetingAgentRow;
  onOpen: () => void;
}) {
  const appCount = agent.apps.length;
  return (
    <button
      className="flex h-full min-h-36 flex-col gap-2.5 rounded-xl border border-border/70 bg-card p-3.5 text-left shadow-[var(--shadow-card)] transition-colors hover:bg-accent/50"
      onClick={onOpen}
      type="button"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
          <BotIcon className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium text-sm">
            {agent.name}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {modelLabel(agent.aiModel)} · {voiceLabel(agent.voiceModel)}
          </span>
        </span>
      </span>
      <span className="line-clamp-2 text-muted-foreground text-xs leading-5">
        {agent.role || agent.mayDo || "No role yet."}
      </span>
      <span className="mt-auto flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
        <span className="rounded-md bg-muted px-1.5 py-0.5">
          {appCount === 0
            ? "No apps"
            : `${appCount} app${appCount === 1 ? "" : "s"}`}
        </span>
        {agent.tone ? (
          <span className="rounded-md bg-muted px-1.5 py-0.5">Has a tone</span>
        ) : null}
        {agent.escalation ? (
          <span className="rounded-md bg-muted px-1.5 py-0.5">Asks first</span>
        ) : null}
      </span>
    </button>
  );
}

function Field({
  children,
  hint,
  htmlFor,
  label,
}: {
  children: React.ReactNode;
  hint?: string;
  htmlFor: string;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  );
}

function FormGroup({
  children,
  description,
  title,
}: {
  children: React.ReactNode;
  description: string;
  title: string;
}) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card/40 p-3.5">
      <legend className="px-1 font-medium text-sm">{title}</legend>
      <p className="-mt-2 text-xs text-muted-foreground">{description}</p>
      {children}
    </fieldset>
  );
}

function AgentEditor({
  agentId,
  base,
  initial,
  onClose,
  onDone,
}: {
  agentId: string | null;
  base: string;
  initial: Draft;
  onClose: () => void;
  onDone: () => void;
}) {
  const { mutate } = useSWRConfig();
  const [draft, setDraft] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Deleting takes two clicks, so an agent is not removed by accident.
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function chooseTemplate(id: string) {
    const template = meetingAgentTemplate(id);
    if (template) {
      setDraft((prev) => applyTemplate(prev, template));
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(
        agentId
          ? `${base}/api/meetings/agents/${agentId}`
          : `${base}/api/meetings/agents`,
        {
          body: JSON.stringify(draft),
          headers: { "Content-Type": "application/json" },
          method: agentId ? "PATCH" : "POST",
        }
      );
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(body.error ?? "The agent could not be saved.");
      }
      toast.success("Agent saved.");
      await mutate(`${base}/api/meetings/agents`);
      onDone();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The agent could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!agentId) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setDeleting(true);
    try {
      const response = await fetch(`${base}/api/meetings/agents/${agentId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? "The agent could not be deleted.");
      }
      toast.success("Agent deleted.");
      await mutate(`${base}/api/meetings/agents`);
      onDone();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The agent could not be deleted."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form className="flex flex-col gap-4 pb-24 md:pb-5" onSubmit={save}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            aria-label="Back to agents"
            className="size-11 shrink-0 p-0 md:size-9"
            onClick={onClose}
            type="button"
            variant="ghost"
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          <h2 className="truncate font-semibold text-base md:text-sm">
            {agentId ? draft.name || "Edit agent" : "New agent"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="meeting-agent-template">Use a template</Label>
          <select
            className="h-11 rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:text-xs"
            defaultValue=""
            id="meeting-agent-template"
            onChange={(event) => {
              chooseTemplate(event.target.value);
              event.target.value = "";
            }}
          >
            <option value="">Choose…</option>
            {MEETING_AGENT_TEMPLATES.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <FormGroup
        description="Who this agent is, and what it is called in the meeting."
        title="Identity"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field htmlFor="meeting-agent-name" label="Name">
            <Input
              id="meeting-agent-name"
              maxLength={120}
              onChange={(event) => set("name", event.target.value)}
              placeholder="e.g. Support agent"
              required
              value={draft.name}
            />
          </Field>
          <Field htmlFor="meeting-agent-brain" label="Brain">
            <select
              className={SELECT}
              id="meeting-agent-brain"
              onChange={(event) => set("aiModel", event.target.value)}
              value={draft.aiModel}
            >
              {MEETING_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          hint="One or two sentences. Shown on the agent card."
          htmlFor="meeting-agent-role"
          label="What this agent is for"
        >
          <Textarea
            className={AREA}
            id="meeting-agent-role"
            maxLength={500}
            onChange={(event) => set("role", event.target.value)}
            placeholder="Helps customers work through support issues in meetings."
            rows={3}
            value={draft.role}
          />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            hint={
              MEETING_VOICES.find((voice) => voice.id === draft.voiceModel)
                ?.detail
            }
            htmlFor="meeting-agent-voice"
            label="Voice"
          >
            <VoicePicker
              id="meeting-agent-voice"
              onChange={(voice) => set("voiceModel", voice)}
              value={draft.voiceModel}
              voices={MEETING_VOICE_OPTIONS}
            />
          </Field>
          <Field
            hint="For example: warm and brief, formal, plain words."
            htmlFor="meeting-agent-tone"
            label="How it sounds"
          >
            <Input
              id="meeting-agent-tone"
              maxLength={500}
              onChange={(event) => set("tone", event.target.value)}
              placeholder="Warm, brief, plain words"
              value={draft.tone}
            />
          </Field>
        </div>
      </FormGroup>

      <FormGroup
        description="Who it talks to, and how it opens."
        title="Conversation"
      >
        <Field
          hint="Customers, new hires, the sales team, anyone in the meeting."
          htmlFor="meeting-agent-audience"
          label="Who it talks to"
        >
          <Textarea
            className={AREA}
            id="meeting-agent-audience"
            maxLength={1000}
            onChange={(event) => set("audience", event.target.value)}
            rows={3}
            value={draft.audience}
          />
        </Field>
        <Field
          hint="Spoken when the agent joins. Leave blank for the standard introduction."
          htmlFor="meeting-agent-greeting"
          label="Greeting (optional)"
        >
          <Textarea
            className={AREA}
            id="meeting-agent-greeting"
            maxLength={500}
            onChange={(event) => set("greeting", event.target.value)}
            rows={2}
            value={draft.greeting}
          />
        </Field>
      </FormGroup>

      <FormGroup description="The limits the agent works within." title="Rules">
        <div className="grid gap-4 md:grid-cols-2">
          <Field htmlFor="meeting-agent-may" label="The agent may">
            <Textarea
              className={AREA}
              id="meeting-agent-may"
              maxLength={2000}
              onChange={(event) => set("mayDo", event.target.value)}
              placeholder="Create follow-up tasks, look up accounts, post links in the chat…"
              rows={5}
              value={draft.mayDo}
            />
          </Field>
          <Field htmlFor="meeting-agent-may-not" label="The agent must not">
            <Textarea
              className={AREA}
              id="meeting-agent-may-not"
              maxLength={2000}
              onChange={(event) => set("mayNotDo", event.target.value)}
              placeholder="Promise refunds, send messages outside the meeting…"
              rows={5}
              value={draft.mayNotDo}
            />
          </Field>
        </div>
        <Field
          hint="Situations where it must pause and ask the owner first."
          htmlFor="meeting-agent-escalation"
          label="Stop and ask the owner when"
        >
          <Textarea
            className={AREA}
            id="meeting-agent-escalation"
            maxLength={1000}
            onChange={(event) => set("escalation", event.target.value)}
            placeholder="Any refund, any change to access, any unclear deadline…"
            rows={3}
            value={draft.escalation}
          />
        </Field>
      </FormGroup>

      <FormGroup
        description="Facts the agent should know before it joins. It uses them in the meeting."
        title="Background"
      >
        <Field
          hint="Products, prices, policies, who does what. Keep it to what the agent needs."
          htmlFor="meeting-agent-background"
          label="What it should know"
        >
          <Textarea
            className={AREA}
            id="meeting-agent-background"
            maxLength={6000}
            onChange={(event) => set("background", event.target.value)}
            rows={8}
            value={draft.background}
          />
        </Field>
      </FormGroup>

      <FormGroup
        description="Only these apps are given to the agent in a meeting. Its built-in tools, such as tasks and business facts, stay available."
        title="Apps"
      >
        <AppPicker
          onChange={(apps) => set("apps", apps)}
          selected={draft.apps}
        />
      </FormGroup>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-border/60 border-t bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button
          className={cn("px-4", TOUCH_BUTTON)}
          disabled={saving || deleting}
          type="submit"
        >
          <CheckIcon className="mr-1.5 size-3.5" />
          {saving ? "Saving…" : "Save agent"}
        </Button>
        <Button
          className={cn("px-3", TOUCH_BUTTON)}
          onClick={onClose}
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
        {agentId ? (
          <Button
            className={cn(
              "ml-auto px-3",
              TOUCH_BUTTON,
              confirmingDelete
                ? "bg-destructive text-white hover:bg-destructive/90"
                : "text-destructive hover:text-destructive"
            )}
            disabled={saving || deleting}
            onClick={remove}
            type="button"
            variant={confirmingDelete ? "default" : "ghost"}
          >
            <Trash2Icon className="mr-1.5 size-3.5" />
            {deleting
              ? "Deleting…"
              : confirmingDelete
                ? "Confirm delete"
                : "Delete"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
