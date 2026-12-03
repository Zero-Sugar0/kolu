import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { geolocation, ipAddress } from "@vercel/functions";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateId,
  isStepCount,
  streamText,
  toUIMessageStream,
} from "ai";
import { checkBotId } from "botid/server";
import { after } from "next/server";
import { createResumableStreamContext } from "resumable-stream";
import { start } from "workflow/api";
import { auth, type UserType } from "@/app/(auth)/auth";
import { buildChatTools, type ChatToolContext } from "@/lib/ai/chat-tools";
import { entitlementsByUserType } from "@/lib/ai/entitlements";
import { generateTitleFromUserMessage } from "@/lib/ai/generate-title";
import {
  allowedModelIds,
  chatModels,
  DEFAULT_CHAT_MODEL,
  getCapabilities,
  getModelAvailability,
  getReasoningProviderOptions,
} from "@/lib/ai/models";
import { toPersistedParts } from "@/lib/ai/persisted-parts";
import { type RequestHints, systemPrompt } from "@/lib/ai/prompts";
import { getLanguageModel } from "@/lib/ai/providers";
import {
  poolPrepareStep,
  toolHintsPrompt,
  withToolFinder,
} from "@/lib/ai/tool-pool";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import {
  CHUSKY_ENABLED,
  CHUSKY_GUIDE,
  chuskyApprovalRules,
} from "@/lib/ai/tools/chuskybrowser/for-user";
import {
  ensureDefaultMemoryFiles,
  listMemoryFiles,
} from "@/lib/business/memory-files";
import { getUserTimeZone, setUserTimeZone } from "@/lib/business/store";
import { isProductionEnvironment } from "@/lib/constants";
import {
  createStreamId,
  deleteChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  saveChat,
  saveMessages,
  updateChatTitleById,
  updateMessage,
  upsertMessage,
} from "@/lib/db/queries";
import type { DBMessage } from "@/lib/db/schema";
import { KoluError } from "@/lib/errors";
import { checkIpRateLimit } from "@/lib/ratelimit";
import type { ChatMessage, WaitingStatusData } from "@/lib/types";
import { convertToUIMessages, generateUUID } from "@/lib/utils";
import { durableChatTurn } from "@/lib/workflows/chat-turn";
import { createTextCheckpointTransform } from "@/lib/workflows/checkpoint-text";
import { bridgeToolManifest } from "@/lib/workflows/tool-bridge";
import { resolveToolManifestStep } from "@/lib/workflows/tool-steps";
import { type PostRequestBody, postRequestBodySchema } from "./schema";

export const maxDuration = 60;

const HEALTH_CHECK_DELAY_MS = 9000;

function isModelStreamActivity(chunk: { type: string }) {
  return !["start", "start-step", "finish-step", "finish", "raw"].includes(
    chunk.type
  );
}

function formatModelError(error: unknown, modelName: string) {
  const detail = error instanceof Error ? error.message : String(error);
  if (
    detail.includes(
      "AI Gateway requires a valid credit card on file to service requests"
    )
  ) {
    return "AI Gateway requires a valid credit card on file to service requests. Please visit https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%3Fmodal%3Dadd-credit-card to add a card and unlock your free credits.";
  }

  if (detail.includes("Free tier users do not have access to this model")) {
    return `${modelName} requires AI Gateway credits. Switch to a free-tier model or add credits.`;
  }

  return `${modelName} couldn't respond. Please try again or choose another model.`;
}

function getStreamContext() {
  try {
    return createResumableStreamContext({ waitUntil: after });
  } catch {
    return null;
  }
}

export { getStreamContext };

function isDurableChatEnabled() {
  return process.env.DURABLE_CHAT === "1";
}

// Steps per durable turn. The legacy path stops after 5 steps; a durable turn
// can run longer because each step is saved and retried on its own.
function durableChatMaxSteps() {
  const configured = Number(process.env.DURABLE_CHAT_MAX_STEPS);
  return Number.isInteger(configured) && configured > 0 ? configured : 40;
}

async function persistResumableStream(
  chatId: string,
  sseStream: ReadableStream<string>
) {
  if (!process.env.REDIS_URL) {
    return;
  }
  try {
    const streamContext = getStreamContext();
    if (streamContext) {
      const streamId = generateId();
      await createStreamId({ chatId, streamId });
      await streamContext.createNewResumableStream(streamId, () => sseStream);
    }
  } catch {
    /* non-critical */
  }
}

export async function POST(request: Request) {
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    requestBody = postRequestBodySchema.parse(json);
  } catch {
    return new KoluError("bad_request:api").toResponse();
  }

  try {
    const { id, message, messages, selectedChatModel, selectedVisibilityType } =
      requestBody;

    const [botIdResult, session] = await Promise.all([
      checkBotId().catch(() => null),
      auth(),
    ]);

    if (botIdResult?.isBot) {
      return new KoluError("forbidden:api").toResponse();
    }

    if (!session?.user) {
      return new KoluError("unauthorized:chat").toResponse();
    }

    const chatModel = allowedModelIds.has(selectedChatModel)
      ? selectedChatModel
      : DEFAULT_CHAT_MODEL;

    await checkIpRateLimit(ipAddress(request));

    const userType: UserType = session.user.type;

    const messageCount = await getMessageCountByUserId({
      differenceInHours: 1,
      id: session.user.id,
    });

    if (messageCount > entitlementsByUserType[userType].maxMessagesPerHour) {
      return new KoluError("rate_limit:chat").toResponse();
    }

    const isToolApprovalFlow = Boolean(messages);

    const chat = await getChatById({ id });
    let messagesFromDb: DBMessage[] = [];
    let titlePromise: Promise<string> | null = null;

    if (chat) {
      if (chat.userId !== session.user.id) {
        return new KoluError("forbidden:chat").toResponse();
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
      uiMessages = dbMessages.map((msg) => ({
        ...msg,
        parts: msg.parts.map((part) => {
          if (
            "toolCallId" in part &&
            approvalStates.has(String(part.toolCallId))
          ) {
            return { ...part, ...approvalStates.get(String(part.toolCallId)) };
          }
          return part;
        }),
      })) as ChatMessage[];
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

    const modelConfig = chatModels.find((m) => m.id === chatModel);
    const modelCapabilities = await getCapabilities();
    const capabilities = modelCapabilities[chatModel];
    const supportsTools = capabilities?.tools === true;

    const modelMessages = await convertToModelMessages(uiMessages);
    let modelErrorMessage: string | null = null;
    const assistantMessageId = isToolApprovalFlow ? undefined : generateUUID();

    if (assistantMessageId) {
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

    // Durable path (DURABLE_CHAT=1): the turn runs as a workflow run, and
    // this response reads its stream. Browser tools need approvals, which this
    // path does not handle yet, so they stay on the legacy path.
    if (
      isDurableChatEnabled() &&
      supportsTools &&
      !isToolApprovalFlow &&
      assistantMessageId
    ) {
      const durableProviderOptions = {
        ...(modelConfig?.gatewayOrder && {
          gateway: { order: modelConfig.gatewayOrder },
        }),
        ...getReasoningProviderOptions(modelConfig),
      };
      const durableContext: ChatToolContext = {
        chatId: id,
        includeChusky: false,
        modelId: chatModel,
        providerOptions: durableProviderOptions,
        supportsTools,
        timeZone: userTimeZone ?? undefined,
        userId: session.user.id,
        userType,
      };
      const appsForPrompt = await getAppsAgentTools(session.user.id);
      await ensureDefaultMemoryFiles(session.user.id);
      const memoryFiles = await listMemoryFiles(session.user.id);
      const manifest = await resolveToolManifestStep(durableContext);
      // Hint-only tools: the prompt needs descriptions, not execution.
      const hintTools = bridgeToolManifest(manifest, () => {
        throw new Error("Hint-only tools cannot run.");
      });
      const instructions = systemPrompt({
        hasAppsTools: Object.keys(appsForPrompt).length > 0,
        memoryFiles,
        requestHints,
        supportsTools,
        toolHints: toolHintsPrompt(hintTools),
      });

      const run = await start(durableChatTurn, [
        {
          context: durableContext,
          instructions,
          manifest,
          maxSteps: durableChatMaxSteps(),
          messages: modelMessages,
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
          writer.merge(
            run.readable
              .pipeThrough(createModelCallToUIChunkTransform())
              .pipeThrough(
                createTextCheckpointTransform((text) =>
                  updateMessage({
                    id: assistantMessageId,
                    parts: [
                      { text, type: "text" },
                      {
                        data: { status: "streaming" },
                        id: `stream-status-${assistantMessageId}`,
                        type: "data-streamStatus",
                      },
                    ],
                  })
                )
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
        generateId: () => assistantMessageId,
        onEnd: async ({
          messages: finishedMessages,
          outcome,
          isAborted,
          isCancelled,
        }) => {
          const finalStatus =
            isAborted || isCancelled
              ? "interrupted"
              : outcome.status === "failed"
                ? "failed"
                : outcome.status === "completed"
                  ? "completed"
                  : "interrupted";
          await Promise.all(
            finishedMessages
              .filter((finishedMessage) => finishedMessage.role === "assistant")
              .map((finishedMessage) => {
                let parts = toPersistedParts(finishedMessage.parts);
                if (parts.length === 0 && modelErrorMessage) {
                  parts = [{ text: modelErrorMessage, type: "text" as const }];
                } else if (finalStatus === "failed" && modelErrorMessage) {
                  parts = [
                    ...parts,
                    { text: `\n\n${modelErrorMessage}`, type: "text" as const },
                  ];
                }
                return upsertMessage({
                  message: {
                    attachments: [],
                    chatId: id,
                    createdAt: new Date(),
                    id: finishedMessage.id,
                    parts: [
                      ...parts,
                      {
                        data: { status: finalStatus },
                        id: `stream-status-${finishedMessage.id}`,
                        type: "data-streamStatus",
                      },
                    ],
                    role: finishedMessage.role,
                  },
                });
              })
          );
        },
        onError: (error) =>
          formatModelError(error, modelConfig?.name ?? chatModel),
      });

      return createUIMessageStreamResponse({
        consumeSseStream: ({ stream: sseStream }) =>
          persistResumableStream(id, sseStream),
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

        const appsTools = supportsTools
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
        const registeredTools = buildChatTools({
          apps: appsTools,
          context: {
            chatId: id,
            includeChusky: true,
            modelId: chatModel,
            providerOptions,
            supportsTools,
            timeZone: userTimeZone ?? undefined,
            userId: session.user.id,
            userType,
          },
          dataStream,
          session,
        });
        const tools = withToolFinder(registeredTools);

        const result = streamText({
          // Tool schemas go only to models the gateway reports as tool-capable
          // (see prepareStep). Sending them to a model without tool support
          // makes the provider reject the whole request.
          instructions: systemPrompt({
            hasAppsTools: Object.keys(appsTools).length > 0,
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
                await updateMessage({
                  id: assistantMessageId,
                  parts: [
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
          prepareStep: supportsTools
            ? poolPrepareStep(tools)
            : () => ({ activeTools: [] }),
          providerOptions,
          stopWhen: isStepCount(12),
          telemetry: {
            functionId: "stream-text",
            isEnabled: isProductionEnvironment,
          },
          toolApproval: chuskyApprovalRules,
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
            await upsertMessage({
              message: {
                attachments: [],
                chatId: id,
                createdAt: new Date(),
                id: finishedMessage.id,
                parts: getPersistedParts(finishedMessage),
                role: finishedMessage.role,
              },
            });
          })
        );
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
    const vercelId = request.headers.get("x-vercel-id");

    if (error instanceof KoluError) {
      return error.toResponse();
    }

    if (
      error instanceof Error &&
      error.message?.includes(
        "AI Gateway requires a valid credit card on file to service requests"
      )
    ) {
      return new KoluError("bad_request:activate_gateway").toResponse();
    }

    console.error("Unhandled error in chat API:", error, { vercelId });
    return new KoluError("offline:chat").toResponse();
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return new KoluError("bad_request:api").toResponse();
  }

  const session = await auth();

  if (!session?.user) {
    return new KoluError("unauthorized:chat").toResponse();
  }

  const chat = await getChatById({ id });

  if (chat?.userId !== session.user.id) {
    return new KoluError("forbidden:chat").toResponse();
  }

  const deletedChat = await deleteChatById({ id });

  return Response.json(deletedChat, { status: 200 });
}
