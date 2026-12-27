import { asSchema, type ToolCallRepairFunction, type ToolSet } from "ai";
import { normalizeQuestionnaireInput } from "@/lib/ai/questionnaire-normalize";
import { normaliseDocumentInput } from "@/lib/documents/block-schema";

type Schema = {
  additionalProperties?: boolean | Schema;
  default?: unknown;
  enum?: unknown[];
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  type?: string | string[];
};

// Per-tool repairs for the input shapes a model commonly gets wrong. Each runs before the generic
// coercion, so a new tool with a known mistake gets its repair here, not a new code path.
export const INPUT_NORMALIZERS: Record<
  string,
  (input: Record<string, unknown>) => unknown
> = {
  askQuestionnaire: normalizeQuestionnaireInput,
  createPdfDocument: normaliseDocumentInput,
};

export function normalizeToolInput(
  toolName: string,
  input: Record<string, unknown>
): Record<string, unknown> {
  const normalize = INPUT_NORMALIZERS[toolName];
  return normalize ? (normalize(input) as Record<string, unknown>) : input;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Whether a value fits a JSON schema, for the rules a tool's schema uses: its types, required keys,
// declared keys, list items, enumerated values and no extra keys when additionalProperties is false.
// A schema from the SDK's own validator is checked by that validator; this covers plain JSON schemas.
export function fitsSchema(
  value: unknown,
  schema: Schema | undefined
): boolean {
  if (!schema || typeof schema !== "object") {
    return true;
  }
  if (
    Array.isArray(schema.enum) &&
    !schema.enum.some(
      (option) => JSON.stringify(option) === JSON.stringify(value)
    )
  ) {
    return false;
  }
  const types = Array.isArray(schema.type)
    ? schema.type
    : schema.type
      ? [schema.type]
      : [];
  if (types.length > 0) {
    const matches = types.some((type) => {
      switch (type) {
        case "string":
          return typeof value === "string";
        case "number":
          return typeof value === "number" && Number.isFinite(value);
        case "integer":
          return Number.isInteger(value);
        case "boolean":
          return typeof value === "boolean";
        case "array":
          return Array.isArray(value);
        case "object":
          return isPlainObject(value);
        case "null":
          return value === null;
        default:
          return true;
      }
    });
    if (!matches) {
      return false;
    }
  }
  if (isPlainObject(value)) {
    for (const key of schema.required ?? []) {
      if (value[key] === undefined) {
        return false;
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (schema.properties?.[key]) {
        if (!fitsSchema(child, schema.properties[key])) {
          return false;
        }
      } else if (schema.additionalProperties === false) {
        return false;
      } else if (
        isPlainObject(schema.additionalProperties) &&
        !fitsSchema(child, schema.additionalProperties)
      ) {
        return false;
      }
    }
  }
  if (Array.isArray(value) && schema.items) {
    return value.every((item) => fitsSchema(item, schema.items));
  }
  return true;
}

// Brings a value to the shape its schema declares, only for changes that are exact: text that holds a
// list or an object becomes that list or object, text that holds a number or true/false becomes that value,
// a missing field takes its declared default, and a missing required flag becomes false (the conservative
// answer). Anything else is left alone, so the tool still refuses it and the model corrects it.
export function coerceToSchema(
  value: unknown,
  schema: Schema | undefined
): unknown {
  if (!schema || typeof schema !== "object") {
    return value;
  }
  const types = Array.isArray(schema.type)
    ? schema.type
    : schema.type
      ? [schema.type]
      : [];
  let result = value;

  if (typeof result === "string" && !types.includes("string")) {
    const text = result.trim();
    if (
      (types.includes("array") || types.includes("object")) &&
      /^[[{]/.test(text)
    ) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (
          (types.includes("array") && Array.isArray(parsed)) ||
          (types.includes("object") && isPlainObject(parsed))
        ) {
          result = parsed;
        }
      } catch {
        // Not JSON: left as it is.
      }
    } else if (
      (types.includes("number") || types.includes("integer")) &&
      /^-?\d+(\.\d+)?$/.test(text)
    ) {
      result = Number(text);
    } else if (
      types.includes("boolean") &&
      (text === "true" || text === "false")
    ) {
      result = text === "true";
    }
  }

  if (Array.isArray(result) && schema.items) {
    result = result.map((item) => coerceToSchema(item, schema.items));
  }

  if (isPlainObject(result) && schema.properties) {
    const next: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(result)) {
      const childSchema =
        schema.properties[key] ??
        (isPlainObject(schema.additionalProperties)
          ? schema.additionalProperties
          : undefined);
      next[key] = coerceToSchema(child, childSchema);
    }
    for (const [key, child] of Object.entries(schema.properties)) {
      if (next[key] !== undefined) {
        continue;
      }
      if (child.default !== undefined) {
        next[key] = child.default;
      } else if (
        schema.required?.includes(key) &&
        (child.type === "boolean" || child.type === "BOOLEAN")
      ) {
        next[key] = false;
      }
    }
    result = next;
  }
  return result;
}

// Repairs a tool call the model made with input the tool does not accept. Only the
// safe fixes are made: keys the tool does not declare are dropped (a model sometimes
// sends an empty key, or a key it invented), then the result must pass the tool's own
// schema. Anything still invalid returns null, so the original error is kept and the
// model sees it. Tools that accept any keys (additionalProperties) keep their keys.
export const repairInvalidToolInput: ToolCallRepairFunction<ToolSet> = async ({
  toolCall,
  tools,
}) => {
  // A tool the model asked for that is not active on this step: either it was never loaded,
  // or the name is wrong. Search for it instead, so the model gets the real name and can load
  // it. The failure then shows as a search, not as a missing tool.
  if (!(toolCall.toolName in tools)) {
    if (!("findTools" in tools)) {
      return null;
    }
    return {
      ...toolCall,
      input: JSON.stringify({ query: toolCall.toolName }),
      toolName: "findTools",
    };
  }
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

  // A placeholder the model left in (such as <TODO: need database ID>) is not a value to repair: the model
  // must supply the real one, so the original error is kept.
  if (
    /<\s*(todo|tbd|placeholder|your[ _-])|\bTODO\b|\bTBD\b|\bxxx+\b/i.test(
      toolCall.input
    )
  ) {
    return null;
  }

  const schema = asSchema(tool.inputSchema);
  const json = (await schema.jsonSchema) as Schema;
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

  const prepared = normalizeToolInput(toolCall.toolName, cleaned);
  const fixed = coerceToSchema(prepared, json) as Record<string, unknown>;

  if (JSON.stringify(fixed) === JSON.stringify(input)) {
    return null; // nothing to fix
  }
  const check = schema.validate
    ? await schema.validate(fixed)
    : { success: fitsSchema(fixed, json) };
  if (!check.success) {
    return null;
  }
  return { ...toolCall, input: JSON.stringify(fixed) };
};
