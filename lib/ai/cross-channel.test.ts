import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHANNEL_HISTORY_MESSAGES,
  compactDroppedHistory,
  renderCrossChannelContext,
  spokenSharedKernel,
} from "@/lib/ai/cross-channel";

describe("cross-channel context", () => {
  it("keeps a longer channel history than a short message window", () => {
    assert.equal(CHANNEL_HISTORY_MESSAGES >= 48, true);
  });

  it("compacts dropped turns without inventing facts", () => {
    const text = compactDroppedHistory([
      { role: "user", text: "Invoice 19 is unpaid" },
      { role: "assistant", text: "I will chase it tomorrow" },
    ]);
    assert.match(text, /Invoice 19 is unpaid/);
    assert.match(text, /compacted/);
  });

  it("lists memory files and recent work for every surface", () => {
    const text = renderCrossChannelContext({
      memoryFiles: [{ description: "Prefs", name: "profile" }],
      recent: [
        {
          channel: "whatsapp",
          summary: "Customer asked about delivery",
          when: "today",
        },
      ],
    });
    assert.match(text, /profile: Prefs/);
    assert.match(text, /whatsapp/);
    assert.match(spokenSharedKernel(), /knowledgeSearch/);
  });
});
