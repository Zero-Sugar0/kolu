import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  greetingHasTemplateVariable,
  resolveAgentTemplateVariables,
} from "./template-variables";

describe("resolveAgentTemplateVariables", () => {
  it("inserts the saved business name for {{business_name}}", () => {
    assert.equal(
      resolveAgentTemplateVariables(
        "Thanks for calling {{business_name}}. How can I help?",
        { businessName: "Riverton Dental" }
      ),
      "Thanks for calling Riverton Dental. How can I help?"
    );
  });

  it("still resolves the legacy [Business name] placeholder", () => {
    assert.equal(
      resolveAgentTemplateVariables(
        "Thanks for calling [Business name] dental. How can I help?",
        { businessName: "Riverton Dental" }
      ),
      "Thanks for calling Riverton Dental dental. How can I help?"
    );
    assert.equal(
      resolveAgentTemplateVariables("Hello from [company name].", {
        businessName: "Northwind",
      }),
      "Hello from Northwind."
    );
  });

  it("strips an empty business name without leaving brackets or double spaces", () => {
    assert.equal(
      resolveAgentTemplateVariables(
        "Thanks for calling {{business_name}}. Are you calling to book?",
        { businessName: "" }
      ),
      "Thanks for calling. Are you calling to book?"
    );
    assert.equal(
      resolveAgentTemplateVariables(
        "Thanks for calling [Business name]. Are you calling to book?",
        {}
      ),
      "Thanks for calling. Are you calling to book?"
    );
    assert.equal(
      resolveAgentTemplateVariables(
        "Hello, this is an automated call from {{business_name}} about an invoice.",
        { businessName: "  " }
      ),
      "Hello, this is an automated call about an invoice."
    );
  });

  it("resolves {{owner_name}} and strips it when the owner name is empty", () => {
    assert.equal(
      resolveAgentTemplateVariables("Ask for {{owner_name}}.", {
        ownerName: "Ama Mensah",
      }),
      "Ask for Ama Mensah."
    );
    assert.equal(
      resolveAgentTemplateVariables("Ask for [Your name].", { ownerName: "" }),
      "Ask for."
    );
  });

  it("reports whether a greeting still contains a template variable", () => {
    assert.equal(
      greetingHasTemplateVariable("Thanks for calling {{business_name}}."),
      true
    );
    assert.equal(
      greetingHasTemplateVariable("Thanks for calling [Clinic name]."),
      true
    );
    assert.equal(greetingHasTemplateVariable("Thanks for calling."), false);
  });
});
