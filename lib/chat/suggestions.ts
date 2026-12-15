// The suggestions above the chat input. Each shows a short label and the apps it uses. Some are the
// recipe formula: the prompt is built from a recipe, so the agent gets its full steps. Pure, so the
// wording and the recipe links are tested.

import { RECIPES, type Recipe } from "@/lib/recipes/catalog";
import { buildRecipePrompt } from "@/lib/recipes/rules";

export type ChatSuggestion = {
  apps: string[];
  id: string;
  label: string;
  prompt: string;
};

function recipe(id: string): Recipe {
  const found = RECIPES.find((item) => item.id === id);
  if (!found) {
    throw new Error(`No recipe with id ${id}`);
  }
  return found;
}

// The mission wording for a recipe: the plan is set first, then the mission runs to completion.
function missionPromptFor(item: Recipe): string {
  return [
    "Create a mission from this recipe. Set its plan first with missionPlan, using the steps below.",
    "Run it until every step is done, post an update after each cycle, and tell me when it finishes.",
    "",
    buildRecipePrompt(item),
  ].join("\n");
}

export const CHAT_SUGGESTIONS: ChatSuggestion[] = [
  {
    apps: ["googlecalendar", "gmail", "github", "notion"],
    id: "morning-brief",
    label: "Morning brief",
    prompt: buildRecipePrompt(recipe("morning-brief")),
  },
  {
    apps: ["salesforce", "gmail"],
    id: "followup-mission",
    label: "Follow up with silent clients",
    prompt: missionPromptFor(recipe("followup-with-context")),
  },
  {
    apps: ["salesforce", "gmail"],
    id: "followup-draft",
    label: "Draft a follow-up after my last meeting",
    prompt: buildRecipePrompt(recipe("followup-with-context")),
  },
  {
    apps: ["googleanalytics", "posthog", "notion"],
    id: "funnel-digest",
    label: "Weekly funnel digest",
    prompt: buildRecipePrompt(recipe("weekly-funnel-digest")),
  },
  {
    apps: ["gmail", "notion"],
    id: "email-todo",
    label: "Turn unread emails into Notion to-dos",
    prompt:
      "Go through my unread emails and turn them into a to-do list in Notion, with the sender and any deadline for each. Ask me before you change anything.",
  },
  {
    apps: ["googlecalendar", "calendly"],
    id: "book-slot",
    label: "Book a 30-minute client slot",
    prompt:
      "Book a 30-minute slot with a client next week that fits my calendar. Ask me to confirm the client and the time before you send the invite.",
  },
];
