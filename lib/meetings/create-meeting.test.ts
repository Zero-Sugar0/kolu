import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import { db } from "@/lib/db/queries";
import { meeting, meetingAgent, user } from "@/lib/db/schema";
import { createMeeting } from "@/lib/meetings/recall";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

type ToolLike = {
  execute?: (
    input: Record<string, unknown>,
    options: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;
};

describe("createMeeting purpose persistence", { skip: !hasDatabase }, () => {
  let userId = "";
  const originalFetch = globalThis.fetch;
  const recallBodies: Record<string, unknown>[] = [];

  before(async () => {
    process.env.AUTH_SECRET ??= "test-meeting-purpose-secret";
    process.env.RECALL_API_KEY ??= "test-recall-key";
    process.env.PUBLIC_API_BASE_URL ??= "https://app.example";
    const [created] = await db
      .insert(user)
      .values({
        email: `meeting-purpose-${Date.now()}@example.test`,
        name: "Jane Doe",
      })
      .returning({ id: user.id });
    userId = created.id;
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("recall.ai") && init?.body) {
        recallBodies.push(
          JSON.parse(String(init.body)) as Record<string, unknown>
        );
        return Promise.resolve(
          new Response(JSON.stringify({ id: `bot-${recallBodies.length}` }), {
            headers: { "Content-Type": "application/json" },
            status: 200,
          })
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    if (!userId) {
      return;
    }
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(meetingAgent).where(eq(meetingAgent.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("stores purpose fields and waits to introduce itself on an immediate join", async () => {
    const saved = await createMeeting(userId, {
      aiModel: "openai/gpt-6-luna",
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      purpose: "  last quarter's losses  ",
      purposeInstructions: "  Handle the questions. Do not agree a discount.  ",
      voiceModel: "flux-alexis-en",
    });
    assert.equal(saved.purpose, "last quarter's losses");
    assert.equal(
      saved.purposeInstructions,
      "Handle the questions. Do not agree a discount."
    );
    const body = recallBodies.at(-1) as {
      output_media: {
        audio: {
          config: { agent: { greeting?: string; think: { prompt: string } } };
        };
      };
    };
    assert.equal(body.output_media.audio.config.agent.greeting, undefined);
    assert.match(
      body.output_media.audio.config.agent.think.prompt,
      /Meeting purpose from the owner: last quarter's losses/
    );
    assert.match(
      body.output_media.audio.config.agent.think.prompt,
      /Handle the questions. Do not agree a discount./
    );
    assert.match(
      body.output_media.audio.config.agent.think.prompt,
      /I'm joining on Jane's behalf to discuss last quarter's losses/
    );
  });

  it("stores purpose on a scheduled join", async () => {
    const joinAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const saved = await createMeeting(userId, {
      aiModel: "openai/gpt-6-luna",
      joinAt,
      meetingUrl: "https://meet.google.com/sched-uled-mtg",
      purpose: "the renewal",
      voiceModel: "flux-alexis-en",
    });
    assert.equal(saved.status, "scheduled");
    assert.equal(saved.purpose, "the renewal");
  });

  it("uses a saved agent's custom greeting when the join has no topic", async () => {
    const [agent] = await db
      .insert(meetingAgent)
      .values({
        aiModel: "openai/gpt-6-luna",
        greeting: "Welcome, I will take notes.",
        name: "Support agent",
        userId,
        voiceModel: "flux-alexis-en",
      })
      .returning();
    await createMeeting(userId, {
      agentId: agent.id,
      aiModel: "openai/gpt-6-luna",
      meetingUrl: "https://meet.google.com/agent-meet-ing",
      voiceModel: "flux-alexis-en",
    });
    const body = recallBodies.at(-1) as {
      output_media: {
        audio: { config: { agent: { think: { prompt: string } } } };
      };
    };
    assert.match(
      body.output_media.audio.config.agent.think.prompt,
      /Welcome, I will take notes./
    );
  });

  it("passes validated purpose fields from meetingJoin for immediate and scheduled joins", async () => {
    const tools = createMeetingTools(userId) as unknown as Record<
      string,
      ToolLike
    >;
    const join = tools.meetingJoin.execute;
    assert.ok(join);
    const immediate = await join(
      {
        meetingUrl: "https://meet.google.com/tool-meet-ing",
        purpose: "last quarter's losses",
        purposeInstructions: "Do not agree a discount.",
      },
      {}
    );
    assert.equal(typeof immediate.meetingId, "string");
    const [immediateRow] = await db
      .select()
      .from(meeting)
      .where(eq(meeting.id, String(immediate.meetingId)));
    assert.equal(immediateRow?.purpose, "last quarter's losses");
    assert.equal(immediateRow?.purposeInstructions, "Do not agree a discount.");

    const scheduled = await join(
      {
        joinAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        meetingUrl: "https://meet.google.com/tool-sched-ule",
        purpose: "the renewal",
      },
      {}
    );
    const [scheduledRow] = await db
      .select()
      .from(meeting)
      .where(eq(meeting.id, String(scheduled.meetingId)));
    assert.equal(scheduledRow?.status, "scheduled");
    assert.equal(scheduledRow?.purpose, "the renewal");
  });
});
