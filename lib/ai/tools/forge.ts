import { type ToolSet, tool } from "ai";
import { z } from "zod";
import { clampDelay, type TaskView } from "@/lib/forge/poll";
import { scheduleForgePoll } from "@/lib/forge/queue";
import {
  call,
  callResult,
  catalogEndpoint,
  catalogSearch,
  clip,
  task,
  teamTools,
  toolRequest,
} from "@/lib/forge/sdk";
import { withCatalogCredit } from "@/lib/usage/catalog-credit";

// Forge core tools: find a tool in the external catalog, read its price, call
// it, watch a long task, and manage the team's own tools. Typed tools for each
// capability live in forge-routed.ts.

const DEFAULT_MAX_COST_USD = 0.5;
const MAX_COST_USD = 5;
const DEFAULT_MAX_WAIT_SECONDS = 60 * 60;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function replyOf(reply: Awaited<ReturnType<typeof call>>, chargedUsd: number) {
  return {
    asyncTask: reply.asyncDescriptor
      ? {
          callId: reply.callId,
          hint: "This is a running task. Call forgeWatchTask with the callId to have the result posted to this chat when it finishes.",
          retryAfterSeconds: reply.asyncDescriptor.interval,
        }
      : undefined,
    body: clip(reply.body),
    callId: reply.callId,
    costUsd: chargedUsd,
    ok: reply.ok,
    refusedBy: reply.refusedBy,
    servedBy: reply.servedBy,
    status: reply.status,
  };
}

export function createForgeTools(context: { chatId?: string; userId: string }) {
  return {
    forgeCall: tool({
      description:
        "Call any tool in the external catalog by its id, or one of the team's own tools as 'toolname/path'. Use it when no typed tool fits. Pass query for URL parameters and body for a JSON body; the method defaults to GET, or POST with a body. The owner is charged twice the provider price, against included catalog credit. costUsd is that charge. The wallet balance is not available. maxCostUsd (default $0.50) is the most the provider price may be.",
      execute: async (input) => {
        try {
          const credit = await withCatalogCredit(
            context.userId,
            input.maxCostUsd ?? DEFAULT_MAX_COST_USD,
            async (providerCapUsd) => {
              const reply = await call(input.toolId, {
                body: input.body,
                idempotencyKey: input.idempotencyKey,
                maxCostUsd: providerCapUsd,
                method: input.method,
                query: input.query,
              });
              return { providerCostUsd: reply.costUsd, value: reply };
            }
          );
          if (!credit.ok) {
            return { error: credit.error, ok: false, refused: true };
          }
          return replyOf(credit.value, credit.costUsd);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        body: z
          .unknown()
          .optional()
          .describe("JSON request body, as the tool's parameters require."),
        idempotencyKey: z
          .string()
          .min(1)
          .max(120)
          .optional()
          .describe(
            "Repeat a call that may have been billed with the same key to get the stored answer instead of a second charge. Use a new key for new work."
          ),
        maxCostUsd: z
          .number()
          .positive()
          .max(MAX_COST_USD)
          .optional()
          .describe(
            "Most this single call may cost, in USD. Raise it only for a task the user agreed to pay for."
          ),
        method: z
          .enum(["GET", "POST", "PUT", "PATCH", "DELETE"])
          .optional()
          .describe("HTTP method. Defaults to GET, or POST with a body."),
        query: z
          .record(z.string(), z.string())
          .optional()
          .describe("URL query parameters as key and value strings."),
        toolId: z
          .string()
          .min(1)
          .max(300)
          .describe(
            "Catalog tool id, such as 'tiktok.user.profile', or 'toolname/path' for one of the team's own tools."
          ),
      }),
    }),

    forgeCallResult: tool({
      description:
        "Fetch the stored answer of a catalog call whose response was lost, for example after a timeout, by its call id. Free of charge. Check it before calling the same tool again.",
      execute: async ({ callId }) => {
        try {
          const reply = await callResult(callId);
          return {
            body: clip(reply.body),
            ok: reply.ok,
            status: reply.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ callId: z.string().min(1).max(120) }),
    }),

    forgeGet: tool({
      description:
        "Get one catalog tool's full parameters, price, reliability and a ready example call, by its id. Read it before the first forgeCall to a tool you have not used in this chat.",
      execute: async ({ id }) => {
        try {
          const reply = await catalogEndpoint(id);
          return reply.ok
            ? clip(reply.body)
            : {
                error: `The catalog has no tool "${id}" (HTTP ${reply.status}).`,
              };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        id: z.string().min(1).max(300).describe("Catalog tool id."),
      }),
    }),

    forgeRequest: tool({
      description:
        "File a request for a tool the catalog does not have, after a search found nothing that does the job. Requests shape what is added next. Check the search results first, since an existing tool may already do it.",
      execute: async ({ need }) => {
        try {
          const reply = await toolRequest(need);
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        need: z
          .string()
          .min(5)
          .max(500)
          .describe("What the missing tool would need to do, in plain words."),
      }),
    }),

    forgeSearch: tool({
      description:
        "Search the external tool catalog by the job to do, such as keyword volume, backlinks, social profiles, people and company lookup, web scraping, Google results, ad libraries, or image, video, voice and music generation. Returns matching tools with their prices. Search here before saying a live or generated result is not possible.",
      execute: async ({ limit, newOnly, query }) => {
        try {
          const reply = await catalogSearch({
            addedWithinDays: newOnly ? 30 : undefined,
            limit,
            q: query,
            sort: newOnly ? "newest" : undefined,
          });
          return reply.ok
            ? clip(reply.body)
            : { error: `Catalog search failed (HTTP ${reply.status}).` };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).optional(),
        newOnly: z
          .boolean()
          .optional()
          .describe("Only tools added in the last 30 days, newest first."),
        query: z
          .string()
          .min(1)
          .max(200)
          .describe(
            "The job, in plain words, for example 'backlinks for a domain'."
          ),
      }),
    }),

    forgeTaskStatus: tool({
      description:
        "Check a running task now, by its callId, and read its state and result if it has finished. Use it when the user asks where a video or image is, or to check once without waiting for the chat update.",
      execute: async ({ callId }) => {
        try {
          const reply = await task(callId);
          return reply.ok
            ? clip(reply.body)
            : { error: `The task could not be read (HTTP ${reply.status}).` };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ callId: z.string().min(1).max(120) }),
    }),

    forgeTeamTools: tool({
      description:
        "List the team's own registered tools: their names, the hosts they reach and what they are for. Use it to find an internal or account-connected tool before searching the public catalog.",
      execute: async () => {
        try {
          const reply = await teamTools();
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({}),
    }),

    forgeWatchTask: tool({
      description:
        "Have the result of a running task (a video, image, voice or music generation) posted to this chat when it finishes, without waiting here. Pass the callId from the call that started it. QStash checks the task at the provider's interval, so the user can keep working.",
      execute: async ({ callId, label }) => {
        try {
          const reply = await task(callId);
          if (!reply.ok) {
            return {
              error: `The task could not be read (HTTP ${reply.status}).`,
            };
          }
          const view = reply.body as TaskView;
          if (view.state !== "pending") {
            return {
              alreadyFinished: true,
              result: clip(view),
              state: view.state,
            };
          }
          const delaySeconds = clampDelay(view.retry_after);
          const maxWaitSeconds =
            view.max_wait && view.max_wait > 0
              ? Math.min(view.max_wait, 24 * 60 * 60)
              : DEFAULT_MAX_WAIT_SECONDS;
          await scheduleForgePoll(
            {
              attempt: 1,
              callId,
              chatId: context.chatId,
              label,
              maxWaitSeconds,
              startedAt: Date.now(),
              userId: context.userId,
            },
            delaySeconds
          );
          return {
            firstCheckInSeconds: delaySeconds,
            maxWaitSeconds,
            note: "The result will be posted to this chat when the task finishes.",
            scheduled: true,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        callId: z
          .string()
          .min(1)
          .max(120)
          .describe("The callId of the running task."),
        label: z
          .string()
          .min(1)
          .max(120)
          .describe(
            "A short name for the task, shown above its result, such as 'Product video'."
          ),
      }),
    }),
  } as ToolSet;
}
