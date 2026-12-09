import { PDFDocument, type PDFFont, rgb, StandardFonts } from "pdf-lib";
import { remainingDue } from "@/lib/invoices/money";

// Renders an invoice as a PDF. The figures come from the stored invoice, so a re-render
// never changes a total. Standard PDF fonts only cover basic Latin, so other characters
// are replaced rather than failing the whole document.

export type InvoicePdfInput = {
  business: { address: string; name: string };
  invoice: {
    amountPaid: string;
    currency: string;
    customerEmail: string | null;
    customerName: string;
    dueDate: string;
    issueDate: string;
    lines: {
      amount: string;
      description: string;
      quantity: string;
      tax: string;
      taxRate: string;
      unitPrice: string;
    }[];
    notes: string | null;
    number: string;
    status: string;
    subtotal: string;
    taxTotal: string;
    total: string;
  };
};

const PAGE = { height: 842, width: 595 };
const MARGIN = 48;
const BOTTOM = 90;

export function toPdfText(value: string, max = 200): string {
  const cleaned = Array.from(value.replace(/\s+/g, " ").trim())
    .map((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code >= 32 && code <= 255 ? char : "?";
    })
    .join("");
  return cleaned.length > max
    ? `${cleaned.slice(0, max - 1)}…`.replace("…", "~")
    : cleaned;
}

export async function renderInvoicePdf(
  input: InvoicePdfInput
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { invoice: inv, business } = input;
  const ink = rgb(0.1, 0.1, 0.1);
  const muted = rgb(0.45, 0.45, 0.45);

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - MARGIN;

  const text = (
    value: string,
    x: number,
    size: number,
    f: PDFFont = font,
    color = ink
  ) => {
    page.drawText(toPdfText(value), { color, font: f, size, x, y });
  };

  // Header
  text(toPdfText(business.name, 80), MARGIN, 16, bold);
  y -= 16;
  for (const line of toPdfText(business.address, 200)
    .split(/\n|,\s*/)
    .slice(0, 3)) {
    text(line, MARGIN, 9, font, muted);
    y -= 12;
  }
  const titleX = PAGE.width - MARGIN - bold.widthOfTextAtSize("INVOICE", 22);
  page.drawText("INVOICE", {
    color: ink,
    font: bold,
    size: 22,
    x: titleX,
    y: PAGE.height - MARGIN - 6,
  });
  page.drawText(toPdfText(inv.number), {
    color: muted,
    font,
    size: 10,
    x: PAGE.width - MARGIN - font.widthOfTextAtSize(toPdfText(inv.number), 10),
    y: PAGE.height - MARGIN - 24,
  });

  y -= 24;
  // Bill to and dates
  const billY = y;
  page.drawText("Bill to", { color: muted, font, size: 9, x: MARGIN, y });
  page.drawText(toPdfText(inv.customerName), {
    color: ink,
    font: bold,
    size: 11,
    x: MARGIN,
    y: y - 14,
  });
  if (inv.customerEmail) {
    page.drawText(toPdfText(inv.customerEmail), {
      color: ink,
      font,
      size: 9,
      x: MARGIN,
      y: y - 28,
    });
  }
  const dateX = PAGE.width - MARGIN - 180;
  page.drawText("Issue date", {
    color: muted,
    font,
    size: 9,
    x: dateX,
    y: billY,
  });
  page.drawText(inv.issueDate, {
    color: ink,
    font,
    size: 10,
    x: dateX + 80,
    y: billY,
  });
  page.drawText("Due date", {
    color: muted,
    font,
    size: 9,
    x: dateX,
    y: billY - 14,
  });
  page.drawText(inv.dueDate, {
    color: ink,
    font: bold,
    size: 10,
    x: dateX + 80,
    y: billY - 14,
  });
  page.drawText("Status", {
    color: muted,
    font,
    size: 9,
    x: dateX,
    y: billY - 28,
  });
  page.drawText(toPdfText(inv.status.replace("_", " ")), {
    color: ink,
    font,
    size: 10,
    x: dateX + 80,
    y: billY - 28,
  });
  y -= 62;

  // Table header
  const cols = { amount: 480, desc: MARGIN, price: 340, qty: 290, tax: 410 };
  const drawHeader = () => {
    page.drawRectangle({
      color: rgb(0.94, 0.94, 0.94),
      height: 18,
      width: PAGE.width - MARGIN * 2,
      x: MARGIN,
      y: y - 4,
    });
    const headers: [string, number][] = [
      ["Description", cols.desc + 4],
      ["Qty", cols.qty],
      ["Unit price", cols.price],
      ["Tax", cols.tax],
      ["Amount", cols.amount],
    ];
    for (const [label, x] of headers) {
      page.drawText(label, { color: muted, font: bold, size: 8, x, y: y + 2 });
    }
    y -= 22;
  };
  drawHeader();

  for (const line of inv.lines) {
    if (y < BOTTOM + 120) {
      page = pdf.addPage([PAGE.width, PAGE.height]);
      y = PAGE.height - MARGIN;
      drawHeader();
    }
    page.drawText(toPdfText(line.description, 60), {
      color: ink,
      font,
      size: 9,
      x: cols.desc + 4,
      y,
    });
    page.drawText(line.quantity, { color: ink, font, size: 9, x: cols.qty, y });
    page.drawText(`${inv.currency} ${line.unitPrice}`, {
      color: ink,
      font,
      size: 9,
      x: cols.price,
      y,
    });
    page.drawText(`${inv.currency} ${line.tax}`, {
      color: ink,
      font,
      size: 9,
      x: cols.tax,
      y,
    });
    const amount = `${inv.currency} ${line.amount}`;
    page.drawText(amount, {
      color: ink,
      font,
      size: 9,
      x: PAGE.width - MARGIN - font.widthOfTextAtSize(amount, 9),
      y,
    });
    y -= 16;
  }

  // Totals
  y -= 10;
  const totalsRows: [string, string, PDFFont][] = [
    ["Subtotal", inv.subtotal, font],
    ["Tax", inv.taxTotal, font],
    ["Total", inv.total, bold],
    ["Paid", inv.amountPaid, font],
    ["Balance due", remainingDue(inv.total, inv.amountPaid), bold],
  ];
  for (const [label, value, f] of totalsRows) {
    const shown = `${inv.currency} ${value}`;
    page.drawText(label, { color: muted, font: f, size: 9, x: 380, y });
    page.drawText(shown, {
      color: ink,
      font: f,
      size: 9,
      x: PAGE.width - MARGIN - f.widthOfTextAtSize(shown, 9),
      y,
    });
    y -= 15;
  }

  if (inv.notes) {
    y -= 14;
    page.drawText("Notes", { color: muted, font, size: 9, x: MARGIN, y });
    page.drawText(toPdfText(inv.notes, 300), {
      color: ink,
      font,
      size: 9,
      x: MARGIN,
      y: y - 13,
    });
  }
  return pdf.save();
}
