"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { format, isToday } from "date-fns";
import { useCallback, useState } from "react";
import { AutopilotCards } from "@/components/autopilot/autopilot-cards";
import {
  AnsweredQuestionnaire,
  PendingQuestionnaire,
} from "@/components/chat/agent-questionnaire";
import { parseQuestionnaireInput } from "@/lib/ai/questionnaire-normalize";
import type { AutopilotStatus } from "@/lib/autopilot/status";
import { dashboardFromToolOutput } from "@/lib/dashboard/output";
import type { Vote } from "@/lib/db/schema";
import { EVENT_UPDATE_PART } from "@/lib/events/card-rules";
import {
  agentFileLogo,
  agentFileName,
  isImageFile,
} from "@/lib/files/agent-file-view";
import { MISSION_UPDATE_PART } from "@/lib/missions/card-rules";
import { pageFromToolOutput, shouldShowPageFallback } from "@/lib/page/output";
import type { QuestionAnswer } from "@/lib/questionnaire/answers";
import type { ChatMessage } from "@/lib/types";
import { cn, sanitizeText } from "@/lib/utils";
import { MessageContent, MessageResponse } from "../ai-elements/message";
import { Shimmer } from "../ai-elements/shimmer";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "../ai-elements/tool";
import {
  ActivityTrace,
  type AnyToolPart,
  approvalLabel,
  isActivityPart,
} from "./activity";
import { AgentFileCard } from "./agent-file-card";
import { AgentImageCarousel } from "./agent-image-carousel";
import { BrowserPreviews } from "./browser-view";
import { DashboardRefreshable } from "./dashboard-refresh";
import { useDataStream } from "./data-stream-provider";
import { DocumentToolResult } from "./document";
import { DocumentPreview } from "./document-preview";
import { EventCard } from "./event-card";
import { MessageActions } from "./message-actions";
import { MessageReasoning } from "./message-reasoning";
import { MissionCard } from "./mission-card";
import { OwnerApprovalCard } from "./owner-approval";
import { PageMessage } from "./page-view";
import { PreviewAttachment } from "./preview-attachment";
import { RenderBoundary } from "./render-boundary";
import { type SubagentPart, SubagentRun } from "./subagent-run";
import { ChartResult, DiagramResult } from "./visualization-results";
import { Weather } from "./weather";

function MessageTimestamp({ value }: { value: string }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return (
    <time
      className="text-[11px] text-muted-foreground/70 tabular-nums"
      dateTime={date.toISOString()}
      title={format(date, "PPp")}
    >
      {isToday(date) ? format(date, "p") : format(date, "MMM d, p")}
    </time>
  );
}

function WaitingText() {
  const { waitingStatus } = useDataStream();
  const waitingText = waitingStatus?.message ?? "Waiting...";

  return (
    <div className="flex min-h-[calc(13px*1.65)] min-w-0 items-center text-[13px] leading-[1.65]">
      <Shimmer
        as="span"
        className="font-medium whitespace-normal break-words"
        duration={1}
      >
        {waitingText}
      </Shimmer>
    </div>
  );
}

function findHostedConnectionUrl(value: unknown, depth = 0): string | null {
  if (depth > 5) {
    return null;
  }
  if (typeof value === "string") {
    try {
      const url = new URL(value);
      const isHostedDomain = ["composio.dev", "composio.com"].some(
        (domain) =>
          url.hostname === domain || url.hostname.endsWith(`.${domain}`)
      );
      return url.protocol === "https:" && isHostedDomain
        ? url.toString()
        : null;
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findHostedConnectionUrl(item, depth + 1);
      if (found) {
        return found;
      }
    }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (/url|link|redirect/i.test(key)) {
        const found = findHostedConnectionUrl(item, depth + 1);
        if (found) {
          return found;
        }
      }
    }
  }
  return null;
}

function ToolApprovalActions({
  addToolApprovalResponse,
  approvalId,
}: {
  addToolApprovalResponse: UseChatHelpers<ChatMessage>["addToolApprovalResponse"];
  approvalId: string;
}) {
  const handleDeny = useCallback(() => {
    addToolApprovalResponse({
      approved: false,
      id: approvalId,
      reason: "User denied the request",
    });
  }, [addToolApprovalResponse, approvalId]);

  const handleAllow = useCallback(() => {
    addToolApprovalResponse({
      approved: true,
      id: approvalId,
    });
  }, [addToolApprovalResponse, approvalId]);

  return (
    <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
      <button
        className="rounded-md px-3 py-1.5 text-muted-foreground text-sm transition-colors hover:bg-muted hover:text-foreground"
        onClick={handleDeny}
        type="button"
      >
        Deny
      </button>
      <button
        className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground text-sm transition-colors hover:bg-primary/90"
        onClick={handleAllow}
        type="button"
      >
        Allow
      </button>
    </div>
  );
}

// A message from this session has no stored time until the page reloads. It gets
// the moment it first appeared, which is when it was sent or when its reply began.
// Messages loaded from the database keep their stored time.
const PurePreviewMessage = ({
  addToolApprovalResponse,
  addToolResult,
  sendMessage,
  chatId,
  message,
  vote,
  isLoading,
  setMessages: _setMessages,
  regenerate: _regenerate,
  isReadonly,
  requiresScrollPadding: _requiresScrollPadding,
  onEdit,
  onRetry,
  hiddenPageCallIds,
  isLatestMissionUpdate = false,
}: {
  addToolApprovalResponse: UseChatHelpers<ChatMessage>["addToolApprovalResponse"];
  addToolResult: UseChatHelpers<ChatMessage>["addToolResult"];
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  isReadonly: boolean;
  requiresScrollPadding: boolean;
  onEdit?: (message: ChatMessage) => void;
  onRetry?: () => void;
  hiddenPageCallIds?: Set<string>;
  isLatestMissionUpdate?: boolean;
}) => {
  const [firstSeenAt] = useState(() => new Date().toISOString());
  const timestamp = message.metadata?.createdAt ?? firstSeenAt;
  const attachmentsFromMessage = message.parts.filter(
    (part) => part.type === "file"
  );

  useDataStream();

  const isUser = message.role === "user";
  const isAssistant = message.role === "assistant";
  const activityParts = message.parts.filter(
    isActivityPart
  ) as unknown as AnyToolPart[];
  const firstActivityIndex = message.parts.findIndex(isActivityPart);

  const hasAnyContent = message.parts?.some(
    (part) =>
      (part.type === "text" && part.text?.trim().length > 0) ||
      (part.type === "reasoning" &&
        "text" in part &&
        part.text?.trim().length > 0) ||
      part.type.startsWith("tool-") ||
      part.type === "dynamic-tool"
  );
  const isThinking = isAssistant && isLoading && !hasAnyContent;

  // A user's own attachments sit above their message. Files the agent sent sit
  // below its reply text, as cards you can open or download.
  const agentFiles = isUser
    ? []
    : attachmentsFromMessage.map((part) => ({
        logoUrl: agentFileLogo(part.providerMetadata),
        mediaType: part.mediaType,
        name: agentFileName(part.url, part.filename),
        url: part.url,
      }));

  // Two or more images from the agent are shown in a carousel; one stays a card.
  const agentImages = agentFiles.filter(isImageFile);

  const attachments = isUser && attachmentsFromMessage.length > 0 && (
    <div
      className="flex flex-row justify-end gap-2"
      data-testid={"message-attachments"}
    >
      {attachmentsFromMessage.map((attachment) => (
        <PreviewAttachment
          attachment={{
            contentType: attachment.mediaType,
            name: attachment.filename ?? "file",
            url: attachment.url,
          }}
          key={attachment.url}
        />
      ))}
    </div>
  );

  const mergedReasoning = message.parts?.reduce(
    (acc, part) => {
      if (part.type === "reasoning" && part.text?.trim().length > 0) {
        return {
          isStreaming: "state" in part ? part.state === "streaming" : false,
          rendered: false,
          text: acc.text ? `${acc.text}\n\n${part.text}` : part.text,
        };
      }
      return acc;
    },
    { isStreaming: false, rendered: false, text: "" }
  ) ?? { isStreaming: false, rendered: false, text: "" };

  // An event's reply is shown as a card; the first text part is replaced by it. Approvals beside it
  // are rendered as before.
  const eventUpdate = message.parts.find(
    (part) => (part as { type?: unknown }).type === EVENT_UPDATE_PART
  ) as { eventId?: string; summary?: string; triggerSlug?: string } | undefined;
  const firstTextIndex = message.parts.findIndex(
    (part) => (part as { type?: unknown }).type === "text"
  );
  const parts = message.parts?.map((part, index) => {
    const { type } = part;
    const key = `message-${message.id}-part-${index}`;

    if (type === "reasoning") {
      if (!mergedReasoning.rendered && mergedReasoning.text) {
        mergedReasoning.rendered = true;
        return (
          <MessageReasoning
            isLoading={isLoading || mergedReasoning.isStreaming}
            key={key}
            reasoning={mergedReasoning.text}
          />
        );
      }
      return null;
    }

    if (type === "text" && eventUpdate?.eventId) {
      if (index !== firstTextIndex) {
        return null;
      }
      return (
        <EventCard
          eventId={eventUpdate.eventId}
          fallbackSummary={eventUpdate.summary ?? ""}
          key={key}
          triggerSlug={eventUpdate.triggerSlug ?? ""}
        />
      );
    }

    if (type === "text") {
      return (
        <MessageContent
          className={cn("text-sm leading-7", {
            "w-fit max-w-[min(80%,56ch)] overflow-hidden break-words rounded-2xl rounded-br-lg border border-border/30 bg-gradient-to-br from-secondary to-muted px-3.5 py-2 shadow-[var(--shadow-card)]":
              message.role === "user",
          })}
          data-testid="message-content"
          key={key}
        >
          <MessageResponse>{sanitizeText(part.text)}</MessageResponse>
        </MessageContent>
      );
    }

    if (type === "tool-askQuestionnaire") {
      return (
        <RenderBoundary key={part.toolCallId} label="The agent's questions">
          <QuestionnairePart addToolResult={addToolResult} part={part} />
        </RenderBoundary>
      );
    }

    if (type === "tool-delegate") {
      return (
        <div key={key}>
          <SubagentRun part={part as unknown as SubagentPart} />
        </div>
      );
    }

    if (
      (type === "tool-autopilotStatus" || type === "tool-autopilotCreate") &&
      part.state === "output-available"
    ) {
      return (
        <div className="w-full min-w-0 max-w-full" key={part.toolCallId}>
          <AutopilotCards
            autopilots={
              (part.output as { autopilots: AutopilotStatus[] }).autopilots
            }
          />
        </div>
      );
    }

    if (type === "tool-showPage") {
      if (part.state === "output-error") {
        if (!shouldShowPageFallback(message.parts, part.toolCallId)) {
          return null;
        }
        return (
          <article
            className="rounded-lg border border-border/60 px-3 py-2"
            key={part.toolCallId}
          >
            <p className="font-medium text-sm">Page</p>
            <p className="text-muted-foreground text-sm">
              This page could not be shown.
            </p>
          </article>
        );
      }
      if (part.state !== "output-available") {
        return null;
      }
      // A page replaced later in the conversation (same id) shows only its newest version.
      if (hiddenPageCallIds?.has(part.toolCallId)) {
        return null;
      }
      const page = pageFromToolOutput(part.output);
      if (!page) {
        if (!shouldShowPageFallback(message.parts, part.toolCallId)) {
          return null;
        }
        return (
          <article
            className="rounded-lg border border-border/60 px-3 py-2"
            key={part.toolCallId}
          >
            <p className="font-medium text-sm">Page</p>
            <p className="text-muted-foreground text-sm">
              This page could not be shown.
            </p>
          </article>
        );
      }
      return (
        <div className="w-full min-w-0 max-w-full" key={part.toolCallId}>
          <RenderBoundary label="This page">
            <PageMessage page={page} sendMessage={sendMessage} />
          </RenderBoundary>
        </div>
      );
    }

    if (type === "tool-showDashboard") {
      if (part.state === "output-error") {
        return (
          <p
            className="rounded-lg border border-border/60 px-3 py-2 text-muted-foreground text-sm"
            key={part.toolCallId}
          >
            This dashboard could not be shown.
          </p>
        );
      }
      if (part.state !== "output-available") {
        return null;
      }
      const dashboard = dashboardFromToolOutput(part.output);
      if (!dashboard) {
        return (
          <article
            className="rounded-lg border border-border/60 px-3 py-2"
            key={part.toolCallId}
          >
            <p className="font-medium text-sm">Dashboard</p>
            <p className="text-muted-foreground text-sm">
              This dashboard could not be shown.
            </p>
          </article>
        );
      }
      return (
        <div className="w-full min-w-0 max-w-full" key={part.toolCallId}>
          <RenderBoundary label={dashboard.title}>
            <DashboardRefreshable data={dashboard} />
          </RenderBoundary>
        </div>
      );
    }

    if (type === "tool-getWeather") {
      const { toolCallId, state } = part;
      const approvalId = (part as { approval?: { id: string } }).approval?.id;
      const isDenied =
        state === "output-denied" ||
        (state === "approval-responded" &&
          (part as { approval?: { approved?: boolean } }).approval?.approved ===
            false);
      const widthClass = "w-[min(100%,450px)]";

      if (state === "output-available") {
        return (
          <div className={widthClass} key={toolCallId}>
            <Weather weatherAtLocation={part.output} />
          </div>
        );
      }

      if (isDenied) {
        return (
          <div className={widthClass} key={toolCallId}>
            <Tool className="w-full" defaultOpen={true}>
              <ToolHeader state="output-denied" type="tool-getWeather" />
              <ToolContent>
                <div className="px-4 py-3 text-muted-foreground text-sm">
                  Weather lookup was denied.
                </div>
              </ToolContent>
            </Tool>
          </div>
        );
      }

      if (state === "approval-responded") {
        return (
          <div className={widthClass} key={toolCallId}>
            <Tool className="w-full" defaultOpen={true}>
              <ToolHeader state={state} type="tool-getWeather" />
              <ToolContent>
                <ToolInput input={part.input} />
              </ToolContent>
            </Tool>
          </div>
        );
      }

      return (
        <div className={widthClass} key={toolCallId}>
          <Tool className="w-full" defaultOpen={true}>
            <ToolHeader state={state} type="tool-getWeather" />
            <ToolContent>
              {(state === "input-available" ||
                state === "approval-requested") && (
                <ToolInput input={part.input} />
              )}
              {state === "approval-requested" && approvalId && (
                <ToolApprovalActions
                  addToolApprovalResponse={addToolApprovalResponse}
                  approvalId={approvalId}
                />
              )}
            </ToolContent>
          </Tool>
        </div>
      );
    }

    if (type === "tool-renderChart") {
      const { toolCallId, state } = part;
      if (state === "output-error") {
        return (
          <p className="text-sm text-muted-foreground" key={toolCallId}>
            chart could not be drawn.
          </p>
        );
      }
      if (state !== "output-available") {
        return (
          <p
            className="animate-pulse text-sm text-muted-foreground"
            key={toolCallId}
          >
            Drawing chart…
          </p>
        );
      }
      return (
        <div className="w-[min(100%,680px)]" key={toolCallId}>
          <ChartResult output={part.output} />
        </div>
      );
    }

    if (type === "tool-renderDiagram") {
      const { toolCallId, state } = part;
      if (state === "output-error") {
        return (
          <p className="text-sm text-muted-foreground" key={toolCallId}>
            diagram could not be drawn.
          </p>
        );
      }
      if (state !== "output-available") {
        return (
          <p
            className="animate-pulse text-sm text-muted-foreground"
            key={toolCallId}
          >
            Drawing diagram…
          </p>
        );
      }
      return (
        <div className="w-[min(100%,680px)]" key={toolCallId}>
          <DiagramResult output={part.output} />
        </div>
      );
    }

    if (type === "tool-createDocument") {
      const { toolCallId } = part;

      if (part.output && "error" in part.output) {
        return (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
            key={toolCallId}
          >
            Error creating document: {String(part.output.error)}
          </div>
        );
      }

      return (
        <DocumentPreview
          isReadonly={isReadonly}
          key={toolCallId}
          result={part.output}
        />
      );
    }

    if (type === "tool-updateDocument") {
      const { toolCallId } = part;

      if (part.output && "error" in part.output) {
        return (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
            key={toolCallId}
          >
            Error updating document: {String(part.output.error)}
          </div>
        );
      }

      return (
        <div className="relative" key={toolCallId}>
          <DocumentPreview
            args={{ ...part.output, isUpdate: true }}
            isReadonly={isReadonly}
            result={part.output}
          />
        </div>
      );
    }

    if (type === "tool-requestSuggestions") {
      const { toolCallId, state } = part;

      return (
        <Tool
          className="w-[min(100%,450px)]"
          defaultOpen={true}
          key={toolCallId}
        >
          <ToolHeader state={state} type="tool-requestSuggestions" />
          <ToolContent>
            {state === "input-available" && <ToolInput input={part.input} />}
            {state === "output-available" && (
              <ToolOutput
                errorText={undefined}
                output={
                  "error" in part.output ? (
                    <div className="rounded border p-2 text-red-500">
                      Error: {String(part.output.error)}
                    </div>
                  ) : (
                    <DocumentToolResult
                      isReadonly={isReadonly}
                      result={part.output}
                      type="request-suggestions"
                    />
                  )
                }
              />
            )}
          </ToolContent>
        </Tool>
      );
    }

    if (isActivityPart(part)) {
      if (index !== firstActivityIndex) {
        return null;
      }

      const connectionUrls = activityParts
        .map((item) => findHostedConnectionUrl(item.output))
        .filter((url): url is string => Boolean(url));

      const pendingApprovals = activityParts.flatMap((item) => {
        const { approval } = item as { approval?: { id?: string } };
        return item.state === "approval-requested" && approval?.id
          ? [{ approvalId: approval.id, item }]
          : [];
      });

      // Owner approvals the agent asked for (approvalRequest). They are stored
      // in the same queue as the Missions page, so either place can decide them.
      const ownerApprovals = activityParts.flatMap((item) => {
        if (item.type !== "tool-approvalRequest") {
          return [];
        }
        const { output, input } = item as {
          input?: { summary?: unknown };
          output?: { approvalId?: unknown };
        };
        const approvalId = output?.approvalId;
        return typeof approvalId === "string"
          ? [
              {
                approvalId,
                key: item.toolCallId,
                summary:
                  typeof input?.summary === "string" ? input.summary : "",
              },
            ]
          : [];
      });

      return (
        <div className="flex w-full flex-col gap-2" key={key}>
          <ActivityTrace parts={activityParts} streaming={isLoading} />
          <BrowserPreviews parts={activityParts} />
          {pendingApprovals.map(({ approvalId, item }) => (
            <div
              className="flex w-full min-w-0 max-w-full flex-col overflow-hidden rounded-xl border bg-card"
              key={item.toolCallId}
            >
              <p className="min-w-0 break-words px-4 pt-3 text-sm">
                Allow this? {approvalLabel(item)}
              </p>
              <ToolApprovalActions
                addToolApprovalResponse={addToolApprovalResponse}
                approvalId={approvalId}
              />
            </div>
          ))}
          {ownerApprovals.map((approval) => (
            <OwnerApprovalCard
              approvalId={approval.approvalId}
              fallbackSummary={approval.summary}
              key={approval.key}
              sendMessage={sendMessage}
            />
          ))}
          {connectionUrls.map((url) => (
            <a
              className="inline-flex min-h-10 w-fit items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={url}
              key={url}
              rel="noreferrer noopener"
              target="_blank"
            >
              Continue app connection
            </a>
          ))}
        </div>
      );
    }

    return null;
  });

  const actions = !isReadonly && (
    <MessageActions
      chatId={chatId}
      isLoading={isLoading}
      key={`action-${message.id}`}
      message={message}
      onEdit={onEdit ? () => onEdit(message) : undefined}
      onRetry={onRetry}
      vote={vote}
    />
  );

  const content = isThinking ? (
    <WaitingText />
  ) : (
    <>
      {attachments}
      {parts}
      {agentFiles.length > 0 && (
        <div className="flex flex-col items-start gap-2 pt-2">
          {agentImages.length > 1 && <AgentImageCarousel files={agentImages} />}
          {agentFiles
            .filter((file) => agentImages.length <= 1 || !isImageFile(file))
            .map((file) => (
              <AgentFileCard file={file} key={file.url} />
            ))}
        </div>
      )}
      {/* The actions are hidden until hover, so they share a row with the time. */}
      <div
        className={cn(
          "flex items-center gap-2",
          isUser ? "justify-end" : "justify-start"
        )}
      >
        {actions}
        <MessageTimestamp value={timestamp} />
      </div>
    </>
  );

  // A mission's update is a card, not a bubble. Only the latest update for a finished
  // mission shows it; in-progress missions stay on the mission page.
  const missionUpdate = message.parts.find(
    (part) => (part as { type?: unknown }).type === MISSION_UPDATE_PART
  ) as { missionId?: string; summary?: string } | undefined;
  if (missionUpdate?.missionId) {
    if (!isLatestMissionUpdate) {
      return null;
    }
    return (
      <div className="flex w-full min-w-0 flex-col">
        <MissionCard
          fallbackSummary={missionUpdate.summary ?? ""}
          missionId={missionUpdate.missionId}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group/message w-full",
        !isAssistant && "animate-[fade-up_0.25s_cubic-bezier(0.22,1,0.36,1)]"
      )}
      data-role={message.role}
      data-testid={`message-${message.role}`}
    >
      <div
        className={cn(
          isUser ? "flex flex-col items-end gap-2" : "flex items-start gap-0"
        )}
      >
        {isAssistant ? (
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">{content}</div>
        ) : (
          content
        )}
      </div>
    </div>
  );
};

export const PreviewMessage = PurePreviewMessage;

export const ThinkingMessage = () => (
  <div
    className="group/message w-full"
    data-role="assistant"
    data-testid="message-assistant-loading"
  >
    <div className="flex items-start gap-0">
      <WaitingText />
    </div>
  </div>
);

// The agent's questionnaire, drawn from its call. Each state has its own view, and a call the model sent
// badly is a note, never a crash. Wrapped in a boundary by the caller.
function QuestionnairePart({
  addToolResult,
  part,
}: {
  addToolResult: UseChatHelpers<ChatMessage>["addToolResult"];
  part: AnyToolPart;
}) {
  // Checked before it is drawn: a call the model sent badly shows a note, never the whole page.
  const checked = parseQuestionnaireInput(part.input);
  if (part.state === "output-available") {
    const output = part.output as {
      answers?: QuestionAnswer[];
      error?: unknown;
    } | null;
    if (!Array.isArray(output?.answers)) {
      return (
        <p className="text-muted-foreground text-sm" key={part.toolCallId}>
          The agent&apos;s questions could not be shown.
        </p>
      );
    }
    return (
      <div className="w-full min-w-0 max-w-full" key={part.toolCallId}>
        <AnsweredQuestionnaire
          answers={output.answers}
          title={checked.success ? checked.data.title : undefined}
        />
      </div>
    );
  }
  if (part.state === "input-streaming") {
    return null;
  }
  if (part.state === "input-available" && checked.success) {
    return (
      <div className="w-full min-w-0 max-w-full" key={part.toolCallId}>
        <PendingQuestionnaire
          addToolResult={addToolResult}
          questions={checked.data.questions}
          title={checked.data.title}
          toolCallId={part.toolCallId}
        />
      </div>
    );
  }
  return (
    <p className="text-muted-foreground text-sm" key={part.toolCallId}>
      The agent&apos;s questions could not be shown.
    </p>
  );
}
