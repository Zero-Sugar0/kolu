// Draws a document model as HTML, for the browser renderer to print. Pure: every piece of text
// is escaped, and the charts are SVG built from the shared geometry.

import { barGeometry, donutSlices, lineGeometry } from "@/lib/documents/charts";
import type { Block, DocumentModel, TextAlign } from "@/lib/documents/model";
import { parseRichText } from "@/lib/documents/rich-text";

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

import { DOCUMENT_FONTS } from "@/lib/documents/fonts";

const SERIF = '"Yed Serif", Georgia, serif';
const SANS = '"Yed Sans", Arial, sans-serif';

// The fonts are embedded as data, so printing never waits for a download.
const FONT_FACES = DOCUMENT_FONTS.map(
  (face) =>
    `@font-face { font-family: "${face.family}"; font-weight: ${face.weight}; font-style: normal; src: url(data:font/woff2;base64,${face.data}) format("woff2"); }`
).join("\n");

function stylesheet(accent: string): string {
  return `
${FONT_FACES}
@page { size: A4; margin: 22mm 18mm 24mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #1f2937; font: 10.5pt/1.6 ${SANS}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1 { font: 700 26pt/1.15 ${SERIF}; color: #111827; margin: 0 0 6pt; letter-spacing: -0.01em; }
h2 { font: 650 15pt/1.3 ${SERIF}; color: #111827; margin: 22pt 0 8pt; padding-bottom: 4pt; border-bottom: 1px solid #e5e7eb; break-after: avoid; }
h3 { font: 600 11.5pt/1.4 ${SANS}; color: #111827; margin: 14pt 0 4pt; break-after: avoid; }
p { margin: 0 0 8pt; }
ul { margin: 0 0 8pt; padding-left: 16pt; }
li { margin: 2pt 0; }
.accent { color: ${accent}; }
.eyebrow { font: 600 8pt/1.4 ${SANS}; text-transform: uppercase; letter-spacing: 0.12em; color: ${accent}; margin: 0 0 6pt; }
.band { height: 6pt; background: ${accent}; border-radius: 3pt; margin-bottom: 14pt; }
.meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6pt 18pt; margin: 14pt 0; }
.meta dt { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.08em; color: #6b7280; }
.meta dd { margin: 0 0 4pt; font-weight: 600; }
table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #e5e7eb; border-radius: 6pt; overflow: hidden; margin: 6pt 0 12pt; font-size: 9.5pt; font-variant-numeric: tabular-nums; break-inside: avoid; }
th { background: #f3f4f6; color: #374151; text-align: left; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.06em; padding: 6pt 9pt; }
td { border-top: 1px solid #e5e7eb; padding: 6pt 9pt; vertical-align: top; }
tr:nth-child(even) td { background: #fafafa; }
.caption { font-size: 8.5pt; color: #6b7280; margin: 0 0 4pt; }
.chart { break-inside: avoid; margin: 8pt 0 14pt; border: 1px solid #e5e7eb; border-radius: 6pt; padding: 10pt 12pt; }
.chart-title { font: 600 10pt/1.3 ${SANS}; margin: 0 0 6pt; color: #111827; }
.chart svg { display: block; width: 100%; height: auto; }
.callout { border-left: 3pt solid; border-radius: 0 6pt 6pt 0; padding: 9pt 12pt; margin: 10pt 0 14pt; break-inside: avoid; }
.callout.info { border-color: ${accent}; background: #f5f7fb; }
.callout.warning { border-color: #b45309; background: #fdf6ec; }
.callout.success { border-color: #3f6b2f; background: #f1f8ee; }
.totals { width: 42%; margin-left: auto; border-collapse: collapse; font-size: 10pt; }
.totals td { border: 0; border-top: 1px solid #e5e7eb; padding: 5pt 0; background: none; }
.totals td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
.totals tr.strong td { font-weight: 700; font-size: 11pt; border-top: 2px solid #111827; }
.signature { margin-top: 34pt; break-inside: avoid; }
.signature .line { width: 60%; border-top: 1px solid #111827; padding-top: 4pt; }
.letterhead { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid ${accent}; padding-bottom: 8pt; margin-bottom: 22pt; }
.break { break-before: page; }
.code { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 6pt; font: 9pt/1.45 ui-monospace, monospace; margin: 8pt 0 12pt; padding: 8pt 10pt; white-space: pre-wrap; }
.divider { border: 0; border-top: 1px solid #e5e7eb; margin: 12pt 0; }
thead { display: table-header-group; }
footer { position: fixed; bottom: -14mm; left: 0; right: 0; font-size: 8pt; color: #6b7280; text-align: center; }
`;
}

function alignStyle(align: TextAlign | undefined): string {
  return align && align !== "left" ? ` style="text-align:${align}"` : "";
}

function svgChart(
  block: Extract<Block, { kind: "chart" }>,
  accent: string
): string {
  const width = 480;
  const height = 180;
  if (block.chart === "donut") {
    const outer = 70;
    const inner = 42;
    const centre = 90;
    const point = (radius: number, turn: number) => {
      const angle = turn * 2 * Math.PI - Math.PI / 2;
      return `${(centre + radius * Math.cos(angle)).toFixed(2)} ${(centre + radius * Math.sin(angle)).toFixed(2)}`;
    };
    const paths = donutSlices(block.points)
      .filter((slice) => slice.share > 0)
      .map((slice) => {
        // A ring segment: out along the outer edge, back along the inner edge. A full ring is
        // drawn as two half arcs, since one arc cannot start and end at the same point.
        const large = slice.share > 0.5 ? 1 : 0;
        const d =
          slice.share >= 0.9999
            ? `M ${point(outer, 0)} A ${outer} ${outer} 0 1 1 ${point(outer, 0.5)} A ${outer} ${outer} 0 1 1 ${point(outer, 0)} M ${point(inner, 0)} A ${inner} ${inner} 0 1 0 ${point(inner, 0.5)} A ${inner} ${inner} 0 1 0 ${point(inner, 0)} Z`
            : `M ${point(outer, slice.start)} A ${outer} ${outer} 0 ${large} 1 ${point(outer, slice.end)} L ${point(inner, slice.end)} A ${inner} ${inner} 0 ${large} 0 ${point(inner, slice.start)} Z`;
        return `<path d="${d}" fill="${slice.colour}" fill-rule="evenodd"/>`;
      })
      .join("");
    const legend = donutSlices(block.points)
      .map(
        (slice) =>
          `<tr><td><span style="color:${slice.colour}">■</span> ${escapeHtml(slice.label)}</td><td style="text-align:right">${escapeHtml(String(slice.value))}${block.unit ? ` ${escapeHtml(block.unit)}` : ""}</td><td style="text-align:right">${Math.round(slice.share * 100)}%</td></tr>`
      )
      .join("");
    return `<svg viewBox="0 0 ${centre * 2} ${centre * 2}" style="width:180px;height:180px;float:left;margin-right:16pt">${paths}<text x="${centre}" y="${centre + 4}" text-anchor="middle" font-size="13" font-weight="600" fill="#111827">${escapeHtml(String(block.points.reduce((sum, p) => sum + p.value, 0)))}</text></svg><table style="width:55%;float:left;margin-top:12pt;border:0">${legend}</table><div style="clear:both"></div>`;
  }
  if (block.chart === "line") {
    const points = lineGeometry(block.points, width - 40, height - 30);
    const path = points
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"} ${(p.x + 20).toFixed(1)} ${(p.y + 10).toFixed(1)}`
      )
      .join(" ");
    const dots = points
      .map(
        (p) =>
          `<circle cx="${(p.x + 20).toFixed(1)}" cy="${(p.y + 10).toFixed(1)}" r="3" fill="${accent}"/>`
      )
      .join("");
    const labels = points
      .map(
        (p) =>
          `<text x="${(p.x + 20).toFixed(1)}" y="${height + 6}" text-anchor="middle" font-size="9" fill="#6b7280">${escapeHtml(p.label)}</text>`
      )
      .join("");
    return `<svg viewBox="0 0 ${width} ${height + 14}"><path d="${path}" fill="none" stroke="${accent}" stroke-width="2.2"/>${dots}${labels}</svg>`;
  }
  const bars = barGeometry(block.points, width - 40, height - 30);
  const rects = bars
    .map(
      (bar, index) =>
        `<rect x="${(bar.x + 20).toFixed(1)}" y="${(bar.y + 10).toFixed(1)}" width="${bar.width.toFixed(1)}" height="${bar.height.toFixed(1)}" rx="2" fill="${index % 2 ? "#3f6b2f" : accent}"/><text x="${(bar.x + 20 + bar.width / 2).toFixed(1)}" y="${height + 6}" text-anchor="middle" font-size="9" fill="#6b7280">${escapeHtml(bar.label)}</text>`
    )
    .join("");
  return `<svg viewBox="0 0 ${width} ${height + 14}">${rects}</svg>`;
}

function richHtml(value: string): string {
  return parseRichText(value)
    .map((run) => {
      const text = escapeHtml(run.text);
      const marked = run.bold
        ? `<strong>${text}</strong>`
        : run.italic
          ? `<em>${text}</em>`
          : text;
      return run.href
        ? `<a href="${escapeHtml(run.href)}">${marked}</a>`
        : marked;
    })
    .join("");
}

function renderBlock(block: Block, accent: string): string {
  switch (block.kind) {
    case "heading":
      return `<h${block.level}>${richHtml(block.text)}</h${block.level}>`;
    case "paragraph":
      return `<p>${richHtml(block.text)}</p>`;
    case "bullets": {
      const tag = block.ordered ? "ol" : "ul";
      return `<${tag}>${block.items.map((item) => `<li>${richHtml(item.trim())}</li>`).join("")}</${tag}>`;
    }
    case "table": {
      const head = block.columns
        .map(
          (column) =>
            `<th${alignStyle(column.align)}>${escapeHtml(column.label)}</th>`
        )
        .join("");
      const body = block.rows
        .map(
          (row) =>
            `<tr>${row.map((cell, index) => `<td${alignStyle(block.columns[index]?.align)}>${richHtml(cell)}</td>`).join("")}</tr>`
        )
        .join("");
      const caption = block.caption
        ? `<p class="caption">${escapeHtml(block.caption)}</p>`
        : "";
      return `${caption}<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    }
    case "chart":
      return `<div class="chart"><p class="chart-title">${escapeHtml(block.title)}</p>${svgChart(block, accent)}</div>`;
    case "callout":
      return `<div class="callout ${block.tone}">${escapeHtml(block.text)}</div>`;
    case "keyValues":
      return `<dl class="meta">${block.items.map((item) => `<div><dt>${escapeHtml(item.label)}</dt><dd>${escapeHtml(item.value)}</dd></div>`).join("")}</dl>`;
    case "totals":
      return `<table class="totals">${block.items.map((item) => `<tr class="${item.strong ? "strong" : ""}"><td>${escapeHtml(item.label)}</td><td>${escapeHtml(item.value)}</td></tr>`).join("")}</table>`;
    case "signature":
      return `<div class="signature"><div class="line">${escapeHtml(block.name)}${block.title ? `<br><span style="color:#6b7280">${escapeHtml(block.title)}</span>` : ""}</div></div>`;
    case "pageBreak":
      return `<div class="break"></div>`;
    case "image":
      return `<figure><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}" style="max-width:${block.width === "half" ? "50%" : "100%"}">${block.alt ? `<figcaption>${escapeHtml(block.alt)}</figcaption>` : ""}</figure>`;
    case "code":
      return `<pre class="code">${escapeHtml(block.text)}</pre>`;
    case "divider":
      return `<hr class="divider">`;
    default:
      return "";
  }
}

// The whole document as one HTML page, ready to print.
export function renderDocumentHtml(doc: DocumentModel): string {
  const letter = doc.letterhead
    ? `<div class="letterhead"><div><strong>${escapeHtml(doc.letterhead.name ?? "")}</strong><br>${escapeHtml(doc.letterhead.address ?? "")}<br>${escapeHtml(doc.letterhead.contact ?? "")}</div><h1 class="accent">${escapeHtml(doc.title)}</h1></div>`
    : "";
  const running = doc.header
    ? `<p class="eyebrow">${escapeHtml(doc.header)}</p>`
    : "";
  const header =
    letter ||
    (doc.kind === "report" || doc.kind === "proposal"
      ? `${running}<p class="eyebrow">${escapeHtml(doc.kind)}</p><div class="band"></div><h1>${escapeHtml(doc.title)}</h1>`
      : doc.kind === "invoice" || doc.kind === "quote" || doc.kind === "receipt"
        ? `<div class="letterhead"><h1 class="accent">${escapeHtml(doc.title)}</h1></div>`
        : `<div class="letterhead"><span class="accent" style="font:600 12pt ${SERIF}">${escapeHtml(doc.title)}</span></div>`);
  const footer = doc.footer ? `<footer>${escapeHtml(doc.footer)}</footer>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>${stylesheet(doc.accent)}</style></head><body>${header}${doc.blocks.map((block) => renderBlock(block, doc.accent)).join("\n")}${footer}</body></html>`;
}
