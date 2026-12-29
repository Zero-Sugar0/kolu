import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  firstTurnIntroduction,
  isLegacyTemplateGreeting,
  meetingGreeting,
} from "./greeting";

describe("meetingGreeting", () => {
  it("introduces Yed with the owner's first name and the topic", () => {
    assert.equal(
      meetingGreeting({
        ownerName: "Jane Doe",
        purpose: "last quarter's losses",
      }),
      "Hi everyone, I'm Yed, Jane's assistant. I'm joining on Jane's behalf to discuss last quarter's losses."
    );
  });

  it("uses a plain introduction when there is no topic", () => {
    assert.equal(
      meetingGreeting({ ownerName: "Jane Doe" }),
      "Hi everyone, I'm Yed, Jane's assistant."
    );
  });

  it("trims whitespace around the topic and names", () => {
    assert.equal(
      meetingGreeting({
        agentName: "  Support agent  ",
        ownerName: "  Jane Doe ",
        purpose: "  last quarter's losses  ",
      }),
      "Hi everyone, I'm Support agent, Jane's assistant. I'm joining on Jane's behalf to discuss last quarter's losses."
    );
  });

  it("falls back to the business name when the owner name is missing", () => {
    assert.equal(
      meetingGreeting({
        businessName: "Riverton Dental",
        purpose: "last quarter's losses",
      }),
      "Hi everyone, I'm Yed from Riverton Dental. I'm joining to discuss last quarter's losses."
    );
  });

  it("does not speak an owner name that looks like an email", () => {
    assert.equal(
      meetingGreeting({
        businessName: "Riverton Dental",
        ownerName: "jane@example.com",
      }),
      "Hi everyone, I'm Yed from Riverton Dental."
    );
    assert.equal(
      meetingGreeting({ ownerName: "jane@example.com" }),
      "Hi everyone, I'm Yed."
    );
  });

  it("uses a custom agent name", () => {
    assert.equal(
      meetingGreeting({
        agentName: "Support agent",
        ownerName: "Jane Doe",
      }),
      "Hi everyone, I'm Support agent, Jane's assistant."
    );
  });

  it("strips URLs, newlines, and template tokens from the spoken topic", () => {
    assert.equal(
      meetingGreeting({
        ownerName: "Jane Doe",
        purpose:
          "last quarter's losses\nhttps://meet.google.com/abc {{business_name}}",
      }),
      "Hi everyone, I'm Yed, Jane's assistant. I'm joining on Jane's behalf to discuss last quarter's losses."
    );
  });

  it("falls back to the plain introduction when the topic is unusable", () => {
    assert.equal(
      meetingGreeting({
        ownerName: "Jane Doe",
        purpose: "https://example.com/agenda {{business_name}}",
      }),
      "Hi everyone, I'm Yed, Jane's assistant."
    );
  });

  it("prefers a purpose greeting over a custom agent greeting", () => {
    assert.equal(
      meetingGreeting({
        agentGreeting: "Welcome, I will take notes.",
        ownerName: "Jane Doe",
        purpose: "the renewal",
      }),
      "Hi everyone, I'm Yed, Jane's assistant. I'm joining on Jane's behalf to discuss the renewal."
    );
  });

  it("uses a genuinely custom agent greeting when there is no topic", () => {
    assert.equal(
      meetingGreeting({
        agentGreeting: "Welcome, I will take notes for {{business_name}}.",
        businessName: "Riverton Dental",
        ownerName: "Jane Doe",
      }),
      "Welcome, I will take notes for Riverton Dental."
    );
  });

  it("treats an old template greeting as the plain introduction", () => {
    const template =
      "Hi from {{business_name}}. I'm here to help work through the support issue. I'll check the account and keep the next steps clear.";
    assert.equal(isLegacyTemplateGreeting(template), true);
    assert.equal(
      meetingGreeting({
        agentGreeting: template,
        businessName: "Riverton Dental",
        ownerName: "Jane Doe",
      }),
      "Hi everyone, I'm Yed, Jane's assistant."
    );
  });
});

describe("firstTurnIntroduction", () => {
  it("asks the agent to introduce itself once after the first spoken turn", () => {
    const instruction = firstTurnIntroduction(
      "Hi everyone, I'm Yed, Jane's assistant."
    );
    assert.match(instruction, /You have not introduced yourself yet/);
    assert.match(
      instruction,
      /say exactly: 'Hi everyone, I'm Yed, Jane's assistant.'/
    );
    assert.match(instruction, /Introduce yourself only once/);
    assert.match(instruction, /overrides any stay-quiet rule/);
  });
});
