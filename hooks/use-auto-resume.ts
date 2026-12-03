"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { useEffect, useRef } from "react";
import { useDataStream } from "@/components/chat/data-stream-provider";
import type { ChatMessage } from "@/lib/types";

export type UseAutoResumeParams = {
  autoResume: boolean;
  initialMessages: ChatMessage[];
  resumeStream: UseChatHelpers<ChatMessage>["resumeStream"];
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
};

export function useAutoResume({
  autoResume,
  initialMessages,
  resumeStream,
  setMessages,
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

    resumedMessageRef.current = resumeKey;
    resumeStream();
  }, [autoResume, resumeKey, resumeStream]);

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
