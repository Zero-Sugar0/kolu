import "server-only";

import { Daytona } from "@daytona/sdk";
import type { Sandbox } from "@daytona/sdk/v2";

let client: Daytona | undefined;

export function getComputerProvider(): Daytona {
  const apiKey = process.env.COMPUTER_PROVIDER_API_KEY ?? process.env.DAYTONA_API_KEY;
  if (!apiKey) {
    throw new Error("Computer runtime provider is not configured.");
  }
  client ??= new Daytona({ apiKey });
  return client;
}

export type ComputerRuntime = Sandbox;

export async function getRuntime(runtimeId: string): Promise<ComputerRuntime> {
  return getComputerProvider().v2.get(runtimeId);
}

export async function getWorkspaceVolume() {
  const provider = getComputerProvider();
  const volumeName = process.env.COMPUTER_VOLUME_NAME ?? "kolu-workspaces";
  let volume = await provider.volume.get(volumeName, true);

  // A new volume can take time to become mountable.
  for (let attempt = 0; volume.state !== "ready" && attempt < 60; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    volume = await provider.volume.get(volumeName);
  }

  if (volume.state !== "ready") {
    throw new Error("Persistent workspace storage is not ready yet. Retry shortly.");
  }
  return volume;
}

export async function createRuntime({
  name,
  userId,
  workspaceId,
  volumeId,
  snapshotId,
}: {
  name: string;
  userId: string;
  workspaceId: string;
  volumeId: string;
  snapshotId?: string;
}): Promise<ComputerRuntime> {
  const provider = getComputerProvider();
  const subpath = `users/${userId}/workspaces/${workspaceId}`;

  return provider.v2.create({
    name,
    ...(snapshotId ? { snapshot: snapshotId } : {}),
    volumes: [{ volumeId, mountPath: "/workspace", subpath }],
    // Runtime inactivity must never delete durable workspace data.
    autoStopInterval: 60,
    autoArchiveInterval: 1440,
    autoDeleteInterval: -1,
  });
}
