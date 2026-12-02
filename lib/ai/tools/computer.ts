import { tool } from "ai";
import { z } from "zod";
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

const workspaceId = z.string().uuid().describe("The Computer workspace ID returned by computerCreate.");
const processIdSchema = z.string().uuid().describe("The process ID returned by computerProcessStart.");

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Computer operation failed.";
}

export function createComputerTools(userId: string) {
  return {
    computerCreate: tool({
      description: "Create or resume a persistent Computer workspace. Reuse the same workspaceKey for the same project; its files live on durable storage and survive runtime replacement.",
      inputSchema: z.object({
        name: z.string().min(1).max(100).optional(),
        workspaceKey: z.string().min(1).max(64).regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/).default("default"),
      }),
      execute: async ({ name, workspaceKey }) => {
        try {
          const row = await createOwnedSandbox({ userId, name, workspaceKey });
          return { computerId: row.id, name: row.name, state: row.state, workspaceKey: row.workspaceKey, storage: row.volumeId ? "persistent" : "legacy-ephemeral" };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
    }),
    computerList: tool({
      description: "List this user's Computer workspaces. Each workspace is isolated and belongs to the current user.",
      inputSchema: z.object({}),
      execute: async () => {
        const rows = await listOwnedSandboxes(userId);
        return { computers: rows.map((row) => ({ computerId: row.id, name: row.name, state: row.state, workspaceKey: row.workspaceKey, storage: row.volumeId ? "persistent" : "legacy-ephemeral", updatedAt: row.updatedAt.toISOString() })) };
      },
    }),
    computerStatus: tool({
      description: "Inspect the runtime state, durable-storage status, last activity and most recent snapshot for a Computer workspace.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { return await getOwnedRuntimeStatus(userId, computerId); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerPause: tool({
      description: "Suspend a Computer runtime to release compute while preserving its workspace. This does not delete files.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const row = await pauseOwnedComputer(userId, computerId); return { computerId, state: row.state }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerResume: tool({
      description: "Resume a paused or stopped Computer runtime and reconnect it to the same durable workspace.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const row = await resumeOwnedComputer(userId, computerId); return { computerId, state: row.state }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerSnapshotCreate: tool({
      description: "Create a named restore point for a Computer workspace before a risky change or milestone.",
      inputSchema: z.object({ computerId: workspaceId, notes: z.string().max(500).optional() }),
      execute: async ({ computerId, notes }) => {
        try { const snapshot = await createOwnedSnapshot(userId, computerId, notes); return { snapshotId: snapshot.id, name: snapshot.name, createdAt: snapshot.createdAt.toISOString() }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerSnapshotList: tool({
      description: "List saved restore points for a Computer workspace.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const rows = await listOwnedSnapshots(userId, computerId); return { snapshots: rows.map((row) => ({ snapshotId: row.id, name: row.name, notes: row.notes, createdAt: row.createdAt.toISOString() })) }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerSnapshotRestore: tool({
      description: "Restore a Computer workspace to a selected snapshot. The durable workspace volume is reattached after restore.",
      inputSchema: z.object({ computerId: workspaceId, snapshotId: z.string().uuid() }),
      execute: async ({ computerId, snapshotId }) => {
        try { return await restoreOwnedSnapshot(userId, computerId, snapshotId); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerProcessStart: tool({
      description: "Start a long-running command such as a development server or worker. Its script and logs are stored in the persistent workspace; returns a process ID for later inspection.",
      inputSchema: z.object({ computerId: workspaceId, command: z.string().min(1).max(8000), cwd: z.string().optional(), port: z.number().int().min(1).max(65535).optional() }),
      execute: async ({ computerId, command, cwd, port }) => {
        try { return await startOwnedProcess({ userId, workspaceId: computerId, command, cwd, port }); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerProcessList: tool({
      description: "List long-running processes previously started in this Computer workspace.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const rows = await listOwnedProcesses(userId, computerId); return { processes: rows.map((p) => ({ processId: p.id, command: p.command, pid: p.pid, port: p.port, status: p.status, startedAt: p.startedAt?.toISOString() ?? null })) }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerProcessStatus: tool({
      description: "Check whether a managed process is still running.",
      inputSchema: z.object({ computerId: workspaceId, processId: processIdSchema }),
      execute: async ({ computerId, processId }) => {
        try { const p = await inspectOwnedProcess(userId, computerId, processId); return { processId: p.id, pid: p.pid, status: p.status, port: p.port }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerProcessStop: tool({
      description: "Stop a managed long-running process by its process ID.",
      inputSchema: z.object({ computerId: workspaceId, processId }),
      execute: async ({ computerId, processId }) => {
        try { return await stopOwnedProcess(userId, computerId, processId); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerProcessRestart: tool({
      description: "Restart a managed process using its saved command and working directory.",
      inputSchema: z.object({ computerId: workspaceId, processId }),
      execute: async ({ computerId, processId }) => {
        try { return await restartOwnedProcess(userId, computerId, processId); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerProcessLogs: tool({
      description: "Read the latest output from a managed long-running process.",
      inputSchema: z.object({ computerId: workspaceId, processId }),
      execute: async ({ computerId, processId }) => {
        try { return await readOwnedProcessLogs(userId, computerId, processId); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerOpenUrl: tool({
      description: "Open a URL in the Computer's graphical browser. Starts the desktop if needed, focuses the address bar, navigates and returns a screenshot.",
      inputSchema: z.object({ computerId: workspaceId, url: z.string().url().max(2048) }),
      execute: async ({ computerId, url }) => {
        try {
          const { sandbox } = await getOwnedSandbox(userId, computerId);
          await sandbox.computerUse.start();
          await sandbox.computerUse.keyboard.hotkey({ keys: "CTRL+L" });
          await sandbox.computerUse.keyboard.type(url);
          await sandbox.computerUse.keyboard.key({ key: "ENTER" });
          const shot = await sandbox.computerUse.screen.screenshot({ format: "png" });
          return { navigated: true, url, mimeType: "image/png", screenshot: shot.screenshot };
        } catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerDesktopStart: tool({
      description: "Start the graphical desktop inside a Computer so the agent can operate browser and GUI applications.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.start(); return { started: true }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerScreenshot: tool({
      description: "Capture the current Computer desktop screenshot. Use it to inspect browser pages and graphical applications.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); const shot = await sandbox.computerUse.screen.screenshot({ format: "png" }); return { mimeType: "image/png", screenshot: shot.screenshot, sizeBytes: shot.sizeBytes }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerClick: tool({
      description: "Click a point on the Computer desktop using pixel coordinates.",
      inputSchema: z.object({ computerId: workspaceId, x: z.number().int().min(0), y: z.number().int().min(0), button: z.enum(["left", "middle", "right"]).optional() }),
      execute: async ({ computerId, x, y, button }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.mouse.click({ x, y, button: button ?? "left" }); return { clicked: true, x, y }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerType: tool({
      description: "Type text into the focused application on the Computer desktop.",
      inputSchema: z.object({ computerId: workspaceId, text: z.string().max(4000) }),
      execute: async ({ computerId, text }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.keyboard.type({ text }); return { typed: true }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerPressKey: tool({
      description: "Press a keyboard key on the Computer desktop, such as Enter, Tab, Escape or ArrowDown.",
      inputSchema: z.object({ computerId: workspaceId, key: z.string().min(1).max(40) }),
      execute: async ({ computerId, key }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.keyboard.key({ key }); return { pressed: key }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerScroll: tool({
      description: "Scroll the Computer desktop at a point using pixel coordinates.",
      inputSchema: z.object({ computerId: workspaceId, x: z.number().int().min(0), y: z.number().int().min(0), direction: z.enum(["down", "up"]), amount: z.number().int().min(1).max(20).default(3) }),
      execute: async ({ computerId, x, y, direction, amount }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.mouse.scroll({ x, y, direction, amount }); return { scrolled: true }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerHotkey: tool({
      description: "Send a keyboard shortcut to the Computer desktop, such as ctrl+l, ctrl+c or alt+tab.",
      inputSchema: z.object({ computerId: workspaceId, keys: z.string().min(1).max(80) }),
      execute: async ({ computerId, keys }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.keyboard.hotkey({ keys }); return { sent: keys }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerMouseMove: tool({
      description: "Move the mouse pointer to a point on the Computer desktop.",
      inputSchema: z.object({ computerId: workspaceId, x: z.number().int().min(0), y: z.number().int().min(0) }),
      execute: async ({ computerId, x, y }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.mouse.move({ x, y }); return { moved: true, x, y }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerMouseDrag: tool({
      description: "Drag the mouse between two points on the Computer desktop.",
      inputSchema: z.object({ computerId: workspaceId, startX: z.number().int().min(0), startY: z.number().int().min(0), endX: z.number().int().min(0), endY: z.number().int().min(0) }),
      execute: async ({ computerId, startX, startY, endX, endY }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); await sandbox.computerUse.mouse.drag({ startX, startY, endX, endY }); return { dragged: true }; }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerDesktopStatus: tool({
      description: "Check whether the graphical desktop is ready and inspect its process state.",
      inputSchema: z.object({ computerId: workspaceId }),
      execute: async ({ computerId }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); return await sandbox.computerUse.status(); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
    computerAccessibilityTree: tool({
      description: "Read the graphical desktop accessibility tree to locate buttons, inputs and other controls before interacting.",
      inputSchema: z.object({ computerId: workspaceId, maxDepth: z.number().int().min(1).max(8).default(4) }),
      execute: async ({ computerId, maxDepth }) => {
        try { const { sandbox } = await getOwnedSandbox(userId, computerId); return await sandbox.computerUse.a11y.tree({ scope: "all", maxDepth }); }
        catch (error) { return { error: errorMessage(error) }; }
      },
    }),
  };
}
