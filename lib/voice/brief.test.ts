import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appSlugsForCall,
  BRIEF_LIMITS,
  outboundDisclosure,
  parseBrief,
  renderBriefSection,
} from "@/lib/voice/brief";
import { EMPTY_ADDRESS } from "@/lib/voice/business";
import {
  checkOutboundCaps,
  isWithinCallingHours,
} from "@/lib/voice/outbound-policy";
import { buildCallConfig } from "@/lib/voice/prompt";

const agent = {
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
  greeting: "Hello",
  mayDo: "",
  mayNotDo: "",
  name: "Reminder",
  thinkModel: "claude-haiku-5-5",
  thinkProvider: "anthropic",
  transferNumber: null,
  voice: "flux-alexis-en",
};

describe("parseBrief", () => {
  it("accepts a minimal brief and fills the lists", () => {
    const brief = parseBrief({ purpose: "Remind about Tuesday" });
    assert.deepEqual(brief.mustSay, []);
    assert.equal(brief.endWhen, "");
  });

  it("rejects an empty purpose", () => {
    assert.throws(() => parseBrief({ purpose: "   " }));
  });

  it("rejects more than the allowed items", () => {
    const items = Array.from(
      { length: BRIEF_LIMITS.items + 1 },
      (_, i) => `point ${i}`
    );
    assert.throws(() => parseBrief({ mustSay: items, purpose: "x" }));
  });
});

describe("renderBriefSection", () => {
  it("renders the fixed sections in order", () => {
    const text = renderBriefSection(
      parseBrief({ mustSay: ["Appointment is Tuesday"], purpose: "Remind" })
    );
    assert.match(text, /Purpose: Remind/);
    assert.ok(text.indexOf("Say these points") < text.indexOf("Do not say"));
    assert.match(text, /- Appointment is Tuesday/);
  });
});

describe("outbound config", () => {
  it("opens with the fixed disclosure when a brief is present", () => {
    const config = buildCallConfig(agent, {
      brief: parseBrief({ purpose: "Remind" }),
      callerNumber: "+15550001111",
      now: new Date(0),
    });
    assert.equal(
      config.greeting,
      outboundDisclosure("Reminder", "Pedal Works")
    );
    assert.match(config.think.prompt, /Call brief from the owner/);
  });

  it("keeps the agent greeting for inbound calls", () => {
    const config = buildCallConfig(agent, {
      callerNumber: "+15550001111",
      now: new Date(0),
    });
    assert.equal(config.greeting, "Hello");
    assert.doesNotMatch(config.think.prompt, /Call brief from the owner/);
  });
});

describe("calling hours and caps", () => {
  it("allows 08:00 and refuses 21:00 in UTC", () => {
    assert.equal(
      isWithinCallingHours(new Date("2026-01-05T08:00:00Z"), "UTC"),
      true
    );
    assert.equal(
      isWithinCallingHours(new Date("2026-01-05T21:00:00Z"), "UTC"),
      false
    );
    assert.equal(
      isWithinCallingHours(new Date("2026-01-05T07:59:00Z"), "UTC"),
      false
    );
  });

  it("refuses when the do-not-call list matches", () => {
    const decision = checkOutboundCaps({
      calleeToday: 0,
      day: 0,
      doNotCall: true,
      hour: 0,
      open: 0,
    });
    assert.equal(decision.ok, false);
  });
});

describe("appSlugsForCall", () => {
  const agentApps = [
    { name: "Gmail", slug: "gmail" },
    { name: "Calendar", slug: "googlecalendar" },
    { name: "Slack", slug: "slack" },
  ];

  it("uses all of the agent's apps when the brief names none", () => {
    assert.deepEqual(appSlugsForCall(agentApps, undefined), [
      "gmail",
      "googlecalendar",
      "slack",
    ]);
    assert.deepEqual(appSlugsForCall(agentApps, { appSlugs: undefined }), [
      "gmail",
      "googlecalendar",
      "slack",
    ]);
  });

  it("narrows to the chosen apps", () => {
    assert.deepEqual(appSlugsForCall(agentApps, { appSlugs: ["slack"] }), [
      "slack",
    ]);
  });

  it("never adds an app the agent does not have", () => {
    assert.deepEqual(
      appSlugsForCall(agentApps, { appSlugs: ["slack", "github"] }),
      ["slack"]
    );
  });

  it("allows no apps when the brief names an empty list", () => {
    assert.deepEqual(appSlugsForCall(agentApps, { appSlugs: [] }), []);
  });
});

describe("briefSchema appSlugs", () => {
  it("accepts an optional list of app slugs", () => {
    const brief = parseBrief({
      appSlugs: ["gmail"],
      purpose: "Confirm a booking.",
    });
    assert.deepEqual(brief.appSlugs, ["gmail"]);
  });

  it("stays valid without app slugs", () => {
    assert.equal(
      parseBrief({ purpose: "Confirm a booking." }).appSlugs,
      undefined
    );
  });
});
