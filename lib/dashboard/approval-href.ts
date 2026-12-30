export function approvalAttentionHref(approval: {
  action: string;
  missionId: string | null;
}): string {
  if (approval.action === "knowledge_update" || !approval.missionId) {
    return "/workbook?tab=knowledge";
  }
  return `/missions/${approval.missionId}`;
}
