// The workflow SDK prefixes every run id it creates with "wfr_". A mission stores the
// bare id it gave the run, and the run reads back the prefixed one. Compare and cancel
// with one form, so a run that owns its mission is never mistaken for a replaced run.
const WORKFLOW_PREFIX = "wfr_";

export function bareRunId(id: string): string {
  return id.startsWith(WORKFLOW_PREFIX) ? id.slice(WORKFLOW_PREFIX.length) : id;
}

// True when a stored run id and a run's own id are the same run.
export function isSameMissionRun(
  stored: string | null | undefined,
  own: string | null | undefined
): boolean {
  if (!(stored && own)) {
    return false;
  }
  return bareRunId(stored) === bareRunId(own);
}

// The id the workflow SDK knows the run by, for cancelling or signalling it.
export function workflowIdFor(runId: string): string {
  return `${WORKFLOW_PREFIX}${bareRunId(runId)}`;
}
