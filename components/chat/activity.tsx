"use client";

import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleIcon,
  ClockIcon,
  FileTextIcon,
  LoaderCircleIcon,
  TerminalIcon,
  WrenchIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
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
  body?: { label: string; text: string };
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
  "getWeather",
  "createDocument",
  "updateDocument",
  "requestSuggestions",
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

// 90 -> "1m 30s", 300 -> "5m", 45 -> "45s"
export function formatDelay(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) {
    return `${rest}s`;
  }
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
}

type Copy = { running: string; done: string };

function copyFor(name: string, input: Record<string, unknown>): Copy {
  const path = str(input.path, "a file");
  const command = str(input.command, "a command");
  switch (name) {
    case "sandboxCreate":
      return { done: "Created a sandbox", running: "Creating a sandbox" };
    case "sandboxRun":
      return {
        done: `Ran ${command}`,
        running: `Running ${command}`,
      };
    case "sandboxWriteFile":
      return { done: `Wrote ${path}`, running: `Writing ${path}` };
    case "sandboxReadFile":
      return { done: `Read ${path}`, running: `Reading ${path}` };
    case "sandboxEditFile":
      return { done: `Edited ${path}`, running: `Editing ${path}` };
    case "sandboxListFiles":
      return { done: `Listed ${path}`, running: `Listing ${path}` };
    case "sandboxMoveFile":
      return { done: "Moved a file", running: "Moving a file" };
    case "sandboxDeleteFile":
      return { done: `Deleted ${path}`, running: `Deleting ${path}` };
    case "sandboxFileLink":
      return {
        done: `Link ready for ${path}`,
        running: `Creating a link for ${path}`,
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
    case "getTime":
      return { done: "Checked the time", running: "Checking the time" };
    case "convertTimeZone":
      return { done: "Converted time zones", running: "Converting time zones" };
    case "dateMath":
      return { done: "Calculated a date", running: "Calculating a date" };
    default: {
      const label = name
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[_-]/g, " ")
        .toLowerCase();
      const title = label.charAt(0).toUpperCase() + label.slice(1);
      return { done: title, running: title };
    }
  }
}

function iconFor(name: string) {
  if (name.startsWith("sandbox")) {
    return TerminalIcon;
  }
  if (name.startsWith("timer")) {
    return ClockIcon;
  }
  if (name.includes("File") || name.includes("Memory")) {
    return FileTextIcon;
  }
  return WrenchIcon;
}

// Reads one tool part into a step: its status, a short message on failure,
// and any output worth showing (command output, file contents).
function toStep(part: AnyToolPart): Step {
  const name = getToolName(part);
  const input = asRecord(part.input);
  const output = asRecord(part.output);
  const copy = copyFor(name, input);
  const base = { id: part.toolCallId, input, name };

  if (part.state === "output-error") {
    return {
      ...base,
      body: part.errorText
        ? { label: "Error", text: part.errorText }
        : undefined,
      detail: copy.done,
      status: "error",
    } as Step;
  }

  if (part.state === "output-available") {
    const error = str(output.error);
    const exitCode = typeof output.exitCode === "number" ? output.exitCode : 0;
    if (error || exitCode !== 0) {
      const message = error || `Exited with code ${exitCode}`;
      const stdout = str(output.output);
      return {
        ...base,
        body: {
          label: "Error",
          text: stdout ? `${message}\n\n${stdout}` : message,
        },
        detail: copy.done,
        status: "error",
      };
    }

    const body =
      name === "sandboxRun" && str(output.output)
        ? { label: "Output", text: str(output.output) }
        : name === "sandboxReadFile" && str(output.content)
          ? { label: "Contents", text: str(output.content) }
          : undefined;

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

function StepIcon({ name, status }: { name: string; status: StepStatus }) {
  if (status === "running") {
    return <LoaderCircleIcon className="animate-spin" />;
  }
  if (status === "error") {
    return <CircleAlertIcon />;
  }
  if (status === "pending") {
    return <CircleIcon />;
  }
  const Icon = iconFor(name);
  return <Icon />;
}

function StepRow({ step }: { step: Step }) {
  const [open, setOpen] = useState<boolean>();
  const expanded = open ?? step.status === "error";
  const line = (
    <TraceLine status={step.status}>
      <TraceIcon>
        <StepIcon name={step.name} status={step.status} />
      </TraceIcon>
      <TraceTitle>{step.detail}</TraceTitle>
      {step.status === "error" ? (
        <TraceDescription className="text-destructive">Failed</TraceDescription>
      ) : null}
    </TraceLine>
  );

  if (!step.body) {
    return line;
  }

  return (
    <TraceCollapsible onOpenChange={setOpen} open={expanded}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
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
  const total = steps.length;
  if (running > 0) {
    return {
      label: `Working · ${total - running} of ${total} done`,
      status: "running" as const,
    };
  }
  if (failed > 0) {
    return {
      label: `${total} ${total === 1 ? "step" : "steps"} · ${failed} failed`,
      status: "error" as const,
    };
  }
  return {
    label: `${total} ${total === 1 ? "step" : "steps"} completed`,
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
  const steps = useMemo(() => parts.map(toStep), [parts]);
  const summary = summarize(steps);
  const [open, setOpen] = useState<boolean>();
  const expanded = open ?? (streaming || summary.status === "error");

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
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {steps.map((step) => (
              <StepRow key={step.id} step={step} />
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
