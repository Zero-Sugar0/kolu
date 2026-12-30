import { randomUUID } from "node:crypto";
import { type ToolSet, tool } from "ai";
import { z } from "zod";
import {
  findReachChargeByKey,
  rememberPendingOrSettledCharge,
  settleReachRunFromBody,
} from "@/lib/reach/charge";
import {
  REACH_MARKUP,
  REACH_PRICING,
  reachCustomerPriceUsd,
  reachPriceForAgent,
} from "@/lib/reach/pricing";
import {
  catalogErrorCode,
  catalogErrorMessage,
  readRun,
  settlementCostFromRun,
} from "@/lib/reach/result";
import {
  clip,
  discover,
  getRun,
  inspect,
  listRuns,
  run,
  stopRun,
  unitPriceUsd,
  waitForRun,
} from "@/lib/reach/sdk";
import {
  CATALOG_CREDIT_SHORT,
  withCatalogCredit,
} from "@/lib/usage/catalog-credit";

// Reach is a second catalog, next to Forge. They share one included credit.
// The agent never sees the wallet or the price it is charged.

const DEFAULT_MAX_COST_USD = 0.5;
const MAX_COST_USD = 5;
const RUN_STATUSES = [
  "READY",
  "RUNNING",
  "STOPPING",
  "COMPLETED",
  "FAILED",
  "BLOCKED",
  "STOPPED",
  "TIMED_OUT",
] as const;
const TAGS = ["free", "promotion", "no-markup"] as const;

const provider = z.string().min(1).max(81);
const endpoint = z
  .string()
  .min(2)
  .max(300)
  .describe("Endpoint path from reachDiscover, starting with /.");
const params = z.record(z.string(), z.unknown());

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function costCap(value: number | undefined) {
  return Math.min(value ?? DEFAULT_MAX_COST_USD, MAX_COST_USD);
}

function priced(reply: { body: unknown; ok: boolean; status: number }) {
  return {
    body: clip(reachPriceForAgent(reply.body)),
    error: reply.ok
      ? undefined
      : (catalogErrorMessage(reply.body) ?? undefined),
    errorCode: catalogErrorCode(reply.body) ?? undefined,
    ok: reply.ok,
    status: reply.status,
  };
}

function runHints(body: unknown) {
  const view = readRun(body);
  if (view.pending && view.runId) {
    return {
      hint: "The run is still going. Call reachRunStatus with this runId.",
      pending: true,
      runId: view.runId,
    };
  }
  if (view.empty) {
    return {
      empty: true,
      hint: "This endpoint returned nothing. Try another endpoint from reachDiscover before leaving the value blank. An alternative of the same endpoint will come back empty too.",
    };
  }
  if (view.status === "BLOCKED") {
    return {
      hint: "The run was blocked before it started. Tell the owner. Do not retry the same call to get around the block.",
    };
  }
  if (view.stoppable && view.runId) {
    return {
      hint: "This run can be stopped with reachStopRun if it is no longer needed.",
      stoppable: true,
    };
  }
  return {};
}

export function createReachTools(userId: string): ToolSet {
  return {
    reachDiscover: tool({
      description:
        "Search the Reach catalog for an endpoint that can do a job, such as company news, people, reviews, or prices. Read the matches, including health, tags, and cheaper alternatives, then reachInspect one before running it. Prefer a tool the business already has when it covers the same job.",
      execute: async (input) => {
        try {
          const reply = await discover({
            category: input.category,
            excludeTags: input.excludeTags,
            flatten: input.flatten,
            includeUnavailable: input.includeUnavailable,
            limit: input.limit,
            minScore: input.minScore,
            query: input.query,
            readonly: input.readonly,
            tags: input.tags,
          });
          return priced(reply);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        category: z
          .string()
          .min(1)
          .max(60)
          .optional()
          .describe("Optional category id, such as twitter or social-media."),
        excludeTags: z
          .array(z.enum(TAGS))
          .optional()
          .describe("Drop endpoints that carry any of these tags."),
        flatten: z
          .boolean()
          .optional()
          .describe(
            "List every version of an endpoint, including free tiers and promotions, as its own card."
          ),
        includeUnavailable: z
          .boolean()
          .optional()
          .describe("Include endpoints that are currently in outage."),
        limit: z.number().int().min(1).max(50).optional(),
        minScore: z.number().min(0).max(2).optional(),
        query: z
          .string()
          .min(1)
          .max(200)
          .describe("What you need, in a few words."),
        readonly: z
          .boolean()
          .optional()
          .describe(
            "True keeps only endpoints that change nothing outside their response."
          ),
        tags: z
          .array(z.enum(TAGS))
          .optional()
          .describe(
            "Keep endpoints that carry any of these tags: free, promotion, no-markup."
          ),
      }),
    }),

    reachInspect: tool({
      description:
        "Read one Reach endpoint's input schema, price, health, notes, and alternatives before the first run. Use the provider and endpoint from reachDiscover. The schema splits pathParams, queryParams, and body. Do not guess parameters.",
      execute: async (input) => {
        try {
          const reply = await inspect(input);
          if (reply.status === 410) {
            return {
              ...priced(reply),
              error:
                catalogErrorMessage(reply.body) ??
                "This endpoint was retired. Discover an alternative.",
              retired: true,
            };
          }
          return priced(reply);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ endpoint, provider }),
    }),

    reachListRuns: tool({
      description:
        "List recent Reach runs, newest first. Use this to find a runId after a timeout, or to see whether a tagged job already ran. Free of charge.",
      execute: async (input) => {
        try {
          const reply = await listRuns({
            cursor: input.cursor,
            limit: input.limit,
            status: input.status,
            tag: input.tag,
          });
          return priced(reply);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        cursor: z.string().min(1).max(500).optional(),
        limit: z.number().int().min(1).max(50).optional(),
        status: z.enum(RUN_STATUSES).optional(),
        tag: z.string().min(1).max(128).optional(),
      }),
    }),

    reachRun: tool({
      description:
        "Run a Reach catalog endpoint after reachInspect. Put body fields in input, and pass queryParams or pathParams when inspect shows them. A flat input object is still treated as the body. Refuses when the owner's price is above maxCostUsd. Prices shown to you are always the owner's price. If the run is still going, call reachRunStatus with the runId. An empty completed result means try another endpoint.",
      execute: async (input) => {
        try {
          const cap = costCap(input.maxCostUsd);
          const listed = await inspect({
            endpoint: input.endpoint,
            provider: input.provider,
          });
          if (!listed.ok) {
            return {
              ...priced(listed),
              error:
                catalogErrorMessage(listed.body) ??
                "Could not read the endpoint before running it.",
              ok: false,
            };
          }
          // The cap is the owner's price. The provider's price is half of it.
          const unit = unitPriceUsd(listed.body);
          const ownerUnit = unit === null ? null : reachCustomerPriceUsd(unit);
          if (ownerUnit !== null && ownerUnit > cap) {
            return {
              error: `The listed price is $${ownerUnit}, above the $${cap} cap.`,
              ok: false,
              refused: true,
            };
          }
          const callerKey = input.idempotencyKey?.trim() || null;
          const idempotencyKey = callerKey || `reach-${randomUUID()}`;
          if (callerKey) {
            const existing = await findReachChargeByKey(userId, callerKey);
            if (existing) {
              const reply = await getRun(existing.runId);
              await settleReachRunFromBody(userId, reply.body);
              return {
                ...priced(reply),
                ...runHints(reply.body),
                ok: reply.ok || reply.status === 202 || reply.status === 408,
              };
            }
          }
          const credit = await withCatalogCredit(
            userId,
            unit ?? cap / REACH_MARKUP,
            async (providerCapUsd) => {
              // The listed price must fit in what the credit can still cover.
              // Checked before the call, so nothing is charged when it does not.
              if (unit !== null && unit > providerCapUsd) {
                return { providerCostUsd: null, value: null };
              }
              const started = await run({
                body: input.body,
                endpoint: input.endpoint,
                idempotencyKey,
                input: input.input,
                maxCostUsd: Math.min(providerCapUsd, cap / REACH_MARKUP),
                pathParams: input.pathParams,
                provider: input.provider,
                queryParams: input.queryParams,
                tag: input.tag,
              });
              const { runId } = readRun(started.body);
              const reply =
                started.status === 202 && runId
                  ? await waitForRun(runId)
                  : started;
              const { pending } = readRun(reply.body);
              return {
                deferSettlement: pending,
                providerCostUsd: pending
                  ? null
                  : (settlementCostFromRun(reply.body) ?? 0),
                value: reply,
              };
            },
            REACH_PRICING
          );
          if (!credit.ok) {
            return { error: credit.error, ok: false, refused: true };
          }
          if (credit.value === null) {
            return { error: CATALOG_CREDIT_SHORT, ok: false, refused: true };
          }
          const reply = credit.value;
          const { runId } = readRun(reply.body);
          if (runId) {
            await rememberPendingOrSettledCharge({
              hold: credit.hold ?? null,
              idempotencyKey: callerKey,
              runId,
              settled: !credit.hold,
              settledCustomerUsd: credit.hold ? null : credit.costUsd,
              userId,
            });
          }
          return {
            ...priced(reply),
            ...runHints(reply.body),
            ok: reply.ok || reply.status === 202 || reply.status === 408,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        body: params
          .optional()
          .describe("Body fields from reachInspect, when you split them out."),
        endpoint,
        idempotencyKey: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe(
            "Repeat a lost run with the same key to get the same result instead of a second charge."
          ),
        input: params
          .optional()
          .describe(
            "Parameters from reachInspect. A flat object is the body. You may also pass { body, queryParams, pathParams }. Omit when the schema is empty."
          ),
        maxCostUsd: z.number().positive().max(MAX_COST_USD).optional(),
        pathParams: params
          .optional()
          .describe("Path parameters from reachInspect, such as an id."),
        provider,
        queryParams: params
          .optional()
          .describe("Query-string parameters from reachInspect."),
        tag: z
          .string()
          .min(1)
          .max(128)
          .optional()
          .describe("Optional label so this run can be found later."),
      }),
    }),

    reachRunStatus: tool({
      description:
        "Check a Reach run that was still going. Read status, outcome, output, and cost. Pass output slice or outputOffset to read a large result in pieces. An empty completed result means try another endpoint from reachDiscover before leaving the value blank.",
      execute: async (input) => {
        try {
          const reply = await getRun(input.runId, {
            output: input.output,
            outputMaxBytes: input.outputMaxBytes,
            outputOffset: input.outputOffset,
          });
          await settleReachRunFromBody(userId, reply.body);
          return {
            ...priced(reply),
            ...runHints(reply.body),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        output: z
          .enum(["inline", "omit", "slice", "link"])
          .optional()
          .describe(
            "How to return a large output. slice reads one piece; pass outputOffset from the previous nextOutputOffset."
          ),
        outputMaxBytes: z.number().int().positive().max(65_536).optional(),
        outputOffset: z.number().int().min(0).optional(),
        runId: z.string().min(8).max(80),
      }),
    }),

    reachStopRun: tool({
      description:
        "Ask Reach to stop a run that is still going. Only do this when reachRunStatus shows stoppable: true. Then poll reachRunStatus until the run ends. Most stopped runs are not charged.",
      execute: async (input) => {
        try {
          const current = await getRun(input.runId, { output: "omit" });
          const view = readRun(current.body);
          if (!view.stoppable) {
            return {
              ...priced(current),
              error:
                "This run cannot be stopped. Poll reachRunStatus until it finishes.",
              ok: false,
            };
          }
          const reply = await stopRun(input.runId);
          const latest = await getRun(input.runId, { output: "omit" });
          await settleReachRunFromBody(userId, latest.body);
          return {
            ...priced(reply),
            hint: "The stop was requested. Call reachRunStatus until the run ends.",
            pending: true,
            runId: input.runId,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        runId: z.string().min(8).max(80),
      }),
    }),
  };
}
