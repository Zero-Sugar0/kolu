import { Client } from "@upstash/qstash";
import { backfillMemoryEmbeddings } from "@/lib/memory/backfill";
import {
  extractIdleMemory,
  ownersNeedingMemoryExtract,
} from "@/lib/memory/extract";
import { forEachSeq } from "@/lib/memory/seq";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

export const maxDuration = 300;

async function handler() {
  const backfill = await backfillMemoryEmbeddings();
  const owners = await ownersNeedingMemoryExtract();
  let extracted = 0;
  await forEachSeq(owners, async (userId) => {
    extracted += await extractIdleMemory(userId);
  });
  if (backfill.remaining > 0) {
    const origin = qstashCallbackOrigin();
    const token = process.env.QSTASH_TOKEN;
    if (origin && token) {
      const client = new Client({ token });
      await client.publishJSON({
        delay: 15,
        url: `${origin}/api/agent/memory-maintain`,
      });
    }
  }
  return Response.json({
    extracted,
    remaining: backfill.remaining,
    wrote: backfill.wrote,
  });
}

export const POST = verifyQStashAppRouter(handler);
