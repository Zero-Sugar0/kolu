import "server-only";

import type { ToolSet } from "ai";
import { CHUSKY_PURCHASE_TOOLS } from "./approval-rules";
import { chuskyTools } from "./index";
import { runAsChuskyUser } from "./lib/chusky";

// chuskybrowser tools for one signed-in Yed user. Each call runs with that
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

export { CHUSKY_PURCHASE_TOOLS, chuskyApprovalRules } from "./approval-rules";

export function chuskyDeniedApprovals() {
  return Object.fromEntries(
    CHUSKY_PURCHASE_TOOLS.map((name) => [name, "denied"])
  );
}

export const CHUSKY_GUIDE = `- Browser requests are direct instructions to act, not a reason to ask the user to say "continue", "show live view" or "send link". Start browsing immediately in the same turn and keep working until the request is complete or a real blocker requires the user.
- Call chusky_create_tab for the requested site. The chat shows the live browser inline from that result, so do not ask the user to open it or approve ordinary browsing, and do not call chusky_viewer_link unless the user must take over the tab. Keep using the same tab while the user watches, and summarize only after finishing.
- Continue with chusky_snapshot, page-state checks and browser actions as needed. Prefer chusky_links, chusky_images, chusky_table_rows, chusky_actionables or chusky_ax when a full snapshot is more than the task needs. Use chusky_back, chusky_forward, chusky_refresh and chusky_activate for history and tabs. Use chusky_mouse_wheel for nested scroll areas, chusky_drag for press-move-release, and chusky_press for keys such as Enter or Escape. If sign-in or a captcha genuinely requires the user, start a handoff and explain that specific blocker; never ask for passwords in chat. Use chusky_init_script, chusky_export_storage_state and chusky_import_local_storage only when the owner asks to reuse a saved login; never paste exported cookies or storage into chat. Purchases still require explicit approval before any payment or order confirmation. Close tabs when done only if doing so will not end the user's requested live view.`;

export const CHUSKY_ENABLED = () => Boolean(process.env.CHUSKYBROWSER_API_KEY);
