import "server-only";

import { embedMany, gateway } from "ai";
import { isTestEnvironment } from "@/lib/constants";

export const EMBEDDING_MODEL = "openai/text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

export function embeddingsConfigured(): boolean {
  if (isTestEnvironment) {
    return false;
  }
  return Boolean(
    process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_AI_GATEWAY_API_KEY
  );
}

export async function embedTexts(values: string[]): Promise<number[][] | null> {
  const cleaned = values.map((value) => value.trim()).filter(Boolean);
  if (cleaned.length === 0 || !embeddingsConfigured()) {
    return null;
  }
  try {
    const result = await embedMany({
      model: gateway.textEmbeddingModel(EMBEDDING_MODEL),
      values: cleaned,
    });
    return result.embeddings;
  } catch (error) {
    console.error(
      "[memory] embedding failed",
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

export async function embedOne(value: string): Promise<number[] | null> {
  const vectors = await embedTexts([value]);
  return vectors?.[0] ?? null;
}
