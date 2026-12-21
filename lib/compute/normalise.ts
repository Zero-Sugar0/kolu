import { type CalculateInput, calculateInput } from "@/lib/compute/input";
import { MAX_ROWS } from "@/lib/compute/ops";

// Reads the calculator's input the way the agent writes it, so a figure written as text or a list
// written as text still calculates. Anything that cannot be read is reported with the operation and
// the field, so the agent can correct exactly that. Pure, so it is tested.

// A figure from a number, or from text such as "2,500", "2500.00" or "$2,500".
export function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[$£€,\s]/g, "");
    if (cleaned === "" || !/^-?\d*\.?\d+$/.test(cleaned)) {
      return;
    }
    return Number(cleaned);
  }
}

// A list from a real list, from JSON text such as "[1, 2]", or from comma-separated text.
export function toList(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : undefined;
      } catch {
        return;
      }
    }
    return trimmed === ""
      ? []
      : trimmed.split(/[,;\n]+/).map((part) => part.trim());
  }
}

// A row from {key, amount}, with a few other names for the same two things, or from [key, amount].
function toRow(value: unknown): { amount: number; key: string } | undefined {
  let record: Record<string, unknown> | undefined;
  if (Array.isArray(value)) {
    record = { amount: value[1], key: value[0] };
  } else if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      record =
        parsed && typeof parsed === "object"
          ? (parsed as Record<string, unknown>)
          : undefined;
    } catch {
      return;
    }
  } else if (value && typeof value === "object") {
    record = value as Record<string, unknown>;
  }
  if (!record) {
    return;
  }
  const amount = toNumber(record.amount ?? record.value ?? record.total);
  const key = record.key ?? record.name ?? record.label ?? record.id;
  if (amount === undefined || key === undefined || String(key).trim() === "") {
    return;
  }
  return { amount, key: String(key) };
}

function rows(
  value: unknown,
  field: string
): { amount: number; key: string }[] {
  const list = toList(value);
  if (!list) {
    throw new Error(
      `${field} must be a list of rows, each with a key and an amount.`
    );
  }
  if (list.length > MAX_ROWS) {
    throw new Error(
      `Too many rows in ${field}: ${list.length}. The limit is ${MAX_ROWS}.`
    );
  }
  return list.map((item, index) => {
    const parsed = toRow(item);
    if (!parsed) {
      throw new Error(
        `${field} row ${index + 1} needs a key and a numeric amount.`
      );
    }
    return parsed;
  });
}

function numbers(value: unknown, field: string): number[] {
  const list = toList(value);
  if (!list) {
    throw new Error(`${field} must be a list of numbers.`);
  }
  if (list.length > MAX_ROWS) {
    throw new Error(
      `Too many rows in ${field}: ${list.length}. The limit is ${MAX_ROWS}.`
    );
  }
  return list.map((item, index) => {
    const parsed = toNumber(item);
    if (parsed === undefined) {
      throw new Error(`${field} item ${index + 1} is not a number.`);
    }
    return parsed;
  });
}

function need(
  input: Record<string, unknown>,
  op: string,
  field: string,
  value: unknown
): number {
  const parsed = toNumber(value);
  if (parsed === undefined) {
    throw new Error(
      `${op} needs ${field} as a number (received ${JSON.stringify(input[field] ?? null)}).`
    );
  }
  return parsed;
}

// Returns the calculation's input, or a message naming what to correct.
export function normaliseCalculateInput(
  raw: unknown
): { input: CalculateInput } | { error: string } {
  if (!raw || typeof raw !== "object") {
    return { error: "The calculation needs an op and its figures." };
  }
  const input = raw as Record<string, unknown>;
  const op = typeof input.op === "string" ? input.op.trim() : "";
  try {
    let normalised: Record<string, unknown>;
    switch (op) {
      case "sum":
        normalised = {
          op,
          values: numbers(
            input.values ?? input.amounts ?? input.numbers,
            "values"
          ),
        };
        break;
      case "percentChange":
        normalised = {
          from: need(input, op, "from", input.from),
          op,
          to: need(input, op, "to", input.to),
        };
        break;
      case "ratio":
        normalised = {
          denominator: need(input, op, "denominator", input.denominator),
          numerator: need(input, op, "numerator", input.numerator),
          op,
        };
        break;
      case "variance":
        normalised = {
          actual: need(input, op, "actual", input.actual),
          expected: need(input, op, "expected", input.expected),
          op,
        };
        break;
      case "groupSum":
        normalised = { op, rows: rows(input.rows, "rows") };
        break;
      case "flag":
        normalised = {
          direction: input.direction === "below" ? "below" : "above",
          op,
          rows: rows(input.rows, "rows"),
          threshold: need(input, op, "threshold", input.threshold),
        };
        break;
      case "match":
        normalised = {
          left: rows(input.left, "left"),
          op,
          right: rows(input.right, "right"),
          tolerance: toNumber(input.tolerance) ?? 0,
        };
        break;
      default:
        return {
          error: `Unknown op "${op}". Use one of: sum, percentChange, ratio, variance, groupSum, flag, match.`,
        };
    }
    const checked = calculateInput.safeParse(normalised);
    if (!checked.success) {
      const [issue] = checked.error.issues;
      return {
        error: `${op}: ${issue.path.join(".") || "input"} ${issue.message}`,
      };
    }
    return { input: checked.data };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "The calculation input is not valid.",
    };
  }
}
