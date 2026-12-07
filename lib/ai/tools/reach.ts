import { type ToolSet, tool } from "ai";
import { z } from "zod";
import {
  balance,
  clip,
  discover,
  getRun,
  inspect,
  run,
  unitPriceUsd,
} from "@/lib/reach/sdk";

// Reach is a second catalog, next to Forge. Discover an endpoint, read its
// schema and price, then run it. Existing tools stay in place.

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

export function createReachTools(): ToolSet {
  return {
    reachBalance: tool({
      description:
        "Check the Reach catalog wallet before a batch of paid runs. Use it when cost matters. It does not spend.",
      execute: async () => {
        try {
          const reply = await balance();
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({}),
    }),

    reachDiscover: tool({
      description:
        "Search the Reach catalog for an endpoint that can do a job, such as company news, people, reviews, or prices. Read the matches, then reachInspect one before running it. Prefer a tool the business already has when it covers the same job.",
      execute: async (input) => {
        try {
          const reply = await discover({
            limit: input.limit,
            query: input.query,
          });
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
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
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ endpoint, provider }),
    }),

    reachRun: tool({
      description:
        "Run a Reach catalog endpoint after reachInspect. Pass input that matches that schema. Each run is billed. Refuses when the listed unit price is above maxCostUsd, which defaults to $0.50. If the run is still going, call reachRunStatus with the runId.",
      execute: async (input) => {
        try {
          const cap = costCap(input.maxCostUsd);
          const listed = await inspect({
            endpoint: input.endpoint,
            provider: input.provider,
          });
          if (!listed.ok) {
            return {
              body: clip(listed.body),
              error: "Could not read the endpoint before running it.",
              ok: false,
              status: listed.status,
            };
          }
          const unit = unitPriceUsd(listed.body);
          if (unit !== null && unit > cap) {
            return {
              error: `The listed price is $${unit}, above the $${cap} cap.`,
              ok: false,
              price: (listed.body as { price?: unknown }).price,
              refused: true,
            };
          }
          const reply = await run({
            endpoint: input.endpoint,
            input: input.input,
            provider: input.provider,
          });
          const body = reply.body as { runId?: unknown; status?: unknown };
          if (reply.status === 202) {
            return {
              body: clip(reply.body),
              hint: "The run is still going. Call reachRunStatus with this runId.",
              pending: true,
              runId: typeof body.runId === "string" ? body.runId : undefined,
              status: reply.status,
            };
          }
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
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
          return { body: clip(reply.body), ok: reply.ok, status: reply.status };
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
