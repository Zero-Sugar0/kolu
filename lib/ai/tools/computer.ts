import { tool } from "ai";
import { z } from "zod";
import { SCREENSHOT_URL_KEY, storeScreenshot } from "@/lib/files/screenshots";
import {
  createOwnedSandbox,
  createOwnedSnapshot,
  getOwnedRuntimeStatus,
  getOwnedSandbox,
  inspectOwnedProcess,
  listOwnedProcesses,
  listOwnedSandboxes,
  listOwnedSnapshots,
  pauseOwnedComputer,
  readOwnedProcessLogs,
  restartOwnedProcess,
  restoreOwnedSnapshot,
  resumeOwnedComputer,
  startOwnedProcess,
  stopOwnedProcess,
} from "@/lib/sandbox/workspaces";

const workspaceId = z
  .string()
  .uuid()
  .describe("The Computer workspace ID returned by computerCreate.");
const processIdSchema = z
  .string()
  .uuid()
  .describe("The process ID returned by computerProcessStart.");

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Computer operation failed.";
}

export function createComputerTools(userId: string) {
  return {
    computerAccessibilityTree: tool({
      description:
        "Read the graphical desktop accessibility tree to locate buttons, inputs and other controls before interacting.",
      execute: async ({ computerId, maxDepth }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          return await sandbox.computerUse.a11y.tree({
            maxDepth,
            scope: "all",
          });
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        maxDepth: z.number().int().min(1).max(8).default(4),
      }),
    }),
    computerClick: tool({
      description:
        "Click a point on the Computer desktop using pixel coordinates.",
      execute: async ({ computerId, x, y, button }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.mouse.click({
            button: button ?? "left",
            x,
            y,
          });
          return { clicked: true, x, y };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        button: z.enum(["left", "middle", "right"]).optional().catch(undefined),
        computerId: workspaceId,
        x: z.number().int().min(0),
        y: z.number().int().min(0),
      }),
    }),
    computerCreate: tool({
      description:
        "Create or resume a persistent Computer workspace. Reuse the same workspaceKey for the same project. Files survive normal runtime stop/start; a separate persistent volume is required to preserve files across runtime replacement.",
      execute: async ({ name, workspaceKey }) => {
        try {
          const row = await createOwnedSandbox({ name, userId, workspaceKey });
          return {
            computerId: row.id,
            name: row.name,
            state: row.state,
            storage: row.volumeId
              ? "persistent-volume"
              : row.provider === "managed"
                ? "persistent-runtime"
                : "legacy-ephemeral",
            workspaceKey: row.workspaceKey,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        name: z.string().min(1).max(100).optional(),
        workspaceKey: z
          .string()
          .min(1)
          .max(64)
          .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
          .default("default"),
      }),
    }),
    computerDesktopStart: tool({
      description:
        "Start the graphical desktop inside a Computer so the agent can operate browser and GUI applications.",
      execute: async ({ computerId }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.start();
          return { started: true };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerDesktopStatus: tool({
      description:
        "Check whether the graphical desktop is ready and inspect its process state.",
      execute: async ({ computerId }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          return await sandbox.computerUse.status();
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerHotkey: tool({
      description:
        "Send a keyboard shortcut to the Computer desktop, such as ctrl+l, ctrl+c or alt+tab.",
      execute: async ({ computerId, keys }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.keyboard.hotkey({ keys });
          return { sent: keys };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        keys: z.string().min(1).max(80),
      }),
    }),
    computerList: tool({
      description:
        "List this user's Computer workspaces. Each workspace is isolated and belongs to the current user.",
      execute: async () => {
        const rows = await listOwnedSandboxes(userId);
        return {
          computers: rows.map((row) => ({
            computerId: row.id,
            name: row.name,
            state: row.state,
            storage: row.volumeId
              ? "persistent-volume"
              : row.provider === "managed"
                ? "persistent-runtime"
                : "legacy-ephemeral",
            updatedAt: row.updatedAt.toISOString(),
            workspaceKey: row.workspaceKey,
          })),
        };
      },
      inputSchema: z.object({}),
    }),
    computerMouseDrag: tool({
      description: "Drag the mouse between two points on the Computer desktop.",
      execute: async ({ computerId, startX, startY, endX, endY }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.mouse.drag({ endX, endY, startX, startY });
          return { dragged: true };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        endX: z.number().int().min(0),
        endY: z.number().int().min(0),
        startX: z.number().int().min(0),
        startY: z.number().int().min(0),
      }),
    }),
    computerMouseMove: tool({
      description: "Move the mouse pointer to a point on the Computer desktop.",
      execute: async ({ computerId, x, y }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.mouse.move({ x, y });
          return { moved: true, x, y };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        x: z.number().int().min(0),
        y: z.number().int().min(0),
      }),
    }),
    computerOpenUrl: tool({
      description:
        "Open a URL in the Computer's graphical browser. Starts the desktop if needed, focuses the address bar, navigates and returns a screenshot.",
      execute: async ({ computerId, url }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.start();
          await sandbox.computerUse.keyboard.hotkey({ keys: "CTRL+L" });
          await sandbox.computerUse.keyboard.type({ text: url });
          await sandbox.computerUse.keyboard.key({ key: "ENTER" });
          const shot = await sandbox.computerUse.screen.screenshot({
            format: "png",
          });
          return {
            mimeType: "image/png",
            navigated: true,
            [SCREENSHOT_URL_KEY]: await storeScreenshot(
              shot.screenshot,
              userId
            ),
            url,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        url: z.string().url().max(2048),
      }),
    }),
    computerPause: tool({
      description:
        "Suspend a Computer runtime to release compute while preserving its workspace. This does not delete files.",
      execute: async ({ computerId }) => {
        try {
          const row = await pauseOwnedComputer(userId, computerId);
          return { computerId, state: row.state };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerPressKey: tool({
      description:
        "Press a keyboard key on the Computer desktop, such as Enter, Tab, Escape or ArrowDown.",
      execute: async ({ computerId, key }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.keyboard.key({ key });
          return { pressed: key };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        key: z.string().min(1).max(40),
      }),
    }),
    computerProcessList: tool({
      description:
        "List long-running processes previously started in this Computer workspace.",
      execute: async ({ computerId }) => {
        try {
          const rows = await listOwnedProcesses(userId, computerId);
          return {
            processes: rows.map((p) => ({
              command: p.command,
              pid: p.pid,
              port: p.port,
              processId: p.id,
              startedAt: p.startedAt?.toISOString() ?? null,
              status: p.status,
            })),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerProcessLogs: tool({
      description:
        "Read the latest output from a managed long-running process.",
      execute: async ({ computerId, processId }) => {
        try {
          return await readOwnedProcessLogs(userId, computerId, processId);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        processId: processIdSchema,
      }),
    }),
    computerProcessRestart: tool({
      description:
        "Restart a managed process using its saved command and working directory.",
      execute: async ({ computerId, processId }) => {
        try {
          return await restartOwnedProcess(userId, computerId, processId);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        processId: processIdSchema,
      }),
    }),
    computerProcessStart: tool({
      description:
        "Start a long-running command such as a development server or worker. Its script and logs are stored in the persistent workspace; returns a process ID for later inspection.",
      execute: async ({ computerId, command, cwd, port }) => {
        try {
          return await startOwnedProcess({
            command,
            cwd,
            port,
            userId,
            workspaceId: computerId,
          });
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        command: z.string().min(1).max(8000),
        computerId: workspaceId,
        cwd: z.string().optional(),
        port: z.number().int().min(1).max(65_535).optional(),
      }),
    }),
    computerProcessStatus: tool({
      description: "Check whether a managed process is still running.",
      execute: async ({ computerId, processId }) => {
        try {
          const p = await inspectOwnedProcess(userId, computerId, processId);
          return {
            pid: p.pid,
            port: p.port,
            processId: p.id,
            status: p.status,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        processId: processIdSchema,
      }),
    }),
    computerProcessStop: tool({
      description: "Stop a managed long-running process by its process ID.",
      execute: async ({ computerId, processId }) => {
        try {
          return await stopOwnedProcess(userId, computerId, processId);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        processId: processIdSchema,
      }),
    }),
    computerResume: tool({
      description:
        "Resume a paused or stopped Computer runtime and reconnect it to the same durable workspace.",
      execute: async ({ computerId }) => {
        try {
          const row = await resumeOwnedComputer(userId, computerId);
          return { computerId, state: row.state };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerScreenshot: tool({
      description:
        "Capture the current Computer desktop screenshot. Use it to inspect browser pages and graphical applications.",
      execute: async ({ computerId }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          const shot = await sandbox.computerUse.screen.screenshot({
            format: "png",
          });
          return {
            mimeType: "image/png",
            [SCREENSHOT_URL_KEY]: await storeScreenshot(
              shot.screenshot,
              userId
            ),
            sizeBytes: shot.sizeBytes,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerScroll: tool({
      description:
        "Scroll the Computer desktop at a point using pixel coordinates.",
      execute: async ({ computerId, x, y, direction, amount }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.mouse.scroll({ amount, direction, x, y });
          return { scrolled: true };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        amount: z.number().int().min(1).max(20).default(3),
        computerId: workspaceId,
        direction: z.enum(["down", "up"]),
        x: z.number().int().min(0),
        y: z.number().int().min(0),
      }),
    }),
    computerSnapshotCreate: tool({
      description:
        "Create a named restore point for a Computer workspace before a risky change or milestone.",
      execute: async ({ computerId, notes }) => {
        try {
          const snapshot = await createOwnedSnapshot(userId, computerId, notes);
          return {
            createdAt: snapshot.createdAt.toISOString(),
            name: snapshot.name,
            snapshotId: snapshot.id,
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        notes: z.string().max(500).optional(),
      }),
    }),
    computerSnapshotList: tool({
      description: "List saved restore points for a Computer workspace.",
      execute: async ({ computerId }) => {
        try {
          const rows = await listOwnedSnapshots(userId, computerId);
          return {
            snapshots: rows.map((row) => ({
              createdAt: row.createdAt.toISOString(),
              name: row.name,
              notes: row.notes,
              snapshotId: row.id,
            })),
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerSnapshotRestore: tool({
      description:
        "Restore a Computer workspace to a selected snapshot. The durable workspace volume is reattached after restore.",
      execute: async ({ computerId, snapshotId }) => {
        try {
          return await restoreOwnedSnapshot(userId, computerId, snapshotId);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        snapshotId: z.string().uuid(),
      }),
    }),
    computerStatus: tool({
      description:
        "Inspect the runtime state, durable-storage status, last activity and most recent snapshot for a Computer workspace.",
      execute: async ({ computerId }) => {
        try {
          return await getOwnedRuntimeStatus(userId, computerId);
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({ computerId: workspaceId }),
    }),
    computerType: tool({
      description:
        "Type text into the focused application on the Computer desktop.",
      execute: async ({ computerId, text }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.keyboard.type({ text });
          return { typed: true };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        computerId: workspaceId,
        text: z.string().max(4000),
      }),
    }),
  };
}
