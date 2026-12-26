import {
  type DecisionTransport,
  setDecisionTransportForTests,
} from "@/lib/decisions/client";

export const ENV_KEYS = [
  "AI_GATEWAY_API_KEY",
  "DECISIONS_ENABLED",
  "DECISIONS_SHADOW_MODE",
  "DECISION_MODEL",
  "DECISION_TIMEOUT_MS",
] as const;

export function snapshotEnv(): Record<string, string | undefined> {
  return Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
}

export function restoreEnv(saved: Record<string, string | undefined>): void {
  for (const key of ENV_KEYS) {
    const value = saved[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

export function enableDecisions(): void {
  process.env.DECISIONS_ENABLED = "1";
  process.env.AI_GATEWAY_API_KEY = "test-key";
  delete process.env.DECISIONS_SHADOW_MODE;
}

export type RecordedCall = {
  body: unknown;
  url: string;
};

export function mockDecisionTransport(
  handler: (body: unknown) => unknown | Promise<unknown>
): { calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const transport: DecisionTransport = async (url, init) => {
    const body = init.body ? JSON.parse(String(init.body)) : null;
    calls.push({ body, url });
    const payload = await handler(body);
    return new Response(JSON.stringify(payload), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  };
  setDecisionTransportForTests(transport);
  return { calls };
}

export function mockDecisionFailure(error: Error): { calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  setDecisionTransportForTests((url, init) => {
    const body = init.body ? JSON.parse(String(init.body)) : null;
    calls.push({ body, url });
    return Promise.reject(error);
  });
  return { calls };
}

export function resetDecisionTransport(): void {
  setDecisionTransportForTests(null);
}

export function predicateAnswers(values: Record<string, number>): {
  answers: { name: string; probability: number; type: "predicate" }[];
} {
  return {
    answers: Object.entries(values).map(([name, probability]) => ({
      name,
      probability,
      type: "predicate" as const,
    })),
  };
}
