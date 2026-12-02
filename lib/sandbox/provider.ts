import "server-only";

import { Daytona } from "@daytona/sdk";
import type { Sandbox } from "@daytona/sdk/v2";
import { getWorkspaceSubpath } from "@/lib/sandbox/workspace-identity";

let client: Daytona | undefined;

export function getComputerProvider(): Daytona {
  const apiKey = process.env.COMPUTER_PROVIDER_API_KEY;
  if (!apiKey) {
    throw new Error("Computer runtime provider is not configured.");
  }
  client ??= new Daytona({ apiKey });
  return client;
}

export type ComputerRuntime = Sandbox;

export function getRuntime(runtimeId: string): Promise<ComputerRuntime> {
  return getComputerProvider().v2.get(runtimeId);
}

export async function getWorkspaceVolume() {
  const provider = getComputerProvider();
  const volumeName = process.env.COMPUTER_VOLUME_NAME ?? "kolu-workspaces";
  const initial = await provider.v2.volumes.get(volumeName, { create: true });

  const waitUntilReady = async (
    volume: typeof initial,
    remainingAttempts: number
  ): Promise<typeof initial> => {
    if (volume.status === "ready") {
      return volume;
    }
    if (
      volume.status === "error" ||
      volume.status === "deleting" ||
      remainingAttempts === 0
    ) {
      throw new Error(
        "Persistent workspace storage is not ready. Retry shortly."
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const next = await provider.v2.volumes.get(volumeName);
    return waitUntilReady(next, remainingAttempts - 1);
  };

  return waitUntilReady(initial, 60);
}

export async function createRuntime({
  name,
  userId,
  workspaceId,
  volumeId,
}: {
  name: string;
  userId: string;
  workspaceId: string;
  volumeId: string;
}): Promise<ComputerRuntime> {
  const provider = getComputerProvider();
  const subpath = getWorkspaceSubpath(userId, workspaceId);

  const sandbox = await provider.v2.create({
    // Attached volumes cannot pause; stop/start preserves the volume. Idle
    // stop releases compute, and wakeOnRequest lets authenticated tools resume it.
    lifecyclePolicy: {
      idleExpirySeconds: 60 * 60,
      onIdleTimeout: "stop",
      onTimeout: "stop",
      timeoutSeconds: 31_536_000,
      wakeOnRequest: true,
    },
    name,
    persistent: true,
    volumes: [{ mountPath: "/workspace", subpath, volumeId }],
  });
  if (sandbox.state !== "started") {
    try {
      await sandbox.wait({ timeoutSeconds: 120, until: "started" });
    } catch (error) {
      await sandbox.delete({ timeoutSeconds: 600 }).catch(() => null);
      throw error;
    }
  }
  return sandbox;
}
