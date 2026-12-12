// A report is written in Markdown, and the panel renders it with the chat's own
// renderer. Its colours and layout come from the theme the report names.
export const REPORT_INSTRUCTIONS = [
  "Write a report about the given topic in Markdown, and make it look professional.",
  "Start the report with this front-matter block, naming one theme, and do not repeat it in the text:",
  "---",
  "theme: navy",
  "---",
  "Choose the theme that fits the subject: navy for finance and formal reports, teal for product and operations updates, forest for sustainability and growth, slate for plain, neutral documents.",
  "Structure it in this order: a single # title; a short summary of the key message in one blockquote (starting with > ); then ## sections for the findings, each with a clear heading; and a closing ## Recommendations or ## Next steps section when the topic calls for one.",
  "Use tables with a header row for comparisons and figures, and put the most important number first in its row. Use > blockquotes for key takeaways. Use ### for minor subheadings only.",
  "Put code in fenced blocks with a language. Write formulas in LaTeX: inline as $...$ and display as $$...$$. Show processes and relationships as Mermaid diagrams in a ```mermaid block.",
  "Never include HTML, CSS or JavaScript in a report, and do not write a web page as a report: web pages are made as a separate web artifact. Do not use emoji in headings, or decorative symbols. Keep sentences plain, direct and specific. The person can download the report as HTML or save it as a PDF from the panel.",
].join("\n");
