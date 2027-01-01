import fontkit from "@pdf-lib/fontkit";
import {
  closePath,
  fill,
  lineTo,
  moveTo,
  PDFDocument,
  type PDFFont,
  type PDFImage,
  PDFName,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  type RGB,
  rgb,
  StandardFonts,
  setFillingRgbColor,
} from "pdf-lib";
import {
  barGeometry,
  donutSlices,
  lineGeometry,
  niceTicks,
  seriesColour,
} from "@/lib/documents/charts";
import { ENGINE_FONTS } from "@/lib/documents/fonts-ttf";
import {
  type Block,
  type DocumentModel,
  IMAGE_LIMITS,
  validateDocument,
} from "@/lib/documents/model";
import { looksLikeSvg, rasterizeSvg } from "@/lib/documents/rasterize";
import { plainFromRich } from "@/lib/documents/rich-text";
import { fontSafeDocument } from "@/lib/documents/text-safety";

// Draws a document straight into a PDF, with no browser. Text is wrapped with the embedded font's
// real measurements, tables fit their content and break across pages with the header repeated,
// charts have gridlines and axis values, and reports get a cover, a linked contents page and a
// running header. The same document model and chart geometry as the rest of the app.

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56;
const MARGIN_TOP = 70;
const MARGIN_BOTTOM = 70;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const CONTENTS_ROWS_PER_PAGE = 26;

// The font shaping features we use. Ligatures and contextual forms are switched off: they are slow
// to work out for every cell in a large table, and they hardly change the look of tabular text.
const FAST_FEATURES = {
  calt: false,
  ccmp: false,
  clig: false,
  liga: false,
  locl: false,
  mark: false,
  mkmk: false,
  rlig: false,
} as const;

type Fonts = {
  sans: PDFFont;
  sansBold: PDFFont;
  serif: PDFFont;
  serifBold: PDFFont;
};

const INK = rgb(0.067, 0.094, 0.153);
const BODY = rgb(0.122, 0.161, 0.216);
const MUTED = rgb(0.42, 0.45, 0.5);
const RULE = rgb(0.9, 0.91, 0.92);
const GRID = rgb(0.93, 0.94, 0.95);
const PANEL = rgb(0.97, 0.97, 0.98);
const WHITE = rgb(1, 1, 1);

function hexToRgb(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// The font's measurement of a string is worked out once and reused, because wrapping and column
// sizing measure the same text many times over a large table.
const widthCache = new WeakMap<PDFFont, Map<string, number>>();
export function textWidth(font: PDFFont, size: number, text: string): number {
  let cache = widthCache.get(font);
  if (!cache) {
    cache = new Map<string, number>();
    widthCache.set(font, cache);
  }
  const key = `${size}|${text}`;
  const known = cache.get(key);
  if (known !== undefined) {
    return known;
  }
  const width = font.widthOfTextAtSize(text, size);
  cache.set(key, width);
  return width;
}

// Breaks text into lines that fit the width, using the font's real measurements.
export function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(font, size, candidate) <= maxWidth) {
        line = candidate;
      } else {
        if (line) {
          lines.push(line);
        }
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

export type LoadedImage = {
  bytes: Uint8Array;
  kind: "png" | "jpeg" | "svg";
  // The PNG of an SVG image, for the formats that cannot take SVG.
  png?: Uint8Array;
};

// Loads an image the document refers to. Only PNG and JPEG are accepted, and the size and the wait
// are limited. A failure names the image, so the agent can say what went wrong.
export async function loadImage(
  src: string,
  label: string
): Promise<LoadedImage> {
  let bytes: Uint8Array;
  if (src.startsWith("data:")) {
    bytes = Buffer.from(src.slice(src.indexOf(",") + 1), "base64");
  } else {
    let response: Response;
    try {
      const { fetchPublicUrl } = await import("@/lib/security/ssrf");
      response = await fetchPublicUrl(src, {
        signal: AbortSignal.timeout(IMAGE_LIMITS.timeoutMs),
      });
    } catch (error) {
      throw new Error(`Could not load the image "${label}".`, { cause: error });
    }
    if (!response.ok) {
      throw new Error(
        `Could not load the image "${label}" (status ${response.status}).`
      );
    }
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  if (bytes.byteLength === 0 || bytes.byteLength > IMAGE_LIMITS.bytes) {
    throw new Error(`The image "${label}" is empty or larger than 3 MB.`);
  }
  if (looksLikeSvg(bytes)) {
    // An SVG keeps its vector form for Word; a PNG of it is made for everything else.
    return { bytes, kind: "svg", png: rasterizeSvg(bytes) };
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { bytes, kind: "png" };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { bytes, kind: "jpeg" };
  }
  throw new Error(`The image "${label}" must be a PNG or JPEG file.`);
}

class Layout {
  pages: PDFPage[] = [];
  private page!: PDFPage;
  private y = 0;
  private readonly pdf: PDFDocument;
  readonly fonts: Fonts;
  private readonly accent: RGB;
  private readonly runningTitle: string | undefined;

  constructor(
    pdf: PDFDocument,
    fonts: Fonts,
    accent: RGB,
    runningTitle: string | undefined
  ) {
    this.pdf = pdf;
    this.fonts = fonts;
    this.accent = accent;
    this.runningTitle = runningTitle;
  }

  get cursor() {
    return this.y;
  }

  get currentIndex() {
    return this.pages.length - 1;
  }

  newPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN_TOP;
    if (this.runningTitle) {
      const { sans } = this.fonts;
      const title =
        this.runningTitle.length > 90
          ? `${this.runningTitle.slice(0, 89)}…`
          : this.runningTitle;
      this.page.drawText(title, {
        color: MUTED,
        font: sans,
        size: 8,
        x: MARGIN_X,
        y: PAGE_H - 40,
      });
      this.page.drawLine({
        color: RULE,
        end: { x: MARGIN_X + CONTENT_W, y: PAGE_H - 46 },
        start: { x: MARGIN_X, y: PAGE_H - 46 },
        thickness: 0.6,
      });
    }
  }

  // Makes room for something of this height, starting a new page when it does not fit.
  ensure(height: number) {
    if (this.y - height < MARGIN_BOTTOM) {
      this.newPage();
    }
  }

  skip(height: number) {
    this.y -= height;
  }

  text(
    value: string,
    opts: {
      font: PDFFont;
      size: number;
      colour?: RGB;
      x?: number;
      width?: number;
      lineGap?: number;
      align?: "left" | "right" | "center";
    }
  ) {
    const x0 = opts.x ?? MARGIN_X;
    const width = opts.width ?? CONTENT_W;
    const lines = wrapText(value, opts.font, opts.size, width);
    const gap = opts.lineGap ?? opts.size * 1.45;
    for (const line of lines) {
      this.ensure(gap);
      const lineWidth = textWidth(opts.font, opts.size, line);
      const x =
        opts.align === "right"
          ? x0 + width - lineWidth
          : opts.align === "center"
            ? x0 + (width - lineWidth) / 2
            : x0;
      this.page.drawText(line, {
        color: opts.colour ?? BODY,
        font: opts.font,
        size: opts.size,
        x,
        y: this.y - opts.size,
      });
      this.y -= gap;
    }
    return lines.length;
  }

  rule(colour: RGB = RULE, weight = 0.8, x0 = MARGIN_X, width = CONTENT_W) {
    this.page.drawLine({
      color: colour,
      end: { x: x0 + width, y: this.y },
      start: { x: x0, y: this.y },
      thickness: weight,
    });
  }

  rect(x: number, y: number, w: number, h: number, colour: RGB) {
    this.page.drawRectangle({ color: colour, height: h, width: w, x, y });
  }

  draw(fn: (page: PDFPage) => void) {
    fn(this.page);
  }

  accentColour() {
    return this.accent;
  }

  embedder() {
    return this.pdf;
  }
}

// Column widths that fit the content: each column takes the width of its widest text, with a
// minimum, then all columns are scaled to the full content width.
export function columnWidths(
  columns: { label: string }[],
  rows: string[][],
  fonts: Fonts
): number[] {
  const pad = 12;
  const natural = columns.map((column, index) => {
    const header = textWidth(fonts.sansBold, 7.5, column.label.toUpperCase());
    const cells = rows.reduce(
      (widest, row) =>
        Math.max(widest, textWidth(fonts.sans, 9, row[index] ?? "")),
      0
    );
    return Math.min(Math.max(header, cells) + pad, CONTENT_W * 0.6);
  });
  const total = natural.reduce((sum, width) => sum + width, 0);
  return natural.map((width) => (width * CONTENT_W) / total);
}

function drawTable(layout: Layout, block: Extract<Block, { kind: "table" }>) {
  const { fonts } = layout;
  const padX = 6;
  const padY = 5;
  const size = 9;
  const headerH = 22;
  const widths = columnWidths(block.columns, block.rows, fonts);

  const drawHeader = () => {
    layout.ensure(headerH + 2);
    const top = layout.cursor;
    layout.rect(MARGIN_X, top - headerH, CONTENT_W, headerH, PANEL);
    let x = MARGIN_X;
    block.columns.forEach((column, index) => {
      const label = column.label.toUpperCase();
      const lineWidth = textWidth(fonts.sansBold, 7.5, label);
      const tx =
        column.align === "right"
          ? x + widths[index] - padX - lineWidth
          : x + padX;
      layout.draw((page) =>
        page.drawText(label, {
          color: MUTED,
          font: fonts.sansBold,
          size: 7.5,
          x: tx,
          y: top - 14,
        })
      );
      x += widths[index];
    });
    layout.skip(headerH);
  };

  if (block.caption) {
    layout.text(block.caption, { colour: MUTED, font: fonts.sans, size: 8.5 });
    layout.skip(2);
  }
  drawHeader();
  for (const [rowIndex, row] of block.rows.entries()) {
    const cellLines = row.map((cell, index) =>
      wrapText(cell, fonts.sans, size, widths[index] - padX * 2)
    );
    const lines = Math.max(1, ...cellLines.map((l) => l.length));
    const rowH = lines * size * 1.4 + padY * 2;
    if (layout.cursor - rowH < MARGIN_BOTTOM) {
      layout.newPage();
      drawHeader();
    }
    const top = layout.cursor;
    if (rowIndex % 2 === 1) {
      layout.rect(
        MARGIN_X,
        top - rowH,
        CONTENT_W,
        rowH,
        rgb(0.985, 0.985, 0.99)
      );
    }
    layout.rule(RULE, 0.6);
    let x = MARGIN_X;
    cellLines.forEach((cl, index) => {
      const align = block.columns[index]?.align ?? "left";
      cl.forEach((line, lineIndex) => {
        const lw = textWidth(fonts.sans, size, line);
        const tx = align === "right" ? x + widths[index] - padX - lw : x + padX;
        layout.draw((page) =>
          page.drawText(line, {
            color: BODY,
            font: fonts.sans,
            size,
            x: tx,
            y: top - padY - size - lineIndex * size * 1.4,
          })
        );
      });
      x += widths[index];
    });
    layout.skip(rowH);
  }
  layout.rule(RULE, 0.6);
  layout.skip(12);
}

// A pie wedge as a polygon from the centre, out along an arc.
function wedge(
  cx: number,
  cy: number,
  r: number,
  start: number,
  end: number
): { x: number; y: number }[] {
  const steps = Math.max(2, Math.ceil((end - start) * 96));
  const points = [{ x: cx, y: cy }];
  for (let i = 0; i <= steps; i += 1) {
    const turn = start + ((end - start) * i) / steps;
    const angle = turn * 2 * Math.PI - Math.PI / 2;
    // PDF's vertical axis points up, so the arc is mirrored to start and turn like the browser's.
    points.push({ x: cx + r * Math.cos(angle), y: cy - r * Math.sin(angle) });
  }
  return points;
}

function drawChart(layout: Layout, block: Extract<Block, { kind: "chart" }>) {
  const { fonts } = layout;
  const height = block.chart === "donut" ? 150 : 190;
  layout.ensure(height + 40);
  layout.text(block.title, { colour: INK, font: fonts.sansBold, size: 10 });
  layout.skip(6);
  const top = layout.cursor;
  const plotX = MARGIN_X + 40;
  const plotW = CONTENT_W - 50;
  const plotH = height - 40;
  const plotY = top - height + 26;

  if (block.chart === "bar" || block.chart === "line") {
    const { top: axisTop, ticks } = niceTicks(
      Math.max(...block.points.map((p) => p.value))
    );
    layout.draw((page) => {
      for (const tick of ticks) {
        const y = plotY + (tick / axisTop) * plotH;
        page.drawLine({
          color: GRID,
          end: { x: plotX + plotW, y },
          start: { x: plotX, y },
          thickness: 0.6,
        });
        const label = String(tick);
        page.drawText(label, {
          color: MUTED,
          font: fonts.sans,
          size: 7.5,
          x: plotX - 6 - textWidth(fonts.sans, 7.5, label),
          y: y - 2.5,
        });
      }
    });
    if (block.chart === "bar") {
      // Positions come from the shared geometry; heights are scaled to the gridded axis.
      const bars = barGeometry(block.points, plotW, plotH);
      layout.draw((page) => {
        for (const [index, bar] of bars.entries()) {
          const barH = (block.points[index].value / axisTop) * plotH;
          page.drawRectangle({
            color: hexToRgb(seriesColour(index)),
            height: Math.max(0.5, barH),
            width: bar.width,
            x: plotX + bar.x,
            y: plotY,
          });
          const { label } = bar;
          page.drawText(label, {
            color: MUTED,
            font: fonts.sans,
            size: 8,
            x:
              plotX +
              bar.x +
              bar.width / 2 -
              textWidth(fonts.sans, 8, label) / 2,
            y: plotY - 14,
          });
        }
      });
    } else {
      const pts = lineGeometry(block.points, plotW, plotH);
      const scaled = pts.map((p, index) => ({
        ...p,
        y: (block.points[index].value / axisTop) * plotH,
      }));
      layout.draw((page) => {
        for (let i = 1; i < scaled.length; i += 1) {
          page.drawLine({
            color: layout.accentColour(),
            end: { x: plotX + scaled[i].x, y: plotY + scaled[i].y },
            start: { x: plotX + scaled[i - 1].x, y: plotY + scaled[i - 1].y },
            thickness: 2,
          });
        }
        for (const p of scaled) {
          page.drawCircle({
            color: layout.accentColour(),
            size: 2.8,
            x: plotX + p.x,
            y: plotY + p.y,
          });
          page.drawText(p.label, {
            color: MUTED,
            font: fonts.sans,
            size: 8,
            x: plotX + p.x - textWidth(fonts.sans, 8, p.label) / 2,
            y: plotY - 14,
          });
        }
      });
    }
  } else {
    const cx = MARGIN_X + 62;
    const cy = top - 72;
    const slices = donutSlices(block.points).filter((s) => s.share > 0);
    const total = block.points.reduce((sum, p) => sum + p.value, 0);
    layout.draw((page) => {
      for (const [index, slice] of slices.entries()) {
        const colour = hexToRgb(seriesColour(index));
        const outline = wedge(0, 0, 60, slice.start, slice.end);
        page.pushOperators(
          pushGraphicsState(),
          setFillingRgbColor(colour.red, colour.green, colour.blue),
          moveTo(cx + outline[0].x, cy + outline[0].y),
          ...outline
            .slice(1)
            .map((point) => lineTo(cx + point.x, cy + point.y)),
          closePath(),
          fill(),
          popGraphicsState()
        );
      }
      page.drawCircle({ color: WHITE, size: 34, x: cx, y: cy });
      const centre = String(total);
      page.drawText(centre, {
        color: INK,
        font: fonts.sansBold,
        size: 12,
        x: cx - textWidth(fonts.sansBold, 12, centre) / 2,
        y: cy - 4,
      });
      let ly = top - 16;
      for (const [index, p] of block.points.entries()) {
        const share = Math.round((p.value / Math.max(1e-9, total)) * 100);
        page.drawRectangle({
          color: hexToRgb(seriesColour(index)),
          height: 7,
          width: 7,
          x: MARGIN_X + 150,
          y: ly - 6,
        });
        page.drawText(p.label, {
          color: BODY,
          font: fonts.sans,
          size: 9,
          x: MARGIN_X + 163,
          y: ly - 6,
        });
        const value = `${p.value}${block.unit ? ` ${block.unit}` : ""}  ·  ${share}%`;
        page.drawText(value, {
          color: MUTED,
          font: fonts.sans,
          size: 9,
          x: MARGIN_X + CONTENT_W - textWidth(fonts.sans, 9, value),
          y: ly - 6,
        });
        ly -= 18;
      }
    });
  }
  layout.skip(height + 8);
}

// A document has a logo only when the agent was given one.
export function logoFor(
  pdf: PDFDocument,
  doc: DocumentModel
): Promise<PDFImage | null> {
  if (!doc.logo) {
    return Promise.resolve(null);
  }
  return embedImage(pdf, doc.logo, "logo");
}

async function embedImage(
  pdf: PDFDocument,
  src: string,
  label: string
): Promise<PDFImage> {
  const loaded = await loadImage(src, label);
  if (loaded.kind === "png") {
    return pdf.embedPng(loaded.bytes);
  }
  if (loaded.kind === "svg") {
    // PDF cannot take SVG, so the PNG of the same picture is drawn.
    return pdf.embedPng(loaded.png ?? loaded.bytes);
  }
  return pdf.embedJpg(loaded.bytes);
}

// Draws the body of the document. Records the page each second-level heading lands on, so the
// contents can point at it.
async function drawBody(
  pdf: PDFDocument,
  fonts: Fonts,
  doc: DocumentModel,
  layout: Layout,
  logo: PDFImage | null,
  headings: Map<number, number>
) {
  const accent = hexToRgb(doc.accent);
  layout.newPage();
  if (doc.kind === "report") {
    // With a cover, the logo is on the cover only; without one, it leads the first page.
    if (logo && !doc.cover) {
      const h = 34;
      const w = (logo.width / logo.height) * h;
      layout.draw((page) =>
        page.drawImage(logo, {
          height: h,
          width: w,
          x: MARGIN_X,
          y: layout.cursor - h,
        })
      );
      layout.skip(h + 14);
    } else {
      layout.rect(MARGIN_X, layout.cursor - 6, CONTENT_W, 6, accent);
      layout.skip(22);
    }
    layout.text(doc.title, {
      colour: INK,
      font: fonts.serifBold,
      lineGap: 32,
      size: 26,
    });
    if (doc.subtitle) {
      layout.text(doc.subtitle, {
        colour: MUTED,
        font: fonts.sans,
        lineGap: 18,
        size: 12,
      });
    }
    layout.skip(8);
  } else {
    if (logo) {
      const h = 40;
      const w = (logo.width / logo.height) * h;
      layout.draw((page) =>
        page.drawImage(logo, {
          height: h,
          width: w,
          x: MARGIN_X,
          y: layout.cursor - h,
        })
      );
      layout.skip(h + 14);
    }
    layout.text(doc.title, {
      colour: accent,
      font: fonts.serifBold,
      lineGap: 22,
      size: 16,
    });
    layout.rule(accent, 1.5);
    layout.skip(16);
  }

  for (const [index, block] of doc.blocks.entries()) {
    switch (block.kind) {
      case "heading": {
        const size = block.level === 1 ? 22 : block.level === 2 ? 15 : 11.5;
        const font = block.level === 3 ? fonts.sansBold : fonts.serifBold;
        // Keep a heading with the content under it: it needs room for itself and a few lines.
        layout.ensure(size * 2.4 + 70);
        layout.skip(block.level === 3 ? 10 : 14);
        if (block.level === 2) {
          headings.set(index, layout.currentIndex);
        }
        layout.text(plainFromRich(block.text), {
          colour: INK,
          font,
          lineGap: size * 1.35,
          size,
        });
        if (block.level === 2) {
          layout.rule(RULE, 0.8);
          layout.skip(8);
        } else {
          layout.skip(4);
        }
        break;
      }
      case "paragraph":
        layout.text(plainFromRich(block.text), {
          font: fonts.sans,
          lineGap: 15,
          size: 10,
        });
        layout.skip(8);
        break;
      case "bullets":
        for (const [itemIndex, item] of block.items.entries()) {
          const indent = item.match(/^ */)?.[0].length ?? 0;
          const label = block.ordered ? `${itemIndex + 1}.` : "";
          layout.ensure(15);
          if (block.ordered) {
            layout.draw((page) =>
              page.drawText(label, {
                color: accent,
                font: fonts.sans,
                size: 10,
                x: MARGIN_X + indent * 4,
                y: layout.cursor - 10,
              })
            );
          } else {
            layout.draw((page) =>
              page.drawCircle({
                color: accent,
                size: 2,
                x: MARGIN_X + 4 + indent * 4,
                y: layout.cursor - 6,
              })
            );
          }
          layout.text(plainFromRich(item.trim()), {
            font: fonts.sans,
            lineGap: 15,
            size: 10,
            width: CONTENT_W - 16 - indent * 4,
            x: MARGIN_X + 16 + indent * 4,
          });
          layout.skip(2);
        }
        layout.skip(6);
        break;
      case "code":
        layout.text(block.text, {
          font: fonts.sans,
          lineGap: 13,
          size: 9,
        });
        layout.skip(8);
        break;
      case "divider":
        layout.rule(RULE, 0.8);
        layout.skip(10);
        break;
      case "table":
        drawTable(layout, block);
        break;
      case "chart":
        drawChart(layout, block);
        break;
      case "image": {
        // Blocks are drawn in order, so each image finishes before the next block starts.
        // biome-ignore lint/performance/noAwaitInLoops: blocks are drawn in order
        const image = await embedImage(pdf, block.src, block.alt);
        const maxW = block.width === "half" ? CONTENT_W * 0.5 : CONTENT_W;
        const maxH = 320;
        const scale = Math.min(maxW / image.width, maxH / image.height, 1);
        const w = image.width * scale;
        const h = image.height * scale;
        layout.ensure(h + 14);
        const top = layout.cursor;
        layout.draw((page) =>
          page.drawImage(image, {
            height: h,
            width: w,
            x: MARGIN_X,
            y: top - h,
          })
        );
        layout.skip(h + 6);
        if (block.alt) {
          layout.text(block.alt, {
            colour: MUTED,
            font: fonts.sans,
            lineGap: 12,
            size: 8.5,
          });
        }
        layout.skip(8);
        break;
      }
      case "callout": {
        const tone =
          block.tone === "warning"
            ? hexToRgb("#b45309")
            : block.tone === "success"
              ? hexToRgb("#3f6b2f")
              : accent;
        const lines = wrapText(
          plainFromRich(block.text),
          fonts.sans,
          10.5,
          CONTENT_W - 30
        );
        const h = lines.length * 15.5 + 16;
        layout.ensure(h + 12);
        const top = layout.cursor;
        layout.rect(MARGIN_X, top - h, CONTENT_W, h, PANEL);
        layout.rect(MARGIN_X, top - h, 3, h, tone);
        layout.skip(10);
        layout.text(plainFromRich(block.text), {
          font: fonts.sans,
          lineGap: 15.5,
          size: 10.5,
          width: CONTENT_W - 30,
          x: MARGIN_X + 14,
        });
        layout.skip(12);
        break;
      }
      case "keyValues": {
        const colW = CONTENT_W / 2;
        for (let i = 0; i < block.items.length; i += 2) {
          layout.ensure(40);
          const pair = block.items.slice(i, i + 2);
          const top = layout.cursor;
          for (const [j, item] of pair.entries()) {
            const x = MARGIN_X + j * colW;
            layout.draw((page) => {
              page.drawText(item.label.toUpperCase(), {
                color: MUTED,
                font: fonts.sansBold,
                size: 7.5,
                x,
                y: top - 8,
              });
              page.drawText(item.value, {
                color: INK,
                font: fonts.sansBold,
                size: 10.5,
                x,
                y: top - 24,
              });
            });
          }
          layout.skip(36);
        }
        layout.skip(6);
        break;
      }
      case "totals": {
        const labelX = MARGIN_X + CONTENT_W * 0.55;
        for (const item of block.items) {
          layout.ensure((item.strong ? 26 : 16) + 6);
          const size = item.strong ? 11 : 10;
          const font = item.strong ? fonts.sansBold : fonts.sans;
          if (item.strong) {
            layout.rule(INK, 1.4, labelX, MARGIN_X + CONTENT_W - labelX);
            layout.skip(6);
          }
          const top = layout.cursor;
          layout.draw((page) => {
            page.drawText(item.label, {
              color: BODY,
              font,
              size,
              x: labelX,
              y: top - size,
            });
            const vw = textWidth(font, size, item.value);
            page.drawText(item.value, {
              color: INK,
              font,
              size,
              x: MARGIN_X + CONTENT_W - vw,
              y: top - size,
            });
          });
          layout.skip(size * 1.9);
        }
        layout.skip(6);
        break;
      }
      case "signature":
        layout.ensure(70);
        layout.skip(30);
        layout.rule(INK, 0.8, MARGIN_X, CONTENT_W * 0.55);
        layout.skip(12);
        layout.text(block.name, {
          colour: INK,
          font: fonts.sansBold,
          size: 10.5,
          width: CONTENT_W * 0.55,
        });
        if (block.title) {
          layout.text(block.title, {
            colour: MUTED,
            font: fonts.sans,
            size: 9.5,
            width: CONTENT_W * 0.55,
          });
        }
        layout.skip(8);
        break;
      case "pageBreak":
        layout.newPage();
        break;
      default:
        break;
    }
  }
}

async function loadFonts(pdf: PDFDocument): Promise<Fonts> {
  pdf.registerFontkit(fontkit);
  const face = (family: string, weight: number) => {
    const found = ENGINE_FONTS.find(
      (f) => f.family === family && f.weight === weight
    );
    return found ? Buffer.from(found.data, "base64") : null;
  };
  const sans = face("Yed Sans", 400);
  const sansBold = face("Yed Sans", 600);
  const serif = face("Yed Serif", 600);
  const serifBold = face("Yed Serif", 700);
  if (sans && sansBold && serif && serifBold) {
    return {
      sans: await pdf.embedFont(sans, {
        features: FAST_FEATURES,
        subset: true,
      }),
      sansBold: await pdf.embedFont(sansBold, {
        features: FAST_FEATURES,
        subset: true,
      }),
      serif: await pdf.embedFont(serif, {
        features: FAST_FEATURES,
        subset: true,
      }),
      serifBold: await pdf.embedFont(serifBold, {
        features: FAST_FEATURES,
        subset: true,
      }),
    };
  }
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const times = await pdf.embedFont(StandardFonts.TimesRomanBold);
  return { sans: helv, sansBold: helv, serif: times, serifBold: times };
}

function drawCover(
  pdf: PDFDocument,
  fonts: Fonts,
  doc: DocumentModel,
  logo: PDFImage | null
) {
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const accent = hexToRgb(doc.accent);
  const bandH = PAGE_H * 0.46;
  page.drawRectangle({
    color: accent,
    height: bandH,
    width: PAGE_W,
    x: 0,
    y: PAGE_H - bandH,
  });
  if (logo) {
    const h = 44;
    const w = (logo.width / logo.height) * h;
    page.drawImage(logo, {
      height: h,
      width: w,
      x: MARGIN_X,
      y: PAGE_H - 90 - h,
    });
  }
  let y = PAGE_H - bandH + 150;
  for (const line of wrapText(doc.title, fonts.serifBold, 34, CONTENT_W)) {
    page.drawText(line, {
      color: WHITE,
      font: fonts.serifBold,
      size: 34,
      x: MARGIN_X,
      y,
    });
    y -= 40;
  }
  if (doc.subtitle) {
    page.drawText(doc.subtitle, {
      color: rgb(0.92, 0.94, 0.97),
      font: fonts.sans,
      size: 13,
      x: MARGIN_X,
      y: y - 6,
    });
  }
  const date = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  page.drawText(date, {
    color: MUTED,
    font: fonts.sans,
    size: 11,
    x: MARGIN_X,
    y: PAGE_H - bandH - 40,
  });
  if (doc.footer) {
    page.drawText(doc.footer, {
      color: MUTED,
      font: fonts.sans,
      size: 8,
      x: MARGIN_X,
      y: 36,
    });
  }
  return page;
}

// The contents: each second-level heading with the page it is on, linked to that page.
function drawContents(
  pdf: PDFDocument,
  fonts: Fonts,
  pages: PDFPage[],
  entries: { text: string; page: number }[],
  accent: RGB
) {
  const rowH = 22;
  pages.forEach((page, pageIndex) => {
    page.drawText("Contents", {
      color: INK,
      font: fonts.serifBold,
      size: 22,
      x: MARGIN_X,
      y: PAGE_H - MARGIN_TOP,
    });
    let y = PAGE_H - MARGIN_TOP - 44;
    const slice = entries.slice(
      pageIndex * CONTENTS_ROWS_PER_PAGE,
      (pageIndex + 1) * CONTENTS_ROWS_PER_PAGE
    );
    for (const [index, entry] of slice.entries()) {
      const number = pageIndex * CONTENTS_ROWS_PER_PAGE + index + 1;
      const label = `${String(number).padStart(2, "0")}   ${entry.text}`;
      page.drawText(label, {
        color: BODY,
        font: fonts.sans,
        size: 10.5,
        x: MARGIN_X,
        y,
      });
      const pageText = String(entry.page);
      page.drawText(pageText, {
        color: accent,
        font: fonts.sansBold,
        size: 10.5,
        x: MARGIN_X + CONTENT_W - textWidth(fonts.sansBold, 10.5, pageText),
        y,
      });
      // A link annotation over the row, going to the page the heading is on.
      const target = pdf.getPage(entry.page - 1).ref;
      const dest = pdf.context.obj([
        target,
        PDFName.of("XYZ"),
        null,
        null,
        null,
      ]);
      const annot = pdf.context.obj({
        Border: [0, 0, 0],
        Dest: dest,
        Rect: [MARGIN_X, y - 5, MARGIN_X + CONTENT_W, y + 14],
        Subtype: "Link",
        Type: "Annot",
      });
      page.node.addAnnot(pdf.context.register(annot));
      y -= rowH;
    }
  });
}

// The code points every embedded font can draw. Text is cleaned to these before it is drawn, so no box
// can appear where a character is missing from a font.
let coverage: ((codePoint: number) => boolean) | null = null;
function embeddedCoverage(): (codePoint: number) => boolean {
  if (coverage === null) {
    const fonts = ENGINE_FONTS.map(
      (entry) =>
        fontkit.create(Buffer.from(entry.data, "base64")) as unknown as {
          hasGlyphForCodePoint: (codePoint: number) => boolean;
        }
    );
    coverage = (codePoint) =>
      fonts.every((font) => font.hasGlyphForCodePoint(codePoint));
  }
  return coverage;
}

export async function renderDocumentPdf(
  input: DocumentModel
): Promise<Uint8Array> {
  const doc = fontSafeDocument(input, embeddedCoverage());
  const errors = validateDocument(doc);
  if (errors.length > 0) {
    throw new Error(`The document is not valid: ${errors.join(" ")}`);
  }
  const headingIndexes = doc.blocks.flatMap((block, index) =>
    block.kind === "heading" && block.level === 2 ? [index] : []
  );
  const coverPages = doc.cover ? 1 : 0;
  const contentsPages =
    doc.contents && headingIndexes.length > 0
      ? Math.ceil(headingIndexes.length / CONTENTS_ROWS_PER_PAGE)
      : 0;
  const front = coverPages + contentsPages;

  // First pass: lay out the body alone, to learn which page each section starts on.
  const probe = await PDFDocument.create();
  const probeFonts = await loadFonts(probe);
  const probeLogo = await logoFor(probe, doc);
  const probeLayout = new Layout(
    probe,
    probeFonts,
    hexToRgb(doc.accent),
    doc.kind === "report" ? doc.title : undefined
  );
  await drawBody(
    probe,
    probeFonts,
    doc,
    probeLayout,
    probeLogo,
    new Map<number, number>()
  );

  // Second pass: the real document, with the cover and contents in front.
  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.title);
  pdf.setSubject(doc.subtitle ?? doc.title);
  pdf.setAuthor("Yed");
  pdf.setProducer("Yed");
  pdf.setCreationDate(new Date());
  const fonts = await loadFonts(pdf);
  const logo = await logoFor(pdf, doc);

  const coverPage = doc.cover ? drawCover(pdf, fonts, doc, logo) : null;
  const contentsPageList: PDFPage[] = [];
  for (let i = 0; i < contentsPages; i += 1) {
    contentsPageList.push(pdf.addPage([PAGE_W, PAGE_H]));
  }
  const layout = new Layout(
    pdf,
    fonts,
    hexToRgb(doc.accent),
    doc.kind === "report" ? doc.title : undefined
  );
  const headings = new Map<number, number>();
  await drawBody(pdf, fonts, doc, layout, logo, headings);

  if (doc.contents && contentsPageList.length > 0) {
    const entries = headingIndexes.map((index) => {
      const block = doc.blocks[index];
      const text = block.kind === "heading" ? block.text : "";
      const page = front + (headings.get(index) ?? 0) + 1;
      return { page, text };
    });
    drawContents(pdf, fonts, contentsPageList, entries, hexToRgb(doc.accent));
  }

  // Footers and page numbers are drawn last, when the page count is known. The cover has none.
  const all = pdf.getPages();
  const total = all.length;
  all.forEach((page, index) => {
    if (coverPage && index === 0) {
      return;
    }
    const label = `Page ${index + 1} of ${total}`;
    page.drawText(label, {
      color: MUTED,
      font: fonts.sans,
      size: 8,
      x: PAGE_W - MARGIN_X - textWidth(fonts.sans, 8, label),
      y: 36,
    });
    if (doc.footer) {
      page.drawText(doc.footer, {
        color: MUTED,
        font: fonts.sans,
        size: 8,
        x: MARGIN_X,
        y: 36,
      });
    }
  });
  return pdf.save();
}
