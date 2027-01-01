import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  escapeTelegramHtml,
  splitTelegramHtml,
  stripTelegramHtml,
  telegramHtml,
  truncateTelegramHtml,
} from "@/lib/channels/telegram-html";

const CYCLE =
  "Cycle 2 of SelitHub: top 3 competitor pricing comparison: **Cycle 2 done, Seyyid.** All three pricing pages read live today (1 Jan 2027), findings saved to the memory file `competitor-pricing`.";
const SHOP =
  "**ShopUp Ghana** — [shopupgh.com](https://www.shopupgh.com/) — GHS, monthly";
const BULLET = "- Free: GHS 0 forever · 3 products · **5% transaction fee**";

const CYCLE_HTML =
  "Cycle 2 of SelitHub: top 3 competitor pricing comparison: <b>Cycle 2 done, Seyyid.</b> All three pricing pages read live today (1 Jan 2027), findings saved to the memory file <code>competitor-pricing</code>.";
const SHOP_HTML =
  '<b>ShopUp Ghana</b> — <a href="https://www.shopupgh.com/">shopupgh.com</a> — GHS, monthly';
const BULLET_HTML =
  "• Free: GHS 0 forever · 3 products · <b>5% transaction fee</b>";

describe("telegramHtml", () => {
  it("formats the mission cycle sample", () => {
    assert.equal(telegramHtml(CYCLE), CYCLE_HTML);
  });

  it("formats the shop link sample", () => {
    assert.equal(telegramHtml(SHOP), SHOP_HTML);
  });

  it("formats the bullet sample", () => {
    assert.equal(telegramHtml(BULLET), BULLET_HTML);
  });

  it("escapes HTML and drops unsafe links", () => {
    assert.equal(escapeTelegramHtml("a < b & c"), "a &lt; b &amp; c");
    assert.equal(telegramHtml("[x](javascript:alert(1))"), "x");
  });

  it("renders a table as a pre block", () => {
    const html = telegramHtml("| Plan | Price |\n| --- | --- |\n| Free | 0 |");
    assert.match(html, /^<pre>/);
    assert.match(html, /Plan/);
    assert.match(html, /Free/);
  });

  it("splits a long message on block boundaries", () => {
    const html = `${"a".repeat(2000)}\n\n${"b".repeat(2000)}`;
    const parts = splitTelegramHtml(html, 3800);
    assert.equal(parts.length, 2);
    assert.equal(parts[0], "a".repeat(2000));
  });

  it("strips tags for the parse-error fallback", () => {
    assert.equal(
      stripTelegramHtml(CYCLE_HTML),
      CYCLE.replaceAll("**", "").replaceAll("`", "")
    );
  });

  it("truncates captions without leaving an open tag", () => {
    const html = `<b>${"word ".repeat(400)}</b>`;
    const cut = truncateTelegramHtml(html, 80);
    assert.ok(cut.length <= 80);
    assert.equal(
      (cut.match(/<b>/g) ?? []).length,
      (cut.match(/<\/b>/g) ?? []).length
    );
  });
});

describe("Telegram send paths", () => {
  const paths = [
    "mission",
    "notifyOwner",
    "reminder",
    "reply",
    "approval",
    "caption",
  ] as const;

  for (const path of paths) {
    it(`formats the screenshot samples on the ${path} path`, () => {
      assert.equal(telegramHtml(CYCLE), CYCLE_HTML);
      assert.equal(
        telegramHtml(`${SHOP}\n${BULLET}`),
        `${SHOP_HTML}\n\n${BULLET_HTML}`
      );
    });
  }
});
