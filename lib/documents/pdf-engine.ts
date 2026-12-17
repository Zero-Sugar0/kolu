import fontkit from "@pdf-lib/fontkit";
import {
  closePath,
  fill,
  lineTo,
  moveTo,
  PDFDocument,
  type PDFFont,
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
  seriesColour,
} from "@/lib/documents/charts";
import { ENGINE_FONTS } from "@/lib/documents/fonts-ttf";
import {
  type Block,
  type DocumentModel,
  validateDocument,
} from "@/lib/documents/model";

// Draws a document straight into a PDF, with no browser. The layout is done here: text is wrapped
// with the real font metrics, tables break across pages with their headers repeated, and charts
// are vector drawings. The same document model and chart geometry as the browser route.

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 70;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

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
const PANEL = rgb(0.97, 0.97, 0.98);

function hexToRgb(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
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
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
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

class Layout {
  pages: PDFPage[] = [];
  private page!: PDFPage;
  private y = 0;

  private readonly pdf: PDFDocument;
  readonly fonts: Fonts;
  private readonly accent: RGB;

  constructor(pdf: PDFDocument, fonts: Fonts, accent: RGB) {
    this.pdf = pdf;
    this.fonts = fonts;
    this.accent = accent;
    this.newPage();
  }

  get cursor() {
    return this.y;
  }

  newPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN_TOP;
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
      const lineWidth = opts.font.widthOfTextAtSize(line, opts.size);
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

  // Draws onto the current page at an absolute position (used by charts).
  draw(fn: (page: PDFPage) => void) {
    fn(this.page);
  }

  currentPage() {
    return this.page;
  }

  accentColour() {
    return this.accent;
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
      sans: await pdf.embedFont(sans, { subset: true }),
      sansBold: await pdf.embedFont(sansBold, { subset: true }),
      serif: await pdf.embedFont(serif, { subset: true }),
      serifBold: await pdf.embedFont(serifBold, { subset: true }),
    };
  }
  // The bundled fonts are always present; the standard fonts are only a last resort.
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const times = await pdf.embedFont(StandardFonts.TimesRomanBold);
  return { sans: helv, sansBold: helv, serif: times, serifBold: times };
}

function drawTable(layout: Layout, block: Extract<Block, { kind: "table" }>) {
  const { fonts } = layout;
  const cols = block.columns.length;
  const padX = 6;
  const padY = 5;
  const size = 9;
  const widths = block.columns.map(() => CONTENT_W / cols);
  const headerH = 22;

  const drawHeader = () => {
    layout.ensure(headerH + 2);
    const top = layout.cursor;
    layout.rect(MARGIN_X, top - headerH, CONTENT_W, headerH, PANEL);
    let x = MARGIN_X;
    block.columns.forEach((column, index) => {
      const label = column.label.toUpperCase();
      const lineWidth = fonts.sansBold.widthOfTextAtSize(label, 7.5);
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
  for (const row of block.rows) {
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
    layout.rule(RULE, 0.6);
    let x = MARGIN_X;
    cellLines.forEach((cl, index) => {
      const align = block.columns[index]?.align ?? "left";
      cl.forEach((line, lineIndex) => {
        const lw = fonts.sans.widthOfTextAtSize(line, size);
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

// A pie wedge as a polygon from the centre, out along an arc. Arcs are sampled so every platform
// draws the same shape without relying on arc commands.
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
  const height = block.chart === "donut" ? 150 : 170;
  layout.ensure(height + 40);
  layout.text(block.title, { colour: INK, font: fonts.sansBold, size: 10 });
  layout.skip(6);
  const top = layout.cursor;
  const plotH = height - 26;
  const plotW = CONTENT_W - 10;
  const plotX = MARGIN_X + 5;
  const plotY = top - height + 22;

  if (block.chart === "bar") {
    const bars = barGeometry(block.points, plotW, plotH);
    layout.draw((page) => {
      for (const bar of bars) {
        page.drawRectangle({
          color: hexToRgb("#1e3a5f"),
          height: Math.max(0.5, bar.height),
          width: bar.width,
          x: plotX + bar.x,
          y: plotY + bar.y,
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
            fonts.sans.widthOfTextAtSize(label, 8) / 2,
          y: plotY - 12,
        });
      }
    });
  } else if (block.chart === "line") {
    const pts = lineGeometry(block.points, plotW, plotH);
    layout.draw((page) => {
      for (let i = 1; i < pts.length; i += 1) {
        page.drawLine({
          color: layout.accentColour(),
          end: { x: plotX + pts[i].x, y: plotY + pts[i].y },
          start: { x: plotX + pts[i - 1].x, y: plotY + pts[i - 1].y },
          thickness: 2,
        });
      }
      for (const p of pts) {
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
          x: plotX + p.x - fonts.sans.widthOfTextAtSize(p.label, 8) / 2,
          y: plotY - 12,
        });
      }
    });
  } else {
    const cx = MARGIN_X + 62;
    const cy = top - 72;
    const slices = donutSlices(block.points).filter((s) => s.share > 0);
    layout.draw((page) => {
      for (const slice of slices) {
        const colour = hexToRgb(
          seriesColour(block.points.findIndex((p) => p.label === slice.label))
        );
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
      page.drawCircle({ color: rgb(1, 1, 1), size: 34, x: cx, y: cy });
      const total = String(block.points.reduce((sum, p) => sum + p.value, 0));
      page.drawText(total, {
        color: INK,
        font: fonts.sansBold,
        size: 12,
        x: cx - fonts.sansBold.widthOfTextAtSize(total, 12) / 2,
        y: cy - 4,
      });
      let ly = top - 16;
      block.points.forEach((p, index) => {
        const share = Math.round(
          (p.value /
            Math.max(
              1e-9,
              block.points.reduce((s, q) => s + q.value, 0)
            )) *
            100
        );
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
          x: MARGIN_X + CONTENT_W - fonts.sans.widthOfTextAtSize(value, 9),
          y: ly - 6,
        });
        ly -= 18;
      });
    });
  }
  layout.skip(height + 8);
}

export async function renderDocumentPdf(
  doc: DocumentModel
): Promise<Uint8Array> {
  const errors = validateDocument(doc);
  if (errors.length > 0) {
    throw new Error(`The document is not valid: ${errors.join(" ")}`);
  }
  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.title);
  pdf.setProducer("Yed");
  const fonts = await loadFonts(pdf);
  const accent = hexToRgb(doc.accent);
  const layout = new Layout(pdf, fonts, accent);

  if (doc.kind === "report") {
    layout.rect(MARGIN_X, layout.cursor - 6, CONTENT_W, 6, accent);
    layout.skip(22);
    layout.text(doc.title, {
      colour: INK,
      font: fonts.serifBold,
      lineGap: 32,
      size: 26,
    });
    layout.skip(8);
  } else {
    layout.text(doc.title, {
      colour: accent,
      font: fonts.serifBold,
      lineGap: 22,
      size: 16,
    });
    layout.rule(accent, 1.5);
    layout.skip(16);
  }

  for (const block of doc.blocks) {
    switch (block.kind) {
      case "heading": {
        const size = block.level === 1 ? 22 : block.level === 2 ? 15 : 11.5;
        const font = block.level === 3 ? fonts.sansBold : fonts.serifBold;
        layout.ensure(size * 2.4);
        layout.skip(block.level === 3 ? 10 : 14);
        layout.text(block.text, {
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
        layout.text(block.text, { font: fonts.sans, lineGap: 15, size: 10 });
        layout.skip(8);
        break;
      case "bullets":
        for (const item of block.items) {
          layout.ensure(15);
          layout.draw((page) =>
            page.drawCircle({
              color: accent,
              size: 2,
              x: MARGIN_X + 4,
              y: layout.cursor - 6,
            })
          );
          layout.text(item, {
            font: fonts.sans,
            lineGap: 15,
            size: 10,
            width: CONTENT_W - 16,
            x: MARGIN_X + 16,
          });
          layout.skip(2);
        }
        layout.skip(6);
        break;
      case "table":
        drawTable(layout, block);
        break;
      case "chart":
        drawChart(layout, block);
        break;
      case "callout": {
        const tone =
          block.tone === "warning"
            ? hexToRgb("#b45309")
            : block.tone === "success"
              ? hexToRgb("#3f6b2f")
              : accent;
        const lines = wrapText(block.text, fonts.sans, 10.5, CONTENT_W - 30);
        const h = lines.length * 15.5 + 16;
        layout.ensure(h + 12);
        const top = layout.cursor;
        layout.rect(MARGIN_X, top - h, CONTENT_W, h, PANEL);
        layout.rect(MARGIN_X, top - h, 3, h, tone);
        layout.skip(10);
        layout.text(block.text, {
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
          pair.forEach((item, j) => {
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
          });
          layout.skip(36);
        }
        layout.skip(6);
        break;
      }
      case "totals": {
        const labelX = MARGIN_X + CONTENT_W * 0.55;
        for (const item of block.items) {
          layout.ensure(strongOr(item.strong) + 6);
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
            const vw = font.widthOfTextAtSize(item.value, size);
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

  // Footers are drawn last, when the number of pages is known.
  const total = layout.pages.length;
  layout.pages.forEach((page, index) => {
    const label = `Page ${index + 1} of ${total}`;
    page.drawText(label, {
      color: MUTED,
      font: fonts.sans,
      size: 8,
      x: PAGE_W - MARGIN_X - fonts.sans.widthOfTextAtSize(label, 8),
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

function strongOr(strong: boolean | undefined) {
  return strong ? 26 : 16;
}
