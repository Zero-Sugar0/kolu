import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseBrief } from "./brief";
import { EMPTY_ADDRESS } from "./business";
import {
  type AgentFields,
  buildCallConfig,
  PROMPT_BUDGET,
  THINK_LIVE,
} from "./prompt";

const agent: AgentFields = {
  apps: [],
  business: {
    address: "",
    addressParts: EMPTY_ADDRESS,
    currency: "",
    description: "We repair bicycles in Accra.",
    domain: "",
    hours: "",
    industry: "",
    name: "Pedal Works",
    policies: "",
  },
  greeting: "",
  mayDo: "",
  mayNotDo: "",
  name: "Ama",
  thinkModel: "claude-haiku-5-5",
  thinkProvider: "anthropic",
  transferNumber: "+233200000000",
  voice: "flux-alexis-en",
};
const now = new Date("2026-12-05T10:00:00.000Z");

describe("buildCallConfig", () => {
  it("sets the voice, the brain and the listener", () => {
    const config = buildCallConfig(agent, {
      callerNumber: "+233555000111",
      now,
    });
    assert.deepEqual(config.speak, {
      provider: {
        expressivity: 1,
        model: "flux-alexis-en",
        speed: 1.05,
        type: "deepgram",
        version: "v2",
      },
    });
    assert.deepEqual(config.think.provider, {
      model: "claude-haiku-5-5",
      type: "anthropic",
    });
    assert.equal(
      config.listen.provider &&
        (config.listen.provider as { model: string }).model,
      "flux-general-en"
    );
    assert.equal(config.transferNumber, "+233200000000");
  });

  it("puts the caller, the time and the business into the prompt", () => {
    const config = buildCallConfig(agent, {
      callerNumber: "+233555000111",
      now,
    });
    assert.match(config.think.prompt, /You are Ama/);
    assert.match(config.think.prompt, /We repair bicycles in Accra/);
    assert.match(config.think.prompt, /\+233555000111/);
    assert.match(config.think.prompt, /2026-12-05T10:00:00.000Z/);
    assert.match(config.think.prompt, /Current local time:/);
    assert.match(config.think.prompt, /owner's time zone/);
    assert.match(config.think.prompt, /take_message/);
    assert.match(config.think.prompt, /Use contractions/);
    assert.match(
      config.think.prompt,
      /work for the business, not for the people/
    );
    assert.match(
      config.think.prompt,
      /Never create, move or confirm a calendar event/
    );
  });

  it("speaks the saved business name in place of greeting variables", () => {
    const named = buildCallConfig(
      {
        ...agent,
        greeting: "Thanks for calling {{business_name}}. How can I help?",
      },
      { callerNumber: "", now }
    );
    assert.equal(
      named.greeting,
      "Thanks for calling Pedal Works. How can I help?"
    );
    const legacy = buildCallConfig(
      {
        ...agent,
        greeting: "Thanks for calling [Business name]. How can I help?",
      },
      { callerNumber: "", now }
    );
    assert.equal(
      legacy.greeting,
      "Thanks for calling Pedal Works. How can I help?"
    );
    const unnamed = buildCallConfig(
      {
        ...agent,
        business: { ...agent.business, name: "" },
        greeting: "Thanks for calling {{business_name}}. How can I help?",
      },
      { callerNumber: "", now }
    );
    assert.equal(unnamed.greeting, "Thanks for calling. How can I help?");
    assert.doesNotMatch(unnamed.greeting, /\{\{|\[|\]/);
  });

  it("falls back to safe defaults when the agent has none", () => {
    const config = buildCallConfig(
      { ...agent, thinkModel: "unknown", thinkProvider: "nope", voice: "" },
      { callerNumber: "", now }
    );
    assert.equal(config.think.provider.type, "anthropic");
    assert.equal(
      config.speak.provider &&
        (config.speak.provider as { model: string }).model,
      "flux-alexis-en"
    );
    assert.match(config.greeting, /thanks for calling/);
    assert.match(config.think.prompt, /Caller's number: unknown/);
  });

  it("replaces an old Aura voice with the default Flux voice", () => {
    const config = buildCallConfig(
      { ...agent, voice: "flux-alexis-en" },
      { callerNumber: "", now }
    );
    assert.equal(
      (config.speak.provider as { model: string }).model,
      "flux-alexis-en"
    );
  });

  it("sets sampling temperature except for models that reject it", () => {
    const openai = buildCallConfig(
      { ...agent, thinkModel: "gpt-4o-mini", thinkProvider: "open_ai" },
      { callerNumber: "", now }
    );
    assert.equal(
      (openai.think.provider as { temperature: number }).temperature,
      0.5
    );
    const claude5 = buildCallConfig(agent, { callerNumber: "", now });
    assert.equal("temperature" in claude5.think.provider, false);
    const gpt55 = buildCallConfig(
      { ...agent, thinkModel: "gpt-5.5", thinkProvider: "open_ai" },
      { callerNumber: "", now }
    );
    assert.equal("temperature" in gpt55.think.provider, false);
    const claude4 = buildCallConfig(
      {
        ...agent,
        thinkModel: "claude-haiku-4-5",
        thinkProvider: "anthropic",
      },
      { callerNumber: "", now }
    );
    assert.equal(
      (claude4.think.provider as { temperature: number }).temperature,
      0.5
    );
  });

  it("disables reasoning for OpenAI brains whose tools conflict with it", () => {
    const openai = buildCallConfig(
      { ...agent, thinkModel: "gpt-6-luna", thinkProvider: "open_ai" },
      { callerNumber: "", now }
    );
    assert.equal(
      (openai.think.provider as { reasoning_mode: string }).reasoning_mode,
      "none"
    );
    assert.equal(
      (openai.think.provider as { temperature: number }).temperature,
      0.5
    );
  });

  it("sets the Google API version for Gemini brains", () => {
    const gemini = buildCallConfig(
      {
        ...agent,
        thinkModel: "gemini-3.5-flash",
        thinkProvider: "google",
      },
      { callerNumber: "", now }
    );
    assert.equal(
      (gemini.think.provider as { version: string }).version,
      "ai-studio-v1beta"
    );
  });

  it("drops a transfer number when the owner cleared it", () => {
    const config = buildCallConfig(
      { ...agent, transferNumber: null },
      { callerNumber: "", now }
    );
    assert.equal(config.transferNumber, null);
  });
});

describe("buildPrompt direction and apps", () => {
  it("tells an inbound agent a caller phoned the business", () => {
    const config = buildCallConfig(agent, { callerNumber: "", now });
    assert.match(config.think.prompt, /A caller phoned Pedal Works/);
  });

  it("names the business and the purpose on an outbound call", () => {
    const config = buildCallConfig(agent, {
      brief: {
        endWhen: "",
        mustCollect: [],
        mustNotSay: [],
        mustSay: [],
        purpose: "Confirm Thursday's repair",
      },
      callerNumber: "",
      direction: "outbound",
      now,
    });
    assert.equal(
      config.greeting,
      "Hi, this is Ama, an automated business teammate calling for Pedal Works. Is now a good time to talk?"
    );
    assert.match(config.think.prompt, /did not call you/);
  });

  it("lists the apps the agent may use, and nothing else", () => {
    const withApps = buildCallConfig(
      { ...agent, apps: [{ name: "Stripe", slug: "stripe" }] },
      { callerNumber: "", now }
    );
    assert.match(
      withApps.think.prompt,
      /Apps you can use for Pedal Works: Stripe\./
    );
    const none = buildCallConfig(agent, { callerNumber: "", now });
    assert.match(none.think.prompt, /no access to any apps/);
  });
});

describe("speaking rules", () => {
  it("tells the agent that its reply is read aloud, with no tags or tool syntax", () => {
    const config = buildCallConfig(
      {
        ...agent,
        business: { ...agent.business },
      } as never,
      { callerNumber: "", now }
    );
    assert.match(config.think.prompt, /read aloud word for word/);
    assert.match(config.think.prompt, /Never write tags/);
    assert.match(
      config.think.prompt,
      /Never write a tool name, a function call/
    );
  });

  it("says phone numbers digit by digit and spells emails", () => {
    const config = buildCallConfig(
      { ...agent, business: { ...agent.business } } as never,
      { callerNumber: "", now }
    );
    assert.match(config.think.prompt, /say each digit separately/);
    assert.match(
      config.think.prompt,
      /spell the part before the at sign one character at a time/
    );
    assert.match(
      config.think.prompt,
      /Do not ask for information the caller has already given/
    );
  });
});

describe("Think Live restricted terms", () => {
  it("keeps tool names and markup out of the Think Live model's own lines", () => {
    for (const term of [
      "tool_call",
      "wrapper",
      "take_message",
      "end_call",
      "log_outcome",
    ]) {
      assert.ok(THINK_LIVE.restrictedTerms.includes(term as never), term);
    }
    assert.equal(THINK_LIVE.restrictedTerms.includes("human" as never), false);
    assert.equal(
      THINK_LIVE.restrictedTerms.includes("transfer_to_owner" as never),
      true
    );
  });

  it("does not restrict the spoken word human", () => {
    assert.equal(
      (THINK_LIVE.restrictedTerms as readonly string[]).includes("human"),
      false
    );
  });
});

describe("prompt size", () => {
  it("keeps the longest possible outbound prompt under Deepgram's cap, with room to spare", () => {
    const big = "x".repeat(5000);
    const brief = parseBrief({
      endWhen: "e".repeat(300),
      mustCollect: Array.from({ length: 5 }, () => "c".repeat(200)),
      mustNotSay: Array.from({ length: 5 }, () => "n".repeat(200)),
      mustSay: Array.from({ length: 5 }, () => "s".repeat(200)),
      purpose: "p".repeat(300),
    });
    const worst = {
      apps: Array.from({ length: 20 }, (_, i) => ({
        name: `App${i} ${"y".repeat(60)}`,
        slug: `app${i}`,
      })),
      business: {
        address: big,
        description: big,
        hours: "",
        name: big,
        phone: "",
        policies: big,
        timeZone: "UTC",
      },
      greeting: big,
      mayDo: big,
      mayNotDo: big,
      name: big,
      thinkModel: "claude-haiku-5-5",
      thinkProvider: "anthropic",
      voice: "flux-general-en",
    } as never;
    const outbound = buildCallConfig(worst, {
      brief,
      callerNumber: "+15550000000",
      direction: "outbound",
      now: new Date(),
    });
    const inbound = buildCallConfig(worst, {
      callerNumber: "+15550000000",
      now: new Date(),
    });
    assert.ok(
      outbound.think.prompt.length <= PROMPT_BUDGET,
      `outbound ${outbound.think.prompt.length}`
    );
    assert.ok(
      inbound.think.prompt.length <= PROMPT_BUDGET,
      `inbound ${inbound.think.prompt.length}`
    );
    assert.ok(outbound.think.prompt.includes("Never write a tool name"));
  });
});

describe("no false claims", () => {
  it("forbids claiming an action no tool confirmed, and tool markup in replies", () => {
    const config = buildCallConfig(
      { ...agent, business: { ...agent.business } } as never,
      { callerNumber: "", now }
    );
    assert.match(
      config.think.prompt,
      /Only say you did something after a tool confirms it/
    );
    assert.match(config.think.prompt, /Never write tool markup, tool names/);
    assert.match(config.think.prompt, /Never guess that a tool is available/);
  });
});

describe("core rules come first", () => {
  it("puts general tool-use rules before anything the owner wrote, for every tool", () => {
    const config = buildCallConfig(
      { ...agent, business: { ...agent.business } } as never,
      { callerNumber: "", now }
    );
    const { prompt } = config.think;
    const core = prompt.indexOf("Core rules.");
    const owner = prompt.indexOf("About the business:");
    assert.ok(
      core >= 0 && core < owner,
      "core rules must come before the owner's text"
    );
    assert.match(prompt, /Read before you write/);
    assert.match(prompt, /Never say you cannot do something and then do it/);
    assert.match(prompt, /ask one question with the options/);
    assert.match(prompt, /If a tool returns nothing or fails, say so\./);
    assert.match(prompt, /knowledgeSearch/);
    assert.match(prompt, /Act only on the exact details the caller agreed to/);
  });
});
