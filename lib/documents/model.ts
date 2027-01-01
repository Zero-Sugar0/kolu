// The document the agent describes, once. Both renderers draw it: the browser renderer prints
// it as HTML, and the engine renderer draws it directly. Pure, so the rules are tested.

export type TextAlign = "left" | "center" | "right";

export type Block =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "bullets"; items: string[]; ordered?: boolean }
  | {
      kind: "table";
      caption?: string;
      columns: { label: string; align?: TextAlign; width?: number }[];
      rows: string[][];
    }
  | {
      kind: "chart";
      chart: "bar" | "line" | "donut";
      points: { label: string; value: number }[];
      title: string;
      unit?: string;
    }
  | { kind: "callout"; text: string; tone: "info" | "warning" | "success" }
  | { kind: "keyValues"; items: { label: string; value: string }[] }
  | {
      kind: "totals";
      items: { label: string; value: string; strong?: boolean }[];
    }
  | { kind: "signature"; name: string; title?: string }
  | { kind: "pageBreak" }
  | { kind: "image"; src: string; alt: string; width?: "half" | "full" }
  | { kind: "code"; text: string }
  | { kind: "divider" };

export type DocumentKind =
  | "report"
  | "invoice"
  | "letter"
  | "quote"
  | "proposal"
  | "receipt"
  | "contract"
  | "minutes";

export type DocumentModel = {
  blocks: Block[];
  kind: DocumentKind;
  // A colour from the report themes, so every document kind shares the same palette options.
  accent: string;
  // A line under the title on the cover, such as a period or a client name.
  subtitle?: string;
  // A cover page first. Reports only: a title page with the accent band and the date.
  cover?: boolean;
  // A contents page after the cover, linking to each second-level heading. Reports only.
  contents?: boolean;
  // A logo (https or data URL). Shown on the cover, and at the top of letters and invoices.
  logo?: string;
  footer?: string;
  header?: string;
  letterhead?: {
    address?: string;
    contact?: string;
    name?: string;
  };
  title: string;
};

export const IMAGE_LIMITS = {
  bytes: 3 * 1024 * 1024,
  timeoutMs: 8000,
} as const;

export const LIMITS = {
  blocks: 300,
  cellChars: 400,
  columns: 10,
  points: 60,
  // The most rows one table can draw, from a CSV source file. Inline rows are limited separately.
  rows: 20_000,
  textChars: 4000,
  titleChars: 160,
} as const;

// Everything the document needs to be valid before it is drawn. Returns the reasons it is not
// (an empty list means it is valid).
export function validateDocument(doc: DocumentModel): string[] {
  const errors: string[] = [];
  if (!doc.title.trim()) {
    errors.push("The document needs a title.");
  }
  if (doc.title.length > LIMITS.titleChars) {
    errors.push(`The title is longer than ${LIMITS.titleChars} characters.`);
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(doc.accent)) {
    errors.push("The accent colour must be a hex colour such as #1e3a5f.");
  }
  if (doc.logo && !isAllowedImageSource(doc.logo)) {
    errors.push("The logo must be an https address or a PNG or JPEG data URL.");
  }
  if (
    (doc.cover || doc.contents) &&
    doc.kind !== "report" &&
    doc.kind !== "proposal"
  ) {
    errors.push("A cover and contents page are for reports and proposals.");
  }
  if (doc.blocks.length === 0) {
    errors.push("The document has no content.");
  }
  if (doc.blocks.length > LIMITS.blocks) {
    errors.push(`The document has more than ${LIMITS.blocks} blocks.`);
  }
  doc.blocks.forEach((block, index) => {
    const where = `Block ${index + 1}`;
    switch (block.kind) {
      case "heading":
      case "paragraph":
      case "callout":
      case "code":
        if (block.text.length > LIMITS.textChars) {
          errors.push(
            `${where}: the text is longer than ${LIMITS.textChars} characters.`
          );
        }
        break;
      case "bullets":
        if (block.items.length === 0) {
          errors.push(`${where}: a list needs at least one item.`);
        }
        break;
      case "table":
        if (
          block.columns.length === 0 ||
          block.columns.length > LIMITS.columns
        ) {
          errors.push(
            `${where}: a table needs 1 to ${LIMITS.columns} columns.`
          );
        }
        if (block.rows.length > LIMITS.rows) {
          errors.push(`${where}: a table has more than ${LIMITS.rows} rows.`);
        }
        block.rows.forEach((row, rowIndex) => {
          if (row.length !== block.columns.length) {
            errors.push(
              `${where}: row ${rowIndex + 1} does not have one cell per column.`
            );
          }
        });
        break;
      case "chart":
        if (block.points.length === 0 || block.points.length > LIMITS.points) {
          errors.push(`${where}: a chart needs 1 to ${LIMITS.points} points.`);
        }
        if (
          block.points.some(
            (point) => !Number.isFinite(point.value) || point.value < 0
          )
        ) {
          errors.push(
            `${where}: chart values must be finite and not negative.`
          );
        }
        if (
          block.chart === "donut" &&
          block.points.every((point) => point.value === 0)
        ) {
          errors.push(
            `${where}: a donut chart needs at least one value above zero.`
          );
        }
        break;
      case "keyValues":
      case "totals":
        if (block.items.length === 0) {
          errors.push(`${where}: this block needs at least one item.`);
        }
        break;
      case "image":
        if (!isAllowedImageSource(block.src)) {
          errors.push(
            `${where}: an image must be an https address or a PNG or JPEG data URL.`
          );
        }
        break;
      default:
        break;
    }
  });
  return errors;
}

// An image may come from an https address, or be embedded as a PNG, JPEG or SVG data URL.
export function isAllowedImageSource(src: string): boolean {
  return (
    /^https:\/\/[^\s]{4,2000}$/.test(src) ||
    /^data:image\/(png|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(src)
  );
}
