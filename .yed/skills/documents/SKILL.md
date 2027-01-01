---
name: documents
description: Create PDF, Word and spreadsheet documents. Use when the person asks for a report, invoice, quote, proposal, receipt, letter, contract, meeting minutes, or an Excel file of numbers.
tools:
  - createPdfDocument
  - createWordDocument
  - createSpreadsheet
  - sendFile
---

# Documents

Use `createPdfDocument` for a file to keep, print, email or share. Use `createWordDocument` when the person will edit or sign it. Use `createSpreadsheet` for numbers they will sort or sum.

## Preferred input

Pass `markdown` first. Headings, paragraphs, lists, tables, quotes and code become blocks. Use `blocks` only when you need a chart, totals row, signature or sandbox table source.

```json
{
  "title": "Invoice INV-1042",
  "kind": "invoice",
  "accent": "#1e3a5f",
  "markdown": "## Bill to Acme Ltd\n\n| Description | Amount |\n| --- | ---: |\n| Design sprint | 2,400.00 |\n\n**Total due 2,400.00**"
}
```

## Templates

- **Invoice / receipt:** letterhead fields, key dates, amount column right-aligned, totals, payment note.
- **Quote / proposal:** cover optional, scope, price table, validity date.
- **Letter:** company name, address and contact, then the body.
- **Report / minutes:** headings, short paragraphs, tables for figures, decisions and owners.
- **Contract:** parties, terms as numbered lists, signature block.

## Branding and amounts

Use the company's own logo and accent only. Never invent a logo. Write amounts as text, right-align amount columns, and put the total last and strong.

## After the file exists

The tool returns a `file:` handle and a url. To attach it to email or another connected app, pass that handle in the attachment field. Keep files within the tool size limits. Do not say the file exists until the tool returns a url.
