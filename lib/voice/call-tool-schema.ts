import { z } from "zod";

// A function the voice agent may call, in the shape the Voice Agent settings expect.
export type CallToolDefinition = {
  description: string;
  name: string;
  parameters: Record<string, unknown>;
};

// The voice API accepts plain function names only.
const FUNCTION_NAME = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_DESCRIPTION = 900;

// Deepgram's function examples use type, properties, required, description, enum,
// and items. Anthropic's strict tool schema returns 400 for minimum, maximum,
// propertyNames, and for additionalProperties set to anything other than false.
// Deepgram reports that failure as THINK_REQUEST_FAILED, then FAILED_TO_THINK,
// which speaks nothing. The greeting has already played, because it is not a
// model turn.
const SCHEMA_TYPES = new Set([
  "array",
  "boolean",
  "integer",
  "number",
  "object",
  "string",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function schemaType(value: unknown): string | undefined {
  if (typeof value === "string" && SCHEMA_TYPES.has(value)) {
    return value;
  }
  if (!Array.isArray(value)) {
    return;
  }
  const picked = value.find(
    (item) => item !== "null" && SCHEMA_TYPES.has(item)
  );
  return typeof picked === "string" ? picked : undefined;
}

function schemaEnum(value: unknown): unknown[] | undefined {
  if (!Array.isArray(value)) {
    return;
  }
  const items = value.filter(
    (item) =>
      item === null ||
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "boolean"
  );
  return items.length > 0 ? items : undefined;
}

function nonNullBranch(
  value: unknown,
  closeObjects: boolean
): Record<string, unknown> | undefined {
  if (!Array.isArray(value)) {
    return;
  }
  for (const branch of value) {
    const cleaned = cleanSchemaNode(branch, closeObjects);
    if (cleaned?.type && cleaned.type !== "null") {
      return cleaned;
    }
  }
}

export type CallToolSchemaOptions = {
  provider?: string;
};

// Google rejects additionalProperties on function parameters. Other providers
// keep additionalProperties: false so extra keys stay closed.
function closesAdditionalProperties(provider?: string): boolean {
  return provider !== "google";
}

// Drops keywords a think provider rejects, and closes every object except
// for Google. Runtime validation still uses the original Zod schema when
// the tool runs.
function cleanSchemaNode(
  value: unknown,
  closeObjects: boolean
): Record<string, unknown> | undefined {
  if (!isRecord(value)) {
    return;
  }
  const fromUnion = value.type
    ? undefined
    : nonNullBranch(value.anyOf, closeObjects);
  const source = fromUnion ? { ...fromUnion, ...value } : value;
  const type = schemaType(source.type) ?? (fromUnion ? undefined : "object");
  if (!type) {
    return fromUnion;
  }
  const cleaned: Record<string, unknown> = { type };
  if (typeof source.description === "string" && source.description.trim()) {
    cleaned.description = source.description;
  }
  const values = schemaEnum(source.enum);
  if (values) {
    cleaned.enum = values;
  }
  if (type === "array") {
    const items = cleanSchemaNode(source.items, closeObjects);
    if (items) {
      cleaned.items = items;
    }
    return cleaned;
  }
  if (type !== "object") {
    return cleaned;
  }
  const properties: Record<string, unknown> = {};
  if (isRecord(source.properties)) {
    for (const [name, property] of Object.entries(source.properties)) {
      const child = cleanSchemaNode(property, closeObjects);
      if (child) {
        properties[name] = child;
      }
    }
  }
  if (closeObjects) {
    cleaned.additionalProperties = false;
  }
  cleaned.properties = properties;
  if (Array.isArray(source.required)) {
    const required = source.required.filter(
      (name) => typeof name === "string" && name in properties
    );
    if (required.length > 0) {
      cleaned.required = required;
    }
  }
  return cleaned;
}

function emptyParameters(closeObjects: boolean): Record<string, unknown> {
  if (closeObjects) {
    return { additionalProperties: false, properties: {}, type: "object" };
  }
  return { properties: {}, type: "object" };
}

// Turns a tool's input schema into the JSON schema the voice agent needs.
// Deepgram's function examples are an object with a properties map. A loose
// record such as calculate becomes that empty object; the tool description
// still tells the model which fields to send, and the tool checks them.
export function parameterSchema(
  schema: unknown,
  options: CallToolSchemaOptions = {}
): Record<string, unknown> {
  const closeObjects = closesAdditionalProperties(options.provider);
  try {
    if (schema && typeof schema === "object" && "_zod" in schema) {
      const json = z.toJSONSchema(schema as z.ZodType);
      const cleaned = cleanSchemaNode(json, closeObjects);
      return cleaned?.type === "object"
        ? cleaned
        : emptyParameters(closeObjects);
    }
    if (schema && typeof schema === "object" && "jsonSchema" in schema) {
      const json = (schema as { jsonSchema: Record<string, unknown> })
        .jsonSchema;
      const cleaned = cleanSchemaNode(json, closeObjects);
      return cleaned?.type === "object"
        ? cleaned
        : emptyParameters(closeObjects);
    }
  } catch {
    // A schema that cannot be converted still lets the call go out with no fields.
  }
  return emptyParameters(closeObjects);
}

// Keywords a managed think request must not forward. Logged at bot create so a
// later meeting shows whether a function schema still carries one.
const UNSAFE_PARAMETER_KEYS = new Set([
  "$schema",
  "allOf",
  "anyOf",
  "default",
  "format",
  "maxLength",
  "maximum",
  "minLength",
  "minimum",
  "oneOf",
  "pattern",
  "propertyNames",
]);

export function unsafeParameterKeywords(
  parameters: Record<string, unknown>
): string[] {
  const keys = new Set<string>();
  const walk = (value: unknown) => {
    if (!isRecord(value)) {
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      if (UNSAFE_PARAMETER_KEYS.has(key)) {
        keys.add(key);
      }
      if (key === "properties" && isRecord(child)) {
        for (const property of Object.values(child)) {
          walk(property);
        }
        continue;
      }
      if (key === "items" || UNSAFE_PARAMETER_KEYS.has(key)) {
        walk(child);
      }
    }
  };
  walk(parameters);
  return [...keys].sort();
}

// Every tool that has a valid name becomes a function the agent can call.
export function callToolDefinitions(
  tools: Record<string, unknown>,
  options: CallToolSchemaOptions = {}
): CallToolDefinition[] {
  return Object.entries(tools)
    .filter(([name]) => FUNCTION_NAME.test(name))
    .map(([name, value]) => {
      const tool = (value ?? {}) as {
        description?: unknown;
        inputSchema?: unknown;
      };
      const description =
        typeof tool.description === "string" ? tool.description : name;
      return {
        description: description.slice(0, MAX_DESCRIPTION),
        name,
        parameters: parameterSchema(tool.inputSchema, options),
      };
    });
}
