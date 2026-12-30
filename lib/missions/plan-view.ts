// The mission's checklist as the cycle reads it. Pure, so the wording and the
// "what to do next" rule can be tested.
// The checklist the cycle works from. It is shown each cycle, so the work does not
// depend on remembering earlier cycles.
export function describePlan(
  state: {
    plan: { id: string; objective: string };
    steps: { id: string; position: number; status: string; title: string }[];
  } | null
): string {
  if (!state) {
    return "Plan: none yet. Your first action this cycle must be missionPlan, with the ordered steps that achieve the goal.";
  }
  const lines = state.steps.map(
    (step) =>
      `${step.position}. [${step.status}] ${step.title} (stepId: ${step.id})`
  );
  const open = state.steps.filter((step) => step.status !== "done");
  const instruction =
    open.length > 0
      ? "Work the first open step this cycle. When it is finished, mark it done with updatePlanStep, passing that exact stepId. Do not skip ahead."
      : "Every step is done. Call missionDone with a summary of the result.";
  return `Plan (your checklist, planId: ${state.plan.id}):\n${lines.join("\n")}\n${instruction}`;
}
