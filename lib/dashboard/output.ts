import type {
  DashboardBlock,
  DashboardData,
  DashboardMetric,
  DashboardRange,
  DashboardSeries,
  DashboardTable,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown, fallback = ""): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
}

function asRange(value: unknown): DashboardRange {
  return value === "today" || value === "month" ? value : "week";
}

function asPoints(value: unknown): { label: string; value: number }[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((point) => {
    const record = asRecord(point);
    if (!record) {
      return [];
    }
    const amount =
      typeof record.value === "number" ? record.value : Number(record.value);
    if (!Number.isFinite(amount)) {
      return [];
    }
    return [{ label: asText(record.label, "Item"), value: amount }];
  });
}

function sanitizeMetric(value: unknown): DashboardMetric | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const label = asText(record.label).trim();
  const metricValue = asText(record.value).trim();
  if (!(label && metricValue)) {
    return null;
  }
  return {
    hint: asText(record.hint) || undefined,
    label,
    value: metricValue,
  };
}

function sanitizeSeries(value: unknown): DashboardSeries | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const points = asPoints(record.points);
  if (points.length === 0) {
    return null;
  }
  return {
    label: asText(record.label, "Series"),
    points,
    title: asText(record.title, "Chart"),
  };
}

function sanitizeTable(value: unknown): DashboardTable | null {
  const record = asRecord(value);
  if (
    !record ||
    !Array.isArray(record.columns) ||
    !Array.isArray(record.rows)
  ) {
    return null;
  }
  const columns = record.columns
    .map((column) => asText(column, ""))
    .filter(Boolean);
  if (columns.length === 0) {
    return null;
  }
  const rows = record.rows.map((row) => {
    const cells = Array.isArray(row) ? row : [row];
    return columns.map((_, index) => asText(cells[index], ""));
  });
  return {
    columns,
    rows,
    title: asText(record.title, "Table"),
  };
}

function sanitizeBlock(value: unknown): DashboardBlock | null {
  const record = asRecord(value);
  if (!record || typeof record.kind !== "string") {
    return null;
  }
  const title = asText(record.title, "Detail");
  if (record.kind === "trend") {
    const points = asPoints(record.points);
    if (points.length === 0) {
      return null;
    }
    const previous = Array.isArray(record.previous)
      ? record.previous.map((item) =>
          typeof item === "number" && Number.isFinite(item) ? item : 0
        )
      : [];
    return { kind: "trend", points, previous, title };
  }
  if (record.kind === "share") {
    const slices = asPoints(record.slices);
    if (slices.length === 0) {
      return null;
    }
    return { kind: "share", slices, title };
  }
  if (record.kind === "bar") {
    const bars = asPoints(record.bars);
    if (bars.length === 0) {
      return null;
    }
    return { bars, kind: "bar", title, unit: asText(record.unit) || undefined };
  }
  if (record.kind === "table") {
    const table = sanitizeTable(record);
    return table ? { ...table, kind: "table" } : null;
  }
  if (record.kind === "callout") {
    return {
      kind: "callout",
      text: asText(record.text),
      title,
    };
  }
  if (record.kind === "stat") {
    const statValue = asText(record.value).trim();
    if (!statValue) {
      return null;
    }
    return {
      hint: asText(record.hint) || undefined,
      kind: "stat",
      title,
      value: statValue,
    };
  }
  if (record.kind === "progress" && Array.isArray(record.items)) {
    return {
      items: record.items.flatMap((item) => {
        const row = asRecord(item);
        if (!row) {
          return [];
        }
        return [
          {
            done: typeof row.done === "number" ? row.done : 0,
            label: asText(row.label, "Item"),
            total: typeof row.total === "number" ? row.total : 0,
          },
        ];
      }),
      kind: "progress",
      title,
    };
  }
  if (record.kind === "funnel") {
    const stages = asPoints(record.stages);
    return stages.length > 0 ? { kind: "funnel", stages, title } : null;
  }
  if (record.kind === "attention" && Array.isArray(record.items)) {
    return {
      items: record.items.flatMap((item) => {
        const row = asRecord(item);
        if (!row) {
          return [];
        }
        return [
          {
            detail: asText(row.detail),
            href: typeof row.href === "string" ? row.href : undefined,
            label: asText(row.label, "Item"),
            tone: "neutral" as const,
          },
        ];
      }),
      kind: "attention",
      title,
    };
  }
  if (
    record.kind === "heatmap" &&
    Array.isArray(record.columns) &&
    Array.isArray(record.rows) &&
    Array.isArray(record.values)
  ) {
    return {
      columns: record.columns.map((column) => asText(column)),
      kind: "heatmap",
      rows: record.rows.map((row) => asText(row)),
      title,
      values: record.values.map((row) =>
        Array.isArray(row)
          ? row.map((cell) => (typeof cell === "number" ? cell : 0))
          : []
      ),
    };
  }
  return null;
}

// Saved dashboard output is trusted as DashboardData today. A missing metrics,
// tables, series, or points field throws in the card and takes the chat down.
export function dashboardFromToolOutput(output: unknown): DashboardData | null {
  const record = asRecord(output);
  if (!record) {
    return null;
  }
  const title = asText(record.title).trim();
  if (!title) {
    return null;
  }
  const metrics = Array.isArray(record.metrics)
    ? record.metrics.flatMap((metric) => {
        const clean = sanitizeMetric(metric);
        return clean ? [clean] : [];
      })
    : [];
  const series = Array.isArray(record.series)
    ? record.series.flatMap((item) => {
        const clean = sanitizeSeries(item);
        return clean ? [clean] : [];
      })
    : [];
  const tables = Array.isArray(record.tables)
    ? record.tables.flatMap((item) => {
        const clean = sanitizeTable(item);
        return clean ? [clean] : [];
      })
    : [];
  const blocks = Array.isArray(record.blocks)
    ? record.blocks.flatMap((item) => {
        const clean = sanitizeBlock(item);
        return clean ? [clean] : [];
      })
    : [];
  return {
    blocks,
    generatedAt:
      typeof record.generatedAt === "string"
        ? record.generatedAt
        : new Date(0).toISOString(),
    metrics,
    notice: asText(record.notice) || undefined,
    range: asRange(record.range),
    series,
    tables,
    title,
  };
}

export function dashboardFallbackText(data: DashboardData): string {
  const lines = [
    data.notice,
    ...data.metrics.map((metric) => `${metric.label}: ${metric.value}`),
    ...data.tables.map((table) => table.title),
  ].filter(
    (line): line is string => typeof line === "string" && line.trim() !== ""
  );
  return lines.join("\n");
}
