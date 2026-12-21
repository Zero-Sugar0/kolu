import equal from "fast-deep-equal";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { useCopyToClipboard } from "usehooks-ts";
import type { Vote } from "@/lib/db/schema";
import { type AgentFile, agentFileName } from "@/lib/files/agent-file-view";
import type { ChatMessage } from "@/lib/types";
import {
  MessageAction as Action,
  MessageActions as Actions,
} from "../ai-elements/message";
import { downloadAgentFiles } from "./agent-file-card";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  PencilEditIcon,
  RedoIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "./icons";

const COPIED_MS = 1600;
const ACTION_CLASS =
  "text-muted-foreground/50 transition-[transform,color] duration-150 hover:text-foreground active:scale-90";

type ActionName = "copy" | "download" | "retry" | "up" | "down";
type Feedback = "up" | "down" | null;

function agentFilesOf(message: ChatMessage): AgentFile[] {
  return message.parts
    .filter((part) => part.type === "file")
    .map((part) => ({
      mediaType: part.mediaType,
      name: agentFileName(part.url, part.filename),
      url: part.url,
    }));
}

// Each click bumps a counter. The icon is keyed on it, so the animation plays
// again on every click, even when the button was already active.
function usePulses() {
  const [pulses, setPulses] = useState<Record<ActionName, number>>({
    copy: 0,
    down: 0,
    download: 0,
    retry: 0,
    up: 0,
  });
  const pulse = useCallback((name: ActionName) => {
    setPulses((current) => ({ ...current, [name]: current[name] + 1 }));
  }, []);
  return { pulse, pulses };
}

export function PureMessageActions({
  chatId,
  message,
  vote,
  isLoading,
  onEdit,
  onRetry,
}: {
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  onEdit?: () => void;
  onRetry?: () => void;
}) {
  const { mutate } = useSWRConfig();
  const [_, copyToClipboard] = useCopyToClipboard();
  const { pulse, pulses } = usePulses();
  const [copied, setCopied] = useState(false);
  const [optimistic, setOptimistic] = useState<Feedback>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  // The saved vote wins once it loads. Until then the click shows at once.
  const voted: Feedback = vote ? (vote.isUpvoted ? "up" : "down") : optimistic;

  const textFromParts = message.parts
    ?.filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim();

  const handleCopy = useCallback(async () => {
    pulse("copy");
    if (!textFromParts) {
      toast.error("There's no text to copy!");
      return;
    }

    await copyToClipboard(textFromParts);
    setCopied(true);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), COPIED_MS);
    toast.success("Copied to clipboard!");
  }, [copyToClipboard, pulse, textFromParts]);

  const files = message.role === "user" ? [] : agentFilesOf(message);

  const handleDownload = useCallback(() => {
    pulse("download");
    downloadAgentFiles(files);
  }, [files, pulse]);

  const sendVote = useCallback(
    (type: "up" | "down") => {
      const request = fetch(
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/vote`,
        {
          body: JSON.stringify({ chatId, messageId: message.id, type }),
          method: "PATCH",
        }
      ).then((response) => {
        if (!response.ok) {
          throw new Error(`Vote failed with ${response.status}`);
        }
        return response;
      });

      const isUp = type === "up";
      setOptimistic(type);
      request.catch(() => setOptimistic(null));

      toast.promise(request, {
        error: isUp
          ? "Failed to upvote response."
          : "Failed to downvote response.",
        loading: isUp ? "Upvoting Response..." : "Downvoting Response...",
        success: () => {
          mutate<Vote[]>(
            `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/vote?chatId=${chatId}`,
            (currentVotes) => {
              if (!currentVotes) {
                return [];
              }

              const votesWithoutCurrent = currentVotes.filter(
                (currentVote) => currentVote.messageId !== message.id
              );

              return [
                ...votesWithoutCurrent,
                {
                  chatId,
                  isUpvoted: isUp,
                  messageId: message.id,
                },
              ];
            },
            { revalidate: false }
          );

          return isUp ? "Upvoted Response!" : "Downvoted Response!";
        },
      });
    },
    [chatId, message.id, mutate]
  );

  const handleUpvote = useCallback(() => {
    pulse("up");
    sendVote("up");
  }, [pulse, sendVote]);

  const handleDownvote = useCallback(() => {
    pulse("down");
    sendVote("down");
  }, [pulse, sendVote]);

  const handleRetry = useCallback(() => {
    pulse("retry");
    onRetry?.();
  }, [onRetry, pulse]);

  if (isLoading) {
    return null;
  }

  if (message.role === "user") {
    return (
      <Actions
        className={
          onRetry
            ? "-mr-0.5 justify-end opacity-100"
            : "-mr-0.5 justify-end opacity-100 transition-opacity duration-150 md:opacity-0 md:group-hover/message:opacity-100"
        }
      >
        <div className="flex items-center gap-0.5">
          {onEdit ? (
            <Action
              className={`size-7 ${ACTION_CLASS}`}
              data-testid="message-edit-button"
              onClick={onEdit}
              tooltip="Edit"
            >
              <PencilEditIcon />
            </Action>
          ) : null}
          <Action
            className={`size-7 ${ACTION_CLASS}`}
            data-testid="message-copy"
            onClick={handleCopy}
            tooltip="Copy"
          >
            <span
              className={pulses.copy > 0 ? "animate-action-pop" : undefined}
              key={`copy-${pulses.copy}-${copied}`}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </span>
          </Action>
          {onRetry ? (
            <Action
              className={
                "size-7 text-destructive transition-[transform,color] duration-150 hover:text-destructive/80 active:scale-90"
              }
              data-testid="message-retry"
              onClick={handleRetry}
              tooltip="Retry"
            >
              <span
                className={pulses.retry > 0 ? "animate-action-pop" : undefined}
                key={`retry-${pulses.retry}`}
              >
                <RedoIcon />
              </span>
            </Action>
          ) : null}
        </div>
      </Actions>
    );
  }

  return (
    <Actions className="-ml-0.5 opacity-100 transition-opacity duration-150 md:opacity-0 md:group-hover/message:opacity-100">
      <Action
        className={ACTION_CLASS}
        data-testid="message-copy"
        onClick={handleCopy}
        tooltip="Copy"
      >
        <span
          className={pulses.copy > 0 ? "animate-action-pop" : undefined}
          key={`copy-${pulses.copy}-${copied}`}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </span>
      </Action>

      {files.length > 0 && (
        <Action
          className={ACTION_CLASS}
          data-testid="message-download"
          onClick={handleDownload}
          tooltip={files.length === 1 ? "Download file" : "Download files"}
        >
          <span
            className={pulses.download > 0 ? "animate-action-drop" : undefined}
            key={`download-${pulses.download}`}
          >
            <DownloadIcon />
          </span>
        </Action>
      )}

      <Action
        aria-pressed={voted === "up"}
        className={`${ACTION_CLASS} ${voted === "up" ? "text-primary hover:text-primary" : ""}`}
        data-testid="message-upvote"
        disabled={voted === "up"}
        onClick={handleUpvote}
        tooltip="Upvote Response"
      >
        <span
          className={pulses.up > 0 ? "animate-action-pop" : undefined}
          key={`up-${pulses.up}-${voted}`}
        >
          <ThumbUpIcon />
        </span>
      </Action>

      <Action
        aria-pressed={voted === "down"}
        className={`${ACTION_CLASS} ${voted === "down" ? "text-destructive hover:text-destructive" : ""}`}
        data-testid="message-downvote"
        disabled={voted === "down"}
        onClick={handleDownvote}
        tooltip="Downvote Response"
      >
        <span
          className={pulses.down > 0 ? "animate-action-pop" : undefined}
          key={`down-${pulses.down}-${voted}`}
        >
          <ThumbDownIcon />
        </span>
      </Action>
    </Actions>
  );
}

export const MessageActions = memo(
  PureMessageActions,
  (prevProps, nextProps) => {
    if (!equal(prevProps.vote, nextProps.vote)) {
      return false;
    }
    if (prevProps.isLoading !== nextProps.isLoading) {
      return false;
    }
    if (!!prevProps.onRetry !== !!nextProps.onRetry) {
      return false;
    }
    // A file can arrive after the actions first rendered, so compare them too.
    if (
      agentFilesOf(prevProps.message).length !==
      agentFilesOf(nextProps.message).length
    ) {
      return false;
    }

    return true;
  }
);
