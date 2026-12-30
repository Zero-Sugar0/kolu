"use client";

import {
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleIcon,
  LoaderCircleIcon,
} from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { iconForTool } from "@/components/ai-elements/tool";
import { useAppLogos } from "@/components/chat/app-logos";
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { composioCallsFromTool } from "@/lib/composio/tool-calls";

export type AnyToolPart = {
  type: string;
  toolName?: string;
  toolCallId: string;
  state: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
};

type StepStatus = "running" | "error" | "pending" | undefined;

type Step = {
  id: string;
  name: string;
  input: Record<string, unknown>;
  status: StepStatus;
  detail?: string;
  // Secondary line in monospace: a command, file path or other target.
  meta?: string;
  body?: { label: string; text: string };
  // The app behind a Composio action, whose logo is the row's icon.
  logoSlug?: string;
};

// Tool name from either a static part ("tool-sandboxRun") or a dynamic one.
export function getToolName(part: AnyToolPart) {
  if (part.type === "dynamic-tool") {
    return part.toolName ?? "tool";
  }
  return part.type.replace(/^tool-/, "");
}

// Tools rendered as a grouped activity trace. Tools with their own card
// (weather, documents, suggestions) are excluded and keep their layout.
const CUSTOM_TOOLS = new Set([
  "delegate",
  "getWeather",
  "createDocument",
  "updateDocument",
  "requestSuggestions",
  "renderChart",
  "renderDiagram",
  "showPage",
  "showDashboard",
]);

export function isActivityPart(part: { type: string }) {
  if (part.type === "dynamic-tool") {
    return true;
  }
  return part.type.startsWith("tool-") && !CUSTOM_TOOLS.has(part.type.slice(5));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function str(value: unknown, fallback = "") {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

const MAX_VISIBLE_OUTPUT_CHARS = 6000;
const SENSITIVE_KEY = /token|secret|password|authorization|cookie|api[_-]?key/i;
const BINARY_KEY = /^(screenshot|image|audio|bytes)$/i;

function sanitizeOutput(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return "[nested output omitted]";
  }
  if (typeof value === "string") {
    return value
      .replace(/(Bearer\s+)[^\s]+/gi, "$1[redacted]")
      .slice(0, MAX_VISIBLE_OUTPUT_CHARS);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 40).map((item) => sanitizeOutput(item, depth + 1));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key)
          ? "[redacted]"
          : BINARY_KEY.test(key)
            ? "[binary data omitted]"
            : sanitizeOutput(item, depth + 1),
      ])
    );
  }
  return value;
}

function formatOutput(value: unknown) {
  const safeValue = sanitizeOutput(value);
  const text =
    typeof safeValue === "string"
      ? safeValue
      : (JSON.stringify(safeValue, null, 2) ?? String(safeValue));
  return text.length > MAX_VISIBLE_OUTPUT_CHARS
    ? `${text.slice(0, MAX_VISIBLE_OUTPUT_CHARS)}\n… output truncated`
    : text;
}

// 90 -> "1m 30s", 300 -> "5m", 45 -> "45s"
export function formatDelay(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) {
    return `${rest}s`;
  }
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
}

type Copy = { running: string; done: string; meta?: string };

function copyFor(name: string, input: Record<string, unknown>): Copy {
  switch (name) {
    case "sandboxCreate":
      return { done: "Created a sandbox", running: "Creating a sandbox" };
    case "sandboxRun":
      return {
        done: "Ran a command",
        meta: str(input.command) || undefined,
        running: "Running a command",
      };
    case "sandboxWriteFile":
      return {
        done: "Wrote a file",
        meta: str(input.path) || undefined,
        running: "Writing a file",
      };
    case "sandboxReadFile":
      return {
        done: "Read a file",
        meta: str(input.path) || undefined,
        running: "Reading a file",
      };
    case "sandboxEditFile":
      return {
        done: "Edited a file",
        meta: str(input.path) || undefined,
        running: "Editing a file",
      };
    case "sandboxListFiles":
      return {
        done: "Listed files",
        meta: str(input.path) || undefined,
        running: "Listing files",
      };
    case "sandboxMoveFile":
      return { done: "Moved a file", running: "Moving a file" };
    case "sandboxDeleteFile":
      return {
        done: "Deleted a file",
        meta: str(input.path) || undefined,
        running: "Deleting a file",
      };
    case "sandboxFileLink":
      return {
        done: "Created a file link",
        meta: str(input.path) || undefined,
        running: "Creating a file link",
      };
    case "sandboxPreviewLink": {
      const port = typeof input.port === "number" ? input.port : "?";
      return {
        done: `Preview ready on port ${port}`,
        running: `Opening a preview on port ${port}`,
      };
    }
    case "sandboxStop":
      return { done: "Stopped the sandbox", running: "Stopping the sandbox" };
    case "sandboxStart":
      return { done: "Started the sandbox", running: "Starting the sandbox" };
    case "sandboxDelete":
      return { done: "Deleted the sandbox", running: "Deleting the sandbox" };
    case "sandboxList":
      return { done: "Listed sandboxes", running: "Listing sandboxes" };
    case "timerSet": {
      const delay = Number(input.delaySeconds);
      const when = Number.isFinite(delay) ? ` in ${formatDelay(delay)}` : "";
      return {
        done: `Check-back set${when}`,
        running: `Setting a check-back${when}`,
      };
    }
    case "timerRecurring":
      return {
        done: "Recurring check scheduled",
        running: "Scheduling a recurring check",
      };
    case "timerCancel":
      return { done: "Timer cancelled", running: "Cancelling a timer" };
    case "timerList":
      return { done: "Checked timers", running: "Checking timers" };
    case "createTask":
      return {
        done: `Created task "${str(input.title, "task")}"`,
        running: `Creating task "${str(input.title, "task")}"`,
      };
    case "updateTask":
      return { done: "Updated a task", running: "Updating a task" };
    case "listTasks":
      return { done: "Listed tasks", running: "Listing tasks" };
    case "createPlan":
      return { done: "Created a plan", running: "Creating a plan" };
    case "getPlan":
      return { done: "Reviewed a plan", running: "Reviewing a plan" };
    case "updatePlanStep":
      return { done: "Updated a plan step", running: "Updating a plan step" };
    case "replanSteps":
      return { done: "Re-planned", running: "Re-planning" };
    case "saveMemory":
      return {
        done: `Saved "${str(input.key, "a fact")}"`,
        running: `Saving "${str(input.key, "a fact")}"`,
      };
    case "listMemory":
      return { done: "Read saved facts", running: "Reading saved facts" };
    case "forgetMemory":
      return {
        done: `Forgot "${str(input.key, "a fact")}"`,
        running: `Forgetting "${str(input.key, "a fact")}"`,
      };
    case "conversationSearch":
      return {
        done: "Searched past conversations",
        meta: str(input.query) || undefined,
        running: "Searching past conversations",
      };
    case "conversationRead":
      return {
        done: "Read a past conversation",
        running: "Reading a past conversation",
      };
    case "findTools":
      return {
        done: "Loaded tools",
        meta: str(input.query) || undefined,
        running: "Looking up tools",
      };
    case "listMemoryFiles":
      return { done: "Listed memory files", running: "Listing memory files" };
    case "readMemoryFile":
      return {
        done: "Read a memory file",
        meta: str(input.name) || undefined,
        running: "Reading a memory file",
      };
    case "writeMemoryFile":
      return {
        done: "Saved a memory file",
        meta: str(input.name) || undefined,
        running: "Saving a memory file",
      };
    case "editMemoryFile":
      return {
        done: "Edited a memory file",
        meta: str(input.name) || undefined,
        running: "Editing a memory file",
      };
    case "searchMemoryFiles":
      return {
        done: "Searched memory files",
        meta: str(input.query) || undefined,
        running: "Searching memory files",
      };
    case "deleteMemoryFile":
      return {
        done: "Deleted a memory file",
        meta: str(input.name) || undefined,
        running: "Deleting a memory file",
      };
    case "getTime":
      return { done: "Checked the time", running: "Checking the time" };
    case "convertTimeZone":
      return { done: "Converted time zones", running: "Converting time zones" };
    case "dateMath":
      return { done: "Calculated a date", running: "Calculating a date" };
    case "chusky_create_tab":
      return {
        done: "Opened a browser tab",
        meta: str(input.url) || undefined,
        running: "Opening a browser tab",
      };
    case "chusky_navigate":
      return {
        done: "Went to a page",
        meta: str(input.url) || undefined,
        running: "Going to a page",
      };
    case "chusky_snapshot":
      return { done: "Read the page", running: "Reading the page" };
    case "chusky_click":
      return { done: "Clicked on the page", running: "Clicking on the page" };
    case "chusky_type":
      return { done: "Typed on the page", running: "Typing on the page" };
    case "chusky_close_tab":
      return { done: "Closed the tab", running: "Closing the tab" };
    case "chusky_back":
      return { done: "Went back a page", running: "Going back a page" };
    case "chusky_forward":
      return { done: "Went forward a page", running: "Going forward a page" };
    case "chusky_refresh":
      return { done: "Reloaded the page", running: "Reloading the page" };
    case "chusky_activate":
      return {
        done: "Switched browser tabs",
        running: "Switching browser tabs",
      };
    case "chusky_ax":
      return {
        done: "Read the accessibility tree",
        running: "Reading the accessibility tree",
      };
    case "chusky_actionables":
      return {
        done: "Listed clickable elements",
        running: "Listing clickable elements",
      };
    case "chusky_table_rows":
      return { done: "Read table rows", running: "Reading table rows" };
    case "chusky_links":
      return { done: "Listed page links", running: "Listing page links" };
    case "chusky_images":
      return { done: "Listed page images", running: "Listing page images" };
    case "chusky_drag":
      return { done: "Dragged on the page", running: "Dragging on the page" };
    case "chusky_mouse_wheel":
      return {
        done: "Wheeled a scrollable area",
        running: "Wheeling a scrollable area",
      };
    case "chusky_press":
      return {
        done: "Pressed a key",
        meta: str(input.key) || undefined,
        running: "Pressing a key",
      };
    case "chusky_init_script":
      return {
        done: "Registered a page script",
        running: "Registering a page script",
      };
    case "chusky_export_storage_state":
      return {
        done: "Exported browser session state",
        running: "Exporting browser session state",
      };
    case "chusky_import_local_storage":
      return {
        done: "Imported local storage",
        running: "Importing local storage",
      };
    case "chusky_buy":
      return {
        done: "Shopping request sent",
        meta: str(input.ask) || undefined,
        running: "Shopping for you",
      };
    case "chusky_pay_arm": {
      const amount =
        typeof input.amount === "number" ? input.amount : undefined;
      const currency = str(input.currency);
      const merchant = str(input.merchant);
      const meta = [
        merchant,
        amount === undefined ? "" : `${amount} ${currency}`.trim(),
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        done: "Payment armed",
        meta: meta || undefined,
        running: "Arming a payment",
      };
    }
    case "chusky_pay_confirm_order":
      return { done: "Order confirmed", running: "Confirming the order" };
    default: {
      const label = name
        .replace(/^COMPOSIO[_-]?/i, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .trim()
        .toLowerCase();
      const title = label
        .split(/\s+/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      const meta = str(
        input.query ?? input.path ?? input.url ?? input.action ?? input.resource
      );
      return { done: title, meta: meta || undefined, running: title };
    }
  }
}

// What a pending approval asks about, in the same words as the trace.
export function approvalLabel(part: AnyToolPart) {
  const name = getToolName(part);
  const copy = copyFor(name, asRecord(part.input));
  return copy.meta ? `${copy.running} · ${copy.meta}` : copy.running;
}

// Each tool gets its own icon from the shared tool icon map.
const iconFor = iconForTool;

// Reads one tool part into a step: its status, a short message on failure,
// and any output worth showing (command output, file contents).
function toStep(part: AnyToolPart): Step {
  const name = getToolName(part);
  const input = asRecord(part.input);
  const output = asRecord(part.output);
  const copy = copyFor(name, input);
  const base = { id: part.toolCallId, input, meta: copy.meta, name };

  if (part.state === "output-error") {
    return {
      ...base,
      body: part.errorText
        ? { label: "Error", text: formatOutput(part.errorText) }
        : undefined,
      detail: copy.done,
      status: "error",
    };
  }

  if (part.state === "output-available") {
    const error = output.error
      ? typeof output.error === "string"
        ? output.error
        : formatOutput(output.error)
      : "";
    const exitCode = typeof output.exitCode === "number" ? output.exitCode : 0;
    if (error || exitCode !== 0) {
      const message = error || `Exited with code ${exitCode}`;
      const stdout = str(output.output);
      return {
        ...base,
        body: {
          label: "Error",
          text: stdout
            ? `${formatOutput(message)}\n\n${formatOutput(stdout)}`
            : formatOutput(message),
        },
        detail: copy.done,
        status: "error",
      };
    }

    const body =
      part.output === undefined || part.output === null
        ? undefined
        : {
            label: name.startsWith("sandbox") ? "Output" : "Result",
            text: formatOutput(part.output),
          };

    return {
      ...base,
      body,
      detail: copy.done,
      status: undefined,
    };
  }

  if (part.state === "input-streaming" || part.state === "input-available") {
    return { ...base, detail: copy.running, status: "running" };
  }

  // approval-requested and similar states: waiting, not running.
  return { ...base, detail: copy.running, status: "pending" };
}

// A Composio call shows one row per action it runs, with the app's logo; any other tool is one row.
// The status belongs to the whole call, so every row of it shows the same status, and the output is
// shown once, under the first row.
function partSteps(part: AnyToolPart): Step[] {
  const step = toStep(part);
  const calls = composioCallsFromTool(getToolName(part), part.input);
  if (calls.length === 0) {
    return [step];
  }
  return calls.map((call, index) => ({
    ...step,
    body: index === 0 ? step.body : undefined,
    detail: call.label,
    id: `${step.id}:${index}`,
    logoSlug: call.toolkitSlug ?? undefined,
    meta: call.toolkitName ?? undefined,
    name: call.toolSlug,
  }));
}

function StepIcon({
  logo,
  name,
  status,
}: {
  logo?: string;
  name: string;
  status: StepStatus;
}) {
  if (status === "running") {
    return <LoaderCircleIcon className="animate-spin" />;
  }
  if (status === "error") {
    return <CircleAlertIcon />;
  }
  if (status === "pending") {
    return <CircleIcon />;
  }
  if (logo) {
    return (
      <Image
        alt=""
        className="size-4 object-contain"
        height={16}
        src={logo}
        unoptimized
        width={16}
      />
    );
  }
  const Icon = iconFor(name);
  return <Icon />;
}

function StepRow({ logo, step }: { logo?: string; step: Step }) {
  const [open, setOpen] = useState<boolean>();
  const expanded = open ?? false;
  const line = (
    <TraceLine status={step.status}>
      <TraceIcon>
        <StepIcon logo={logo} name={step.name} status={step.status} />
      </TraceIcon>
      <TraceTitle>{step.detail}</TraceTitle>
      {step.body ? (
        <ChevronDownIcon className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
      ) : null}
      {step.meta ? (
        <TraceDescription className="min-w-0 truncate font-mono text-[12px]">
          {step.meta}
        </TraceDescription>
      ) : null}
      {step.status === "error" ? (
        <TraceDescription className="rounded-sm bg-destructive/10 px-2 py-0.5 text-destructive">
          Failed
        </TraceDescription>
      ) : null}
    </TraceLine>
  );

  if (!step.body) {
    return line;
  }

  return (
    <TraceCollapsible onOpenChange={setOpen} open={expanded}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="max-h-[min(40dvh,16rem)] overflow-y-auto overscroll-contain">
        <CodeBlock className="my-1 ml-1" size="sm">
          <CodeBlockContent className="max-h-64" wrap>
            {step.body.text}
          </CodeBlockContent>
        </CodeBlock>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

function summarize(steps: Step[]) {
  const running = steps.filter((step) => step.status === "running").length;
  const failed = steps.filter((step) => step.status === "error").length;
  const commandCount = steps.filter(
    (step) => step.name === "sandboxRun"
  ).length;
  const total = steps.length;
  if (running > 0) {
    return {
      label: `Working · ${total - running} of ${total} done`,
      status: "running" as const,
    };
  }
  if (failed > 0) {
    return {
      label: `${total} ${total === 1 ? "tool" : "tools"} · ${failed} failed`,
      status: "error" as const,
    };
  }
  return {
    label:
      commandCount > 0
        ? `Ran ${commandCount} ${commandCount === 1 ? "command" : "commands"} · used ${total} ${total === 1 ? "tool" : "tools"}`
        : `Used ${total} ${total === 1 ? "tool" : "tools"}`,
    status: undefined,
  };
}

// One grouped trace for a run of consecutive tool calls, instead of one card
// per call.
export function ActivityTrace({
  parts,
  streaming,
}: {
  parts: AnyToolPart[];
  streaming: boolean;
}) {
  const steps = useMemo(() => parts.flatMap(partSteps), [parts]);
  const logos = useAppLogos(
    steps.flatMap((step) => (step.logoSlug ? [step.logoSlug] : []))
  );
  const summary = summarize(steps);
  const [open, setOpen] = useState<boolean>();
  const expanded = open ?? streaming;

  return (
    <Trace>
      <TraceCollapsible onOpenChange={setOpen} open={expanded}>
        <TraceCollapsibleTrigger>
          <TraceLine status={summary.status}>
            <TraceIcon>
              {summary.status === "running" ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : summary.status === "error" ? (
                <CircleAlertIcon />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle>{summary.label}</TraceTitle>
            <ChevronDownIcon className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="max-h-[60dvh] overflow-y-auto overscroll-contain">
          <Trace>
            {steps.map((step) => (
              <StepRow
                key={step.id}
                logo={step.logoSlug ? logos[step.logoSlug] : undefined}
                step={step}
              />
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
