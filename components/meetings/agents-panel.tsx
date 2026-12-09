// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { BotIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { type AppChoice, AppPicker } from "@/components/apps/app-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MEETING_AGENT_TEMPLATES,
  type MeetingAgentTemplate,
} from "@/lib/meetings/agent-input";
import { MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";
import { cn, fetcher } from "@/lib/utils";

export type MeetingAgentRow = {
  aiModel: string;
  apps: AppChoice[];
  createdAt: string;
  greeting: string;
  id: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  role: string;
  voiceModel: string;
};

type Draft = {
  aiModel: string;
  apps: AppChoice[];
  greeting: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  role: string;
  voiceModel: string;
};

const EMPTY_DRAFT: Draft = {
  aiModel: MEETING_MODELS[0].id,
  apps: [],
  greeting: "",
  mayDo: "",
  mayNotDo: "",
  name: "",
  role: "",
  voiceModel: MEETING_VOICES[0].id,
};

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

const modelLabel = (id: string) =>
  MEETING_MODELS.find((model) => model.id === id)?.label ?? id;
const voiceLabel = (id: string) =>
  MEETING_VOICES.find((voice) => voice.id === id)?.label ?? id;

function draftFrom(agent: MeetingAgentRow): Draft {
  return {
    aiModel: agent.aiModel,
    apps: agent.apps ?? [],
    greeting: agent.greeting,
    mayDo: agent.mayDo,
    mayNotDo: agent.mayNotDo,
    name: agent.name,
    role: agent.role,
    voiceModel: agent.voiceModel,
  };
}

function templateDraft(template: MeetingAgentTemplate): Draft {
  return {
    ...EMPTY_DRAFT,
    greeting: template.greeting,
    mayDo: template.mayDo,
    mayNotDo: template.mayNotDo,
    name: template.name,
    role: template.role,
  };
}

// The agents a meeting can use. Each has its own brain, voice, role, rules and
// apps. The Meetings tab picks one when Yed joins.
export function MeetingAgentsPanel({ base }: { base: string }) {
  const key = `${base}/api/meetings/agents`;
  const { data, isLoading } = useSWR<{ agents: MeetingAgentRow[] }>(
    key,
    fetcher
  );
  const agents = data?.agents ?? [];
  // "new" opens a blank form. An id opens that agent. Null shows the list.
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  if (editing) {
    const current =
      editing === "new" ? undefined : agents.find((a) => a.id === editing);
    return (
      <AgentEditor
        agentId={current?.id ?? null}
        base={base}
        initial={draft}
        onClose={() => setEditing(null)}
        onDone={() => setEditing(null)}
      />
    );
  }

  function openNew(template?: MeetingAgentTemplate) {
    setDraft(template ? templateDraft(template) : EMPTY_DRAFT);
    setEditing("new");
  }

  function openAgent(agent: MeetingAgentRow) {
    setDraft(draftFrom(agent));
    setEditing(agent.id);
  }

  return (
    <section aria-label="Meeting agents" className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-sm">Your agents</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Each agent has its own role, brain, voice, rules and apps. Pick one
            when Yed joins a meeting.
          </p>
        </div>
        <Button
          className="h-9 shrink-0 px-3 text-xs"
          onClick={() => openNew()}
          type="button"
        >
          <PlusIcon className="mr-1.5 size-3.5" /> New agent
        </Button>
      </div>

      {!isLoading && agents.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border/70 p-5">
          <p className="font-medium text-sm">No agents yet</p>
          <p className="text-muted-foreground text-xs">
            Start from a template below, or create your own. You need one agent
            before Yed can join a meeting.
          </p>
        </div>
      ) : null}

      {agents.length > 0 ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {agents.map((agent) => (
            <li key={agent.id}>
              <button
                className="flex w-full flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 text-left shadow-[var(--shadow-card)] transition-colors hover:bg-accent/50"
                onClick={() => openAgent(agent)}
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
                      Brain: {modelLabel(agent.aiModel)} · Voice:{" "}
                      {voiceLabel(agent.voiceModel)}
                    </span>
                  </span>
                </span>
                <span className="line-clamp-2 text-muted-foreground text-xs leading-5">
                  {agent.role || agent.mayDo || "No role yet."}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {agent.apps.length === 0
                    ? "No apps"
                    : `${agent.apps.length} app${agent.apps.length === 1 ? "" : "s"}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <section
        aria-label="Start from a template"
        className="flex flex-col gap-3"
      >
        <div>
          <h2 className="font-semibold text-sm">Start from a template</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            A starting point for a kind of meeting. Adjust the rules and apps
            before you save.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MEETING_AGENT_TEMPLATES.map((template) => (
            <li key={template.id}>
              <button
                className={cn(
                  "flex h-full min-h-11 w-full flex-col gap-2 rounded-xl border border-border/70 p-4 text-left transition-colors hover:bg-accent/50"
                )}
                onClick={() => openNew(template)}
                type="button"
              >
                <span className="font-medium text-sm">{template.name}</span>
                <span className="text-muted-foreground text-xs leading-5">
                  {template.summary}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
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
    <form className="flex flex-col gap-6" onSubmit={save}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-sm">
          {agentId ? "Edit agent" : "New agent"}
        </h2>
        <Button
          className="h-9 px-3 text-xs"
          onClick={onClose}
          type="button"
          variant="ghost"
        >
          Back
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="meeting-agent-name">Name</Label>
          <Input
            id="meeting-agent-name"
            maxLength={120}
            onChange={(event) => set("name", event.target.value)}
            placeholder="e.g. Support agent, Ama"
            required
            value={draft.name}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="meeting-agent-brain">Brain</Label>
          <select
            className={selectClass}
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
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="meeting-agent-role">What this agent is for</Label>
        <Textarea
          id="meeting-agent-role"
          maxLength={500}
          onChange={(event) => set("role", event.target.value)}
          placeholder="Helps customers work through support issues in meetings."
          rows={2}
          value={draft.role}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="meeting-agent-voice">Voice</Label>
        <select
          className={selectClass}
          id="meeting-agent-voice"
          onChange={(event) => set("voiceModel", event.target.value)}
          value={draft.voiceModel}
        >
          {MEETING_VOICES.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.label} — {voice.detail}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="meeting-agent-greeting">Greeting (optional)</Label>
        <Textarea
          id="meeting-agent-greeting"
          maxLength={500}
          onChange={(event) => set("greeting", event.target.value)}
          placeholder="Leave blank to use the standard introduction."
          rows={2}
          value={draft.greeting}
        />
        <p className="text-muted-foreground text-xs">
          Spoken when the agent joins the meeting.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="meeting-agent-may">The agent may</Label>
          <Textarea
            id="meeting-agent-may"
            maxLength={2000}
            onChange={(event) => set("mayDo", event.target.value)}
            placeholder="Create follow-up tasks, look up accounts, post links in the chat…"
            rows={4}
            value={draft.mayDo}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="meeting-agent-may-not">The agent must not</Label>
          <Textarea
            id="meeting-agent-may-not"
            maxLength={2000}
            onChange={(event) => set("mayNotDo", event.target.value)}
            placeholder="Promise refunds, send messages outside the meeting…"
            rows={4}
            value={draft.mayNotDo}
          />
        </div>
      </div>

      <AppPicker onChange={(apps) => set("apps", apps)} selected={draft.apps} />

      <div className="sticky bottom-0 -mx-4 flex gap-2 border-border/60 border-t bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button
          className="h-9 flex-1 px-3 text-xs md:flex-none"
          disabled={saving || deleting}
          type="submit"
        >
          {saving ? "Saving…" : "Save agent"}
        </Button>
        <Button
          className="h-9 px-3 text-xs"
          onClick={onClose}
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
        {agentId ? (
          <Button
            className="ml-auto h-9 px-3 text-xs text-destructive hover:text-destructive"
            disabled={saving || deleting}
            onClick={remove}
            type="button"
            variant="ghost"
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
