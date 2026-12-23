import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PLAN_MESSAGES_PER_HOUR } from "@/lib/ai/entitlements";
import {
  decideChatAccess,
  GUEST_MESSAGES_PER_HOUR,
  GUEST_MODEL_IDS,
  refusesWithoutPlan,
  resolveChatModel,
  viewerCanUseModel,
} from "@/lib/billing/access-rules";

const CHEAP = "mistral/mistral-large-4";
const MID = "openai/gpt-6.1-sol";
const FRONTIER = "openai/gpt-6.2-astra";
const UNTIERED = "unlisted/model-without-tier";

describe("decideChatAccess for owners", () => {
  it("refuses an owner with no plan, for any model", () => {
    for (const modelId of [CHEAP, MID, FRONTIER]) {
      assert.deepEqual(
        decideChatAccess({
          creditsLeft: 10_000,
          modelId,
          plan: null,
          userType: "regular",
        }),
        { code: "plan:chat", ok: false }
      );
    }
  });

  it("allows a model on the plan when credits cover one step", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 1,
        modelId: CHEAP,
        plan: "starter",
        userType: "regular",
      }),
      { ok: true }
    );
  });

  it("refuses a model above the plan's tiers", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 10_000,
        modelId: "anthropic/claude-opus-5.5",
        plan: "starter",
        userType: "regular",
      }),
      { code: "model:chat", ok: false }
    );
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 10_000,
        modelId: FRONTIER,
        plan: "growth",
        userType: "regular",
      }),
      { code: "model:chat", ok: false }
    );
  });

  it("allows the frontier tier only on business", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 27,
        modelId: FRONTIER,
        plan: "business",
        userType: "regular",
      }),
      { ok: true }
    );
  });

  it("refuses a model with no tier (default deny)", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 10_000,
        modelId: UNTIERED,
        plan: "business",
        userType: "regular",
      }),
      { code: "model:chat", ok: false }
    );
  });

  it("refuses when the step's credits are more than are left", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 6,
        modelId: MID,
        plan: "growth",
        userType: "regular",
      }),
      { code: "credits:chat", ok: false }
    );
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 7,
        modelId: MID,
        plan: "growth",
        userType: "regular",
      }),
      { ok: true }
    );
  });
});

describe("decideChatAccess for guests", () => {
  it("allows each guest model without any plan or credits", () => {
    for (const modelId of GUEST_MODEL_IDS) {
      assert.deepEqual(
        decideChatAccess({
          creditsLeft: 0,
          modelId,
          plan: null,
          userType: "guest",
        }),
        { ok: true }
      );
    }
  });

  it("refuses GPT-6.1 Sol, which is a mid-tier model", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 0,
        modelId: "openai/gpt-6.1-sol",
        plan: null,
        userType: "guest",
      }),
      { code: "model:chat", ok: false }
    );
  });

  it("refuses a model that is not on the guest list", () => {
    assert.deepEqual(
      decideChatAccess({
        creditsLeft: 0,
        modelId: CHEAP,
        plan: null,
        userType: "guest",
      }),
      { code: "model:chat", ok: false }
    );
  });

  it("has a small hourly limit, below every plan's", () => {
    assert.equal(GUEST_MESSAGES_PER_HOUR, 5);
    for (const limit of Object.values(PLAN_MESSAGES_PER_HOUR)) {
      assert.ok(GUEST_MESSAGES_PER_HOUR < limit);
    }
  });
});

describe("refusesWithoutPlan", () => {
  it("refuses a signed-in regular user with no plan", () => {
    assert.equal(refusesWithoutPlan({ id: "u1", type: "regular" }, null), true);
  });

  it("allows a regular user with a plan", () => {
    assert.equal(
      refusesWithoutPlan({ id: "u1", type: "regular" }, "starter"),
      false
    );
  });

  it("leaves guests and signed-out requests to the route", () => {
    assert.equal(refusesWithoutPlan({ id: "g1", type: "guest" }, null), false);
    assert.equal(refusesWithoutPlan(undefined, null), false);
  });
});

describe("resolveChatModel", () => {
  const curated = new Set(["openai/gpt-6-luna", "anthropic/claude-sonnet-5.5"]);

  it("uses the picked model when a guest picks a guest model", () => {
    const choice = resolveChatModel({
      allowedModelIds: curated,
      selectedChatModel: "openai/gpt-oss-120b",
      userType: "guest",
    });
    assert.deepEqual(choice, { modelId: "openai/gpt-oss-120b", ok: true });
  });

  it("refuses a guest's non-guest model instead of swapping it", () => {
    const choice = resolveChatModel({
      allowedModelIds: curated,
      selectedChatModel: "anthropic/claude-sonnet-5.5",
      userType: "guest",
    });
    assert.deepEqual(choice, { code: "model:chat", ok: false });
  });

  it("refuses a signed-in user's unknown model instead of falling back", () => {
    const choice = resolveChatModel({
      allowedModelIds: curated,
      selectedChatModel: "made-up/model",
      userType: "regular",
    });
    assert.deepEqual(choice, { code: "model:chat", ok: false });
  });

  it("uses a curated model for a signed-in user, and never a different one", () => {
    const choice = resolveChatModel({
      allowedModelIds: curated,
      selectedChatModel: "anthropic/claude-sonnet-5.5",
      userType: "regular",
    });
    assert.deepEqual(choice, {
      modelId: "anthropic/claude-sonnet-5.5",
      ok: true,
    });
  });
});

describe("viewerCanUseModel", () => {
  it("lets a guest use only the guest models", () => {
    for (const modelId of GUEST_MODEL_IDS) {
      assert.equal(
        viewerCanUseModel({ plan: null, type: "guest" }, modelId),
        true
      );
    }
    assert.equal(
      viewerCanUseModel({ plan: null, type: "guest" }, "openai/gpt-6.1-sol"),
      false
    );
  });

  it("lets an owner use models on their plan only", () => {
    assert.equal(
      viewerCanUseModel({ plan: "starter", type: "regular" }, CHEAP),
      true
    );
    assert.equal(
      viewerCanUseModel({ plan: "starter", type: "regular" }, MID),
      true
    );
    assert.equal(
      viewerCanUseModel(
        { plan: "starter", type: "regular" },
        "anthropic/claude-opus-5.5"
      ),
      false
    );
    assert.equal(
      viewerCanUseModel({ plan: "business", type: "regular" }, FRONTIER),
      true
    );
  });

  it("lets an owner with no plan use no model", () => {
    assert.equal(
      viewerCanUseModel({ plan: null, type: "regular" }, CHEAP),
      false
    );
  });
});
