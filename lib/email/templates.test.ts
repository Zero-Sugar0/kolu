import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  inviteContent,
  resetPasswordContent,
  verifyEmailContent,
} from "./templates";

describe("email templates", () => {
  it("escapes names so they cannot inject markup", () => {
    const content = verifyEmailContent({
      link: "https://app.example/verify-email?token=abc",
      name: '<img src=x onerror="alert(1)">',
    });
    assert.equal(content.html.includes("<img"), false);
    assert.ok(content.html.includes("&lt;img"));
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
});
