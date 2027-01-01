import { logDecision } from "@/lib/decisions/audit";
import { decide } from "@/lib/decisions/client";
import {
  decisionModelId,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import {
  MAX_CHOICE_OPTIONS,
  SKILL_ROUTE_MIN,
} from "@/lib/decisions/thresholds";
import type { ChoiceQuestion, DecisionContext } from "@/lib/decisions/types";
import { allSkills, findSkill, skillBody } from "@/lib/skills/catalog";
import { categoryForSkill, skillCategoryInfo } from "@/lib/skills/categories";

export type RoutableSkill = {
  always?: boolean;
  description: string;
  name: string;
};

export type SkillRouteResult = {
  confidence: number;
  skillName: string;
} | null;

const SKILL_TASK_CHARS = 4000;
const SKILL_DESCRIPTION_CHARS = 180;

export function skillCategory(name: string): string {
  return categoryForSkill(name);
}

export function groupSkillsByCategory(
  skills: RoutableSkill[]
): Map<string, RoutableSkill[]> {
  const groups = new Map<string, RoutableSkill[]>();
  for (const skill of skills) {
    const category = skillCategory(skill.name);
    const list = groups.get(category) ?? [];
    list.push(skill);
    groups.set(category, list);
  }
  return groups;
}

// Choice questions allow 255 options. Leave one slot for "none", and split a
// category that is still too large into numbered chunks.
export function partitionSkillsForChoice(
  skills: RoutableSkill[]
): Map<string, RoutableSkill[]> {
  const chunkSize = MAX_CHOICE_OPTIONS - 1;
  const parts = new Map<string, RoutableSkill[]>();
  for (const [category, list] of groupSkillsByCategory(skills)) {
    if (list.length <= chunkSize) {
      parts.set(category, list);
      continue;
    }
    for (let index = 0; index < list.length; index += chunkSize) {
      parts.set(
        `${category}-${Math.floor(index / chunkSize)}`,
        list.slice(index, index + chunkSize)
      );
    }
  }
  return parts;
}

function shortDescription(value: string): string {
  return value.replaceAll('"', "").slice(0, SKILL_DESCRIPTION_CHARS);
}

function choiceQuestion(
  name: string,
  instructions: string,
  skills: RoutableSkill[]
): ChoiceQuestion {
  return {
    choices: skills.map((skill) => ({
      description: shortDescription(skill.description),
      value: skill.name,
    })),
    instructions,
    name,
    type: "choice",
  };
}

function routingState(task: string): string {
  return task.slice(0, SKILL_TASK_CHARS);
}

type SkillChoice =
  | { kind: "none" }
  | { kind: "picked"; confidence: number; name: string }
  | { kind: "unavailable" };

async function chooseSkill(
  task: string,
  skills: RoutableSkill[],
  questionName: string
): Promise<SkillChoice> {
  if (skills.length === 0) {
    return { kind: "none" };
  }
  const result = await decide({
    questions: [
      choiceQuestion(
        questionName,
        "Which skill best matches this task? Pick none if no skill fits. Use only the skill name and short description.",
        [
          ...skills,
          { description: "No skill matches this task.", name: "none" },
        ]
      ),
    ],
    state: routingState(task),
  });
  if (!result.ok) {
    return { kind: "unavailable" };
  }
  const answer = result.answers[questionName];
  if (answer?.type !== "choice") {
    return { kind: "unavailable" };
  }
  if (answer.choice === "none") {
    return { kind: "none" };
  }
  return { confidence: answer.confidence, kind: "picked", name: answer.choice };
}

function keywordFallback(
  task: string,
  skills: RoutableSkill[]
): SkillRouteResult {
  if (isDecisionsShadowMode()) {
    return null;
  }
  const fallback = keywordSkillMatch(task, skills);
  return fallback ? { confidence: SKILL_ROUTE_MIN, skillName: fallback } : null;
}

const SKILL_STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "for",
  "in",
  "of",
  "on",
  "the",
  "to",
  "with",
]);

export function keywordSkillMatch(
  task: string,
  skills: RoutableSkill[]
): string | null {
  const tokens = task
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !SKILL_STOP_WORDS.has(token));
  if (tokens.length === 0) {
    return null;
  }
  const scored = skills
    .map((skill) => {
      const haystack = `${skill.name} ${skill.description}`.toLowerCase();
      const hits = tokens.filter((token) => haystack.includes(token)).length;
      return { hits, name: skill.name };
    })
    .filter((item) => item.hits >= 2)
    .sort((left, right) => right.hits - left.hits);
  const [best, second] = scored;
  if (!best || (second && second.hits === best.hits)) {
    return null;
  }
  return best.name;
}

function categoryChoiceValue(partKey: string): string {
  return partKey;
}

function categoryDescription(partKey: string): string {
  const base = partKey.replace(/-\d+$/, "");
  const info = skillCategoryInfo(base);
  if (base === partKey) {
    return info.description;
  }
  return `${info.description} Group ${partKey.slice(base.length + 1)}.`;
}

export async function routeSkill(
  task: string,
  context: DecisionContext = {},
  catalog: RoutableSkill[] = allSkills()
): Promise<SkillRouteResult> {
  if (!isDecisionsEnabled()) {
    return null;
  }
  const trimmed = task.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const skills = catalog.filter((skill) => !skill.always);
  if (skills.length === 0) {
    return null;
  }

  try {
    let picked: SkillChoice = { kind: "none" };
    const groups = partitionSkillsForChoice(skills);
    const useCategories =
      groups.size > 1 || skills.length + 1 > MAX_CHOICE_OPTIONS;

    if (useCategories) {
      const categories = [...groups.keys()].sort();
      const categoryPick = await decide({
        questions: [
          {
            choices: [
              ...categories.map((category) => ({
                description: categoryDescription(category),
                value: categoryChoiceValue(category),
              })),
              { description: "No skill matches this task.", value: "none" },
            ],
            instructions:
              "Which business category best matches this task? Pick none if none fit. Use only the category name and description.",
            name: "category",
            type: "choice",
          },
        ],
        state: routingState(trimmed),
      });
      if (!categoryPick.ok) {
        logDecision({
          ...context,
          kind: "skill_route",
          latencyMs: categoryPick.latencyMs,
          metadata: { error: categoryPick.error },
          modelId: decisionModelId(),
          outcome: "fail_open",
        });
        return keywordFallback(trimmed, skills);
      }
      const categoryAnswer = categoryPick.answers.category;
      if (categoryAnswer?.type !== "choice") {
        return keywordFallback(trimmed, skills);
      }
      if (
        categoryAnswer.choice === "none" &&
        categoryAnswer.confidence >= SKILL_ROUTE_MIN
      ) {
        return null;
      }
      if (
        categoryAnswer.choice === "none" ||
        categoryAnswer.confidence < SKILL_ROUTE_MIN
      ) {
        return null;
      }
      const grouped = groups.get(categoryAnswer.choice) ?? [];
      picked = await chooseSkill(trimmed, grouped, "skill");
    } else {
      picked = await chooseSkill(trimmed, skills, "skill");
    }

    if (picked.kind === "unavailable") {
      logDecision({
        ...context,
        kind: "skill_route",
        metadata: { error: "unavailable" },
        modelId: decisionModelId(),
        outcome: "fail_open",
      });
      return keywordFallback(trimmed, skills);
    }

    logDecision({
      ...context,
      confidence: picked.kind === "picked" ? picked.confidence : null,
      kind: "skill_route",
      metadata: {
        skillName: picked.kind === "picked" ? picked.name : null,
      },
      modelId: decisionModelId(),
      outcome: picked.kind === "picked" ? "matched" : "none",
    });

    if (
      picked.kind !== "picked" ||
      picked.confidence < SKILL_ROUTE_MIN ||
      isDecisionsShadowMode()
    ) {
      return null;
    }
    return { confidence: picked.confidence, skillName: picked.name };
  } catch {
    return keywordFallback(trimmed, skills);
  }
}

export async function routedSkillPrompt(
  task: string,
  context: DecisionContext = {}
): Promise<string | null> {
  const routed = await routeSkill(task, context);
  if (!routed) {
    return null;
  }
  const skill = findSkill(routed.skillName);
  if (!skill) {
    return null;
  }
  const body = skillBody(skill.name);
  if (!body) {
    return null;
  }
  return `## Pre-loaded skill: ${skill.name}\n\n${body}`;
}

export async function withRoutedSkill(
  instructions: string,
  task: string,
  context: DecisionContext = {}
): Promise<string> {
  if (!isDecisionsEnabled()) {
    return instructions;
  }
  const extra = await routedSkillPrompt(task, context);
  return extra ? `${instructions}\n\n${extra}` : instructions;
}
