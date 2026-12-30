import { type ToolSet, tool } from "ai";
import { z } from "zod";
import { withForgeCharge } from "@/lib/forge/charge";
import { settleForgeCall } from "@/lib/forge/ledger";
import { clampDelay, type TaskView } from "@/lib/forge/poll";
import { forgePriceForAgent } from "@/lib/forge/pricing";
import { scheduleForgePoll } from "@/lib/forge/queue";
import { forgeReplyForAgent } from "@/lib/forge/reply";
import { listForgeResources } from "@/lib/forge/resources";
import { pageStoredResult } from "@/lib/forge/result";
import {
  call,
  callResult,
  catalogEndpoint,
  catalogSearch,
  clip,
  submitFeedback,
  submitMark,
  submitReview,
  task,
  teamTools,
  toolRequest,
} from "@/lib/forge/sdk";

// Forge core tools: find a tool in the external catalog, read its price, call
// it, watch a long task, and manage the team's own tools. Typed tools for each
// capability live in forge-routed.ts.

const DEFAULT_MAX_COST_USD = 0.5;
const MAX_COST_USD = 5;
const DEFAULT_MAX_WAIT_SECONDS = 60 * 60;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

async function settleIfFinished(
  userId: string,
  callId: string,
  view: TaskView
) {
  if (view.state === "pending") {
    return;
  }
  await settleForgeCall(userId, callId);
}

export function createForgeTools(context: { chatId?: string; userId: string }) {
  const { userId } = context;
  return {
    forgeCall: tool({
      description:
        "Call any tool in the external catalog by its id, or one of the team's own tools as 'toolname/path'. Use it when no typed tool fits. Pass query for URL parameters and body for a JSON body; the method defaults to GET, or POST with a body. To send a file the person sent or stored, such as an image, put the string 'stored-file:' followed by its url where a value expects the file's content, or 'stored-url:' followed by its url where the tool needs a public link (valid for one hour); it is replaced before the call. maxCostUsd (default $0.50) is the owner's maximum price for this call. Use route flash for a cheaper rough lookup, dailyFree to try the catalog's free daily option, and liveRefresh when a cached answer is not enough.",
      execute: async (input) => {
        try {
          const credit = await withForgeCharge(
            userId,
            input.maxCostUsd ?? DEFAULT_MAX_COST_USD,
            (providerCapUsd) =>
              call(input.toolId, {
                body: input.body,
                dailyFree: input.dailyFree,
                idempotencyKey: input.idempotencyKey,
                liveRefresh: input.liveRefresh,
                maxCostUsd: providerCapUsd,
                method: input.method,
                query: input.query,
                route: input.route,
                userId,
              })
          );
          if (!credit.ok) {
            return { error: credit.error, ok: false, refused: true };
          }
          return forgeReplyForAgent(credit.value);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        body: z
          .unknown()
          .optional()
          .describe(
            "JSON request body, as the tool's parameters require. A string value 'stored-file:<url>' is replaced with that file's content, and 'stored-url:<url>' with a short-lived public link to it."
          ),
        dailyFree: z
          .boolean()
          .optional()
          .describe(
            "Use the catalog's daily free option when the tool offers one. Leave it off unless a free call is enough."
          ),
        idempotencyKey: z
          .string()
          .min(1)
          .max(120)
          .optional()
          .describe(
            "Repeat a call that may have been billed with the same key to get the stored answer instead of a second charge. Use a new key for new work."
          ),
        liveRefresh: z
          .boolean()
          .optional()
          .describe(
            "Force a live call instead of a cheaper cached answer. Use it when the data must be current."
          ),
        maxCostUsd: z
          .number()
          .positive()
          .max(MAX_COST_USD)
          .optional()
          .describe(
            "Most this single call may cost the owner, in USD. Raise it only for a task the user agreed to pay for."
          ),
        method: z
          .enum(["GET", "POST", "PUT", "PATCH", "DELETE"])
          .optional()
          .describe("HTTP method. Defaults to GET, or POST with a body."),
        query: z
          .record(z.string(), z.string())
          .optional()
          .describe("URL query parameters as key and value strings."),
        route: z
          .enum(["pro", "flash"])
          .optional()
          .describe(
            "pro is the default checked route. flash is the cheaper rough lookup, without that check."
          ),
        toolId: z
          .string()
          .min(1)
          .max(300)
          .describe(
            "Catalog tool id, such as 'tiktok.user.profile', or 'toolname/path' for one of the team's own tools. Append :flash, :pro or :free when the catalog offers that variant."
          ),
      }),
    }),

    forgeCallResult: tool({
      description:
        "Fetch the stored answer of a catalog call whose response was lost, for example after a timeout, by its call id. Free of charge. Check it before calling the same tool again. Page a long answer with offset and maxChars, and keep only the fields or row count you need with fields and maxItems. If the result includes downloads, give the user the matching url.",
      execute: async ({ callId, fields, maxChars, maxItems, offset }) => {
        try {
          const reply = await callResult(callId, {
            fields,
            maxChars,
            maxItems,
            offset,
            userId,
          });
          return {
            body: pageStoredResult(reply.body, {
              fields,
              maxChars,
              maxItems,
              offset,
            }),
            downloads: forgeReplyForAgent(reply).downloads,
            ok: reply.ok,
            status: reply.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        callId: z.string().min(1).max(120),
        fields: z
          .array(z.string().min(1).max(200))
          .max(40)
          .optional()
          .describe(
            "Keep only these paths from the stored answer, such as items[].name."
          ),
        maxChars: z.number().int().min(1).max(24_000).optional(),
        maxItems: z.number().int().min(1).max(500).optional(),
        offset: z.number().int().min(0).optional(),
      }),
    }),

    forgeFeedback: tool({
      description:
        "Tell the catalog team about a problem or a suggestion: a wrong answer, a slow tool, a price, or a missing feature. Give the call ids and the tool id when it is about a specific call. This does not charge anything.",
      execute: async (input) => {
        try {
          const reply = await submitFeedback(
            {
              call_ids: input.callIds,
              category: input.category,
              endpoint_id: input.endpointId,
              message: input.message,
            },
            userId
          );
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        callIds: z.array(z.string().min(1).max(120)).max(100).optional(),
        category: z.enum(["quality", "pricing", "friction", "other"]),
        endpointId: z.string().max(200).optional(),
        message: z.string().min(1).max(2000),
      }),
    }),

    forgeGet: tool({
      description:
        "Get one catalog tool's full parameters, price, reliability and a ready example call, by its id. Prices shown are the owner's price. Read it before the first forgeCall to a tool you have not used in this chat. When the price varies, plan with price or usd_range rather than the headline quote.",
      execute: async ({ id }) => {
        try {
          const reply = await catalogEndpoint(id, userId);
          return reply.ok
            ? clip(forgePriceForAgent(reply.body))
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

    forgeMark: tool({
      description:
        "Record what you later learned about a call's answer: a bounced email, a number that was dead, a wrong company, or a row confirmed by another source. Mark only what you actually checked. Use item indexes and fields when only some rows are wrong. This helps the gateway choose better providers.",
      execute: async (input) => {
        try {
          const reply = await submitMark(
            {
              basis: input.basis,
              call_id: input.callId,
              checked: input.checked,
              evidence_call_id: input.evidenceCallId,
              items: input.items?.map((item) => ({
                field: item.field,
                index: item.index,
                verdict: item.verdict,
              })),
              note: input.note,
              replaces: input.replaces,
            },
            userId
          );
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        basis: z.enum(["bounced", "cross_checked", "user_said", "impression"]),
        callId: z.string().min(1).max(120),
        checked: z.number().int().min(0).max(100_000).optional(),
        evidenceCallId: z.string().max(120).optional(),
        items: z
          .array(
            z.object({
              field: z.string().max(60).optional(),
              index: z.number().int().min(0).max(10_000).optional(),
              verdict: z.enum([
                "correct",
                "wrong",
                "stale",
                "wrong_entity",
                "missing",
                "irrelevant",
                "duplicate",
                "other",
              ]),
            })
          )
          .max(200)
          .optional(),
        note: z.string().min(1).max(500).optional(),
        replaces: z.string().max(120).optional(),
      }),
    }),

    forgeRequest: tool({
      description:
        "File a request for a tool the catalog does not have, after a search found nothing that does the job. Requests shape what is added next. Check the search results first, since an existing tool may already do it.",
      execute: async ({ need }) => {
        try {
          const reply = await toolRequest(need, userId);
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

    forgeResources: tool({
      description:
        "List provider objects the catalog team already created, such as cloned voices. Filter by provider or kind when you know them. This does not charge anything and never returns keys or wallet details.",
      execute: async ({ kind, provider }) => {
        try {
          const reply = await listForgeResources({ kind, provider, userId });
          if ("error" in reply) {
            return reply;
          }
          return {
            body: clip(reply.body),
            ok: reply.ok,
            status: reply.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        kind: z.string().min(1).max(80).optional(),
        provider: z.string().min(1).max(80).optional(),
      }),
    }),

    forgeReview: tool({
      description:
        "Rate a catalog call's answer as useful, partly useful, not useful or not sure, with a short reason and, for partly or not useful results, the rows that were wrong. Use it after you have checked the answer, and give the basis of your check.",
      execute: async (input) => {
        try {
          const reply = await submitReview(
            {
              basis: input.basis,
              call_id: input.callId,
              reason: input.reason,
              rows: input.rows,
              usefulness: input.usefulness,
            },
            userId
          );
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        basis: z
          .enum(["impression", "bounced", "cross_checked", "user_said"])
          .optional(),
        callId: z.string().min(1).max(120),
        reason: z.string().min(1).max(200).optional(),
        rows: z
          .array(
            z.object({
              field: z.string().max(60),
              index: z.number().int().min(0).max(10_000),
              verdict: z.string().max(40),
            })
          )
          .max(200)
          .optional(),
        usefulness: z.enum(["useful", "partly", "not_useful", "not_sure"]),
      }),
    }),

    forgeSearch: tool({
      description:
        "Search the external tool catalog by the job to do, such as keyword volume, backlinks, social profiles, people and company lookup, web scraping, Google results, ad libraries, or image, video, voice and music generation. Returns matching tools with the owner's prices. Search here before saying a live or generated result is not possible. When a row's price varies, read price or usd_range.",
      execute: async ({ limit, newOnly, query }) => {
        try {
          const reply = await catalogSearch({
            addedWithinDays: newOnly ? 30 : undefined,
            limit,
            q: query,
            sort: newOnly ? "newest" : undefined,
            userId,
          });
          return reply.ok
            ? clip(forgePriceForAgent(reply.body))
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
        "Check a running task now, by its callId, and read its state and result if it has finished. Use it when the user asks where a video or image is, or to check once without waiting for the chat update. A finished task is billed at its final settled cost.",
      execute: async ({ callId }) => {
        try {
          const reply = await task(callId, userId);
          if (
            reply.ok &&
            typeof reply.body === "object" &&
            reply.body !== null
          ) {
            await settleIfFinished(userId, callId, reply.body as TaskView);
          }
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
          const reply = await teamTools(userId);
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({}),
    }),

    forgeWatchTask: tool({
      description:
        "Have the result of a running task (a video, image, voice or music generation) posted to this chat when it finishes, without waiting here. Pass the callId from the call that started it. The catalog checks the task at the provider's interval, so the user can keep working.",
      execute: async ({ callId, label }) => {
        try {
          const reply = await task(callId, userId);
          if (!reply.ok) {
            return {
              error: `The task could not be read (HTTP ${reply.status}).`,
            };
          }
          const view = reply.body as TaskView;
          if (view.state !== "pending") {
            await settleForgeCall(userId, callId);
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
              userId,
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
