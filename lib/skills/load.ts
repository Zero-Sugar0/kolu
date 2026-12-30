// Skill bodies and resource files are generated into lib/skills/bodies.json.
// The file is read from disk on demand so it is not compiled into function JS.
// A missing file never throws: callers degrade and chat keeps running.

import "server-only";

import { readFileSync } from "node:fs";

export type LoadedSkill = {
  body: string;
  resources: Record<string, string>;
};

type BodyFile = Record<string, LoadedSkill>;

let bodiesCache: BodyFile | null | undefined;

export function resetSkillLoadCacheForTests() {
  bodiesCache = undefined;
}

function loadBodiesFile(): BodyFile | null {
  if (bodiesCache !== undefined) {
    return bodiesCache;
  }
  try {
    const parsed = JSON.parse(
      readFileSync("lib/skills/bodies.json", "utf8")
    ) as BodyFile;
    bodiesCache = parsed;
    return parsed;
  } catch {
    bodiesCache = null;
    return null;
  }
}

export function loadSkillBody(name: string): string | null {
  const skill = loadBodiesFile()?.[name];
  return skill?.body ?? null;
}

export function loadSkillResource(name: string, path: string): string | null {
  const skill = loadBodiesFile()?.[name];
  return skill?.resources[path] ?? null;
}

export function loadSkill(name: string): LoadedSkill | null {
  return loadBodiesFile()?.[name] ?? null;
}
