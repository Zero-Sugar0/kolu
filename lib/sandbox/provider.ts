import "server-only";

import { Daytona } from "@daytona/sdk";
import type { Sandbox } from "@daytona/sdk/v2";
import { getWorkspaceSubpath } from "@/lib/sandbox/workspace-identity";

let client: Daytona | undefined;
let warnedAboutVolumeFallback = false;

// The Computer provider is Daytona underneath, so either key works. The
// Computer key wins when both are set.
export function getComputerProvider(): Daytona {
  const apiKey =
    process.env.COMPUTER_PROVIDER_API_KEY || process.env.DAYTONA_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Computer runtime provider is not configured. Set COMPUTER_PROVIDER_API_KEY or DAYTONA_API_KEY."
    );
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
  let initial: Awaited<ReturnType<typeof provider.v2.volumes.get>>;
  try {
    initial = await provider.v2.volumes.get(volumeName, { create: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      /feature.*disk_volumes.*not enabled|disk_volumes.*not enabled/i.test(
        message
      )
    ) {
      if (!warnedAboutVolumeFallback) {
        console.warn(
          "[computer] Daytona disk_volumes is not enabled for this organization; using the persistent sandbox filesystem instead. Runtime replacement will not preserve files without a volume."
        );
        warnedAboutVolumeFallback = true;
      }
      return null;
    }
    throw error;
  }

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
  volumeId?: string | null;
}): Promise<ComputerRuntime> {
  const provider = getComputerProvider();
  const subpath = getWorkspaceSubpath(userId, workspaceId);
  const providerName = `kolu-${
    name
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120) || "computer"
  }`;

  const sandbox = await provider.v2.create(undefined, {
    // Attached volumes cannot pause; stop/start preserves the volume. Idle
    // stop releases compute; Kolu explicitly starts stopped runtimes before use.
    lifecyclePolicy: {
      idleExpirySeconds: 60 * 60,
      onIdleTimeout: "stop",
      onTimeout: "stop",
      // Daytona enforces a maximum of 24 hours per organization plan.
      // Kolu can restart the persistent runtime when the lease expires.
      timeoutSeconds: 86_400,
    },
    name: providerName,
    persistent: true,
    ...(volumeId
      ? { volumes: [{ mountPath: "/workspace", subpath, volumeId }] }
      : {}),
  });
  if (sandbox.state !== "started") {
    try {
      await sandbox.wait({ timeoutSeconds: 120, until: "started" });
    } catch (error) {
      await sandbox.delete({ timeoutSeconds: 600 }).catch(() => null);
      throw error;
    }
  }
  if (!volumeId) {
    await sandbox.process.run("mkdir -p /workspace", { timeoutSeconds: 30 });
  }
  return sandbox;
}
