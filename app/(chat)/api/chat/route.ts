import { geolocation, ipAddress } from "@vercel/functions";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateId,
  hasToolCall,
  isStepCount,
  streamText,
  toUIMessageStream,
} from "ai";
import { checkBotId } from "botid/server";
import { after } from "next/server";
import { createResumableStreamContext } from "resumable-stream";
import { start } from "workflow/api";
import { auth, type UserType } from "@/app/(auth)/auth";
import { loadAgentContextParts } from "@/lib/ai/agent-context";
import {
  continuationAlreadyPersisted,
  lastAssistantMessageId,
} from "@/lib/ai/approval-continuation";
import {
  buildChatTools,
  type ChatToolContext,
  rememberPreloadedSkill,
} from "@/lib/ai/chat-tools";
import {
  continuationBaseCount,
  partsBeforeContinuation,
} from "@/lib/ai/continuation-parts";
import {
  compactDroppedHistory,
  renderCrossChannelContext,
} from "@/lib/ai/cross-channel";
import { maxMessagesPerHour } from "@/lib/ai/entitlements";
import { generateTitleFromUserMessage } from "@/lib/ai/generate-title";
import { withToolFinderFor } from "@/lib/ai/guest-tools";
import {
  droppedHistory,
  historyMessageText,
  trimHistory,
} from "@/lib/ai/history";
import { stallStopWhen } from "@/lib/ai/loop-guard";
import { formatModelError } from "@/lib/ai/model-errors";
import {
  allowedModelIds,
  chatModels,
  getCapabilities,
  getModelAvailability,
  getReasoningProviderOptions,
} from "@/lib/ai/models";
import { toPersistedParts } from "@/lib/ai/persisted-parts";
import {
  type RequestHints,
  systemPrompt,
  withContinuationInstruction,
} from "@/lib/ai/prompts";
import { getLanguageModel } from "@/lib/ai/providers";
import { mergeQuestionnaireAnswers } from "@/lib/ai/questionnaire-persist";
import { loadRecentWork } from "@/lib/ai/recent-work";
import { isApprovalExpired } from "@/lib/ai/tool-approvals";
import { poolPrepareStep, toolHintsPrompt } from "@/lib/ai/tool-pool";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import {
  CHUSKY_ENABLED,
  CHUSKY_GUIDE,
} from "@/lib/ai/tools/chuskybrowser/for-user";
import { resolveChatModel } from "@/lib/billing/access-rules";
import {
  checkChatCredits,
  releaseCredits,
  reserveCredits,
  stepCreditsFor,
} from "@/lib/billing/credits";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import {
  ensureDefaultMemoryFiles,
  listMemoryFiles,
} from "@/lib/business/memory-files";
import { getUserTimeZone, setUserTimeZone } from "@/lib/business/store";
import { takeSteers } from "@/lib/chat/steer";
import { claimChatTurn, releaseChatTurn } from "@/lib/chat/turn-lock";
import { isProductionEnvironment } from "@/lib/constants";
import {
  createStreamId,
  deleteChatById,
  getChatById,
  getMessageById,
  getMessageCountByUserId,
  getMessagesByChatId,
  saveChat,
  saveMessages,
  setLastChatId,
  updateChatTitleById,
  updateMessage,
  upsertMessage,
} from "@/lib/db/queries";
import type { DBMessage } from "@/lib/db/schema";
import { toolApprovalRulesFor } from "@/lib/decisions/chat-approval";
import {
  inboundChatSafety,
  inboundUserText,
} from "@/lib/decisions/inbound-safety";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import { YedError } from "@/lib/errors";
import { withLatestScreenshot } from "@/lib/files/screenshots";
import { inlineUploadedFiles } from "@/lib/files/uploads";
import { checkIpRateLimit } from "@/lib/ratelimit";
import type { ChatMessage, WaitingStatusData } from "@/lib/types";
import { recordUsage } from "@/lib/usage/usage";
import { convertToUIMessages, generateUUID } from "@/lib/utils";
import { createChatChunkTransform } from "@/lib/workflows/chat-chunks";
import { durableChatTurn } from "@/lib/workflows/chat-turn";
import { createTextCheckpointTransform } from "@/lib/workflows/checkpoint-text";
import {
  durableChatMaxSteps,
  isDurableChatEnabled,
} from "@/lib/workflows/durable-flag";
import { hasPersistableAssistantParts } from "@/lib/workflows/reply-parts";
import { DURABLE_RUN_HEADER } from "@/lib/workflows/resumable-stream";
import { bridgeToolManifest } from "@/lib/workflows/tool-bridge";
import { resolveToolManifestStep } from "@/lib/workflows/tool-steps";
import { type PostRequestBody, postRequestBodySchema } from "./schema";

export const maxDuration = 300;

const HEALTH_CHECK_DELAY_MS = 9000;

function isModelStreamActivity(chunk: { type: string }) {
  return !["start", "start-step", "finish-step", "finish", "raw"].includes(
    chunk.type
  );
}

function getStreamContext() {
  try {
    return createResumableStreamContext({ waitUntil: after });
  } catch {
    return null;
  }
}

export { getStreamContext };

export async function POST(request: Request) {
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    requestBody = postRequestBodySchema.parse(json);
  } catch {
    return new YedError("bad_request:api").toResponse();
  }

  let claimedTurn = false;
  let durableStarted = false;
  let turnId = "";
  let chatIdForLock = "";

  try {
    const { id, message, messages, selectedChatModel, selectedVisibilityType } =
      requestBody;
    chatIdForLock = id;

    const [botIdResult, session] = await Promise.all([
      checkBotId().catch(() => null),
      auth(),
    ]);

    if (botIdResult?.isBot) {
      return new YedError("forbidden:api").toResponse();
    }

    if (!session?.user) {
      return new YedError("unauthorized:chat").toResponse();
    }

    const userType: UserType = session.user.type;
    // A model the user may not use is refused, never swapped for another one.
    const modelChoice = resolveChatModel({
      allowedModelIds,
      selectedChatModel,
      userType,
    });
    if (!modelChoice.ok) {
      return new YedError(modelChoice.code).toResponse();
    }
    const chatModel = modelChoice.modelId;

    const plan =
      userType === "regular" ? await entitledPlanFor(session.user.id) : null;
    const hourlyLimit = maxMessagesPerHour(userType, plan);

    await checkIpRateLimit(ipAddress(request), hourlyLimit);

    const messageCount = await getMessageCountByUserId({
      differenceInHours: 1,
      id: session.user.id,
    });

    if (messageCount > hourlyLimit) {
      return new YedError(
        userType === "guest" ? "rate_limit:guest" : "rate_limit:chat"
      ).toResponse();
    }

    // Guests get only the guest model list. Owners need an active plan, a model on it,
    // and credits. This runs for every chat, so no path skips it.
    const gate = await checkChatCredits({
      modelId: chatModel,
      userId: session.user.id,
      userType,
    });
    if (!gate.ok) {
      return new YedError(gate.code).toResponse();
    }

    const isToolApprovalFlow = Boolean(messages);
    turnId = generateUUID();

    const chat = await getChatById({ id });
    let messagesFromDb: DBMessage[] = [];
    let titlePromise: Promise<string> | null = null;

    if (chat) {
      if (chat.userId !== session.user.id) {
        return new YedError("forbidden:chat").toResponse();
      }
      messagesFromDb = await getMessagesByChatId({ id });
    } else if (message?.role === "user") {
      await saveChat({
        id,
        title: "New chat",
        userId: session.user.id,
        visibility: selectedVisibilityType,
      });
      titlePromise = generateTitleFromUserMessage({ message });
    }

    if (!(await claimChatTurn({ chatId: id, turnId }))) {
      return Response.json(
        {
          error:
            "This chat already has a reply in progress. Wait for it to finish.",
        },
        { status: 409 }
      );
    }
    claimedTurn = true;

    if (message?.role === "user") {
      // Proactive results go to the chat the user last wrote in.
      await setLastChatId({ chatId: id, userId: session.user.id });
      const inboundSafety = await inboundChatSafety({
        chatId: id,
        text: inboundUserText(message.parts),
        userId: session.user.id,
      });
      if (inboundSafety.blocked) {
        return Response.json({ error: inboundSafety.refusal }, { status: 403 });
      }
    }

    // A finished approval continuation can be posted again if the browser still
    // holds the old approval-responded part. Do not run the tool or model twice.
    if (
      isToolApprovalFlow &&
      messages &&
      continuationAlreadyPersisted({
        incomingMessages: messages,
        savedMessages: convertToUIMessages(messagesFromDb),
      })
    ) {
      const resumeMessageId = lastAssistantMessageId(
        convertToUIMessages(messagesFromDb)
      );
      return createUIMessageStreamResponse({
        stream: createUIMessageStream({
          execute: ({ writer }) => {
            writer.write({
              ...(resumeMessageId ? { messageId: resumeMessageId } : {}),
              type: "start",
            });
            writer.write({ type: "finish" });
          },
          generateId: () => resumeMessageId ?? generateUUID(),
          onEnd: () => undefined,
        }),
      });
    }

    let uiMessages: ChatMessage[];

    if (isToolApprovalFlow && messages) {
      const dbMessages = convertToUIMessages(messagesFromDb);
      const approvalStates = new Map(
        messages.flatMap(
          (m) =>
            m.parts
              ?.filter(
                (p: Record<string, unknown>) =>
                  p.state === "approval-responded" ||
                  p.state === "output-denied"
              )
              .map((p: Record<string, unknown>) => [
                String(p.toolCallId ?? ""),
                p,
              ]) ?? []
        )
      );
      // When the server asked for each approval, from the stored message it was saved in.
      const requestedAt = new Map<string, Date>();
      for (const dbMessage of messagesFromDb) {
        for (const part of dbMessage.parts as Record<string, unknown>[]) {
          if (
            part.state === "approval-requested" &&
            typeof part.toolCallId === "string"
          ) {
            requestedAt.set(part.toolCallId, dbMessage.createdAt);
          }
        }
      }
      uiMessages = dbMessages.map((msg) => ({
        ...msg,
        parts: msg.parts.map((part) => {
          // Only a call the server is waiting on takes a decision. A client
          // cannot approve a call that never asked for approval.
          const { state } = part as { state?: string };
          if (
            "toolCallId" in part &&
            state === "approval-requested" &&
            approvalStates.has(String(part.toolCallId))
          ) {
            const response = approvalStates.get(String(part.toolCallId)) as
              | Record<string, unknown>
              | undefined;
            const asked = requestedAt.get(String(part.toolCallId));
            const toolName = String(part.type).replace(/^tool-/, "");
            // A late yes is refused: the call does not run, and the card shows why.
            if (
              (response?.approved === true ||
                (response?.approval as { approved?: boolean } | undefined)
                  ?.approved === true) &&
              asked &&
              isApprovalExpired(toolName, asked)
            ) {
              return {
                ...part,
                ...response,
                approval: {
                  ...(response?.approval as object | undefined),
                  approved: false,
                  reason: "Expired: the approval came too late to act on.",
                },
                state: "output-denied",
              };
            }
            return { ...part, ...response };
          }
          return part;
        }),
      })) as ChatMessage[];
      // Questionnaire answers arrive on the continuation the same way approvals
      // do. The saved copy is still waiting, so copy the answers across.
      uiMessages = mergeQuestionnaireAnswers(
        uiMessages,
        messages as ChatMessage[]
      );
    } else {
      uiMessages = [
        ...convertToUIMessages(messagesFromDb),
        message as ChatMessage,
      ];
    }

    const { longitude, latitude, city, country } = geolocation(request);
    const savedTimeZone = await getUserTimeZone(session.user.id);
    const detectedTimeZone = request.headers.get("x-vercel-ip-timezone");
    if (!savedTimeZone && detectedTimeZone) {
      try {
        await setUserTimeZone(session.user.id, detectedTimeZone);
      } catch (error) {
        console.warn("[chat] could not persist detected user time zone", error);
      }
    }
    const userTimeZone = savedTimeZone ?? detectedTimeZone ?? undefined;

    const requestHints: RequestHints = {
      city,
      country,
      latitude,
      longitude,
    };

    if (message?.role === "user") {
      await recordUsage({
        kind: "chat_message",
        quantity: 1,
        userId: session.user.id,
      });
      await saveMessages({
        messages: [
          {
            attachments: [],
            chatId: id,
            createdAt: new Date(),
            id: message.id,
            parts: message.parts,
            role: "user",
          },
        ],
      });
    }

    const latestUserText =
      message?.role === "user"
        ? historyMessageText(message as ChatMessage)
        : "";

    const modelConfig = chatModels.find((m) => m.id === chatModel);
    const modelCapabilities = await getCapabilities();
    const capabilities = modelCapabilities[chatModel];
    const supportsTools = capabilities?.tools === true;

    // The model gets the owner's uploads as bytes, and only the recent history
    // that fits its context. The saved chat is not changed.
    const modelInput = await inlineUploadedFiles(
      trimHistory(uiMessages),
      session.user.id
    );
    const modelMessages = await convertToModelMessages(modelInput);
    const compactedHistory = compactDroppedHistory(
      droppedHistory(uiMessages).map((item) => ({
        role: item.role,
        text: historyMessageText(item),
      }))
    );
    let modelErrorMessage: string | null = null;
    // Continuations reuse the waiting assistant message so the browser updates
    // that turn in place instead of drawing its earlier parts again.
    const assistantMessageId = isToolApprovalFlow
      ? lastAssistantMessageId(uiMessages)
      : generateUUID();

    if (assistantMessageId && !isToolApprovalFlow) {
      await saveMessages({
        messages: [
          {
            attachments: [],
            chatId: id,
            createdAt: new Date(),
            id: assistantMessageId,
            parts: [
              {
                data: { status: "streaming" },
                id: `stream-status-${assistantMessageId}`,
                type: "data-streamStatus",
              },
            ],
            role: "assistant",
          },
        ],
      });
    }

    // Durable path (the production default; DURABLE_CHAT=0 opts out): the turn
    // runs as a workflow run, and this response reads its stream. An approval
    // answer is a new run on the same assistant message. The decided approval
    // is saved first so the approved call is on record.
    const durableMessageId = assistantMessageId ?? generateUUID();
    if (isToolApprovalFlow) {
      const decided = uiMessages.filter((candidate) =>
        candidate.parts.some((part) => {
          const { state, type } = part as { state?: string; type?: string };
          return (
            state === "approval-responded" ||
            state === "output-denied" ||
            (type === "tool-askQuestionnaire" && state === "output-available")
          );
        })
      );
      await Promise.all(
        decided.map((candidate) => {
          const parts = toPersistedParts(candidate.parts);
          return updateMessage({
            id: candidate.id,
            parts: [
              ...parts,
              {
                data: { count: parts.length },
                type: "data-continuationBase",
              },
            ],
          });
        })
      );
    }
    if (isDurableChatEnabled() && supportsTools) {
      const durableProviderOptions = {
        ...(modelConfig?.gatewayOrder && {
          gateway: { order: modelConfig.gatewayOrder },
        }),
        ...getReasoningProviderOptions(modelConfig),
      };
      const durableContext: ChatToolContext = {
        chatId: id,
        includeChusky: true,
        modelId: chatModel,
        providerOptions: durableProviderOptions,
        supportsTools,
        timeZone: userTimeZone ?? undefined,
        userId: session.user.id,
        userType,
      };
      // Guests never get the Apps tools, so the agent does not see them at all.
      const appsForPrompt =
        userType === "guest" ? {} : await getAppsAgentTools(session.user.id);
      await ensureDefaultMemoryFiles(session.user.id);
      const memoryFiles = await listMemoryFiles(session.user.id);
      const manifest = await resolveToolManifestStep(durableContext);
      // Hint-only tools: the prompt needs descriptions, not execution.
      const hintTools = bridgeToolManifest(manifest, () => {
        throw new Error("Hint-only tools cannot run.");
      });
      const contextParts = await loadAgentContextParts(session.user.id);
      const recentWork = await loadRecentWork(session.user.id);
      const instructions = withContinuationInstruction(
        await withRoutedSkill(
          systemPrompt({
            agentContext: contextParts.stable,
            currentTime: [
              contextParts.currentTime,
              compactedHistory,
              renderCrossChannelContext({ memoryFiles, recent: recentWork }),
            ]
              .filter(Boolean)
              .join("\n\n"),
            hasAppsTools: Object.keys(appsForPrompt).length > 0,
            isGuest: userType === "guest",
            memoryFiles,
            requestHints,
            supportsTools,
            toolHints: [
              supportsTools && CHUSKY_ENABLED() ? CHUSKY_GUIDE : "",
              toolHintsPrompt(hintTools),
            ]
              .filter(Boolean)
              .join("\n"),
          }),
          latestUserText,
          { chatId: id, userId: session.user.id }
        ),
        isToolApprovalFlow
      );
      await rememberPreloadedSkill(session.user.id, id, instructions);
      durableContext.instructions = instructions;

      durableStarted = true;
      const run = await start(durableChatTurn, [
        {
          assistantMessageId: durableMessageId,
          context: durableContext,
          instructions,
          manifest,
          maxSteps: durableChatMaxSteps(),
          messages: modelMessages,
          modelName: modelConfig?.name ?? chatModel,
          turnId,
        },
      ]);

      const durableStream = createUIMessageStream({
        execute: async ({ writer }) => {
          writer.write({
            data: {
              message: "Waiting...",
              modelId: chatModel,
              modelName: modelConfig?.name ?? chatModel,
              phase: "waiting",
            },
            transient: true,
            type: "data-waiting-status",
          });
          // The run must keep flowing when the browser goes away, for example
          // on a reload. Cancelling the response would otherwise cancel the
          // run's stream, and the reply would stop before it is saved. One
          // branch goes to the browser. The other always drains the run, and
          // the stream route replays it on reconnect.
          const [toBrowser, keepRunFlowing] = run.readable.tee();
          keepRunFlowing.pipeTo(new WritableStream()).catch(() => undefined);
          writer.merge(
            toBrowser.pipeThrough(createChatChunkTransform()).pipeThrough(
              createTextCheckpointTransform(async (text) => {
                const [existing] = await getMessageById({
                  id: durableMessageId,
                });
                const prior = Array.isArray(existing?.parts)
                  ? (existing.parts as {
                      data?: { count?: unknown };
                      type?: string;
                    }[])
                  : [];
                const kept =
                  continuationBaseCount(prior) === null
                    ? []
                    : partsBeforeContinuation(prior);
                await updateMessage({
                  id: durableMessageId,
                  parts: [
                    ...kept,
                    { text, type: "text" },
                    {
                      data: { status: "streaming" },
                      id: `stream-status-${durableMessageId}`,
                      type: "data-streamStatus",
                    },
                  ],
                });
              })
            )
          );
          if (titlePromise) {
            try {
              const title = await titlePromise;
              writer.write({ data: title, type: "data-chat-title" });
              updateChatTitleById({ chatId: id, title });
            } catch {
              /* non-fatal */
            }
          }
        },
        generateId: () => durableMessageId,
        // The workflow saves the reply (persistDurableReplyStep). Saving here
        // too would overwrite it with whatever this response stream showed.
        onEnd: () => undefined,
        onError: (error) =>
          formatModelError(error, modelConfig?.name ?? chatModel),
      });

      // The run id is the resume handle: the stream route reads the run itself,
      // so no copy of the response is kept.
      await createStreamId({
        chatId: id,
        runId: run.runId,
        streamId: generateUUID(),
      });

      return createUIMessageStreamResponse({
        headers: { [DURABLE_RUN_HEADER]: run.runId },
        stream: durableStream,
      });
    }

    const stream = createUIMessageStream({
      execute: async ({ writer: dataStream }) => {
        const modelName = modelConfig?.name ?? chatModel;
        let hasModelActivity = false;
        let checkpointText = "";
        let lastCheckpointLength = 0;
        let healthCheckTimer: ReturnType<typeof setTimeout> | undefined;

        const clearHealthCheckTimer = () => {
          if (healthCheckTimer) {
            clearTimeout(healthCheckTimer);
          }
        };

        const writeWaitingStatus = (
          phase: WaitingStatusData["phase"],
          messageText: string
        ) => {
          if (hasModelActivity && phase !== "thinking") {
            return;
          }
          dataStream.write({
            data: {
              message: messageText,
              modelId: chatModel,
              modelName,
              phase,
            },
            transient: true,
            type: "data-waiting-status",
          });
        };

        writeWaitingStatus("waiting", "Waiting...");

        healthCheckTimer = setTimeout(() => {
          getModelAvailability(chatModel)
            .then((availability) => {
              if (availability === "impacted") {
                writeWaitingStatus(
                  "health",
                  `${modelName} may be slow or unavailable right now...`
                );
              } else {
                writeWaitingStatus("still-waiting", "Still waiting...");
              }
            })
            .catch(() => {
              writeWaitingStatus("still-waiting", "Still waiting...");
            });
        }, HEALTH_CHECK_DELAY_MS);

        const markModelActive = () => {
          if (hasModelActivity) {
            return;
          }
          hasModelActivity = true;
          clearHealthCheckTimer();
          writeWaitingStatus("thinking", "Thinking...");
        };

        const stopWaitingStatus = () => {
          hasModelActivity = true;
          clearHealthCheckTimer();
        };

        // Guests never get the Apps tools, so the agent does not see them at all.
        const appsTools =
          supportsTools && userType !== "guest"
            ? await getAppsAgentTools(session.user.id)
            : {};
        let memoryFiles: Awaited<ReturnType<typeof listMemoryFiles>> = [];
        if (supportsTools) {
          await ensureDefaultMemoryFiles(session.user.id);
          memoryFiles = await listMemoryFiles(session.user.id);
        }
        const providerOptions = {
          ...(modelConfig?.gatewayOrder && {
            gateway: { order: modelConfig.gatewayOrder },
          }),
          ...getReasoningProviderOptions(modelConfig),
        };
        // Every tool is registered here. The model sees hints for the rest
        // and loads full schemas with findTools (see lib/ai/tool-pool.ts).
        const toolContext = {
          chatId: id,
          includeChusky: true,
          instructions: "",
          modelId: chatModel,
          providerOptions,
          supportsTools,
          timeZone: userTimeZone ?? undefined,
          userId: session.user.id,
          userType,
        };
        const registeredTools = buildChatTools({
          apps: appsTools,
          context: toolContext,
          dataStream,
          session,
        });
        const tools = withToolFinderFor(registeredTools, userType);

        // Credits reserved for the step about to run. Released if that step errors, so a
        // failed step is not charged.
        let pendingReservation: { credits: number; periodStart: Date } | null =
          null;
        const result = streamText({
          // The client's Stop aborts this request, which stops the model call.
          abortSignal: request.signal,
          // Tool schemas go only to models the gateway reports as tool-capable
          // (see prepareStep). Sending them to a model without tool support
          // makes the provider reject the whole request.
          instructions: await (async () => {
            const routed = withContinuationInstruction(
              await withRoutedSkill(
                systemPrompt({
                  agentContext: (await loadAgentContextParts(session.user.id))
                    .stable,
                  currentTime: [
                    (await loadAgentContextParts(session.user.id)).currentTime,
                    compactedHistory,
                  ]
                    .filter(Boolean)
                    .join("\n\n"),
                  hasAppsTools: Object.keys(appsTools).length > 0,
                  isGuest: userType === "guest",
                  memoryFiles,
                  requestHints,
                  supportsTools,
                  toolHints: [
                    supportsTools && CHUSKY_ENABLED() ? CHUSKY_GUIDE : "",
                    toolHintsPrompt(tools),
                  ]
                    .filter(Boolean)
                    .join("\n"),
                }),
                message?.role === "user"
                  ? historyMessageText(message as ChatMessage)
                  : "",
                { chatId: id, userId: session.user.id }
              ),
              isToolApprovalFlow
            );
            await rememberPreloadedSkill(session.user.id, id, routed);
            toolContext.instructions = routed;
            return routed;
          })(),
          messages: modelMessages,
          model: getLanguageModel(chatModel),
          onAbort() {
            stopWaitingStatus();
          },
          async onChunk({ chunk }) {
            if (isModelStreamActivity(chunk)) {
              markModelActive();
            }

            if (chunk.type === "text-delta" && assistantMessageId) {
              checkpointText += chunk.text;

              // Save the first text delta immediately, then checkpoint every
              // 48 characters to bound the amount lost on abrupt termination.
              if (
                checkpointText.length > 0 &&
                (lastCheckpointLength === 0 ||
                  checkpointText.length - lastCheckpointLength >= 48)
              ) {
                lastCheckpointLength = checkpointText.length;
                const [existing] = await getMessageById({
                  id: assistantMessageId,
                });
                const prior = Array.isArray(existing?.parts)
                  ? (existing.parts as {
                      data?: { count?: unknown };
                      type?: string;
                    }[])
                  : [];
                const kept =
                  continuationBaseCount(prior) === null
                    ? []
                    : partsBeforeContinuation(prior);
                await updateMessage({
                  id: assistantMessageId,
                  parts: [
                    ...kept,
                    { text: checkpointText, type: "text" },
                    {
                      data: { status: "streaming" },
                      id: `stream-status-${assistantMessageId}`,
                      type: "data-streamStatus",
                    },
                  ],
                });
              }
            }
          },
          onEnd() {
            stopWaitingStatus();
          },
          onError({ error }) {
            stopWaitingStatus();

            if (pendingReservation) {
              const failed = pendingReservation;
              pendingReservation = null;
              releaseCredits({
                credits: failed.credits,
                periodStart: failed.periodStart,
                userId: session.user.id,
              }).catch((releaseError) =>
                console.error("[chat] could not release credits", releaseError)
              );
            }

            const errorDetails =
              error && typeof error === "object"
                ? (error as Record<string, unknown>)
                : {};

            console.error("[chat] streamText provider error", {
              cause: errorDetails.cause,
              errorName: error instanceof Error ? error.name : typeof error,
              isRetryable: errorDetails.isRetryable,
              message: error instanceof Error ? error.message : String(error),
              modelId: chatModel,
              modelName,
              requestId: request.headers.get("x-vercel-id"),
              responseBody: errorDetails.responseBody,
              statusCode: errorDetails.statusCode,
              url: errorDetails.url,
            });
          },
          // A step that finishes keeps its reserved credits. Every step is reserved
          // before it runs, including steps that call tools.
          onStepFinish: () => {
            pendingReservation = null;
          },
          prepareStep: async (step) => {
            if (userType === "regular") {
              const credits = stepCreditsFor(chatModel);
              const reservation = await reserveCredits({
                credits,
                userId: session.user.id,
              });
              if (!reservation.ok) {
                // Throwing ends the reply before the model runs, so no step goes unpaid.
                throw new Error(reservation.code);
              }
              pendingReservation = {
                credits,
                periodStart: reservation.periodStart,
              };
            }
            // Messages the person sent during this reply join the conversation
            // here, at the start of the next model step.
            const steered = await takeSteers({
              chatId: id,
              userId: session.user.id,
            });
            const stepMessages =
              steered.length > 0
                ? [
                    ...step.messages,
                    ...steered.map((row) => ({
                      content: [{ text: row.text, type: "text" as const }],
                      role: "user" as const,
                    })),
                  ]
                : step.messages;
            return {
              ...(supportsTools
                ? poolPrepareStep(tools)(step)
                : { activeTools: [] }),
              messages: await withLatestScreenshot(
                stepMessages,
                session.user.id
              ),
            };
          },
          providerOptions,
          repairToolCall: repairInvalidToolInput,
          stopWhen: [
            isStepCount(durableChatMaxSteps()),
            hasToolCall("askQuestionnaire"),
            stallStopWhen(),
          ],
          telemetry: {
            functionId: "stream-text",
            isEnabled: isProductionEnvironment,
          },
          toolApproval: toolApprovalRulesFor(
            session.user.id,
            Object.keys(tools),
            id,
            latestUserText
          ),
          tools,
        });

        dataStream.merge(
          toUIMessageStream({
            // Every chat model in the picker is a reasoning model, so always
            // stream reasoning to the UI. Capability lookups can fail silently
            // and would otherwise hide reasoning output.
            onError: (error) => {
              console.error("[chat] model response stream failed", {
                chatModel,
                error,
              });
              modelErrorMessage = formatModelError(error, modelName);
              return modelErrorMessage;
            },
            sendReasoning: true,
            stream: result.stream,
          })
        );

        if (titlePromise) {
          try {
            const title = await titlePromise;
            dataStream.write({ data: title, type: "data-chat-title" });
            updateChatTitleById({ chatId: id, title });
          } catch {
            /* non-fatal */
          }
        }
      },
      generateId: () => assistantMessageId ?? generateUUID(),
      onEnd: async ({
        messages: finishedMessages,
        outcome,
        isAborted,
        isCancelled,
        responseMessage,
      }) => {
        const messagesToPersist =
          finishedMessages.length > 0 ? finishedMessages : [responseMessage];
        const lastAssistantMessage = [...messagesToPersist]
          .reverse()
          .find((finishedMessage) => finishedMessage.role === "assistant");

        if (lastAssistantMessage?.parts.length === 0 && !modelErrorMessage) {
          modelErrorMessage = `${modelConfig?.name ?? chatModel} returned an empty response. Please retry or choose another model.`;
        }

        const finalStatus =
          isAborted || isCancelled
            ? "interrupted"
            : outcome.status === "failed"
              ? "failed"
              : outcome.status === "completed"
                ? "completed"
                : "interrupted";

        const getPersistedParts = (
          finishedMessage: (typeof messagesToPersist)[number]
        ) => {
          let parts = toPersistedParts(finishedMessage.parts);

          if (
            finishedMessage.id === lastAssistantMessage?.id &&
            modelErrorMessage
          ) {
            if (parts.length === 0) {
              parts = [{ text: modelErrorMessage, type: "text" as const }];
            } else if (finalStatus === "failed") {
              parts = [
                ...parts,
                { text: `\n\n${modelErrorMessage}`, type: "text" as const },
              ];
            }
          }

          if (finishedMessage.role === "assistant") {
            parts = [
              ...parts,
              {
                data: { status: finalStatus },
                id: `stream-status-${finishedMessage.id}`,
                type: "data-streamStatus",
              },
            ];
          }

          return parts;
        };

        await Promise.all(
          messagesToPersist.map(async (finishedMessage) => {
            const parts = getPersistedParts(finishedMessage);
            // Approval continuations can finish with only stream status.
            // Saving that message leaves a blank bubble after refresh.
            if (
              finishedMessage.role === "assistant" &&
              finalStatus === "completed" &&
              !modelErrorMessage &&
              !hasPersistableAssistantParts(parts)
            ) {
              return;
            }
            await upsertMessage({
              message: {
                attachments: [],
                chatId: id,
                createdAt: new Date(),
                id: finishedMessage.id,
                parts,
                role: finishedMessage.role,
              },
            });
          })
        );
        await releaseChatTurn({ chatId: id, turnId });
      },
      onError: (error) => {
        const errorDetails = error as Record<string, unknown> | undefined;
        console.error("[chat] model stream failed", {
          cause: errorDetails?.cause,
          chatModel,
          errorName: errorDetails?.name,
          isRetryable: errorDetails?.isRetryable,
          message: errorDetails?.message,
          responseBody: errorDetails?.responseBody,
          statusCode: errorDetails?.statusCode,
          url: errorDetails?.url,
        });
        const formattedError = formatModelError(
          error,
          modelConfig?.name ?? chatModel
        );
        modelErrorMessage = formattedError;
        return formattedError;
      },
      originalMessages: isToolApprovalFlow ? uiMessages : undefined,
    });

    return createUIMessageStreamResponse({
      async consumeSseStream({ stream: sseStream }) {
        if (!process.env.REDIS_URL) {
          return;
        }
        try {
          const streamContext = getStreamContext();
          if (streamContext) {
            const streamId = generateId();
            await createStreamId({ chatId: id, streamId });
            await streamContext.createNewResumableStream(
              streamId,
              () => sseStream
            );
          }
        } catch {
          /* non-critical */
        }
      },
      stream,
    });
  } catch (error) {
    if (claimedTurn && !durableStarted && chatIdForLock && turnId) {
      await releaseChatTurn({ chatId: chatIdForLock, turnId }).catch(
        () => undefined
      );
    }
    const vercelId = request.headers.get("x-vercel-id");

    if (error instanceof YedError) {
      return error.toResponse();
    }

    if (
      error instanceof Error &&
      error.message?.includes(
        "AI Gateway requires a valid credit card on file to service requests"
      )
    ) {
      return new YedError("bad_request:activate_gateway").toResponse();
    }

    console.error("Unhandled error in chat API:", error, { vercelId });
    return new YedError("offline:chat").toResponse();
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return new YedError("bad_request:api").toResponse();
  }

  const session = await auth();

  if (!session?.user) {
    return new YedError("unauthorized:chat").toResponse();
  }

  const chat = await getChatById({ id });

  if (chat?.userId !== session.user.id) {
    return new YedError("forbidden:chat").toResponse();
  }

  const deletedChat = await deleteChatById({ id });

  return Response.json(deletedChat, { status: 200 });
}
