"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ActiveChatProvider } from "@/hooks/use-active-chat";
import { ChatShell } from "./shell";

export function ChatRouteContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const normalizedPath = pathname.replace(/\/$/, "") || "/";
  const isStandaloneRoute =
    normalizedPath === "/settings" ||
    normalizedPath === "/workbook" ||
    normalizedPath === "/apps" ||
    normalizedPath === "/meetings" ||
    normalizedPath === "/usage" ||
    normalizedPath === "/billing" ||
    normalizedPath.startsWith("/missions");

  if (isStandaloneRoute) {
    return children;
  }

  return (
    <>
      <ActiveChatProvider>
        <ChatShell />
      </ActiveChatProvider>
      {children}
    </>
  );
}
