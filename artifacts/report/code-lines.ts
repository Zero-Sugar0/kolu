// Splits a code block into its lines, so each line is shown on its own row. Pure, so
// the rule is tested: a code sample is never joined into one long line.

export function codeLines(code: string): string[] {
  const lines = code.replace(/\r\n?/g, "\n").split("\n");
  // A final newline is the end of the block, not an extra empty line.
  if (lines.length > 1 && lines.at(-1) === "") {
    lines.pop();
  }
  return lines;
}

// The language label for a code block. Unknown or empty languages show as "code".
export function codeLanguage(info: string | undefined): string {
  const name = (info ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return /^[a-z0-9+#.-]{1,20}$/.test(name) ? name : "code";
}
