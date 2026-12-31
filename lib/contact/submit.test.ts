import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EmailNotConfiguredError } from "@/lib/email/send";
import { submitContact } from "./submit";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

const valid = {
  email: "ada@example.com",
  message: "We would like a demo for our team.",
  name: "Ada Lovelace",
  topic: "sales",
};

describe("submitContact", () => {
  it("rejects a short message without echoing it", async () => {
    const result = await submitContact(
      form({ ...valid, message: "short" }),
      "203.0.113.10",
      {
        allowSubmission: () => Promise.resolve(true),
        inboxEmail: () => "inbox@example.com",
        isBot: () => Promise.resolve(false),
        send: () => Promise.resolve(),
      }
    );
    assert.equal(result.status, "error");
    if (result.status === "error") {
      assert.equal(result.message.includes("short"), false);
      assert.equal(result.fieldErrors.message?.includes("short"), false);
    }
  });

  it("sends to the configured inbox with reply-to set to the sender", async () => {
    const sent: {
      replyTo?: string;
      subject: string;
      text: string;
      to: string;
    }[] = [];
    const result = await submitContact(form(valid), "203.0.113.10", {
      allowSubmission: () => Promise.resolve(true),
      inboxEmail: () => "inbox@example.com",
      isBot: () => Promise.resolve(false),
      send: (message) => {
        sent.push({
          replyTo: message.replyTo,
          subject: message.subject,
          text: message.text,
          to: message.to,
        });
        return Promise.resolve();
      },
    });
    assert.equal(result.status, "sent");
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.to, "inbox@example.com");
    assert.equal(sent[0]?.replyTo, "ada@example.com");
    assert.match(sent[0]?.text ?? "", /Ada Lovelace/);
  });

  it("drops a honeypot fill without sending", async () => {
    let sends = 0;
    const result = await submitContact(
      form({ ...valid, website: "https://spam.example" }),
      "203.0.113.10",
      {
        allowSubmission: () => Promise.resolve(true),
        inboxEmail: () => "inbox@example.com",
        isBot: () => Promise.resolve(false),
        send: () => {
          sends += 1;
          return Promise.resolve();
        },
      }
    );
    assert.equal(result.status, "sent");
    assert.equal(sends, 0);
  });

  it("fails honestly when email is not configured", async () => {
    const result = await submitContact(form(valid), "203.0.113.10", {
      allowSubmission: () => Promise.resolve(true),
      inboxEmail: () => "inbox@example.com",
      isBot: () => Promise.resolve(false),
      send: () => Promise.reject(new EmailNotConfiguredError()),
    });
    assert.equal(result.status, "unavailable");
    if (result.status === "unavailable") {
      assert.equal(result.message.includes("Ada"), false);
      assert.equal(result.message.includes("demo"), false);
    }
  });

  it("fails honestly when no inbox is configured", async () => {
    const result = await submitContact(form(valid), "203.0.113.10", {
      allowSubmission: () => Promise.resolve(true),
      inboxEmail: () => undefined,
      isBot: () => Promise.resolve(false),
      send: () => Promise.resolve(),
    });
    assert.equal(result.status, "unavailable");
  });

  it("refuses a bot without sending", async () => {
    let sends = 0;
    const result = await submitContact(form(valid), "203.0.113.10", {
      allowSubmission: () => Promise.resolve(true),
      inboxEmail: () => "inbox@example.com",
      isBot: () => Promise.resolve(true),
      send: () => {
        sends += 1;
        return Promise.resolve();
      },
    });
    assert.equal(result.status, "unavailable");
    assert.equal(sends, 0);
  });
});
