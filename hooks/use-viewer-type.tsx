"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { ChatViewer } from "@/lib/billing/access-rules";

// Who is viewing the chat: a guest, a signed-in owner with their plan, or nobody.
export type ViewerType = ChatViewer | null;

const ViewerTypeContext = createContext<ViewerType>(null);

// Set once by the chat layout from the server session, so the client knows which
// models the viewer may start a chat with.
export function ViewerTypeProvider({
  value,
  children,
}: {
  value: ViewerType;
  children: ReactNode;
}) {
  return (
    <ViewerTypeContext.Provider value={value}>
      {children}
    </ViewerTypeContext.Provider>
  );
}

export function useViewerType(): ViewerType {
  return useContext(ViewerTypeContext);
}
