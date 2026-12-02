"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ActiveChatProvider } from "@/hooks/use-active-chat";
import { ChatShell } from "./shell";

export function ChatRouteContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAppsRoute = pathname.replace(/\/$/, "").endsWith("/apps");

  if (isAppsRoute) {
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
