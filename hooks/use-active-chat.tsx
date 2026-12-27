"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { usePathname } from "next/navigation";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import useSWR, { useSWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import { useDataStream } from "@/components/chat/data-stream-provider";
import { getChatHistoryPaginationKey } from "@/components/chat/sidebar-history";
import { toast } from "@/components/chat/toast";
import type { VisibilityType } from "@/components/chat/visibility-selector";
import { useAutoResume } from "@/hooks/use-auto-resume";
import { useViewerType } from "@/hooks/use-viewer-type";
import { chatModels, DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { shouldContinueAfterQuestionnaire } from "@/lib/ai/questionnaire-continue";
import { viewerCanUseModel } from "@/lib/billing/access-rules";
import { billingRefusalFrom } from "@/lib/billing/chat-refusal";
import type { Vote } from "@/lib/db/schema";
import { YedError } from "@/lib/errors";
import {
  chatCountPollMs,
  chatHasMissionUpdate,
} from "@/lib/missions/chat-poll";
import { isNetworkFailure } from "@/lib/network-error";
import type { ChatMessage, WaitingStatusData } from "@/lib/types";
import { fetcher, fetchWithErrorHandlers, generateUUID } from "@/lib/utils";
import { createResumingFetch } from "@/lib/workflows/resumable-stream";

type ActiveChatContextValue = {
  chatId: string;
  messages: ChatMessage[];
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
  status: UseChatHelpers<ChatMessage>["status"];
  stop: UseChatHelpers<ChatMessage>["stop"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  networkError: boolean;
  addToolApprovalResponse: UseChatHelpers<ChatMessage>["addToolApprovalResponse"];
  addToolResult: UseChatHelpers<ChatMessage>["addToolResult"];
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  visibilityType: VisibilityType;
  isReadonly: boolean;
  isLoading: boolean;
  votes: Vote[] | undefined;
  currentModelId: string;
  setCurrentModelId: (id: string) => void;
  showCreditCardAlert: boolean;
  setShowCreditCardAlert: Dispatch<SetStateAction<boolean>>;
  responseErrorMessage: string | null;
};

const ActiveChatContext = createContext<ActiveChatContextValue | null>(null);

function extractChatId(pathname: string): string | null {
  const match = pathname.match(/\/chat\/([^/]+)/);
  return match ? match[1] : null;
}

export function ActiveChatProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { setDataStream, setWaitingStatus } = useDataStream();
  const { mutate } = useSWRConfig();

  const chatIdFromUrl = extractChatId(pathname);
  const isNewChat = !chatIdFromUrl;
  const newChatIdRef = useRef(generateUUID());
  const prevPathnameRef = useRef(pathname);

  if (isNewChat && prevPathnameRef.current !== pathname) {
    newChatIdRef.current = generateUUID();
  }
  prevPathnameRef.current = pathname;

  const chatId = chatIdFromUrl ?? newChatIdRef.current;

  // A new chat starts on a model this viewer can use, so the first message is not refused:
  // the default if they may use it, otherwise the first model on their list.
  const viewer = useViewerType();
  const [currentModelId, setCurrentModelId] = useState(() => {
    if (!viewer) {
      return DEFAULT_CHAT_MODEL;
    }
    if (viewerCanUseModel(viewer, DEFAULT_CHAT_MODEL)) {
      return DEFAULT_CHAT_MODEL;
    }
    return (
      chatModels.find((m) => viewerCanUseModel(viewer, m.id))?.id ??
      DEFAULT_CHAT_MODEL
    );
  });
  const currentModelIdRef = useRef(currentModelId);
  const continuedQuestionnairesRef = useRef(new Set<string>());
  useEffect(() => {
    currentModelIdRef.current = currentModelId;
  }, [currentModelId]);

  const [input, setInput] = useState("");
  const [showCreditCardAlert, setShowCreditCardAlert] = useState(false);
  const [responseErrorMessage, setResponseErrorMessage] = useState<
    string | null
  >(null);

  const messagesKey = isNewChat
    ? null
    : `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/messages?chatId=${chatId}`;
  const { data: chatData, isLoading } = useSWR(messagesKey, fetcher, {
    revalidateOnFocus: false,
  });

  // A cheap check of the saved message count while the tab is visible. SWR
  // stops it when the tab is hidden or the page is closed. The full history is
  // only fetched when the count goes up (see below).
  const { data: countData } = useSWR<{ count: number }>(
    isNewChat
      ? null
      : `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/messages/count?chatId=${chatId}`,
    fetcher,
    {
      refreshInterval: chatCountPollMs(chatData?.messages ?? []),
      revalidateOnFocus: chatHasMissionUpdate(chatData?.messages ?? []),
    }
  );

  const initialMessages: ChatMessage[] = isNewChat
    ? []
    : (chatData?.messages ?? []);
  const visibility: VisibilityType = isNewChat
    ? "private"
    : (chatData?.visibility ?? "private");

  const {
    error: sendError,
    messages,
    setMessages,
    sendMessage,
    status,
    stop: stopStream,
    regenerate,
    resumeStream,
    addToolApprovalResponse,
    addToolResult,
  } = useChat<ChatMessage>({
    generateId: generateUUID,
    id: chatId,
    messages: initialMessages,
    onData: (dataPart) => {
      if (dataPart.type === "data-waiting-status") {
        // ai@7.0.188 widens data part types to unknown; the type guard above
        // narrows the payload to WaitingStatusData.
        setWaitingStatus(dataPart.data as WaitingStatusData);
        return;
      }
      setDataStream((ds) => (ds ? ([...ds, dataPart] as typeof ds) : []));
    },
    onError: (error) => {
      const message = error.message || "";
      // A billing refusal: say why, and link to billing where the owner can fix it.
      const billing = billingRefusalFrom(message);
      if (billing) {
        setResponseErrorMessage(billing.message);
        toast({
          action: { href: "/billing", label: "Go to billing" },
          description: billing.message,
          type: "error",
        });
        return;
      }
      const isCreditCardError = message.includes(
        "AI Gateway requires a valid credit card on file to service requests"
      );
      const isSafeModelError =
        /^[A-Za-z0-9][A-Za-z0-9 .-]{0,79} couldn't respond\. Please try again or choose another model\.$/.test(
          message
        ) ||
        /^[A-Za-z0-9][A-Za-z0-9 .-]{0,79} requires AI Gateway credits\. Switch to a free-tier model or add credits\.$/.test(
          message
        );
      // Errors Yed raises itself (a message limit, a signed-out session) carry
      // their own friendly text. Anything else is hidden behind the generic line.
      const responseMessage =
        isCreditCardError || isSafeModelError || error instanceof YedError
          ? message
          : "Yed couldn't get a response from this model. Please try again or choose another model.";

      setResponseErrorMessage(responseMessage);
      if (isCreditCardError) {
        setShowCreditCardAlert(true);
      } else {
        toast({ description: responseMessage, type: "error" });
      }
    },
    onFinish: ({ message, isAbort, isError }) => {
      // A reply that ended with no parts is only "empty" when nothing cut it
      // short. Aborted and failed sends get their own message and a console line.
      if (isAbort || isError) {
        console.error("[chat] reply ended early", { isAbort, isError });
      }
      if (message.role === "assistant" && message.parts.length === 0) {
        const endedEarly = isAbort || isError;
        setResponseErrorMessage(
          (currentMessage) =>
            currentMessage ??
            (endedEarly
              ? "The reply stopped before it started. Please try again."
              : "The selected model returned an empty response. Please retry or choose another model.")
        );
      }
      mutate(unstable_serialize(getChatHistoryPaginationKey));
    },
    sendAutomaticallyWhen: ({ messages: currentMessages }) => {
      const lastMessage = currentMessages.at(-1);
      return (
        lastMessage?.parts?.some(
          (part) =>
            // Answers to the agent's questions continue the run straight away.
            (() => {
              const questionnaire = part as {
                output?: unknown;
                state?: string;
                toolCallId?: string;
                type: string;
              };
              if (!shouldContinueAfterQuestionnaire(questionnaire)) {
                return false;
              }
              const callId = questionnaire.toolCallId;
              if (!callId || continuedQuestionnairesRef.current.has(callId)) {
                return false;
              }
              continuedQuestionnairesRef.current.add(callId);
              return true;
            })() ||
            ("state" in part &&
              part.state === "approval-responded" &&
              "approval" in part &&
              (part.approval as { approved?: boolean })?.approved === true)
        ) ?? false
      );
    },
    transport: new DefaultChatTransport({
      api: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/chat`,
      fetch: createResumingFetch(fetchWithErrorHandlers),
      prepareSendMessagesRequest(request) {
        const lastMessage = request.messages.at(-1);
        const isToolApprovalContinuation =
          lastMessage?.role !== "user" ||
          request.messages.some((msg) =>
            msg.parts?.some((part) => {
              const { state } = part as { state?: string };
              return (
                state === "approval-responded" || state === "output-denied"
              );
            })
          );

        return {
          body: {
            id: request.id,
            ...(isToolApprovalContinuation
              ? { messages: request.messages }
              : { message: lastMessage }),
            selectedChatModel: currentModelIdRef.current,
            selectedVisibilityType: visibility,
            ...request.body,
          },
        };
      },
    }),
  });

  // Stop ends the browser's copy of the reply. The durable run keeps going on
  // the server unless it is cancelled too.
  const stop = useCallback(async () => {
    await stopStream().catch(() => undefined);
    await fetch(
      `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/chat/${encodeURIComponent(chatId)}/cancel`,
      { method: "POST" }
    ).catch(() => undefined);
  }, [chatId, stopStream]);

  useEffect(() => {
    if (status === "submitted" || status === "ready" || status === "error") {
      setWaitingStatus(undefined);
    }
    if (status === "submitted" || status === "streaming") {
      setResponseErrorMessage(null);
    }
  }, [status, setWaitingStatus]);

  const loadedChatIds = useRef(new Set<string>());

  if (isNewChat && !loadedChatIds.current.has(newChatIdRef.current)) {
    loadedChatIds.current.add(newChatIdRef.current);
  }

  useEffect(() => {
    if (loadedChatIds.current.has(chatId)) {
      return;
    }
    if (chatData?.messages) {
      loadedChatIds.current.add(chatId);
      setMessages(chatData.messages);
    }
  }, [chatId, chatData?.messages, setMessages]);

  // When the server has more saved messages than the page, reload the history
  // and show them. Only while no reply is in progress, so a streaming reply is
  // never replaced. Each new count is requested once.
  const requestedCountRef = useRef<number | null>(null);
  useEffect(() => {
    if (isNewChat || status !== "ready" || !countData || !messagesKey) {
      return;
    }
    const loaded = chatData?.messages?.length ?? 0;
    if (
      countData.count > loaded &&
      requestedCountRef.current !== countData.count
    ) {
      requestedCountRef.current = countData.count;
      mutate(messagesKey);
    }
  }, [chatData, countData, isNewChat, messagesKey, mutate, status]);

  useEffect(() => {
    if (isNewChat || status !== "ready" || !chatData?.messages) {
      return;
    }
    if (chatData.messages.length > messages.length) {
      setMessages(chatData.messages);
    }
  }, [chatData?.messages, isNewChat, messages.length, setMessages, status]);

  const prevChatIdRef = useRef(chatId);
  useEffect(() => {
    if (prevChatIdRef.current !== chatId) {
      prevChatIdRef.current = chatId;
      setResponseErrorMessage(null);
      if (isNewChat) {
        setMessages([]);
      }
    }
  }, [chatId, isNewChat, setMessages]);

  useEffect(() => {
    if (chatData && !isNewChat) {
      const cookieModel = document.cookie
        .split("; ")
        .find((row) => row.startsWith("chat-model="))
        ?.split("=")[1];
      if (cookieModel) {
        setCurrentModelId(decodeURIComponent(cookieModel));
      }
    }
  }, [chatData, isNewChat]);

  const hasAppendedQueryRef = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const query = params.get("query");
    if (query && !hasAppendedQueryRef.current) {
      hasAppendedQueryRef.current = true;
      window.history.replaceState(
        {},
        "",
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/chat/${chatId}`
      );
      sendMessage({
        parts: [{ text: query, type: "text" }],
        role: "user" as const,
      });
    }
  }, [sendMessage, chatId]);

  useAutoResume({
    autoResume: !isNewChat && !!chatData,
    initialMessages,
    messages,
    resumeStream,
    setMessages,
    status,
  });

  const isReadonly = isNewChat ? false : (chatData?.isReadonly ?? false);

  const { data: votes } = useSWR<Vote[]>(
    !isReadonly && messages.length >= 2
      ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/vote?chatId=${chatId}`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  // Only a send that never reached the server is retryable from the message.
  const networkError = status === "error" && isNetworkFailure(sendError);

  const value = useMemo<ActiveChatContextValue>(
    () => ({
      addToolApprovalResponse,
      addToolResult,
      chatId,
      currentModelId,
      input,
      isLoading: !isNewChat && isLoading,
      isReadonly,
      messages,
      networkError,
      regenerate,
      responseErrorMessage,
      sendMessage,
      setCurrentModelId,
      setInput,
      setMessages,
      setShowCreditCardAlert,
      showCreditCardAlert,
      status,
      stop,
      visibilityType: visibility,
      votes,
    }),
    [
      chatId,
      messages,
      setMessages,
      sendMessage,
      status,
      stop,
      regenerate,
      networkError,
      addToolApprovalResponse,
      addToolResult,
      input,
      visibility,
      isReadonly,
      isNewChat,
      isLoading,
      votes,
      currentModelId,
      showCreditCardAlert,
      responseErrorMessage,
    ]
  );

  return (
    <ActiveChatContext.Provider value={value}>
      {children}
    </ActiveChatContext.Provider>
  );
}

export function useActiveChat() {
  const context = useContext(ActiveChatContext);
  if (!context) {
    throw new Error("useActiveChat must be used within ActiveChatProvider");
  }
  return context;
}
