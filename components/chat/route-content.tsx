"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ActiveChatProvider } from "@/hooks/use-active-chat";
import { type ViewerType, ViewerTypeProvider } from "@/hooks/use-viewer-type";
import { ChatShell } from "./shell";

export function ChatRouteContent({
  children,
  viewer,
}: {
  children: ReactNode;
  viewer: ViewerType;
}) {
  const pathname = usePathname();
  const normalizedPath = pathname.replace(/\/$/, "") || "/";
  const isStandaloneRoute =
    normalizedPath === "/settings" ||
    normalizedPath.startsWith("/settings/") ||
    normalizedPath === "/workbook" ||
    normalizedPath === "/apps" ||
    normalizedPath === "/meetings" ||
    normalizedPath === "/usage" ||
    normalizedPath === "/billing" ||
    normalizedPath.startsWith("/missions") ||
    normalizedPath.startsWith("/operations");

  if (isStandaloneRoute) {
    return children;
  }

  return (
    <ViewerTypeProvider value={viewer}>
      <ActiveChatProvider>
        <ChatShell />
      </ActiveChatProvider>
      {children}
    </ViewerTypeProvider>
  );
}
