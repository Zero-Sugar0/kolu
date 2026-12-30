import type { UseChatHelpers } from "@ai-sdk/react";
import { ArrowDownIcon } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { useMessages } from "@/hooks/use-messages";
import {
  type ThreadQueueItem,
  type ThreadSplit,
  threadRows,
} from "@/lib/chat/thread-queue";
import type { Vote } from "@/lib/db/schema";
import { latestMissionUpdateIds } from "@/lib/missions/card-rules";
import { supersededPageCallIds } from "@/lib/page/rules";
import type { ChatMessage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDataStream } from "./data-stream-provider";
import { Greeting } from "./greeting";
import { PreviewMessage, ThinkingMessage } from "./message";

type MessagesProps = {
  addToolApprovalResponse: UseChatHelpers<ChatMessage>["addToolApprovalResponse"];
  addToolResult: UseChatHelpers<ChatMessage>["addToolResult"];
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
  chatId: string;
  status: UseChatHelpers<ChatMessage>["status"];
  votes: Vote[] | undefined;
  messages: ChatMessage[];
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  isReadonly: boolean;
  isArtifactVisible: boolean;
  isLoading?: boolean;
  selectedModelId: string;
  networkError?: boolean;
  onEditMessage?: (message: ChatMessage) => void;
  threadQueue?: ThreadQueueItem[];
  threadSplit?: ThreadSplit | null;
};

function PureMessages({
  addToolApprovalResponse,
  addToolResult,
  sendMessage,
  chatId,
  status,
  votes,
  messages,
  setMessages,
  regenerate,
  isReadonly,
  isArtifactVisible,
  isLoading,
  selectedModelId: _selectedModelId,
  networkError = false,
  onEditMessage,
  threadQueue = [],
  threadSplit = null,
}: MessagesProps) {
  const {
    containerRef: messagesContainerRef,
    endRef: messagesEndRef,
    isAtBottom,
    scrollToBottom,
    hasSentMessage,
    reset,
  } = useMessages({
    status,
  });

  useDataStream();

  const prevChatIdRef = useRef(chatId);
  useEffect(() => {
    if (prevChatIdRef.current !== chatId) {
      prevChatIdRef.current = chatId;
      reset();
    }
  }, [chatId, reset]);

  const handleScrollToBottom = useCallback(() => {
    scrollToBottom("smooth");
  }, [scrollToBottom]);

  const latestMissionUpdates = latestMissionUpdateIds(messages);
  // A send that failed on the network can be retried, from its own message.
  const lastMessage = messages.at(-1);
  const retryableId =
    networkError && lastMessage?.role === "user" ? lastMessage.id : undefined;
  const hiddenPageCallIds = supersededPageCallIds(messages);
  return (
    <div className="relative flex-1 bg-background">
      {messages.length === 0 && !isLoading && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <Greeting />
        </div>
      )}
      <div
        className={cn(
          "absolute inset-0 touch-pan-y overflow-y-auto",
          messages.length > 0 ? "bg-background" : "bg-transparent"
        )}
        ref={messagesContainerRef}
        style={isArtifactVisible ? { scrollbarWidth: "none" } : undefined}
      >
        <div className="mx-auto flex min-h-full min-w-0 max-w-4xl flex-col gap-1.5 px-2 py-5 md:gap-2 md:px-4 md:py-6 md:[zoom:0.9]">
          {threadRows(messages, threadQueue, threadSplit).map(
            (row, index, rows) => {
              if (row.kind === "queue") {
                return (
                  <div
                    className="flex w-full justify-end"
                    data-testid="thread-queued-message"
                    key={row.item.id}
                  >
                    <div className="w-fit max-w-[min(80%,56ch)] overflow-hidden break-words rounded-2xl rounded-br-lg border border-border/30 bg-gradient-to-br from-secondary to-muted px-3.5 py-2 text-sm leading-7 shadow-[var(--shadow-card)]">
                      {row.item.text}
                    </div>
                  </div>
                );
              }
              const message =
                row.kind === "continuation"
                  ? { ...row.message, parts: row.parts as ChatMessage["parts"] }
                  : row.message;
              const key =
                row.kind === "continuation"
                  ? `${row.message.id}-continuation`
                  : message.id;
              return (
                <PreviewMessage
                  addToolApprovalResponse={addToolApprovalResponse}
                  addToolResult={addToolResult}
                  chatId={chatId}
                  hiddenPageCallIds={hiddenPageCallIds}
                  isLatestMissionUpdate={latestMissionUpdates.has(message.id)}
                  isLoading={
                    status === "streaming" && rows.length - 1 === index
                  }
                  isReadonly={isReadonly}
                  key={key}
                  message={message}
                  onEdit={onEditMessage}
                  onRetry={
                    message.id === retryableId
                      ? () => regenerate({ messageId: message.id })
                      : undefined
                  }
                  regenerate={regenerate}
                  requiresScrollPadding={
                    hasSentMessage && index === rows.length - 1
                  }
                  sendMessage={sendMessage}
                  setMessages={setMessages}
                  vote={
                    votes
                      ? votes.find((vote) => vote.messageId === message.id)
                      : undefined
                  }
                />
              );
            }
          )}

          {status === "submitted" && messages.at(-1)?.role !== "assistant" && (
            <ThinkingMessage />
          )}

          <div
            className="min-h-[24px] min-w-[24px] shrink-0"
            ref={messagesEndRef}
          />
        </div>
      </div>

      <button
        aria-label="Scroll to bottom"
        className={`absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center rounded-full border border-border/50 bg-card/90 px-3.5 shadow-[var(--shadow-float)] backdrop-blur-lg transition-all duration-200 h-7 text-[10px] ${
          isAtBottom
            ? "pointer-events-none scale-90 opacity-0"
            : "pointer-events-auto scale-100 opacity-100"
        }`}
        onClick={handleScrollToBottom}
        type="button"
      >
        <ArrowDownIcon className="size-3 text-muted-foreground" />
      </button>
    </div>
  );
}

export const Messages = PureMessages;
