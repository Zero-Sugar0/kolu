import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  reportOverageCents,
  reportOverageMinutes,
  setPolarIngestForTests,
} from "./overage";

describe("Polar overage ingest", () => {
  afterEach(() => {
    setPolarIngestForTests(null);
  });

  it("sends the idempotency key as Polar external_id", async () => {
    const seen: { external_id?: string; name: string }[] = [];
    setPolarIngestForTests((events) => {
      for (const event of events) {
        seen.push({ external_id: event.external_id, name: event.name });
      }
      return Promise.resolve();
    });

    await reportOverageMinutes({
      externalId: "yed.call_minutes:call-1",
      meter: "call",
      minutes: 3,
      plan: "starter",
      required: true,
      userId: "user-1",
    });
    await reportOverageCents({
      cents: 125,
      externalId: "yed.extra_number_cents:user-1:2026-12",
      meter: "extra_number",
      plan: "starter",
      required: true,
      userId: "user-1",
    });

    assert.deepEqual(seen, [
      { external_id: "yed.call_minutes:call-1", name: "yed.call_minutes" },
      {
        external_id: "yed.extra_number_cents:user-1:2026-12",
        name: "yed.extra_number_cents",
      },
    ]);
  });

  it("throws a required Polar failure so the caller can retry", async () => {
    setPolarIngestForTests(() => Promise.reject(new Error("polar down")));
    await assert.rejects(
      () =>
        reportOverageMinutes({
          externalId: "yed.meeting_minutes:meet-1",
          meter: "meeting",
          minutes: 12,
          plan: "growth",
          required: true,
          userId: "user-1",
        }),
      /polar down/
    );
  });

  it("still swallows a catalog Polar failure", async () => {
    setPolarIngestForTests(() => Promise.reject(new Error("polar down")));
    await reportOverageCents({
      cents: 50,
      meter: "catalog",
      plan: "starter",
      userId: "user-1",
    });
  });
});
