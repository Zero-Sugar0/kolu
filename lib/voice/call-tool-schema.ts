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

function asObjectSchema(
  json: Record<string, unknown>
): Record<string, unknown> {
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(json)) {
    if (key !== "$schema") {
      rest[key] = value;
    }
  }
  const properties =
    rest.properties && typeof rest.properties === "object"
      ? rest.properties
      : {};
  return { ...rest, properties, type: "object" };
}

// Turns a tool's input schema into the JSON schema the voice agent needs.
// Deepgram expects an object with a properties map. Loose records such as
// calculate still serialize, with an empty properties object.
export function parameterSchema(schema: unknown): Record<string, unknown> {
  try {
    if (schema && typeof schema === "object" && "_zod" in schema) {
      const json = z.toJSONSchema(schema as z.ZodType) as Record<
        string,
        unknown
      >;
      return asObjectSchema(json);
    }
    if (schema && typeof schema === "object" && "jsonSchema" in schema) {
      const json = (schema as { jsonSchema: Record<string, unknown> })
        .jsonSchema;
      return asObjectSchema(json);
    }
  } catch {
    // A schema that cannot be converted still lets the call go out with no fields.
  }
  return { properties: {}, type: "object" };
}

// Every tool that has a valid name becomes a function the agent can call.
export function callToolDefinitions(
  tools: Record<string, unknown>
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
        parameters: parameterSchema(tool.inputSchema),
      };
    });
}
