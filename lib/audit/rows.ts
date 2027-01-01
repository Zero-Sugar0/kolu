// The audit record: one row per thing Yed did, asked for, or recorded, in time
// order. Pure, so the layout and the CSV escaping are testable.
export type AuditRow = {
  at: Date;
  actor: string;
  action: string;
  resource: string;
  outcome: string;
  detail: string;
  source: "action" | "approval" | "note";
};

export type ActionSource = {
  createdAt: Date;
  toolName: string;
  status: string;
  error: string | null;
  output: unknown;
  missionTitle: string;
};

export type ApprovalSource = {
  createdAt: Date;
  decidedAt: Date | null;
  action: string;
  status: string;
  summary: string;
  decisionNote: string | null;
  missionTitle: string | null;
};

export type NoteSource = {
  createdAt: Date;
  kind: string;
  summary: string;
  missionTitle: string;
};

const DETAIL_LIMIT = 400;

function clip(value: string): string {
  return value.length > DETAIL_LIMIT
    ? `${value.slice(0, DETAIL_LIMIT)}…`
    : value;
}

export function auditRows({
  actions,
  approvals,
  clipDetail = true,
  notes,
}: {
  actions: ActionSource[];
  approvals: ApprovalSource[];
  clipDetail?: boolean;
  notes: NoteSource[];
}): AuditRow[] {
  const detailOf = (value: string) => (clipDetail ? clip(value) : value);
  const rows: AuditRow[] = [];
  for (const row of actions) {
    rows.push({
      action: row.toolName,
      actor: "Yed",
      at: row.createdAt,
      detail: detailOf(
        row.error ? `Error: ${row.error}` : JSON.stringify(row.output ?? "")
      ),
      outcome: row.status,
      resource: row.missionTitle,
      source: "action",
    });
  }
  for (const row of approvals) {
    const decided = row.decidedAt !== null;
    rows.push({
      action: row.action,
      actor: decided ? "Owner" : "Yed (waiting for owner)",
      at: row.decidedAt ?? row.createdAt,
      detail: detailOf(
        row.decisionNote
          ? `${row.summary} | Note: ${row.decisionNote}`
          : row.summary
      ),
      outcome: row.status,
      resource: row.missionTitle ?? "Event run",
      source: "approval",
    });
  }
  for (const row of notes) {
    rows.push({
      action: row.kind,
      actor: "Yed",
      at: row.createdAt,
      detail: detailOf(row.summary),
      outcome: "recorded",
      resource: row.missionTitle,
      source: "note",
    });
  }
  return rows.sort((a, b) => a.at.getTime() - b.at.getTime());
}

const HEADER = [
  "time (UTC)",
  "actor",
  "action",
  "resource",
  "outcome",
  "detail",
];

// Cells that a spreadsheet could read as a formula are prefixed, so an exported
// record cannot run code when opened.
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function auditCsv(rows: AuditRow[]): string {
  const lines = [HEADER.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.at.toISOString(),
        row.actor,
        row.action,
        row.resource,
        row.outcome,
        row.detail,
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}
