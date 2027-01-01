// Detects file fields on a Composio tool schema. Pure, so the bridge tests can
// feed a schema without calling Composio.

export const KNOWN_FILE_FIELDS = [
  "attachment",
  "attachments",
  "file",
  "file_to_upload",
] as const;

export type FileField = {
  multiple: boolean;
  name: string;
};

type SchemaNode = {
  anyOf?: unknown;
  file_uploadable?: unknown;
  format?: unknown;
  items?: unknown;
  oneOf?: unknown;
  properties?: unknown;
  type?: unknown;
};

export function fileFieldsFromSchema(schema: unknown): FileField[] {
  const root = asNode(schema);
  if (!root?.properties || typeof root.properties !== "object") {
    return [];
  }
  const fields: FileField[] = [];
  for (const [name, property] of Object.entries(
    root.properties as Record<string, unknown>
  )) {
    const field = fileFieldFromProperty(name, property);
    if (field) {
      fields.push(field);
    }
  }
  return fields;
}

export function fallbackFileFields(args: Record<string, unknown>): FileField[] {
  return KNOWN_FILE_FIELDS.filter((name) => name in args).map((name) => ({
    multiple: Array.isArray(args[name]),
    name,
  }));
}

function fileFieldFromProperty(
  name: string,
  property: unknown
): FileField | null {
  const node = asNode(property);
  if (!node) {
    return null;
  }
  if (isFileNode(node)) {
    return { multiple: false, name };
  }
  if (node.type === "array" && isFileNode(asNode(node.items))) {
    return { multiple: true, name };
  }
  for (const variant of variants(node)) {
    const nested = fileFieldFromProperty(name, variant);
    if (nested) {
      const variantNode = asNode(variant);
      return {
        multiple:
          nested.multiple ||
          variantNode?.type === "array" ||
          variants(node).some((item) => asNode(item)?.type === "array"),
        name,
      };
    }
  }
  return null;
}

function isFileNode(node: SchemaNode | null): boolean {
  if (!node) {
    return false;
  }
  if (node.file_uploadable === true) {
    return true;
  }
  if (node.format === "binary" || node.format === "path") {
    return true;
  }
  return node.type === "file";
}

function variants(node: SchemaNode): unknown[] {
  const found: unknown[] = [];
  if (Array.isArray(node.anyOf)) {
    found.push(...node.anyOf);
  }
  if (Array.isArray(node.oneOf)) {
    found.push(...node.oneOf);
  }
  return found;
}

function asNode(value: unknown): SchemaNode | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as SchemaNode;
}
