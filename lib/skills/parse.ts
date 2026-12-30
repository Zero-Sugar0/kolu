// Reads a SKILL.md file: its frontmatter and body, checked against the Agent Skills format. Pure, so the
// checks are tested. A skill that fails a check is reported and not loaded.

export const MAX_BODY_LINES = 500;
export const MAX_DESCRIPTION = 1024;
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
const RESERVED = ["anthropic", "claude"];

export type ParsedSkill = {
  always: boolean;
  body: string;
  description: string;
  name: string;
  // The tools this skill covers, such as gmail or createPdfDocument. Used by find_skill.
  tools: string[];
};

export type ParseResult = { errors: string[]; skill: ParsedSkill | null };

function parseTools(frontmatter: string, inline: string | undefined): string[] {
  const lines = frontmatter.split(/\r?\n/);
  const start = lines.findIndex((line) => /^tools:\s*(.*)$/.test(line));
  if (start === -1) {
    return [];
  }
  const first = lines[start].replace(/^tools:\s*/, "").trim();
  if (first && first !== "|" && first !== ">") {
    return first
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  const tools: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const item = line.match(/^\s*-\s+(.+)$/);
    if (!item) {
      break;
    }
    tools.push(item[1].trim());
  }
  if (tools.length > 0) {
    return tools;
  }
  return (inline ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseSkill(source: string): ParseResult {
  const errors: string[] = [];
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { errors: ["Missing frontmatter between --- lines."], skill: null };
  }

  const fields: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([a-z_]+):\s*(.*)$/);
    if (pair) {
      fields[pair[1]] = pair[2].trim();
    }
  }
  const name = fields.name ?? "";
  const description = fields.description ?? "";
  const body = match[2].trim();

  if (!NAME.test(name)) {
    errors.push(
      "name must be lowercase letters, numbers and hyphens, up to 64 characters, and must not start with a hyphen."
    );
  }
  if (RESERVED.some((word) => name.includes(word))) {
    errors.push("name must not contain the words anthropic or claude.");
  }
  if (description.length === 0) {
    errors.push("description is required.");
  }
  if (description.length > MAX_DESCRIPTION) {
    errors.push(`description must be ${MAX_DESCRIPTION} characters or fewer.`);
  }
  if (body.split("\n").length > MAX_BODY_LINES) {
    errors.push(
      `body must be ${MAX_BODY_LINES} lines or fewer. Move detail into references/.`
    );
  }
  if (errors.length > 0) {
    return { errors, skill: null };
  }

  return {
    errors: [],
    skill: {
      always: fields.always === "true",
      body,
      description,
      name,
      tools: parseTools(match[1], fields.tools),
    },
  };
}
