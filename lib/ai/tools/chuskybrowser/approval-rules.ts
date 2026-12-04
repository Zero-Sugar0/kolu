// Approval rules for the chuskybrowser tools. This file has no imports, so the
// durable workflow can use the same rules without bundling the browser client.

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
