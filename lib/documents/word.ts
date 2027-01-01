import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { imageSize } from "@/lib/documents/image-size";
import type { Block, DocumentModel, TextAlign } from "@/lib/documents/model";
import { type LoadedImage, loadImage } from "@/lib/documents/pdf-engine";
import { parseRichText } from "@/lib/documents/rich-text";

// Writes a document as a Word file, from the same description the PDF uses. Charts are written as
// their data in a table, because Word charts are not built here yet.

const hex = (colour: string) => colour.replace("#", "");

const TONE_FILL: Record<"info" | "warning" | "success", string> = {
  info: "EEF2F8",
  success: "EEF6EA",
  warning: "FDF3E6",
};

const ALIGN: Record<
  TextAlign,
  (typeof AlignmentType)[keyof typeof AlignmentType]
> = {
  center: AlignmentType.CENTER,
  left: AlignmentType.LEFT,
  right: AlignmentType.RIGHT,
};

const NO_BORDER = {
  bottom: { color: "FFFFFF", size: 0, style: BorderStyle.NONE },
  insideHorizontal: { color: "FFFFFF", size: 0, style: BorderStyle.NONE },
  insideVertical: { color: "FFFFFF", size: 0, style: BorderStyle.NONE },
  left: { color: "FFFFFF", size: 0, style: BorderStyle.NONE },
  right: { color: "FFFFFF", size: 0, style: BorderStyle.NONE },
  top: { color: "FFFFFF", size: 0, style: BorderStyle.NONE },
};

function richRuns(text: string, size = 22) {
  return parseRichText(text).map(
    (run) =>
      new TextRun({
        bold: run.bold,
        italics: run.italic,
        size,
        text: run.text,
      })
  );
}

function cell(
  text: string,
  options: { align?: TextAlign; bold?: boolean; fill?: string } = {}
) {
  return new TableCell({
    children: [
      new Paragraph({
        alignment: options.align ? ALIGN[options.align] : AlignmentType.LEFT,
        children: options.bold
          ? [new TextRun({ bold: true, size: 19, text })]
          : richRuns(text, 19),
      }),
    ],
    margins: { bottom: 80, left: 100, right: 100, top: 80 },
    shading: options.fill
      ? { color: options.fill, fill: options.fill, type: ShadingType.CLEAR }
      : undefined,
    width: { size: 100, type: WidthType.PERCENTAGE },
  });
}

function table(
  headers: { label: string; align?: TextAlign }[],
  rows: string[][]
) {
  const headRow = new TableRow({
    children: headers.map((header) =>
      cell(header.label.toUpperCase(), {
        align: header.align,
        bold: true,
        fill: "F3F4F6",
      })
    ),
    tableHeader: true,
  });
  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map((value, index) =>
          cell(value, { align: headers[index]?.align })
        ),
      })
  );
  return new Table({
    rows: [headRow, ...bodyRows],
    width: { size: 100, type: WidthType.PERCENTAGE },
  });
}

// A picture for Word. An SVG stays vector, with its PNG as the fallback that older programs show.
function picture(
  loaded: LoadedImage,
  size: { height: number; width: number }
): ImageRun {
  const transformation = {
    height: Math.round(size.height),
    width: Math.round(size.width),
  };
  if (loaded.kind === "svg") {
    return new ImageRun({
      data: loaded.bytes,
      fallback: { data: loaded.png ?? loaded.bytes, type: "png" },
      transformation,
      type: "svg",
    });
  }
  return new ImageRun({
    data: loaded.bytes,
    transformation,
    type: loaded.kind === "png" ? "png" : "jpg",
  });
}

// The natural size of an image, and the same size scaled down to fit inside a box.
function fitIn(
  natural: { height: number; width: number },
  box: { height: number; width: number }
) {
  const scale = Math.min(
    box.width / natural.width,
    box.height / natural.height,
    1
  );
  return { height: natural.height * scale, width: natural.width * scale };
}

function naturalSize(loaded: LoadedImage): { height: number; width: number } {
  const source =
    loaded.kind === "svg" ? (loaded.png ?? loaded.bytes) : loaded.bytes;
  const kind = loaded.kind === "svg" ? "png" : loaded.kind;
  return imageSize(source, kind) ?? { height: 300, width: 400 };
}

async function imageRun(src: string, label: string, width: number) {
  const loaded = await loadImage(src, label);
  return picture(loaded, fitIn(naturalSize(loaded), { height: 360, width }));
}

// The logo at the top of a Word file, when the agent was given one.
async function wordLogo(logo: string | undefined): Promise<ImageRun | null> {
  if (!logo) {
    return null;
  }
  const loaded = await loadImage(logo, "logo");
  return picture(loaded, fitIn(naturalSize(loaded), { height: 56, width: 56 }));
}

export async function renderDocx(doc: DocumentModel): Promise<Buffer> {
  const accent = hex(doc.accent);
  const children: (Paragraph | Table)[] = [];

  const logo = await wordLogo(doc.logo);
  if (logo) {
    children.push(new Paragraph({ children: [logo], spacing: { after: 240 } }));
  }

  children.push(
    new Paragraph({
      children: [
        new TextRun({ bold: true, color: accent, size: 44, text: doc.title }),
      ],
      spacing: { after: 120 },
    })
  );
  if (doc.subtitle) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ color: "6B7280", size: 24, text: doc.subtitle }),
        ],
        spacing: { after: 240 },
      })
    );
  }

  for (const block of doc.blocks as Block[]) {
    switch (block.kind) {
      case "heading": {
        const level =
          block.level === 1
            ? HeadingLevel.HEADING_1
            : block.level === 2
              ? HeadingLevel.HEADING_2
              : HeadingLevel.HEADING_3;
        children.push(
          new Paragraph({
            children: [
              new TextRun({ bold: true, color: accent, text: block.text }),
            ],
            heading: level,
            spacing: { after: 120, before: 240 },
          })
        );
        break;
      }
      case "paragraph":
        children.push(
          new Paragraph({
            children: richRuns(block.text),
            spacing: { after: 160 },
          })
        );
        break;
      case "bullets":
        for (const [itemIndex, item] of block.items.entries()) {
          children.push(
            new Paragraph({
              ...(block.ordered
                ? {}
                : { bullet: { level: item.startsWith("  ") ? 1 : 0 } }),
              children: richRuns(
                block.ordered ? `${itemIndex + 1}. ${item.trim()}` : item.trim()
              ),
            })
          );
        }
        break;
      case "code":
        children.push(
          new Paragraph({
            children: [
              new TextRun({ font: "Courier New", size: 18, text: block.text }),
            ],
            spacing: { after: 160 },
          })
        );
        break;
      case "divider":
        children.push(
          new Paragraph({
            border: {
              bottom: { color: "E5E7EB", size: 6, style: BorderStyle.SINGLE },
            },
            spacing: { after: 160, before: 80 },
          })
        );
        break;
      case "table":
        if (block.caption) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({ color: "6B7280", size: 19, text: block.caption }),
              ],
              spacing: { after: 80 },
            })
          );
        }
        children.push(table(block.columns, block.rows));
        children.push(new Paragraph({ children: [], spacing: { after: 160 } }));
        break;
      case "chart": {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ bold: true, size: 22, text: block.title }),
            ],
            spacing: { after: 80, before: 160 },
          })
        );
        const rows = block.points.map((point) => [
          point.label,
          `${point.value}${block.unit ? ` ${block.unit}` : ""}`,
        ]);
        children.push(
          table(
            [
              { label: "Category" },
              { align: "right", label: block.unit ?? "Value" },
            ],
            rows
          )
        );
        children.push(new Paragraph({ children: [], spacing: { after: 160 } }));
        break;
      }
      case "callout":
        children.push(
          new Paragraph({
            children: [new TextRun({ size: 22, text: block.text })],
            shading: {
              color: TONE_FILL[block.tone],
              fill: TONE_FILL[block.tone],
              type: ShadingType.CLEAR,
            },
            spacing: { after: 200 },
          })
        );
        break;
      case "keyValues":
        children.push(
          new Table({
            borders: NO_BORDER,
            rows: block.items.map(
              (item) =>
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              bold: true,
                              color: "6B7280",
                              size: 19,
                              text: item.label.toUpperCase(),
                            }),
                          ],
                        }),
                      ],
                      width: { size: 30, type: WidthType.PERCENTAGE },
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              bold: true,
                              size: 22,
                              text: item.value,
                            }),
                          ],
                        }),
                      ],
                      width: { size: 70, type: WidthType.PERCENTAGE },
                    }),
                  ],
                })
            ),
            width: { size: 100, type: WidthType.PERCENTAGE },
          })
        );
        children.push(new Paragraph({ children: [], spacing: { after: 160 } }));
        break;
      case "totals":
        children.push(
          new Table({
            borders: NO_BORDER,
            rows: block.items.map(
              (item) =>
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              bold: item.strong,
                              size: item.strong ? 24 : 22,
                              text: item.label,
                            }),
                          ],
                        }),
                      ],
                      width: { size: 60, type: WidthType.PERCENTAGE },
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.RIGHT,
                          children: [
                            new TextRun({
                              bold: item.strong,
                              size: item.strong ? 24 : 22,
                              text: item.value,
                            }),
                          ],
                        }),
                      ],
                      width: { size: 40, type: WidthType.PERCENTAGE },
                    }),
                  ],
                })
            ),
            width: { size: 40, type: WidthType.PERCENTAGE },
          })
        );
        children.push(new Paragraph({ children: [], spacing: { after: 240 } }));
        break;
      case "signature":
        children.push(
          new Paragraph({ children: [], spacing: { before: 480 } })
        );
        children.push(
          new Paragraph({
            children: [new TextRun({ bold: true, size: 22, text: block.name })],
          })
        );
        if (block.title) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({ color: "6B7280", size: 20, text: block.title }),
              ],
            })
          );
        }
        break;
      case "image": {
        const width = block.width === "half" ? 300 : 560;
        // Blocks are written in order, so each image is loaded before the next block.
        // biome-ignore lint/performance/noAwaitInLoops: blocks are written in order
        const image = await imageRun(block.src, block.alt, width);
        children.push(
          new Paragraph({
            children: [image],
            spacing: { after: 120 },
          })
        );
        if (block.alt) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({ color: "6B7280", size: 18, text: block.alt }),
              ],
              spacing: { after: 200 },
            })
          );
        }
        break;
      }
      case "pageBreak":
        children.push(new Paragraph({ children: [new PageBreak()] }));
        break;
      default:
        break;
    }
  }

  const footer = doc.footer
    ? new Footer({
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ color: "6B7280", size: 16, text: doc.footer }),
            ],
          }),
        ],
      })
    : undefined;

  const document = new Document({
    creator: "Yed",
    description: doc.subtitle ?? doc.title,
    sections: [{ children, footers: footer ? { default: footer } : undefined }],
    title: doc.title,
  });
  return Buffer.from(await Packer.toBuffer(document));
}
