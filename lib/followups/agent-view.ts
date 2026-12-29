import type { FollowupsTabData } from "@/lib/followups/query";

// What the agent's followupList tool returns. Pure, so the shape can be tested. It
// carries the same things the Follow-ups tab shows: status, what was agreed, each
// action's state, and any note that a person must check something. Draft messages
// are never included.
export function followupToolResult(data: FollowupsTabData) {
  return {
    followups: data.rows.map((row) => ({
      createdAt: row.createdAt,
      itemsDone: row.itemsDone,
      itemsTotal: row.itemsTotal,
      key: row.key,
      label: row.label,
      status: row.stateLabel,
    })),
    page: data.page,
    pageCount: data.pageCount,
    selected: data.selected
      ? {
          checkNote: data.selected.checkNote,
          commitments: data.selected.commitments.map((item) => ({
            assignee: item.assignee,
            assigneeType: item.assigneeType,
            description: item.description,
            dueAt: item.dueAt,
            status: item.status,
          })),
          decisions: data.selected.decisions,
          error: data.selected.state === "failed" ? data.selected.error : null,
          items: data.selected.items.map((item) => ({
            kind: item.kind,
            state: item.state,
            title: item.title,
          })),
          key: data.selected.key,
          label: data.selected.label,
          outcome: data.selected.outcome,
          skipReason: data.selected.skipReason,
          status: data.selected.stateLabel,
          summary: data.selected.summary,
        }
      : null,
    total: data.total,
  };
}
