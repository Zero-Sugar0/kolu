"use client";

import type { UIMessage } from "ai";
import {
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import {
  ActivityTrace,
  type AnyToolPart,
  isActivityPart,
} from "@/components/chat/activity";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";

export type SubagentPart = {
  toolCallId: string;
  state: string;
  preliminary?: boolean;
  input?: { agent?: unknown; task?: unknown };
  output?: UIMessage;
  errorText?: string;
};

// One research subagent run: a single row that expands into the subagent's
// own tool steps and its written findings.
export function SubagentRun({ part }: { part: SubagentPart }) {
  const task = typeof part.input?.task === "string" ? part.input.task : "";
  const agent = typeof part.input?.agent === "string" ? part.input.agent : "";
  const failed = part.state === "output-error";
  const running =
    part.state === "input-streaming" ||
    part.state === "input-available" ||
    (part.state === "output-available" && part.preliminary === true);
  const status = failed ? "error" : running ? "running" : undefined;

  const nested = part.output?.parts ?? [];
  const toolParts = nested.filter(isActivityPart) as unknown as AnyToolPart[];
  const texts = nested.flatMap((item) =>
    item.type === "text" && item.text.trim().length > 0 ? [item.text] : []
  );

  const [open, setOpen] = useState<boolean>();
  const expanded = open ?? running;

  return (
    <Trace>
      <TraceCollapsible onOpenChange={setOpen} open={expanded}>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon>
              {running ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : failed ? (
                <CircleAlertIcon />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle>
              {running ? "Working" : failed ? "Failed" : "Done"}
              {agent ? ` · ${agent}` : ""}
              {task ? `: ${task}` : ""}
            </TraceTitle>
            <ChevronDownIcon className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="flex flex-col gap-2 pb-2">
          {toolParts.length > 0 ? (
            <ActivityTrace parts={toolParts} streaming={running} />
          ) : null}
          {texts.map((text) => (
            <MessageResponse key={text}>{text}</MessageResponse>
          ))}
          {failed && part.errorText ? (
            <p className="text-sm text-destructive">{part.errorText}</p>
          ) : null}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
