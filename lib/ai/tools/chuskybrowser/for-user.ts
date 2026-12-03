import "server-only";

import type { ToolSet } from "ai";
import { chuskyTools } from "./index";
import { runAsChuskyUser } from "./lib/chusky";

// chuskybrowser tools for one signed-in Kolu user. Each call runs with that
// user's ID bound, so one user's tabs, cookies and cards are never reachable
// from another user's chat.
export function createChuskyTools(userId: string): ToolSet {
  return Object.fromEntries(
    Object.entries(chuskyTools).map(([name, definition]) => {
      const original = definition.execute;
      if (!original) {
        return [name, definition];
      }
      return [
        name,
        {
          ...definition,
          execute: (input: unknown, options: unknown) =>
            runAsChuskyUser(userId, () =>
              (original as (i: unknown, o: unknown) => unknown)(input, options)
            ),
        },
      ];
    })
  ) as ToolSet;
}

// Purchases and card payments spend real money. The readme requires an explicit
// yes from the user before these run.
export const CHUSKY_PURCHASE_TOOLS = [
  "chusky_buy",
  "chusky_pay_arm",
  "chusky_pay_confirm_order",
] as const;

type ApprovalInput = Record<string, unknown>;

// Per-tool approval for streamText. Browsing and search run without a prompt.
// Anything that spends money waits for the user, and is denied in background
// checks where no one can answer.
type Approval = "user-approval" | "approved";

export const chuskyApprovalRules: Record<
  string,
  (input: ApprovalInput) => Approval
> = {
  chusky_buy: ({ confirm }) =>
    confirm === true ? "user-approval" : "approved",
  chusky_pay_arm: () => "user-approval",
  chusky_pay_confirm_order: () => "user-approval",
};

export function chuskyDeniedApprovals() {
  return Object.fromEntries(
    CHUSKY_PURCHASE_TOOLS.map((name) => [name, "denied"])
  );
}

export const CHUSKY_GUIDE = `- Browser requests are direct instructions to act, not a reason to ask the user to say "continue", "show live view" or "send link". Start browsing immediately in the same turn and keep working until the request is complete or a real blocker requires the user.
- To make the work visible, call chusky_create_tab for the requested site, then immediately call chusky_viewer_link for its tabId with control=false before doing any other browser work. The chat renders that live view inline; do not ask the user to open it or approve ordinary browsing. Keep using the same tab while the user watches, and summarize only after finishing.
- Continue with chusky_snapshot, page-state checks and browser actions as needed. If sign-in or a captcha genuinely requires the user, start a handoff and explain that specific blocker; never ask for passwords in chat. Purchases still require explicit approval before any payment or order confirmation. Close tabs when done only if doing so will not end the user's requested live view.`;

export const CHUSKY_ENABLED = () => Boolean(process.env.CHUSKYBROWSER_API_KEY);
