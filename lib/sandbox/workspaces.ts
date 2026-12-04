import "server-only";

import { relative, resolve, sep } from "node:path";

import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type AgentSandbox,
  agentSandbox,
  computerProcess,
  computerSnapshot,
} from "@/lib/db/schema";
import { withDaytonaCapacityRetry } from "@/lib/sandbox/daytona-retry";
import {
  createRuntime,
  getRuntime,
  getWorkspaceVolume,
} from "@/lib/sandbox/provider";
import { normalizeWorkspaceKey } from "@/lib/sandbox/workspace-identity";
import { generateUUID } from "@/lib/utils";

const WORKSPACE_MOUNT = "/workspace";

function isMissingRuntime(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }
  const statusCode =
    "statusCode" in error ? Number(error.statusCode) : undefined;
  return (
    statusCode === 404 ||
    /404|not found|does not exist|destroyed/i.test(error.message)
  );
}

async function updateWorkspace(
  userId: string,
  workspaceId: string,
  values: Partial<typeof agentSandbox.$inferInsert>
) {
  const [row] = await db
    .update(agentSandbox)
    .set({ ...values, updatedAt: new Date() })
    .where(
      and(eq(agentSandbox.id, workspaceId), eq(agentSandbox.userId, userId))
    )
    .returning();
  if (!row) {
    throw new Error("Computer workspace not found");
  }
  return row;
}

async function restartManagedProcesses(
  sandbox: Awaited<ReturnType<typeof getRuntime>>,
  row: AgentSandbox
) {
  const processes = await db
    .select()
    .from(computerProcess)
    .where(
      and(
        eq(computerProcess.userId, row.userId),
        eq(computerProcess.workspaceId, row.id),
        eq(computerProcess.status, "running")
      )
    );
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;

  await Promise.all(
    processes.map(async (process) => {
      try {
        const result = await withDaytonaCapacityRetry(() =>
          sandbox.process.run(
            `nohup bash ${quote(process.scriptPath)} >> ${quote(process.logPath)} 2>&1 < /dev/null & echo $!`,
            { cwd: WORKSPACE_MOUNT, timeoutSeconds: 10 }
          )
        );
        const pid = Number(result.output.trim().split("\n").at(-1));
        if (result.exitCode !== 0 || !Number.isInteger(pid) || pid <= 0) {
          throw new Error("Managed process did not restart successfully.");
        }
        await db
          .update(computerProcess)
          .set({
            pid,
            startedAt: new Date(),
            status: "running",
            stoppedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(computerProcess.id, process.id));
      } catch {
        await db
          .update(computerProcess)
          .set({
            pid: null,
            status: "failed",
            stoppedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(computerProcess.id, process.id));
      }
    })
  );
}

async function provisionWorkspace(row: AgentSandbox) {
  const { volumeId: existingVolumeId } = row;
  let volumeId = existingVolumeId;
  if (!volumeId) {
    const volume = await getWorkspaceVolume();
    volumeId = volume?.id ?? null;
    if (volumeId) {
      await updateWorkspace(row.userId, row.id, {
        state: "provisioning",
        volumeId,
      });
    }
  }

  let sandbox: Awaited<ReturnType<typeof createRuntime>> | undefined;
  try {
    sandbox = await createRuntime({
      name: row.name ?? "Kolu Computer",
      userId: row.userId,
      volumeId: volumeId ?? undefined,
      workspaceId: row.id,
    });
    await updateWorkspace(row.userId, row.id, {
      archivedAt: null,
      lastActivityAt: new Date(),
      providerSandboxId: sandbox.id,
      state: "running",
    });
    await restartManagedProcesses(sandbox, row);
    return sandbox;
  } catch (error) {
    if (sandbox) {
      await sandbox.delete({ timeoutSeconds: 600 }).catch(() => null);
    }
    await updateWorkspace(row.userId, row.id, { state: "error" }).catch(
      () => null
    );
    throw error;
  }
}

async function activateRuntime(row: AgentSandbox) {
  if (row.providerSandboxId.startsWith("pending:")) {
    const stale = Date.now() - row.updatedAt.getTime() > 5 * 60 * 1000;
    if (row.state !== "error" && !stale) {
      throw new Error(
        "Computer workspace is still being provisioned. Retry shortly."
      );
    }
    const [claimed] = await db
      .update(agentSandbox)
      .set({ state: "provisioning", updatedAt: new Date() })
      .where(
        and(
          eq(agentSandbox.id, row.id),
          eq(agentSandbox.updatedAt, row.updatedAt)
        )
      )
      .returning();
    if (!claimed) {
      throw new Error(
        "Computer workspace is being provisioned. Retry shortly."
      );
    }
    return provisionWorkspace(claimed);
  }

  let sandbox: Awaited<ReturnType<typeof getRuntime>>;
  let previousState: string | undefined;
  try {
    sandbox = await getRuntime(row.providerSandboxId);
    previousState = sandbox.state;
  } catch (error) {
    const { volumeId } = row;
    if (!isMissingRuntime(error) || !volumeId) {
      if (isMissingRuntime(error) && !volumeId) {
        throw new Error(
          "This Computer runtime no longer exists and its files were not stored in a separate persistent volume. The workspace was not recreated to avoid silently losing data.",
          { cause: error }
        );
      }
      throw error;
    }
    sandbox = await createRuntime({
      name: row.name ?? "Kolu Computer",
      userId: row.userId,
      volumeId,
      workspaceId: row.id,
    });
    await updateWorkspace(row.userId, row.id, {
      archivedAt: null,
      lastActivityAt: new Date(),
      providerSandboxId: sandbox.id,
      state: "running",
    });
    await restartManagedProcesses(sandbox, row);
    return sandbox;
  }

  if (sandbox.state === "error") {
    const { volumeId } = row;
    if (!volumeId) {
      throw new Error(
        "This Computer runtime is in an error state and has no separate persistent volume. It cannot be safely replaced without risking workspace data."
      );
    }
    if (sandbox.state === "error") {
      await sandbox.delete({ timeoutSeconds: 600 });
    }
    sandbox = await createRuntime({
      name: row.name ?? "Kolu Computer",
      userId: row.userId,
      volumeId,
      workspaceId: row.id,
    });
    await updateWorkspace(row.userId, row.id, {
      archivedAt: null,
      lastActivityAt: new Date(),
      providerSandboxId: sandbox.id,
      state: "running",
    });
    await restartManagedProcesses(sandbox, row);
    return sandbox;
  }
  if (sandbox.state !== "started") {
    await withDaytonaCapacityRetry(() => sandbox.start());
  }
  if (previousState === "stopped" || previousState === "error") {
    await restartManagedProcesses(sandbox, row);
  }
  await sandbox.resetIdleTimer();
  await updateWorkspace(row.userId, row.id, {
    archivedAt: null,
    lastActivityAt: new Date(),
    state: "running",
  });
  return sandbox;
}

export async function createOwnedSandbox({
  userId,
  name,
  workspaceKey = "default",
}: {
  userId: string;
  name?: string;
  workspaceKey?: string;
}): Promise<AgentSandbox & { state: string }> {
  const safeKey = normalizeWorkspaceKey(workspaceKey);

  const [existing] = await db
    .select()
    .from(agentSandbox)
    .where(
      and(
        eq(agentSandbox.userId, userId),
        eq(agentSandbox.workspaceKey, safeKey),
        isNull(agentSandbox.deletedAt)
      )
    )
    .limit(1);

  if (existing) {
    await activateRuntime(existing);
    const [fresh] = await db
      .select()
      .from(agentSandbox)
      .where(eq(agentSandbox.id, existing.id))
      .limit(1);
    if (!fresh) {
      throw new Error("Computer workspace could not be reloaded.");
    }
    return fresh;
  }

  const workspaceId = generateUUID();
  const [created] = await db
    .insert(agentSandbox)
    .values({
      id: workspaceId,
      name: name ?? "My Computer",
      provider: "managed",
      providerSandboxId: `pending:${workspaceId}`,
      state: "provisioning",
      userId,
      workspaceKey: safeKey,
    })
    .onConflictDoNothing({
      target: [agentSandbox.userId, agentSandbox.workspaceKey],
    })
    .returning();

  if (!created) {
    const [raced] = await db
      .select()
      .from(agentSandbox)
      .where(
        and(
          eq(agentSandbox.userId, userId),
          eq(agentSandbox.workspaceKey, safeKey),
          isNull(agentSandbox.deletedAt)
        )
      )
      .limit(1);
    if (!raced) {
      throw new Error("Computer workspace creation conflicted. Retry.");
    }
    await activateRuntime(raced);
    const [fresh] = await db
      .select()
      .from(agentSandbox)
      .where(eq(agentSandbox.id, raced.id))
      .limit(1);
    if (!fresh) {
      throw new Error("Computer workspace could not be reloaded.");
    }
    return fresh;
  }

  let sandbox: Awaited<ReturnType<typeof createRuntime>> | undefined;
  try {
    const volume = await getWorkspaceVolume();
    if (volume) {
      await updateWorkspace(userId, workspaceId, {
        state: "provisioning",
        volumeId: volume.id,
      });
    }
    sandbox = await createRuntime({
      name: name ?? "Kolu Computer",
      userId,
      volumeId: volume?.id,
      workspaceId,
    });
    const row = await updateWorkspace(userId, workspaceId, {
      lastActivityAt: new Date(),
      providerSandboxId: sandbox.id,
      state: "running",
    });
    return row;
  } catch (error) {
    if (sandbox) {
      await sandbox.delete({ timeoutSeconds: 600 }).catch(() => null);
    }
    await updateWorkspace(userId, workspaceId, { state: "error" }).catch(
      () => null
    );
    throw error;
  }
}

export function listOwnedSandboxes(userId: string) {
  return db
    .select()
    .from(agentSandbox)
    .where(and(eq(agentSandbox.userId, userId), isNull(agentSandbox.deletedAt)))
    .orderBy(desc(agentSandbox.updatedAt))
    .limit(50);
}

export async function getOwnedSandbox(
  userId: string,
  rowId: string
): Promise<{
  row: AgentSandbox;
  sandbox: Awaited<ReturnType<typeof getRuntime>>;
}> {
  const [row] = await db
    .select()
    .from(agentSandbox)
    .where(
      and(
        eq(agentSandbox.id, rowId),
        eq(agentSandbox.userId, userId),
        isNull(agentSandbox.deletedAt)
      )
    )
    .limit(1);
  if (!row) {
    throw new Error("Computer workspace not found");
  }
  const sandbox = await activateRuntime(row);
  return { row, sandbox };
}

export async function markSandboxDeleted(userId: string, rowId: string) {
  await db
    .delete(agentSandbox)
    .where(and(eq(agentSandbox.id, rowId), eq(agentSandbox.userId, userId)));
}

export async function deleteOwnedSandbox(userId: string, rowId: string) {
  const { row, sandbox } = await getOwnedSandbox(userId, rowId);
  if (row.volumeId) {
    // The volume is shared, so remove only this workspace's isolated subpath.
    await sandbox.process.run(
      "find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +",
      { timeoutSeconds: 120 }
    );
  }
  await sandbox.delete({ timeoutSeconds: 600 });
  await markSandboxDeleted(userId, row.id);
}

export async function pauseOwnedComputer(userId: string, rowId: string) {
  const { sandbox } = await getOwnedSandbox(userId, rowId);
  await sandbox.stop();
  return updateWorkspace(userId, rowId, {
    lastActivityAt: new Date(),
    state: "stopped",
  });
}

export async function resumeOwnedComputer(userId: string, rowId: string) {
  const { sandbox } = await getOwnedSandbox(userId, rowId);
  await sandbox.resetIdleTimer();
  return updateWorkspace(userId, rowId, {
    lastActivityAt: new Date(),
    state: "running",
  });
}

export async function createOwnedSnapshot(
  userId: string,
  rowId: string,
  notes?: string
) {
  const { row, sandbox } = await getOwnedSandbox(userId, rowId);
  const snapshotId = generateUUID();
  const snapshotName = `Restore point ${new Date().toISOString()}`;
  const archivePath = `${WORKSPACE_MOUNT}/.kolu/snapshots/${snapshotId}.tar.gz`;
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
  await sandbox.process.run(
    `mkdir -p -- ${quote(`${WORKSPACE_MOUNT}/.kolu/snapshots`)} && tar --exclude='./.kolu' -czf ${quote(archivePath)} -C ${quote(WORKSPACE_MOUNT)} .`,
    { timeoutSeconds: 300 }
  );
  const [snapshot] = await db
    .insert(computerSnapshot)
    .values({
      id: snapshotId,
      name: snapshotName,
      notes: notes ?? null,
      snapshotRef: archivePath,
      userId,
      workspaceId: row.id,
    })
    .returning();
  await updateWorkspace(userId, row.id, {
    lastActivityAt: new Date(),
    lastSnapshotId: snapshot.id,
  });
  return snapshot;
}

export function listOwnedSnapshots(userId: string, rowId: string) {
  return db
    .select()
    .from(computerSnapshot)
    .where(
      and(
        eq(computerSnapshot.userId, userId),
        eq(computerSnapshot.workspaceId, rowId)
      )
    )
    .orderBy(desc(computerSnapshot.createdAt))
    .limit(50);
}

export async function restoreOwnedSnapshot(
  userId: string,
  rowId: string,
  snapshotRowId: string
) {
  const { row, sandbox: oldSandbox } = await getOwnedSandbox(userId, rowId);
  const [snapshot] = await db
    .select()
    .from(computerSnapshot)
    .where(
      and(
        eq(computerSnapshot.id, snapshotRowId),
        eq(computerSnapshot.userId, userId),
        eq(computerSnapshot.workspaceId, rowId)
      )
    )
    .limit(1);
  if (!snapshot) {
    throw new Error("Snapshot not found for this Computer workspace");
  }
  const { volumeId } = row;
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
  if (!volumeId) {
    // Without the optional volume feature, restore in place on Daytona's
    // persistent sandbox filesystem rather than attempting a data-losing swap.
    await oldSandbox.process.run(
      `tar -tzf ${quote(snapshot.snapshotRef)} >/dev/null && find /workspace -mindepth 1 -maxdepth 1 ! -name .kolu -exec rm -rf -- {} + && tar -xzf ${quote(snapshot.snapshotRef)} -C /workspace`,
      { timeoutSeconds: 300 }
    );
    await db.transaction(async (tx) => {
      await tx
        .update(agentSandbox)
        .set({
          lastActivityAt: new Date(),
          lastSnapshotId: snapshot.id,
          state: "running",
          updatedAt: new Date(),
        })
        .where(
          and(eq(agentSandbox.id, row.id), eq(agentSandbox.userId, userId))
        );
      await tx
        .update(computerProcess)
        .set({
          pid: null,
          status: "stopped",
          stoppedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(computerProcess.workspaceId, row.id),
            eq(computerProcess.userId, userId)
          )
        );
    });
    return { computerId: row.id, restored: true, snapshot: snapshot.name };
  }

  // Stop the old runtime before attaching the same workspace volume elsewhere.
  await oldSandbox.stop();
  let replacement: Awaited<ReturnType<typeof createRuntime>> | undefined;
  try {
    const restoredRuntime = await createRuntime({
      name: row.name ?? "Kolu Computer",
      userId,
      volumeId,
      workspaceId: row.id,
    });
    replacement = restoredRuntime;
    await restoredRuntime.process.run(
      `tar -tzf ${quote(snapshot.snapshotRef)} >/dev/null && find /workspace -mindepth 1 -maxdepth 1 ! -name .kolu -exec rm -rf -- {} + && tar -xzf ${quote(snapshot.snapshotRef)} -C /workspace`,
      { timeoutSeconds: 300 }
    );
    await db.transaction(async (tx) => {
      await tx
        .update(agentSandbox)
        .set({
          archivedAt: null,
          lastActivityAt: new Date(),
          lastSnapshotId: snapshot.id,
          providerSandboxId: restoredRuntime.id,
          state: "running",
          updatedAt: new Date(),
        })
        .where(
          and(eq(agentSandbox.id, row.id), eq(agentSandbox.userId, userId))
        );
      await tx
        .update(computerProcess)
        .set({
          pid: null,
          status: "stopped",
          stoppedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(computerProcess.workspaceId, row.id),
            eq(computerProcess.userId, userId)
          )
        );
    });
  } catch (error) {
    if (replacement) {
      await replacement.delete({ timeoutSeconds: 600 }).catch(() => null);
    }
    await oldSandbox.start().catch(() => null);
    throw error;
  }

  await oldSandbox.delete({ timeoutSeconds: 600 }).catch(() => null);
  return { computerId: row.id, restored: true, snapshot: snapshot.name };
}

export async function startOwnedProcess({
  userId,
  workspaceId,
  command,
  cwd,
  port,
}: {
  userId: string;
  workspaceId: string;
  command: string;
  cwd?: string;
  port?: number;
}) {
  const { sandbox } = await getOwnedSandbox(userId, workspaceId);
  const workingDirectory = resolve(WORKSPACE_MOUNT, cwd ?? ".");
  const relativeDirectory = relative(WORKSPACE_MOUNT, workingDirectory);
  if (
    relativeDirectory === ".." ||
    relativeDirectory.startsWith(`..${sep}`) ||
    relativeDirectory.startsWith("/")
  ) {
    throw new Error(
      "Managed processes must run inside the persistent /workspace directory."
    );
  }
  const id = generateUUID();
  const base = `${WORKSPACE_MOUNT}/.kolu/processes/${id}`;
  const scriptPath = `${base}.sh`;
  const logPath = `${base}.log`;
  const pidPath = `${base}.pid`;
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
  const script = [
    "#!/usr/bin/env bash",
    "set -e",
    `cd -- ${quote(workingDirectory)}`,
    command,
    "",
  ].join("\n");

  await sandbox.process.run(
    `mkdir -p ${quote(`${WORKSPACE_MOUNT}/.kolu/processes`)}`
  );
  await sandbox.fs.writeText(scriptPath, script);
  const result = await sandbox.process.run(
    `nohup bash ${quote(scriptPath)} > ${quote(logPath)} 2>&1 < /dev/null & echo $! > ${quote(pidPath)}; cat ${quote(pidPath)}`,
    { cwd: WORKSPACE_MOUNT, timeoutSeconds: 10 }
  );
  const pid = Number(result.output.trim().split("\n").at(-1));
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error("The process could not be started.");
  }
  const [process] = await db
    .insert(computerProcess)
    .values({
      command,
      cwd: workingDirectory,
      id,
      logPath,
      pid,
      port: port ?? null,
      processKey: id,
      scriptPath,
      startedAt: new Date(),
      status: "running",
      userId,
      workspaceId,
    })
    .returning();
  return { id: process.id, pid, port: process.port, status: process.status };
}

export function listOwnedProcesses(userId: string, workspaceId: string) {
  return db
    .select()
    .from(computerProcess)
    .where(
      and(
        eq(computerProcess.userId, userId),
        eq(computerProcess.workspaceId, workspaceId)
      )
    )
    .orderBy(desc(computerProcess.createdAt))
    .limit(50);
}

export async function inspectOwnedProcess(
  userId: string,
  workspaceId: string,
  processId: string
) {
  const { sandbox } = await getOwnedSandbox(userId, workspaceId);
  const [process] = await db
    .select()
    .from(computerProcess)
    .where(
      and(
        eq(computerProcess.id, processId),
        eq(computerProcess.userId, userId),
        eq(computerProcess.workspaceId, workspaceId)
      )
    )
    .limit(1);
  if (!process) {
    throw new Error("Process not found");
  }
  const statusResult = process.pid
    ? await sandbox.process.run(
        `kill -0 ${process.pid} 2>/dev/null && echo running || echo stopped`
      )
    : { output: "unknown" };
  const status = statusResult.output.trim().endsWith("running")
    ? "running"
    : "stopped";
  const [updated] = await db
    .update(computerProcess)
    .set({
      lastCheckedAt: new Date(),
      status,
      stoppedAt:
        status === "stopped" ? (process.stoppedAt ?? new Date()) : null,
      updatedAt: new Date(),
    })
    .where(eq(computerProcess.id, processId))
    .returning();
  return { ...updated, status };
}

export async function stopOwnedProcess(
  userId: string,
  workspaceId: string,
  processId: string
) {
  const { sandbox } = await getOwnedSandbox(userId, workspaceId);
  const [process] = await db
    .select()
    .from(computerProcess)
    .where(
      and(
        eq(computerProcess.id, processId),
        eq(computerProcess.userId, userId),
        eq(computerProcess.workspaceId, workspaceId)
      )
    )
    .limit(1);
  if (!process) {
    throw new Error("Process not found");
  }
  if (process.pid) {
    await sandbox.process.run(`kill ${process.pid} 2>/dev/null || true`);
  }
  await db
    .update(computerProcess)
    .set({ status: "stopped", stoppedAt: new Date(), updatedAt: new Date() })
    .where(eq(computerProcess.id, processId));
  return { processId, stopped: true };
}

export async function restartOwnedProcess(
  userId: string,
  workspaceId: string,
  processId: string
) {
  const { sandbox } = await getOwnedSandbox(userId, workspaceId);
  const [process] = await db
    .select()
    .from(computerProcess)
    .where(
      and(
        eq(computerProcess.id, processId),
        eq(computerProcess.userId, userId),
        eq(computerProcess.workspaceId, workspaceId)
      )
    )
    .limit(1);
  if (!process) {
    throw new Error("Process not found");
  }
  if (!process.scriptPath.startsWith(`${WORKSPACE_MOUNT}/.kolu/processes/`)) {
    throw new Error("Invalid managed process path");
  }
  if (process.pid) {
    await sandbox.process.run(`kill ${process.pid} 2>/dev/null || true`);
  }
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
  const result = await sandbox.process.run(
    `nohup bash ${quote(process.scriptPath)} >> ${quote(process.logPath)} 2>&1 < /dev/null & echo $!`,
    { cwd: WORKSPACE_MOUNT, timeoutSeconds: 10 }
  );
  const pid = Number(result.output.trim().split("\n").at(-1));
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error("The process could not be restarted.");
  }
  await db
    .update(computerProcess)
    .set({
      pid,
      startedAt: new Date(),
      status: "running",
      stoppedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(computerProcess.id, processId));
  return { pid, processId, restarted: true };
}

export async function readOwnedProcessLogs(
  userId: string,
  workspaceId: string,
  processId: string
) {
  const { sandbox } = await getOwnedSandbox(userId, workspaceId);
  const [process] = await db
    .select()
    .from(computerProcess)
    .where(
      and(
        eq(computerProcess.id, processId),
        eq(computerProcess.userId, userId),
        eq(computerProcess.workspaceId, workspaceId)
      )
    )
    .limit(1);
  if (!process) {
    throw new Error("Process not found");
  }
  const result = await sandbox.process.run(
    `tail -c 8000 -- '${process.logPath}' 2>/dev/null || true`
  );
  return { logs: result.output, processId };
}

export async function getOwnedRuntimeStatus(
  userId: string,
  workspaceId: string
) {
  const [row] = await db
    .select()
    .from(agentSandbox)
    .where(
      and(
        eq(agentSandbox.id, workspaceId),
        eq(agentSandbox.userId, userId),
        isNull(agentSandbox.deletedAt)
      )
    )
    .limit(1);
  if (!row) {
    throw new Error("Computer workspace not found");
  }

  let runtimeState: string = row.state;
  if (!row.providerSandboxId.startsWith("pending:")) {
    try {
      const sandbox = await getRuntime(row.providerSandboxId);
      await sandbox.refreshData();
      runtimeState = String(sandbox.state ?? row.state);
      const state =
        runtimeState === "started"
          ? "running"
          : runtimeState === "paused"
            ? "paused"
            : runtimeState === "stopped"
              ? "stopped"
              : runtimeState === "error"
                ? "error"
                : row.state;
      await updateWorkspace(userId, workspaceId, {
        archivedAt:
          state === "archived" ? (row.archivedAt ?? new Date()) : null,
        lastActivityAt: sandbox.lifecyclePolicy?.lastActivityAt
          ? new Date(sandbox.lifecyclePolicy.lastActivityAt)
          : row.lastActivityAt,
        state,
      });
    } catch (error) {
      if (!isMissingRuntime(error)) {
        throw error;
      }
      runtimeState = "missing";
    }
  }

  return {
    archivedAt: row.archivedAt?.toISOString() ?? null,
    computerId: row.id,
    lastActivityAt: row.lastActivityAt?.toISOString() ?? null,
    lastSnapshotId: row.lastSnapshotId,
    runtimeState,
    storage: row.volumeId
      ? "persistent-volume"
      : row.provider === "managed"
        ? "persistent-runtime"
        : "legacy-ephemeral",
    workspaceKey: row.workspaceKey,
  };
}
