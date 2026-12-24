import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fontSafeDocument, fontSafeText } from "@/lib/documents/text-safety";

const everything = () => true;
const asciiOnly = (cp: number) => cp < 0x80;

describe("fontSafeText", () => {
  it("replaces the non-breaking hyphen, the arrows, the inequality signs and the check mark", () => {
    assert.equal(
      fontSafeText("Q\u20113 \u2192 done \u2264 5 \u2265 2 \u2713", everything),
      "Q-3 -> done <= 5 >= 2 Yes"
    );
  });

  it("replaces a character the font cannot draw with a question mark, never a box", () => {
    assert.equal(fontSafeText("caf\u00e9 \u2603", asciiOnly), "caf? ?");
  });

  it("leaves text the font draws unchanged", () => {
    assert.equal(
      fontSafeText("Naïve café – £5", everything),
      "Naïve café – £5"
    );
  });
});

describe("fontSafeDocument", () => {
  it("cleans every string in a nested document and leaves other values alone", () => {
    const doc = {
      blocks: [{ kind: "paragraph", text: "A\u2011B \u2192 C" }],
      count: 3,
      flag: true,
    };
    assert.deepEqual(fontSafeDocument(doc, everything), {
      blocks: [{ kind: "paragraph", text: "A-B -> C" }],
      count: 3,
      flag: true,
    });
  });
});
