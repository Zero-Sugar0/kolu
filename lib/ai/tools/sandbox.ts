import { posix } from "node:path";

import { tool } from "ai";
import { z } from "zod";
import { createComputerTools } from "@/lib/ai/tools/computer";
import { MAX_AGENT_FILE_BYTES } from "@/lib/files/agent-file-rules";
import { storeAgentBytes } from "@/lib/files/agent-files";
import { withDaytonaCapacityRetry } from "@/lib/sandbox/daytona-retry";
import {
  createOwnedSandbox,
  deleteOwnedSandbox,
  getOwnedSandbox,
  listOwnedSandboxes,
} from "@/lib/sandbox/workspaces";

// Output returned to the model is capped so one noisy command can't flood
// the context window. The full output is still available by re-running.
const MAX_OUTPUT_CHARS = 8000;

function clip(text: string) {
  if (text.length <= MAX_OUTPUT_CHARS) {
    return text;
  }
  return `${text.slice(0, MAX_OUTPUT_CHARS)}\n...[truncated ${text.length - MAX_OUTPUT_CHARS} chars]`;
}

// Words a model often uses for "the top of the workspace". They all mean /workspace.
const ROOT_ALIASES = new Set(["", ".", "./", "~", "~/", "/", "/workspace/"]);

export function workspacePath(path: string) {
  const trimmed = path.trim();
  if (ROOT_ALIASES.has(trimmed)) {
    return "/workspace";
  }
  const resolved = trimmed.startsWith("/")
    ? posix.normalize(trimmed)
    : posix.resolve("/workspace", trimmed);
  if (resolved !== "/workspace" && !resolved.startsWith("/workspace/")) {
    throw new Error(
      `Sandbox file paths must stay inside /workspace. Use a path like /workspace/${trimmed.replace(/^\/+/, "") || "project"}, or a relative path such as project/file.txt.`
    );
  }
  return resolved;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function mimeFromSandboxName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) {
    return "application/pdf";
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
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".xlsx")) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  return "application/octet-stream";
}

const sandboxIdField = z.uuid().describe("The id returned by sandboxCreate.");

export function createSandboxTools(userId: string) {
  return {
    ...createComputerTools(userId),

    sandboxCloneRepo: tool({
      description:
        "Clone a git repository into a sandbox folder under /workspace. Only https:// URLs are allowed. Use it when the user asks for code from a repository.",
      execute: async ({ sandboxId, url, path, branch }) => {
        try {
          if (!url.startsWith("https://")) {
            return { error: "Only https:// repository URLs can be cloned." };
          }
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const target = workspacePath(path ?? "repo");
          await withDaytonaCapacityRetry(() =>
            sandbox.git.clone(url, { branch, path: target })
          );
          return { path: target };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        branch: z.string().max(200).optional(),
        path: z.string().max(500).optional(),
        sandboxId: sandboxIdField,
        url: z.string().min(8).max(500),
      }),
    }),
    sandboxCreate: tool({
      description:
        "Create or reuse the agent's persistent Linux Computer. Project files and commands belong in /workspace. Files survive normal runtime stop/start; a separate persistent volume is required to preserve files across runtime replacement.",
      execute: async ({ name }) => {
        try {
          const row = await createOwnedSandbox({
            name,
            userId,
            workspaceKey: "default",
          });
          return {
            name: row.name,
            sandboxId: row.id,
            state: row.state,
            storage: row.volumeId
              ? "persistent-volume"
              : row.provider === "managed"
                ? "persistent-runtime"
                : "legacy-ephemeral",
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        name: z.string().min(1).max(100).optional(),
      }),
    }),

    sandboxDelete: tool({
      description:
        "Permanently delete a sandbox and everything in it. Use only when the user asks to remove it.",
      execute: async ({ sandboxId }) => {
        try {
          await deleteOwnedSandbox(userId, sandboxId);
          return { deleted: true };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ sandboxId: sandboxIdField }),
    }),

    sandboxDeleteFile: tool({
      description:
        "Delete a file or folder in a sandbox. Set recursive to delete a folder and everything in it.",
      execute: async ({ sandboxId, path, recursive }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          await sandbox.fs.remove(workspacePath(path), {
            recursive: recursive ?? false,
          });
          return { deleted: path };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        path: z.string().min(1),
        recursive: z.boolean().optional(),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxEditFile: tool({
      description:
        "Edit a text file in a sandbox by replacing an exact string. Fails if the string is not found, or occurs more than once unless replaceAll is set.",
      execute: async ({ sandboxId, path, find, replace, replaceAll }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path);
          const current = await sandbox.fs.readText(resolvedPath);
          const occurrences = current.split(find).length - 1;
          if (occurrences === 0) {
            return { error: "The text to replace was not found." };
          }
          if (occurrences > 1 && !replaceAll) {
            return {
              error: `The text appears ${occurrences} times. Add more context or set replaceAll.`,
            };
          }
          const updated = replaceAll
            ? current.split(find).join(replace)
            : current.replace(find, replace);
          await sandbox.fs.writeText(resolvedPath, updated);
          return { path, replacements: replaceAll ? occurrences : 1 };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        find: z.string().min(1),
        path: z.string().min(1),
        replace: z.string(),
        replaceAll: z.boolean().optional(),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxFileLink: tool({
      description:
        "Copy a sandbox file into the owner's stored files and return its handle and link. Use the handle to attach the file in a connected app. Works for a generated PDF, chart image, or other file under /workspace.",
      execute: async ({ sandboxId, path }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path);
          const bytes = Buffer.from(
            await sandbox.fs.readBytes(resolvedPath, {
              maxResponseBytes: MAX_AGENT_FILE_BYTES,
            })
          );
          const name = resolvedPath.split("/").pop() || "file";
          const file = await storeAgentBytes({
            data: bytes,
            mediaType: mimeFromSandboxName(name),
            name,
            userId,
          });
          return {
            handle: file.handle,
            name: file.name,
            path: resolvedPath,
            size: file.size,
            url: file.url,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        path: z.string().min(1),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxFindFiles: tool({
      description:
        "Find files in a sandbox folder by a glob pattern, such as **/*.ts or *.csv. Returns matching paths. Use it to locate files before you read or change them.",
      execute: async ({ sandboxId, pattern, path }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path ?? "/workspace");
          const found = await withDaytonaCapacityRetry(() =>
            sandbox.fs.glob(resolvedPath, pattern)
          );
          return {
            paths: found.items.slice(0, 200),
            truncated: found.items.length > 200,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        path: z.string().max(500).optional(),
        pattern: z.string().min(1).max(200),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxList: tool({
      description:
        "List this user's Computer workspaces that have not been deleted.",
      execute: async () => {
        const rows = await listOwnedSandboxes(userId);
        return {
          sandboxes: rows.map((row) => ({
            createdAt: row.createdAt.toISOString(),
            name: row.name,
            sandboxId: row.id,
            state: row.state,
            storage: row.volumeId ? "persistent" : "legacy-ephemeral",
            workspaceKey: row.workspaceKey,
          })),
        };
      },
      inputSchema: z.object({}),
    }),

    sandboxListFiles: tool({
      description: "List the files and folders in a sandbox directory.",
      execute: async ({ sandboxId, path }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path);
          const result = await sandbox.fs.list(resolvedPath);
          return {
            entries: result.items.slice(0, 200).map((entry) => ({
              isDir: entry.isDir,
              name: entry.name,
              path: entry.path,
              size: entry.size,
            })),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        path: z.string().min(1),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxMakeFolder: tool({
      description:
        "Create a folder in a sandbox, including any missing parent folders. Path under /workspace or relative to it.",
      execute: async ({ sandboxId, path }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path);
          await withDaytonaCapacityRetry(() =>
            sandbox.fs.mkdir(resolvedPath, { mode: "0755" })
          );
          return { path: resolvedPath };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        path: z.string().min(1).max(500),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxMoveFile: tool({
      description: "Move or rename a file or folder in a sandbox.",
      execute: async ({ sandboxId, source, destination }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedSource = workspacePath(source);
          const resolvedDestination = workspacePath(destination);
          await sandbox.fs.move(resolvedSource, resolvedDestination);
          return { destination: resolvedDestination, source: resolvedSource };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        destination: z.string().min(1),
        sandboxId: sandboxIdField,
        source: z.string().min(1),
      }),
    }),

    sandboxPreviewLink: tool({
      description:
        "Get a link to open a web app running on a port in a sandbox in a browser, valid for one hour. Start the app first with sandboxRun, listening on 0.0.0.0. Share the url as is; it needs no sign-in.",
      execute: async ({ sandboxId, port }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          // The signed link carries its own access token, so a browser opens it
          // without a sign-in. The plain preview link needs a header a browser cannot send.
          const link = await sandbox.ports.signedPreviewLink(port, {
            expiresInSeconds: 60 * 60,
          });
          return { expiresAt: link.expiresAt ?? null, port, url: link.url };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        port: z.number().int().min(1).max(65_535),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxReadFile: tool({
      description: "Read a text file from a sandbox.",
      execute: async ({ sandboxId, path }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path);
          return {
            content: clip(await sandbox.fs.readText(resolvedPath)),
            path: resolvedPath,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        path: z.string().min(1),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxReplaceText: tool({
      description:
        "Replace a fixed string with another in the listed sandbox files. Use sandboxSearchFiles or sandboxFindFiles first to pick the files, and read the result for each file.",
      execute: async ({ sandboxId, files, find, replacement }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolved = files.map((file) => workspacePath(file));
          const result = await withDaytonaCapacityRetry(() =>
            sandbox.fs.replace(resolved, find, replacement)
          );
          return { results: result.items.slice(0, 200) };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        files: z.array(z.string().min(1).max(500)).min(1).max(100),
        find: z.string().min(1).max(200),
        replacement: z.string().max(2000),
        sandboxId: sandboxIdField,
      }),
    }),

    sandboxRun: tool({
      description:
        "Run a shell command inside the user's isolated sandbox workspace and return its exit code and output. The command is a shell command, not code: to run Python, first write the script to a file with sandboxWriteFile (for example /workspace/build.py), then run it with sandboxRun using the command python3 build.py. Use it for requested installs, scripts, tests and builds; set cwd to a directory under /workspace. Do not access secrets or files outside /workspace.",
      execute: async (input) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, input.sandboxId);
          const result = await withDaytonaCapacityRetry(() =>
            sandbox.process.run(input.command, {
              cwd: input.cwd ? workspacePath(input.cwd) : "/workspace",
              env: input.env,
              timeoutSeconds: input.timeoutSeconds ?? 120,
            })
          );
          return {
            exitCode: result.exitCode ?? null,
            output: clip(result.output),
            reason: result.reason,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        command: z.string().min(1).max(4000),
        cwd: z.string().optional(),
        env: z.record(z.string(), z.string()).optional(),
        sandboxId: sandboxIdField,
        timeoutSeconds: z.number().int().min(1).max(900).optional(),
      }),
    }),

    sandboxSearchFiles: tool({
      description:
        "Search the text of files in a sandbox folder for a fixed string. Returns matching lines with their file and line number. Use it to find code, notes or data before you read a file.",
      execute: async ({ sandboxId, text, path, limit }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path ?? "/workspace");
          const found = await withDaytonaCapacityRetry(() =>
            sandbox.fs.grep(resolvedPath, text)
          );
          const matches = found.items.slice(0, limit ?? 100);
          return {
            matches: matches.map((match) => ({
              content: clip(match.content),
              file: match.file,
              line: match.line,
            })),
            path: resolvedPath,
            truncated: found.items.length > matches.length,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(300).optional(),
        path: z.string().max(500).optional(),
        sandboxId: sandboxIdField,
        text: z.string().min(1).max(200),
      }),
    }),

    sandboxStart: tool({
      description: "Start a stopped sandbox.",
      execute: async ({ sandboxId }) => {
        try {
          // getOwnedSandbox activates and starts stopped runtimes already.
          await getOwnedSandbox(userId, sandboxId);
          return { state: "started" };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ sandboxId: sandboxIdField }),
    }),

    sandboxStop: tool({
      description: "Stop a sandbox. Files are kept; start it again later.",
      execute: async ({ sandboxId }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          await sandbox.stop();
          return { state: "stopped" };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ sandboxId: sandboxIdField }),
    }),

    sandboxWriteFile: tool({
      description:
        "Create or overwrite a text file in a sandbox. Parent folders are created as needed.",
      execute: async ({ sandboxId, path, content }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, sandboxId);
          const resolvedPath = workspacePath(path);
          const dir = resolvedPath.includes("/")
            ? resolvedPath.slice(0, resolvedPath.lastIndexOf("/"))
            : "";
          if (dir) {
            // Single-quote the path so spaces and shell characters are literal.
            const quoted = `'${dir.replace(/'/g, "'\\''")}'`;
            await sandbox.process.run(`mkdir -p -- ${quoted}`);
          }
          await sandbox.fs.writeText(resolvedPath, content);
          return {
            bytes: Buffer.byteLength(content, "utf8"),
            path: resolvedPath,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        content: z.string(),
        path: z.string().min(1),
        sandboxId: sandboxIdField,
      }),
    }),
  };
}

export const SANDBOX_TOOL_NAMES = [
  "computerAccessibilityTree",
  "computerClick",
  "computerCreate",
  "computerDesktopStart",
  "computerDesktopStatus",
  "computerHotkey",
  "computerList",
  "computerMouseDrag",
  "computerMouseMove",
  "computerOpenUrl",
  "computerPause",
  "computerPressKey",
  "computerProcessList",
  "computerProcessLogs",
  "computerProcessRestart",
  "computerProcessStart",
  "computerProcessStatus",
  "computerProcessStop",
  "computerResume",
  "computerScreenshot",
  "computerScroll",
  "computerSnapshotCreate",
  "computerSnapshotList",
  "computerSnapshotRestore",
  "computerStatus",
  "computerType",
  "sandboxCloneRepo",
  "sandboxCreate",
  "sandboxDelete",
  "sandboxDeleteFile",
  "sandboxEditFile",
  "sandboxFileLink",
  "sandboxFindFiles",
  "sandboxList",
  "sandboxListFiles",
  "sandboxMakeFolder",
  "sandboxMoveFile",
  "sandboxPreviewLink",
  "sandboxReadFile",
  "sandboxReplaceText",
  "sandboxRun",
  "sandboxSearchFiles",
  "sandboxStart",
  "sandboxStop",
  "sandboxWriteFile",
] as const;
