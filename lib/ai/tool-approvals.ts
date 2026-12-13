import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";

type ApprovalDecision = "user-approval" | "approved";

// Tools that wait for the owner's yes in chat before they run. The card shows the
// exact input, so the owner approves the specific call, number and message.
// Background runs have no one to answer, so these are denied there.
export const toolApprovalRules: Record<
  string,
  (input: Record<string, unknown>) => ApprovalDecision
> = {
  ...chuskyApprovalRules,
  callPlace: () => "user-approval",
};
