// Browser-side exports for a report. They use the rendered report on the page, so
// the file looks like what the person sees.
import {
  type ReportTheme,
  reportDocument,
  reportFileName,
  reportTitle,
} from "./theme";

const REPORT_BODY = "[data-report-body]";

// The rendered report's HTML, without the interactive buttons (copy, expand).
export function renderedReportHtml(): string | null {
  const element = document.querySelector<HTMLElement>(REPORT_BODY);
  if (!element) {
    return null;
  }
  const clone = element.cloneNode(true) as HTMLElement;
  for (const button of clone.querySelectorAll("button")) {
    button.remove();
  }
  return clone.innerHTML;
}

export function downloadReportHtml(body: string, theme: ReportTheme): boolean {
  const html = renderedReportHtml();
  if (html === null) {
    return false;
  }
  const title = reportTitle(body);
  const blob = new Blob([reportDocument(html, theme, title)], {
    type: "text/html;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = reportFileName(title, "html");
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

// Opens the styled report in a new window and starts the print dialog, where the
// person can choose "Save as PDF". Returns false if the window was blocked.
export function printReportAsPdf(body: string, theme: ReportTheme): boolean {
  const html = renderedReportHtml();
  if (html === null) {
    return false;
  }
  const win = window.open("", "_blank");
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(reportDocument(html, theme, reportTitle(body)));
  win.document.close();
  win.addEventListener("load", () => {
    win.focus();
    win.print();
  });
  return true;
}

export { REPORT_BODY };
