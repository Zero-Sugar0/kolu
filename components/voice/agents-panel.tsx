// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useVoiceRefresh } from "@/components/voice/use-voice-refresh";
import { AgentGlyph } from "@/components/voice/voice-icons";
import { cn, fetcher } from "@/lib/utils";
import {
  DEFAULT_THINK,
  DEFAULT_VOICE,
  THINK_OPTIONS,
  thinkKey,
  VOICE_OPTIONS,
} from "@/lib/voice/options";
import {
  AGENT_TEMPLATES,
  templateById,
  templateDraft,
} from "@/lib/voice/templates";

type AppChoice = { name: string; slug: string };

type AgentRow = {
  apps: AppChoice[];
  businessDescription: string;
  businessName: string;
  greeting: string;
  id: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  thinkModel: string;
  thinkProvider: string;
  transferNumber: string | null;
  voice: string;
};

type Draft = {
  apps: AppChoice[];
  businessDescription: string;
  businessName: string;
  greeting: string;
  mayDo: string;
  mayNotDo: string;
  name: string;
  think: string;
  transferNumber: string;
  voice: string;
};

const EMPTY_DRAFT: Draft = {
  apps: [],
  businessDescription: "",
  businessName: "",
  greeting: "",
  mayDo: "",
  mayNotDo: "",
  name: "",
  think: thinkKey(DEFAULT_THINK),
  transferNumber: "",
  voice: DEFAULT_VOICE,
};

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

// Which values the editor opens with: the saved agent, a template, or a blank form.
function startingDraft(
  current: AgentRow | undefined,
  templateId: string | null
): Draft {
  if (current) {
    return draftFrom(current);
  }
  const template = templateId ? templateById(templateId) : undefined;
  return template ? templateDraft(template) : EMPTY_DRAFT;
}

function draftFrom(agent: AgentRow): Draft {
  return {
    apps: agent.apps ?? [],
    businessDescription: agent.businessDescription,
    businessName: agent.businessName ?? "",
    greeting: agent.greeting,
    mayDo: agent.mayDo,
    mayNotDo: agent.mayNotDo,
    name: agent.name,
    think: thinkKey({ model: agent.thinkModel, provider: agent.thinkProvider }),
    transferNumber: agent.transferNumber ?? "",
    voice: agent.voice,
  };
}

export function AgentsPanel() {
  const refresh = useVoiceRefresh();
  const { data } = useSWR<{ agents: AgentRow[] }>("/api/voice/agents", fetcher);
  // "new" opens an empty form. An id opens that agent. null shows the list.
  const [editing, setEditing] = useState<string | null>(null);
  // The template a new agent starts from. Null means a blank form.
  const [templateId, setTemplateId] = useState<string | null>(null);
  const agents = data?.agents ?? [];
  const current =
    editing && editing !== "new"
      ? agents.find((agent) => agent.id === editing)
      : undefined;

  if (editing) {
    return (
      <AgentEditor
        agentId={editing === "new" ? null : editing}
        initial={startingDraft(current, templateId)}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
      />
    );
  }

  return (
    <section aria-label="Agents" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-medium">Your agents</h2>
          <p className="text-muted-foreground text-sm">
            Each agent has its own voice, brain and rules.
          </p>
        </div>
        <Button
          className="min-h-11 shrink-0"
          onClick={() => {
            setTemplateId(null);
            setEditing("new");
          }}
          type="button"
        >
          New agent
        </Button>
      </div>

      <section
        aria-label="Start from a template"
        className="flex flex-col gap-3"
      >
        <div>
          <h2 className="font-medium">Start from a template</h2>
          <p className="text-muted-foreground text-sm">
            Pick the kind of business. Add your details and a transfer number,
            then save.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AGENT_TEMPLATES.map((template) => (
            <li key={template.id}>
              <button
                className="flex h-full min-h-11 w-full flex-col gap-2 rounded-2xl border border-border/70 p-4 text-left transition-colors hover:bg-accent/50"
                onClick={() => {
                  setTemplateId(template.id);
                  setEditing("new");
                }}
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

      {data && agents.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-border/70 border-dashed p-6">
          <p className="font-medium">No agents yet</p>
          <p className="text-muted-foreground text-sm">
            Create one, then assign a number to it on the Numbers tab.
          </p>
        </div>
      ) : null}

      <ul className="grid gap-3 md:grid-cols-2">
        {agents.map((agent) => {
          const voice = VOICE_OPTIONS.find(
            (option) => option.id === agent.voice
          );
          const brain = THINK_OPTIONS.find(
            (option) => option.model === agent.thinkModel
          );
          return (
            <li key={agent.id}>
              <button
                className="flex w-full flex-col gap-3 rounded-2xl border border-border/70 p-4 text-left transition-colors hover:bg-accent/50"
                onClick={() => setEditing(agent.id)}
                type="button"
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                    <AgentGlyph className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {agent.name}
                    </span>
                    <span className="block truncate text-muted-foreground text-xs">
                      Voice: {voice?.label ?? "Default"} · Brain:{" "}
                      {brain?.label ?? agent.thinkModel}
                    </span>
                  </span>
                </span>
                <span className="line-clamp-2 text-muted-foreground text-sm">
                  {agent.businessDescription || "No business description yet."}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AgentEditor({
  agentId,
  initial,
  onClose,
  onSaved,
}: {
  agentId: string | null;
  initial: Draft;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(
        agentId ? `/api/voice/agents/${agentId}` : "/api/voice/agents",
        {
          body: JSON.stringify(draft),
          headers: { "Content-Type": "application/json" },
          method: agentId ? "PATCH" : "POST",
        }
      );
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(json.error ?? "The agent could not be saved.");
      }
      toast.success("Agent saved.");
      onSaved();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The agent could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={save}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{agentId ? "Edit agent" : "New agent"}</h2>
        <Button
          className="min-h-11"
          onClick={onClose}
          type="button"
          variant="ghost"
        >
          Back
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-name">Name</Label>
        <Input
          id="agent-name"
          maxLength={120}
          onChange={(event) => set("name", event.target.value)}
          placeholder="e.g. Ama, front desk"
          required
          value={draft.name}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium text-sm">Voice</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {VOICE_OPTIONS.map((voice) => {
            const selected = draft.voice === voice.id;
            return (
              <label
                className={cn(
                  "flex min-h-14 cursor-pointer flex-col justify-center gap-0.5 rounded-xl border p-3 transition-colors",
                  selected
                    ? "border-foreground bg-accent"
                    : "border-border/70 hover:bg-accent/50"
                )}
                key={voice.id}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm">{voice.label}</span>
                  <span className="text-muted-foreground text-xs">
                    {voice.tone}
                  </span>
                </span>
                <span className="text-muted-foreground text-xs">
                  {voice.description}
                </span>
                <input
                  checked={selected}
                  className="sr-only"
                  name="voice"
                  onChange={() => set("voice", voice.id)}
                  type="radio"
                  value={voice.id}
                />
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-brain">Brain</Label>
        <select
          className={selectClass}
          id="agent-brain"
          onChange={(event) => set("think", event.target.value)}
          value={draft.think}
        >
          {THINK_OPTIONS.map((option) => (
            <option key={thinkKey(option)} value={thinkKey(option)}>
              {option.label}: {option.description}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-greeting">Greeting</Label>
        <Textarea
          id="agent-greeting"
          maxLength={500}
          onChange={(event) => set("greeting", event.target.value)}
          placeholder="Hello, thanks for calling. How can I help you today?"
          rows={2}
          value={draft.greeting}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-business-name">Business name</Label>
        <Input
          id="agent-business-name"
          maxLength={120}
          onChange={(event) => set("businessName", event.target.value)}
          placeholder="The name callers should hear, e.g. Pedal Works"
          required
          value={draft.businessName}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-business">About the business</Label>
        <Textarea
          id="agent-business"
          maxLength={2000}
          onChange={(event) => set("businessDescription", event.target.value)}
          placeholder="What you sell, where you are, opening hours, anything a caller may ask."
          rows={4}
          value={draft.businessDescription}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="agent-may">The agent may</Label>
          <Textarea
            id="agent-may"
            maxLength={2000}
            onChange={(event) => set("mayDo", event.target.value)}
            placeholder="Book call-backs, answer questions about opening hours…"
            rows={4}
            value={draft.mayDo}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="agent-may-not">The agent must not</Label>
          <Textarea
            id="agent-may-not"
            maxLength={2000}
            onChange={(event) => set("mayNotDo", event.target.value)}
            placeholder="Quote prices, promise delivery dates, give refunds…"
            rows={4}
            value={draft.mayNotDo}
          />
        </div>
      </div>

      <AppPicker onChange={(apps) => set("apps", apps)} selected={draft.apps} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-transfer">Transfer calls to (optional)</Label>
        <Input
          id="agent-transfer"
          inputMode="tel"
          onChange={(event) => set("transferNumber", event.target.value.trim())}
          placeholder="+233…"
          value={draft.transferNumber}
        />
        <p className="text-muted-foreground text-xs">
          When a caller asks for a person, the call goes to this number. Use the
          full number, starting with +.
        </p>
      </div>

      <div className="sticky bottom-0 -mx-4 flex gap-2 border-border/60 border-t bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button
          className="min-h-11 flex-1 md:flex-none"
          disabled={saving}
          type="submit"
        >
          {saving ? "Saving…" : "Save agent"}
        </Button>
        <Button
          className="min-h-11"
          onClick={onClose}
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

type ConnectedApp = {
  connected: boolean;
  logoUrl: string | null;
  name: string;
  slug: string;
};

// Pick which of the owner's connected apps this agent may use. Only connected
// apps are listed, so the agent is never given an app it cannot reach.
function AppPicker({
  onChange,
  selected,
}: {
  onChange: (apps: AppChoice[]) => void;
  selected: AppChoice[];
}) {
  const { data } = useSWR<{ items: ConnectedApp[] }>(
    "/api/apps?connected=1",
    fetcher
  );
  const apps = (data?.items ?? []).filter((app) => app.connected);
  const chosen = new Set(selected.map((app) => app.slug));

  function toggle(app: ConnectedApp) {
    if (chosen.has(app.slug)) {
      onChange(selected.filter((item) => item.slug !== app.slug));
      return;
    }
    onChange([...selected, { name: app.name, slug: app.slug }]);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label>Apps this agent can use</Label>
      {apps.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          Connect apps on the Apps page to let this agent use them.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {apps.map((app) => {
            const on = chosen.has(app.slug);
            return (
              <button
                aria-pressed={on}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full border py-0.5 pr-3 pl-1 text-xs transition-colors",
                  on
                    ? "border-primary/60 bg-primary/10 text-foreground"
                    : "border-border/70 text-muted-foreground hover:text-foreground"
                )}
                key={app.slug}
                onClick={() => toggle(app)}
                type="button"
              >
                <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/60">
                  {app.logoUrl ? (
                    <Image
                      alt=""
                      className="size-full object-contain p-1"
                      height={24}
                      src={app.logoUrl}
                      unoptimized
                      width={24}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="font-semibold text-[10px]"
                    >
                      {app.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </span>
                {app.name}
                {on ? (
                  <Check aria-hidden="true" className="size-3.5 text-primary" />
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
