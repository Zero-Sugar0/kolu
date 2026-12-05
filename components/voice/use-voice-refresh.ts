"use client";

import { useSWRConfig } from "swr";

// Reloads every Calls list after a change, so the page never shows stale data.
export function useVoiceRefresh() {
  const { mutate } = useSWRConfig();
  return () =>
    mutate((key) => typeof key === "string" && key.startsWith("/api/voice"));
}
