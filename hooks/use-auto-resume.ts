"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { useEffect, useRef } from "react";
import { useDataStream } from "@/components/chat/data-stream-provider";
import type { ChatMessage } from "@/lib/types";

export type UseAutoResumeParams = {
  autoResume: boolean;
  initialMessages: ChatMessage[];
  messages: ChatMessage[];
  resumeStream: UseChatHelpers<ChatMessage>["resumeStream"];
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  status: UseChatHelpers<ChatMessage>["status"];
};

function isStreaming(message: ChatMessage | undefined) {
  return (
    message?.parts.some(
      (part) =>
        part.type === "data-streamStatus" && part.data.status === "streaming"
    ) ?? false
  );
}

export function useAutoResume({
  autoResume,
  initialMessages,
  messages,
  resumeStream,
  setMessages,
  status,
}: UseAutoResumeParams) {
  const { dataStream } = useDataStream();
  const resumedMessageRef = useRef<string | null>(null);
  const lastMessage = initialMessages.at(-1);
  const hasPendingAssistantStream =
    lastMessage?.role === "assistant" &&
    lastMessage.parts.some(
      (part) =>
        part.type === "data-streamStatus" && part.data.status === "streaming"
    );
  const shouldResume =
    lastMessage?.role === "user" || hasPendingAssistantStream;
  const resumeKey = shouldResume ? (lastMessage?.id ?? null) : null;

  useEffect(() => {
    if (!autoResume || !resumeKey || resumedMessageRef.current === resumeKey) {
      return;
    }
    // A reply that is already streaming live must not be replayed on top of
    // itself. A reply already on screen that has finished is not replayed
    // either. A refetch of history can show a stale "streaming" copy after the
    // live reply has ended.
    if (status === "submitted" || status === "streaming") {
      return;
    }
    const shown = messages.find((message) => message.id === resumeKey);
    if (shown && !isStreaming(shown)) {
      return;
    }

    resumedMessageRef.current = resumeKey;
    resumeStream();
  }, [autoResume, resumeKey, resumeStream, messages, status]);

  useEffect(() => {
    if (!dataStream?.length) {
      return;
    }

    const [dataPart] = dataStream;

    if (dataPart.type === "data-appendMessage") {
      const message = JSON.parse(dataPart.data);
      setMessages([...initialMessages, message]);
    }
  }, [dataStream, initialMessages, setMessages]);
}
