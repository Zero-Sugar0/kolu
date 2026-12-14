import { asSchema, type ToolCallRepairFunction, type ToolSet } from "ai";

// Repairs a tool call the model made with input the tool does not accept. Only the
// safe fixes are made: keys the tool does not declare are dropped (a model sometimes
// sends an empty key, or a key it invented), then the result must pass the tool's own
// schema. Anything still invalid returns null, so the original error is kept and the
// model sees it. Tools that accept any keys (additionalProperties) keep their keys.
export const repairInvalidToolInput: ToolCallRepairFunction<ToolSet> = async ({
  toolCall,
  tools,
}) => {
  const tool = tools[toolCall.toolName];
  if (!tool?.inputSchema) {
    return null;
  }
  let input: unknown;
  try {
    input = JSON.parse(toolCall.input || "{}");
  } catch {
    return null;
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  const schema = asSchema(tool.inputSchema);
  const json = await schema.jsonSchema;
  const declared = json.properties ?? {};
  const allowsAnyKey = json.additionalProperties === true;

  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "") {
      continue;
    }
    if (!(allowsAnyKey || key in declared)) {
      continue;
    }
    cleaned[key] = value;
  }

  if (JSON.stringify(cleaned) === JSON.stringify(input)) {
    return null; // nothing to fix
  }
  if (!schema.validate) {
    return null;
  }
  const check = await schema.validate(cleaned);
  if (!check.success) {
    return null;
  }
  return { ...toolCall, input: JSON.stringify(cleaned) };
};
