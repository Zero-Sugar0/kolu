import "server-only";

import { workspacePath } from "@/lib/ai/tools/sandbox";
import {
  type FileField,
  fallbackFileFields,
  fileFieldsFromSchema,
} from "@/lib/composio/file-schema";
import { toolkitForToolSlug } from "@/lib/composio/tool-calls";
import { MAX_AGENT_FILE_BYTES } from "@/lib/files/agent-file-rules";
import { storeAgentBytes } from "@/lib/files/agent-files";
import {
  fileNameFromPathname,
  looksLikeFileRef,
  ownedPathnameFromFileRef,
} from "@/lib/files/handles";
import { createShareUrl } from "@/lib/files/share-links";
import { ownedFileUrl, readOwnedFile } from "@/lib/files/uploads";
import { getOwnedSandbox } from "@/lib/sandbox/workspaces";

// Turns Yed file handles into the { name, mimetype, s3key } objects Composio
// file fields expect. Runs immediately before every Composio execution, after
// the approval decision, so the owner still sees file names rather than keys.

export type StagedComposioFile = {
  mimetype: string;
  name: string;
  s3key: string;
};

export type StageFilesDeps = {
  loadSchema?: (toolSlug: string) => Promise<unknown>;
  readFile?: (
    pathname: string
  ) => Promise<{ contentType: string; data: Buffer } | null>;
  upload?: (input: {
    bytes: Buffer;
    mimetype: string;
    name: string;
    toolSlug: string;
    toolkitSlug: string;
  }) => Promise<StagedComposioFile>;
};

export type StageFilesResult = {
  fallbackNote: string | null;
  input: Record<string, unknown>;
};

const UPLOAD_CACHE = new Map<string, StagedComposioFile>();
const SCHEMA_CACHE = new Map<string, unknown>();

const MAIL_RAW_LIMIT = 18 * 1024 * 1024;
const DRIVE_LIMIT = 5 * 1024 * 1024;

const BODY_FIELDS = [
  "body",
  "message",
  "text",
  "html_body",
  "content",
] as const;

export function clearStageFilesCacheForTests(): void {
  UPLOAD_CACHE.clear();
  SCHEMA_CACHE.clear();
}

export async function stageComposioFiles(input: {
  deps?: StageFilesDeps;
  payload: unknown;
  toolName: string;
  userId: string;
}): Promise<StageFilesResult> {
  const payload =
    input.payload && typeof input.payload === "object"
      ? ({ ...(input.payload as Record<string, unknown>) } as Record<
          string,
          unknown
        >)
      : {};
  if (input.toolName === "COMPOSIO_MULTI_EXECUTE_TOOL") {
    return await stageMultiExecute(payload, input.userId, input.deps);
  }
  if (isMetaTool(input.toolName)) {
    return { fallbackNote: null, input: payload };
  }
  return await stageOneTool(input.toolName, payload, input.userId, input.deps);
}

async function stageMultiExecute(
  payload: Record<string, unknown>,
  userId: string,
  deps?: StageFilesDeps
): Promise<StageFilesResult> {
  const tools = payload.tools ?? payload.tool_calls ?? payload.calls;
  if (!Array.isArray(tools)) {
    return { fallbackNote: null, input: payload };
  }
  const notes: string[] = [];
  const stagedTools: unknown[] = [];
  for (const item of tools) {
    if (!item || typeof item !== "object") {
      stagedTools.push(item);
      continue;
    }
    const tool = { ...(item as Record<string, unknown>) };
    const slug =
      typeof tool.tool_slug === "string"
        ? tool.tool_slug
        : typeof tool.toolSlug === "string"
          ? tool.toolSlug
          : "";
    const args =
      tool.arguments && typeof tool.arguments === "object"
        ? (tool.arguments as Record<string, unknown>)
        : tool;
    if (!slug) {
      stagedTools.push(tool);
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each nested tool is staged in order
    const staged = await stageOneTool(slug, args, userId, deps);
    if (tool.arguments && typeof tool.arguments === "object") {
      tool.arguments = staged.input;
    } else {
      Object.assign(tool, staged.input);
    }
    if (staged.fallbackNote) {
      notes.push(staged.fallbackNote);
    }
    stagedTools.push(tool);
  }
  return {
    fallbackNote: notes.length > 0 ? notes.join(" ") : null,
    input: { ...payload, tools: stagedTools },
  };
}

async function stageOneTool(
  toolSlug: string,
  args: Record<string, unknown>,
  userId: string,
  deps?: StageFilesDeps
): Promise<StageFilesResult> {
  const schema = await loadToolSchema(toolSlug, deps);
  const fields =
    fileFieldsFromSchema(schema).length > 0
      ? fileFieldsFromSchema(schema)
      : fallbackFileFields(args);
  if (fields.length === 0) {
    return { fallbackNote: null, input: args };
  }
  const toolkitSlug =
    toolkitForToolSlug(toolSlug)?.slug ?? toolkitGuess(toolSlug);
  const next = { ...args };
  const resolved: { field: FileField; files: ResolvedFile[] }[] = [];
  for (const field of fields) {
    if (!(field.name in next) || alreadyStaged(next[field.name])) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: file fields are resolved in order
    const files = await resolveFieldFiles(next[field.name], userId, deps);
    resolved.push({ field, files });
  }
  const allFiles = resolved.flatMap((item) => item.files);
  const limit = sizeLimitFor(toolSlug, toolkitSlug);
  const total = allFiles.reduce((sum, file) => sum + file.bytes.byteLength, 0);
  if (
    limit &&
    (total > limit || allFiles.some((file) => file.bytes.byteLength > limit))
  ) {
    const links = allFiles.map(
      (file) =>
        `${file.name}: ${createShareUrl(ownedFileUrl(file.pathname), userId)}`
    );
    const note = `The file${allFiles.length === 1 ? "" : "s"} ${allFiles
      .map((file) => file.name)
      .join(", ")} ${
      allFiles.length === 1 ? "is" : "are"
    } too large to attach (${Math.ceil(total / (1024 * 1024))} MB). A share link that lasts one hour was added to the message instead.`;
    for (const field of fields) {
      next[field.name] = undefined;
    }
    appendShareLinks(next, links);
    return { fallbackNote: note, input: next };
  }
  const uploadedFields = await Promise.all(
    resolved.map(async (item) => ({
      field: item.field,
      uploaded: await Promise.all(
        item.files.map((file) =>
          uploadResolvedFile(file, toolSlug, toolkitSlug, deps)
        )
      ),
    }))
  );
  for (const item of uploadedFields) {
    next[item.field.name] = Array.isArray(args[item.field.name])
      ? item.uploaded
      : (item.uploaded.at(0) ?? null);
  }
  return { fallbackNote: null, input: next };
}

type ResolvedFile = {
  bytes: Buffer;
  mimetype: string;
  name: string;
  pathname: string;
};

async function resolveFieldFiles(
  value: unknown,
  userId: string,
  deps?: StageFilesDeps
): Promise<ResolvedFile[]> {
  if (value === null || value === undefined || value === "") {
    return [];
  }
  if (Array.isArray(value)) {
    const files: ResolvedFile[] = [];
    for (const item of value) {
      // biome-ignore lint/performance/noAwaitInLoops: each attachment is resolved in order
      files.push(...(await resolveFieldFiles(item, userId, deps)));
    }
    return files;
  }
  if (isStagedFile(value)) {
    return [];
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (
      typeof record.sandboxId === "string" &&
      typeof record.sandboxPath === "string"
    ) {
      return [
        await copySandboxFile(userId, record.sandboxId, record.sandboxPath),
      ];
    }
    if (typeof record.handle === "string") {
      return resolveFieldFiles(record.handle, userId, deps);
    }
    if (typeof record.url === "string") {
      return resolveFieldFiles(record.url, userId, deps);
    }
  }
  if (typeof value !== "string") {
    throw fileFieldError(String(value));
  }
  if (isStagedKey(value)) {
    throw fileFieldError(value);
  }
  if (looksLikeRawBase64(value)) {
    throw fileFieldError(value);
  }
  const pathname = ownedPathnameFromFileRef(value, userId);
  if (!pathname) {
    if (looksLikeFileRef(value) || value.includes("/")) {
      throw new Error(
        "Only files you sent or stored can be attached. Pass the file handle from the document or sendFile result, such as file:agent-files/<you>/…"
      );
    }
    throw fileFieldError(value);
  }
  const stored = deps?.readFile
    ? await deps.readFile(pathname)
    : await readOwnedFile(pathname);
  if (!stored) {
    throw new Error(
      "That stored file could not be read. Pass the file handle again after creating the file."
    );
  }
  return [
    checkedFile({
      bytes: stored.data,
      mimetype: stored.contentType,
      name: fileNameFromPathname(pathname),
      pathname,
    }),
  ];
}

async function copySandboxFile(
  userId: string,
  sandboxId: string,
  sandboxPath: string
): Promise<ResolvedFile> {
  const { sandbox } = await getOwnedSandbox(userId, sandboxId);
  const bytes = Buffer.from(
    await sandbox.fs.readBytes(workspacePath(sandboxPath), {
      maxResponseBytes: MAX_AGENT_FILE_BYTES,
    })
  );
  const name = sandboxPath.split("/").pop() || "file";
  const stored = await storeAgentBytes({
    data: bytes,
    mediaType: mimeFromName(name),
    name,
    userId,
  });
  return {
    bytes,
    mimetype: stored.mediaType,
    name: stored.name,
    pathname: stored.pathname,
  };
}

async function uploadResolvedFile(
  file: ResolvedFile,
  toolSlug: string,
  toolkitSlug: string,
  deps?: StageFilesDeps
): Promise<StagedComposioFile> {
  const key = `${file.pathname}|${toolSlug}|${toolkitSlug}`;
  const cached = UPLOAD_CACHE.get(key);
  if (cached) {
    return cached;
  }
  const uploaded = deps?.upload
    ? await deps.upload({
        bytes: file.bytes,
        mimetype: file.mimetype,
        name: file.name,
        toolkitSlug,
        toolSlug,
      })
    : await uploadWithComposio({
        bytes: file.bytes,
        mimetype: file.mimetype,
        name: file.name,
        toolkitSlug,
        toolSlug,
      });
  UPLOAD_CACHE.set(key, uploaded);
  return uploaded;
}

async function uploadWithComposio(input: {
  bytes: Buffer;
  mimetype: string;
  name: string;
  toolSlug: string;
  toolkitSlug: string;
}): Promise<StagedComposioFile> {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    throw new Error("Connected apps are not available.");
  }
  const { Composio } = await import("@composio/core");
  const composio = new Composio({ apiKey });
  const file = new File([input.bytes], input.name, { type: input.mimetype });
  const uploaded = await composio.files.upload({
    file,
    toolkitSlug: input.toolkitSlug,
    toolSlug: input.toolSlug,
  });
  if (!uploaded.mimetype.includes("/")) {
    throw new Error(
      `Composio returned an invalid mimetype for ${input.name}. Try the upload again.`
    );
  }
  return uploaded;
}

async function loadToolSchema(
  toolSlug: string,
  deps?: StageFilesDeps
): Promise<unknown> {
  const cached = SCHEMA_CACHE.get(toolSlug);
  if (cached !== undefined) {
    return cached;
  }
  if (deps?.loadSchema) {
    const schema = await deps.loadSchema(toolSlug);
    SCHEMA_CACHE.set(toolSlug, schema);
    return schema;
  }
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    return null;
  }
  try {
    const { Composio } = await import("@composio/core");
    const composio = new Composio({ apiKey });
    const tools = (await composio.tools.getRawComposioTools({
      tools: [toolSlug],
    })) as { inputParameters?: unknown; input_parameters?: unknown }[];
    const tool = tools.at(0);
    const schema = tool?.inputParameters ?? tool?.input_parameters ?? null;
    SCHEMA_CACHE.set(toolSlug, schema);
    return schema;
  } catch {
    SCHEMA_CACHE.set(toolSlug, null);
    return null;
  }
}

function checkedFile(file: ResolvedFile): ResolvedFile {
  const mimetype = file.mimetype.includes("/")
    ? file.mimetype
    : mimeFromName(file.name);
  if (!mimetype.includes("/")) {
    throw new Error(
      `The file ${file.name} has no usable type. Create it again with sendFile or a document tool.`
    );
  }
  return {
    ...file,
    mimetype,
    name: nameWithExtension(file.name, mimetype),
  };
}

function nameWithExtension(name: string, mimetype: string): string {
  const expected = extensionForMime(mimetype);
  if (!expected) {
    return name;
  }
  if (name.toLowerCase().endsWith(expected)) {
    return name;
  }
  const stripped = name.replace(/\.[a-z0-9]{1,8}$/i, "");
  return `${stripped || "file"}${expected}`;
}

function sizeLimitFor(toolSlug: string, toolkitSlug: string): number | null {
  if (toolkitSlug === "gmail" || toolkitSlug === "outlook") {
    return MAIL_RAW_LIMIT;
  }
  if (toolkitSlug === "googledrive" || toolSlug === "GOOGLEDRIVE_UPLOAD_FILE") {
    return DRIVE_LIMIT;
  }
  return MAX_AGENT_FILE_BYTES;
}

function appendShareLinks(args: Record<string, unknown>, links: string[]) {
  const block = `Files (too large to attach):\n${links.join("\n")}`;
  for (const field of BODY_FIELDS) {
    if (typeof args[field] === "string") {
      args[field] = `${args[field]}\n\n${block}`;
      return;
    }
  }
  args.body = block;
}

function isMetaTool(name: string): boolean {
  return name.startsWith("COMPOSIO_") && name !== "COMPOSIO_MULTI_EXECUTE_TOOL";
}

function alreadyStaged(value: unknown): boolean {
  if (isStagedFile(value)) {
    return true;
  }
  return Array.isArray(value) && value.length > 0 && value.every(isStagedFile);
}

function isStagedFile(value: unknown): boolean {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.s3key === "string" &&
    typeof record.name === "string" &&
    typeof record.mimetype === "string"
  );
}

function isStagedKey(value: string): boolean {
  return value.includes("/") && !looksLikeFileRef(value) && value.length > 40;
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function looksLikeRawBase64(value: string): boolean {
  return value.length > 80 && BASE64.test(value.replaceAll(/\s/g, ""));
}

function fileFieldError(value: string): Error {
  return new Error(
    `Pass the file handle from the document or sendFile result in this attachment field, such as file:agent-files/<you>/report.pdf. The system uploads it. Do not paste file bytes or base64. Received: ${value.slice(0, 80)}`
  );
}

function toolkitGuess(toolSlug: string): string {
  return toolSlug.split("_").at(0)?.toLowerCase() ?? "unknown";
}

function mimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) {
    return "application/pdf";
  }
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".xlsx")) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (lower.endsWith(".png")) {
    return "image/png";
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (lower.endsWith(".gif")) {
    return "image/gif";
  }
  if (lower.endsWith(".webp")) {
    return "image/webp";
  }
  if (lower.endsWith(".csv")) {
    return "text/csv";
  }
  if (lower.endsWith(".json")) {
    return "application/json";
  }
  if (lower.endsWith(".md")) {
    return "text/markdown";
  }
  if (lower.endsWith(".txt")) {
    return "text/plain";
  }
  return "application/octet-stream";
}

function extensionForMime(mimetype: string): string | null {
  switch (mimetype) {
    case "application/pdf":
      return ".pdf";
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return ".docx";
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return ".xlsx";
    case "image/png":
      return ".png";
    case "image/jpeg":
      return ".jpg";
    case "image/gif":
      return ".gif";
    case "image/webp":
      return ".webp";
    case "text/csv":
      return ".csv";
    case "application/json":
      return ".json";
    case "text/markdown":
      return ".md";
    case "text/plain":
      return ".txt";
    default:
      return null;
  }
}
