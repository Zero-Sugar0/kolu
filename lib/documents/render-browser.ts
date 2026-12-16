import "server-only";

import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

// Prints an HTML document to PDF with a headless Chromium. The browser is the one built for
// serverless functions, so this runs on the same platform as the rest of the app.
export async function renderPdfWithBrowser(html: string): Promise<Buffer> {
  const browser = await puppeteer.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const pdf = await page.pdf({
      format: "A4",
      preferCSSPageSize: true,
      printBackground: true,
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
