import Decimal from "decimal.js";

// All money is decimal arithmetic, never floating point. Each line amount and each tax
// amount is rounded to two places (half up) before totals are summed, so the printed
// lines always add up to the printed totals.

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export type LineInput = {
  description: string;
  quantity: string;
  taxRate?: string; // percent, for example "15" for 15%
  unitPrice: string;
};

export type ComputedLine = {
  amount: string;
  description: string;
  quantity: string;
  tax: string;
  taxRate: string;
  unitPrice: string;
};

export type ComputedInvoice = {
  lines: ComputedLine[];
  subtotal: string;
  taxTotal: string;
  total: string;
};

const MAX_LINES = 100;
const MAX_QUANTITY = new Decimal("1000000");
const MAX_TOTAL = new Decimal("1000000000000");

export function toMoney(value: Decimal): string {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

function parseNonNegative(label: string, value: string): Decimal {
  let parsed: Decimal;
  try {
    parsed = new Decimal(value);
  } catch (error) {
    throw new Error(`${label} must be a number, got "${value}".`, {
      cause: error,
    });
  }
  if (!parsed.isFinite() || parsed.isNegative()) {
    throw new Error(`${label} must be zero or more.`);
  }
  return parsed;
}

export function computeInvoice(input: LineInput[]): ComputedInvoice {
  if (input.length === 0) {
    throw new Error("An invoice needs at least one line.");
  }
  if (input.length > MAX_LINES) {
    throw new Error(`An invoice can have at most ${MAX_LINES} lines.`);
  }

  let subtotal = new Decimal(0);
  let taxTotal = new Decimal(0);
  const lines = input.map((line, index) => {
    const description = line.description.trim();
    if (!description) {
      throw new Error(`Line ${index + 1} needs a description.`);
    }
    const quantity = parseNonNegative(
      `Line ${index + 1} quantity`,
      line.quantity
    );
    if (quantity.isZero() || quantity.greaterThan(MAX_QUANTITY)) {
      throw new Error(
        `Line ${index + 1} quantity must be above zero and at most ${MAX_QUANTITY}.`
      );
    }
    const unitPrice = parseNonNegative(
      `Line ${index + 1} unit price`,
      line.unitPrice
    );
    const taxRate = parseNonNegative(
      `Line ${index + 1} tax rate`,
      line.taxRate ?? "0"
    );
    if (taxRate.greaterThan(100)) {
      throw new Error(`Line ${index + 1} tax rate cannot be above 100%.`);
    }

    const amount = new Decimal(toMoney(quantity.times(unitPrice)));
    const tax = new Decimal(toMoney(amount.times(taxRate).dividedBy(100)));
    subtotal = subtotal.plus(amount);
    taxTotal = taxTotal.plus(tax);

    return {
      amount: toMoney(amount),
      description,
      quantity: quantity.toString(),
      tax: toMoney(tax),
      taxRate: taxRate.toString(),
      unitPrice: toMoney(unitPrice),
    };
  });

  const total = subtotal.plus(taxTotal);
  if (total.greaterThan(MAX_TOTAL)) {
    throw new Error("The invoice total is too large.");
  }
  return {
    lines,
    subtotal: toMoney(subtotal),
    taxTotal: toMoney(taxTotal),
    total: toMoney(total),
  };
}

export function remainingDue(total: string, amountPaid: string): string {
  return toMoney(new Decimal(total).minus(new Decimal(amountPaid)));
}

export function addMoney(a: string, b: string): string {
  return toMoney(new Decimal(a).plus(new Decimal(b)));
}
