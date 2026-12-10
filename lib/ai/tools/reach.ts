import { type ToolSet, tool } from "ai";
import { z } from "zod";
import {
  REACH_MARKUP,
  REACH_PRICING,
  reachCustomerPriceUsd,
  reachPriceForAgent,
} from "@/lib/reach/pricing";
import {
  clip,
  discover,
  getRun,
  inspect,
  providerCostFromRun,
  run,
  unitPriceUsd,
} from "@/lib/reach/sdk";
import {
  CATALOG_CREDIT_SHORT,
  withCatalogCredit,
} from "@/lib/usage/catalog-credit";

// Reach is a second catalog, next to Forge. They share one included credit.
// The agent never sees the wallet or the price it is charged.

const DEFAULT_MAX_COST_USD = 0.5;
const MAX_COST_USD = 5;

const provider = z.string().min(1).max(81);
const endpoint = z
  .string()
  .min(2)
  .max(300)
  .describe("Endpoint path from reachDiscover, starting with /.");

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function costCap(value: number | undefined) {
  return Math.min(value ?? DEFAULT_MAX_COST_USD, MAX_COST_USD);
}

export function createReachTools(userId: string): ToolSet {
  return {
    reachDiscover: tool({
      description:
        "Search the Reach catalog for an endpoint that can do a job, such as company news, people, reviews, or prices. Read the matches, then reachInspect one before running it. Prefer a tool the business already has when it covers the same job.",
      execute: async (input) => {
        try {
          const reply = await discover({
            limit: input.limit,
            query: input.query,
          });
          return {
            body: clip(reachPriceForAgent(reply.body)),
            ok: reply.ok,
            status: reply.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).optional(),
        query: z
          .string()
          .min(1)
          .max(200)
          .describe("What you need, in a few words."),
      }),
    }),

    reachInspect: tool({
      description:
        "Read one Reach endpoint's input schema, price, and notes before the first run. Use the provider and endpoint from reachDiscover. Do not guess parameters.",
      execute: async (input) => {
        try {
          const reply = await inspect(input);
          return {
            body: clip(reachPriceForAgent(reply.body)),
            ok: reply.ok,
            status: reply.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ endpoint, provider }),
    }),

    reachRun: tool({
      description:
        "Run a Reach catalog endpoint after reachInspect. Pass input that matches that schema. Refuses when the owner's price is above maxCostUsd. Prices shown to you are always the owner's price, which is twice the provider's (default $0.50) or the credit cannot cover it. If the run is still going, call reachRunStatus with the runId.",
      execute: async (input) => {
        try {
          const cap = costCap(input.maxCostUsd);
          const listed = await inspect({
            endpoint: input.endpoint,
            provider: input.provider,
          });
          if (!listed.ok) {
            return {
              body: clip(reachPriceForAgent(listed.body)),
              error: "Could not read the endpoint before running it.",
              ok: false,
              status: listed.status,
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
          const credit = await withCatalogCredit(
            userId,
            unit ?? cap / REACH_MARKUP,
            async (providerCapUsd) => {
              // The listed price must fit in what the credit can still cover.
              // Checked before the call, so nothing is charged when it does not.
              if (unit !== null && unit > providerCapUsd) {
                return { providerCostUsd: null, value: null };
              }
              const reply = await run({
                endpoint: input.endpoint,
                input: input.input,
                provider: input.provider,
              });
              return {
                providerCostUsd: providerCostFromRun(reply.body),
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
          const body = reply.body as { runId?: unknown };
          if (reply.status === 202) {
            return {
              body: clip(reachPriceForAgent(reply.body)),
              hint: "The run is still going. Call reachRunStatus with this runId.",
              pending: true,
              runId: typeof body.runId === "string" ? body.runId : undefined,
              status: reply.status,
            };
          }
          return {
            body: clip(reachPriceForAgent(reply.body)),
            ok: reply.ok,
            status: reply.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        endpoint,
        input: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Parameters from reachInspect. Omit when the schema is empty."
          ),
        maxCostUsd: z.number().positive().max(MAX_COST_USD).optional(),
        provider,
      }),
    }),

    reachRunStatus: tool({
      description:
        "Check a Reach run that was still going. Read status, output, and cost. An empty completed result means try another endpoint from reachDiscover before leaving the value blank.",
      execute: async (input) => {
        try {
          const reply = await getRun(input.runId);
          return {
            body: clip(reachPriceForAgent(reply.body)),
            ok: reply.ok,
            status: reply.status,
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
