import "server-only";

// Compatibility exports for any existing server imports. Provider-specific
// implementation now lives behind lib/sandbox/provider.ts.
export {
  createOwnedSandbox,
  deleteOwnedSandbox,
  getOwnedSandbox,
  listOwnedSandboxes,
  markSandboxDeleted,
} from "@/lib/sandbox/workspaces";
