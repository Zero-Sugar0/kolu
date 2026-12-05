import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

// The mission operator skill. The index (SKILL.md) goes into every planning
// cycle's prompt. Each reference is read only when the model asks for it, so
// the prompt stays small as the playbook grows. next.config.ts bundles this
// folder with the workflow route.

const SKILL_DIR = path.join(
  process.cwd(),
  "lib/missions/skills/mission-operator"
);
const REFERENCE_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_REFERENCE_CHARS = 12_000;

export function loadMissionIndex(): Promise<string> {
  return readFile(path.join(SKILL_DIR, "SKILL.md"), "utf8");
}

// Only plain names from the references folder are accepted. Anything with a
// slash or a dot-dot cannot reach another file.
export async function readMissionReference(rawName: string): Promise<string> {
  const name = rawName.trim().toLowerCase().replace(/\.md$/, "");
  if (!REFERENCE_NAME.test(name)) {
    throw new Error("Use a reference name from the list in the index.");
  }
  let text: string;
  try {
    text = await readFile(
      path.join(SKILL_DIR, "references", `${name}.md`),
      "utf8"
    );
  } catch (error) {
    throw new Error(`No reference named "${name}". Check the index.`, {
      cause: error,
    });
  }
  return text.length > MAX_REFERENCE_CHARS
    ? `${text.slice(0, MAX_REFERENCE_CHARS)}\n\n[Reference truncated.]`
    : text;
}
