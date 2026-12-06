// Chooses the model for a turn that may contain images. Pure: the caller supplies
// the capabilities the gateway reports, so the choice can be tested directly.

export type ModelCapabilityMap = Record<
  string,
  { vision: boolean } | undefined
>;

export function chooseModelForImages(input: {
  candidateIds: string[];
  capabilities: ModelCapabilityMap;
  defaultModelId: string;
  hasImages: boolean;
}): { canSeeImages: boolean; modelId: string } {
  const defaultCanSee =
    input.capabilities[input.defaultModelId]?.vision === true;
  if (!input.hasImages || defaultCanSee) {
    return { canSeeImages: defaultCanSee, modelId: input.defaultModelId };
  }
  const visionId = input.candidateIds.find(
    (id) => input.capabilities[id]?.vision === true
  );
  if (visionId) {
    return { canSeeImages: true, modelId: visionId };
  }
  // No model in the list accepts images. The default still answers, without them.
  return { canSeeImages: false, modelId: input.defaultModelId };
}
