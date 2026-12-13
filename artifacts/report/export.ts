// Browser-side exports for a report. They use the rendered report on the page, so
// the file looks like what the person sees, with a contents list built from its sections.
import { type ReportSection, slugify, tocHtml } from "./outline";
import {
  type ReportTheme,
  reportDocument,
  reportFileName,
  reportTitle,
} from "./theme";

const REPORT_BODY = "[data-report-body]";

// The rendered report's HTML, without the interactive buttons, plus a contents list
// built from its ## sections. Each section gets an id the contents can link to.
export function renderedReport(): { contents: string; html: string } | null {
  const element = document.querySelector<HTMLElement>(REPORT_BODY);
  if (!element) {
    return null;
  }
  const clone = element.cloneNode(true) as HTMLElement;
  for (const button of clone.querySelectorAll("button")) {
    button.remove();
  }
  const seen = new Map<string, number>();
  const sections: ReportSection[] = [];
  for (const heading of clone.querySelectorAll("h2")) {
    const text = (heading.textContent ?? "").trim();
    if (text === "") {
      continue;
    }
    const base = slugify(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count + 1}`;
    heading.id = id;
    sections.push({ id, text });
  }
  return { contents: tocHtml(sections), html: clone.innerHTML };
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadReportHtml(body: string, theme: ReportTheme): boolean {
  const rendered = renderedReport();
  if (rendered === null) {
    return false;
  }
  const title = reportTitle(body);
  saveBlob(
    new Blob([reportDocument(rendered.html, theme, title, rendered.contents)], {
      type: "text/html;charset=utf-8",
    }),
    reportFileName(title, "html")
  );
  return true;
}

// Opens the styled report in a new window and starts the print dialog, where the
// person can choose "Save as PDF". Returns false if the window was blocked.
export function printReportAsPdf(body: string, theme: ReportTheme): boolean {
  const rendered = renderedReport();
  if (rendered === null) {
    return false;
  }
  const win = window.open("", "_blank");
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(
    reportDocument(rendered.html, theme, reportTitle(body), rendered.contents)
  );
  win.document.close();
  win.addEventListener("load", () => {
    win.focus();
    win.print();
  });
  return true;
}

export { REPORT_BODY };
