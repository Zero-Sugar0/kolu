import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { telegramHtml } from "@/lib/channels/telegram-html";
import {
  parseTelegramThreadId,
  sendTelegramPostable,
  telegramHtmlFromPostable,
} from "@/lib/channels/telegram-send";

const CYCLE =
  "Cycle 2 of SelitHub: top 3 competitor pricing comparison: **Cycle 2 done, Seyyid.** All three pricing pages read live today (1 Jan 2027), findings saved to the memory file `competitor-pricing`.";

describe("parseTelegramThreadId", () => {
  it("reads chat, topic and business ids", () => {
    assert.deepEqual(parseTelegramThreadId("telegram:123"), { chatId: "123" });
    assert.deepEqual(parseTelegramThreadId("telegram:-100:9"), {
      chatId: "-100",
      messageThreadId: 9,
    });
  });
});

describe("sendTelegramPostable", () => {
  it("sends HTML for a mission-style markdown body", async () => {
    const bodies: unknown[] = [];
    const sent = await sendTelegramPostable(
      "telegram:42",
      { markdown: CYCLE },
      undefined,
      {
        fetch: (_url, init) => {
          bodies.push(JSON.parse(String(init?.body)));
          return Promise.resolve(
            new Response(
              JSON.stringify({ ok: true, result: { message_id: 7 } }),
              { status: 200 }
            )
          );
        },
        token: "test-token",
      }
    );
    assert.equal(sent.id, "7");
    assert.deepEqual(bodies[0], {
      chat_id: "42",
      parse_mode: "HTML",
      text: telegramHtml(CYCLE),
    });
  });

  it("keeps approval buttons and falls back only on a parse error", async () => {
    const bodies: Record<string, unknown>[] = [];
    await sendTelegramPostable(
      "telegram:42",
      {
        children: [
          {
            content: "Send a message from Gmail. Files: report.pdf.",
            type: "text",
          },
          {
            children: [
              { id: "approval:approve:abc", label: "Approve", type: "button" },
              { id: "approval:reject:abc", label: "Decline", type: "button" },
            ],
            type: "actions",
          },
        ],
        title: "Approval needed",
        type: "card",
      },
      undefined,
      {
        fetch: (_url, init) => {
          const body = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >;
          bodies.push(body);
          if (bodies.length === 1) {
            return new Response(
              JSON.stringify({
                description: "Bad Request: can't parse entities",
                error_code: 400,
                ok: false,
              }),
              { status: 400 }
            );
          }
          return new Response(
            JSON.stringify({ ok: true, result: { message_id: 8 } }),
            { status: 200 }
          );
        },
        token: "test-token",
      }
    );
    assert.equal(bodies[0]?.parse_mode, "HTML");
    assert.deepEqual(bodies[0]?.reply_markup, {
      inline_keyboard: [
        [
          { callback_data: "approval:approve:abc", text: "Approve" },
          { callback_data: "approval:reject:abc", text: "Decline" },
        ],
      ],
    });
    assert.equal(bodies[1]?.parse_mode, undefined);
    assert.equal(String(bodies[1]?.text).includes("<b>"), false);
  });

  it("does not retry a timeout or 429", async () => {
    let calls = 0;
    await assert.rejects(
      sendTelegramPostable("telegram:42", "hello", undefined, {
        fetch: () => {
          calls += 1;
          return new Response(
            JSON.stringify({
              description: "Too Many Requests: retry after 3",
              error_code: 429,
              ok: false,
            }),
            { status: 429 }
          );
        },
        token: "test-token",
      })
    );
    assert.equal(calls, 1);
  });

  it("formats a caption through the same HTML path", () => {
    assert.equal(
      telegramHtmlFromPostable({
        markdown:
          "**ShopUp Ghana** — [shopupgh.com](https://www.shopupgh.com/)",
      }),
      telegramHtml(
        "**ShopUp Ghana** — [shopupgh.com](https://www.shopupgh.com/)"
      )
    );
  });
});
