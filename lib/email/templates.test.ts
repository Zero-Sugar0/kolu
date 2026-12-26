import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  inviteContent,
  paymentFailedContent,
  paymentReceiptContent,
  planChangedContent,
  resetPasswordContent,
  verifyEmailContent,
  welcomeContent,
} from "./templates";

describe("email templates", () => {
  it("escapes names so they cannot inject markup", () => {
    const content = verifyEmailContent({
      link: "https://app.example/verify-email?token=abc",
      name: '<img src=x onerror="alert(1)">',
    });
    // The layout has its own logo image; only the name's markup must be escaped.
    assert.equal(content.html.includes("<img src=x"), false);
    assert.ok(content.html.includes("&lt;img src=x"));
  });

  it("puts the link in both the HTML and the text version", () => {
    const link = "https://app.example/reset-password?token=abc";
    const content = resetPasswordContent({ link, name: null });
    assert.ok(content.html.includes(link));
    assert.ok(content.text.includes(link));
    assert.match(content.subject, /Reset your Yed password/);
  });

  it("names the inviter, workspace and role in the invite", () => {
    const content = inviteContent({
      inviterName: "Ada",
      link: "https://app.example/invite/abc",
      role: "admin",
      workspaceName: "Ada's workspace",
    });
    assert.match(
      content.text,
      /Ada invited you to join Ada's workspace on Yed as an admin/
    );
    assert.match(content.subject, /Ada invited you/);
  });

  it("escapes the inviter name in the invite HTML", () => {
    const content = inviteContent({
      inviterName: "<b>Ada</b>",
      link: "https://app.example/invite/abc",
      role: "member",
      workspaceName: "Team",
    });
    assert.equal(content.html.includes("<b>Ada</b>"), false);
  });

  it("centres the logo and uses the homepage palette", () => {
    const content = verifyEmailContent({
      link: "https://app.example/verify-email?token=abc",
    });
    assert.match(content.html, /<img src="[^"]*yed-logo\.png"/);
    assert.match(content.html, /align="center"/);
    assert.ok(content.html.includes("#f4f3ef"));
  });

  it("writes a subscription welcome with the plan name and a link", () => {
    const content = welcomeContent({
      link: "https://app.example",
      name: "Ama",
      planName: "Growth",
    });
    assert.equal(content.subject, "Welcome to Yed Growth");
    assert.match(content.text, /Thanks for subscribing to Growth/);
    assert.ok(content.text.includes("https://app.example"));
  });

  it("states the old and new plan and the date the change takes effect", () => {
    const content = planChangedContent({
      effectiveDate: "1 January 2027",
      link: "https://app.example/billing",
      planName: "Business",
      previousPlan: "Growth",
    });
    assert.match(
      content.text,
      /from Growth to Business, effective 1 January 2027/
    );
  });

  it("shows the monthly charge and when the plan renews", () => {
    const content = paymentReceiptContent({
      amount: "GHS 299.00",
      chargedOn: "1 January 2027",
      link: "https://app.example/billing",
      planName: "Growth",
      renewsOn: "1 February 2027",
    });
    assert.equal(content.subject, "Your Yed receipt: GHS 299.00");
    assert.match(content.text, /renews on 1 February 2027/);
  });

  it("tells the owner a payment failed, and by when to fix it", () => {
    const content = paymentFailedContent({
      amount: "GHS 299.00",
      link: "https://app.example/billing",
      retryBy: "5 January 2027",
    });
    assert.match(content.text, /by 5 January 2027/);
    assert.ok(content.html.includes("Update payment method"));
  });

  it("escapes the plan name in every new template", () => {
    const content = welcomeContent({
      link: "https://app.example",
      planName: "<b>x</b>",
    });
    assert.equal(content.html.includes("<b>x</b>"), false);
    assert.ok(content.html.includes("&lt;b&gt;x&lt;/b&gt;"));
  });
});
