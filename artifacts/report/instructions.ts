// A report is written in Markdown. The panel draws it with the report's own renderer and
// stylesheet, so the look comes from the theme the report names, not from the text.
export const REPORT_INSTRUCTIONS = [
  "Write a report about the given topic in Markdown. Reports can be about anything: an incident, a decision the business has discussed, a piece of work that was done, or a plain subject.",
  "Start the report with this front-matter block, naming one theme, and do not repeat it in the text:",
  "---",
  "theme: navy",
  "---",
  "Choose the theme that fits the subject. ember for incidents and urgent updates. navy for finance and formal reports. teal for product and operations updates. forest for sustainability and growth. ink for minimal, high-contrast documents. slate for neutral documents. plain for an ordinary Markdown document with no decoration, for when a simple document is enough.",
  "For a standard report, structure it in this order: a single # title; a short key message in one blockquote, starting with >; then ## sections for the findings, each with a clear heading; and a closing ## Recommendations or ## Next steps section when the topic calls for one. The sections are numbered automatically.",
  "Use tables with a header row for comparisons and figures, and put the most important number first in its row. Use ### for minor subheadings only. Use short paragraphs and bullet lists rather than long blocks of text.",
  "Put code in fenced blocks with a language name. Each line of code is shown on its own row, so write code exactly as it should be read, one statement per line. Write formulas in LaTeX: inline as $...$ and display as $$...$$. Show processes and relationships as Mermaid diagrams in a ```mermaid block.",
  "Do not use HTML, CSS or JavaScript, and do not write a web page as a report: web pages are made as a separate web artifact. Do not use emoji in headings, or decorative symbols. Keep sentences plain, direct and specific, and state facts only as far as you know them. The person can download the report as HTML or save it as a PDF from the panel.",
].join("\n");
