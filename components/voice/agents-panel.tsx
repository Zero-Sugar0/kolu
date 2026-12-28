// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { GreetingVariables } from "@/components/agents/greeting-variables";
import {
  AGENT_PILL_ICONS,
  AgentMetaPill,
  SavedAgentCard,
  TemplateLibraryRow,
} from "@/components/agents/library-cards";
import { type AppChoice, AppPicker } from "@/components/apps/app-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AgentSampleButton } from "@/components/voice/agent-sample-button";
import { AgentTalkPanel } from "@/components/voice/agent-talk-panel";
import { GreetingPlayButton } from "@/components/voice/greeting-play-button";
import { TestCallButton } from "@/components/voice/test-call-button";
import { useVoiceRefresh } from "@/components/voice/use-voice-refresh";
import { VoicePicker } from "@/components/voice/voice-picker";
import { fetcher } from "@/lib/utils";
import type { BusinessFacts } from "@/lib/voice/business";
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

type AgentRow = {
  apps: AppChoice[];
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

      {data && agents.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-border border-dashed p-6">
          <p className="font-medium">No agents yet</p>
          <p className="text-muted-foreground text-sm">
            Create one, then assign a number to it on the Numbers tab.
          </p>
        </div>
      ) : null}

      <ul className="grid gap-2.5 md:grid-cols-2">
        {agents.map((agent) => {
          const voice = VOICE_OPTIONS.find(
            (option) => option.id === agent.voice
          );
          const brain = THINK_OPTIONS.find(
            (option) => option.model === agent.thinkModel
          );
          const appCount = agent.apps.length;
          return (
            <li className="flex items-stretch gap-2" key={agent.id}>
              <div className="min-w-0 flex-1">
                <SavedAgentCard
                  description={agent.mayDo || "No instructions yet."}
                  meta={`${brain?.label ?? agent.thinkModel} · ${voice?.label ?? "Default"}`}
                  name={agent.name}
                  onOpen={() => setEditing(agent.id)}
                  pills={
                    <>
                      <AgentMetaPill icon={AGENT_PILL_ICONS.apps} tone="sky">
                        {appCount === 0
                          ? "No apps"
                          : `${appCount} app${appCount === 1 ? "" : "s"}`}
                      </AgentMetaPill>
                      {agent.greeting ? (
                        <AgentMetaPill
                          icon={AGENT_PILL_ICONS.greeting}
                          tone="violet"
                        >
                          Has a greeting
                        </AgentMetaPill>
                      ) : null}
                      {agent.transferNumber ? (
                        <AgentMetaPill
                          icon={AGENT_PILL_ICONS.transfer}
                          tone="amber"
                        >
                          Can transfer
                        </AgentMetaPill>
                      ) : null}
                    </>
                  }
                />
              </div>
              <AgentSampleButton agentId={agent.id} agentName={agent.name} />
            </li>
          );
        })}
      </ul>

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
        <ul className="grid gap-2">
          {AGENT_TEMPLATES.map((template) => (
            <li key={template.id}>
              <TemplateLibraryRow
                accent={template.accent}
                icon={template.icon}
                name={template.name}
                onUse={() => {
                  setTemplateId(template.id);
                  setEditing("new");
                }}
                summary={template.summary}
              />
            </li>
          ))}
        </ul>
      </section>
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
  const [talking, setTalking] = useState(false);
  const [draft, setDraft] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);
  const { data: business } = useSWR<BusinessFacts>(
    "/api/voice/business",
    fetcher
  );
  const businessName = business?.name.trim() ?? "";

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
    <form
      className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 sm:p-5"
      onSubmit={save}
    >
      <div className="flex items-center justify-between gap-3 border-border border-b pb-3">
        <h2 className="font-medium">{agentId ? "Edit agent" : "New agent"}</h2>
        <div className="flex items-center gap-2">
          {agentId ? (
            <Button
              className="min-h-11"
              onClick={() => setTalking(true)}
              type="button"
              variant="outline"
            >
              Talk to agent
            </Button>
          ) : null}
          <Button
            className="min-h-11"
            onClick={onClose}
            type="button"
            variant="ghost"
          >
            Back
          </Button>
        </div>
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

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="agent-voice">Voice</Label>
        <VoicePicker
          id="agent-voice"
          onChange={(voice) => set("voice", voice)}
          value={draft.voice}
        />
        <p className="text-muted-foreground text-xs">
          {VOICE_OPTIONS.find((voice) => voice.id === draft.voice)?.description}
        </p>
      </div>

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
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="agent-greeting">Greeting</Label>
          <GreetingPlayButton greeting={draft.greeting} voice={draft.voice} />
        </div>
        <Textarea
          id="agent-greeting"
          maxLength={500}
          onChange={(event) => set("greeting", event.target.value)}
          placeholder="Hello, thanks for calling. How can I help you today?"
          rows={2}
          value={draft.greeting}
        />
        <GreetingVariables
          businessName={businessName}
          greeting={draft.greeting}
          onInsert={(token) =>
            set(
              "greeting",
              draft.greeting.trim()
                ? `${draft.greeting.trimEnd()} ${token}`
                : token
            )
          }
        />
      </div>

      <p className="text-muted-foreground text-xs">
        The business name, hours, address and policies come from Settings, then
        Business. Every agent uses them.
      </p>

      <div className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-2">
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

      <div className="flex flex-col gap-1.5">
        <p className="text-muted-foreground text-xs">
          Only these apps are given to the agent on calls. Its built-in tools,
          such as tasks and business facts, stay available.
        </p>
        <AppPicker
          onChange={(apps) => set("apps", apps)}
          selected={draft.apps}
        />
      </div>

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
      {agentId ? (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-muted-foreground text-xs">
            Test this agent on a real phone call, with its own apps and tools.
          </p>
          <TestCallButton defaultAgentId={agentId} />
        </div>
      ) : null}
      {agentId ? (
        <AgentTalkPanel
          agentId={agentId}
          agentName={draft.name || "this agent"}
          onClose={() => setTalking(false)}
          open={talking}
        />
      ) : null}
    </form>
  );
}
