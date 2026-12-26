import "server-only";

import { cookies } from "next/headers";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { requirePlatformOwner } from "@/lib/admin/guard";
import { OwnerSidebar } from "./owner-sidebar";

// The owner shell: its own sidebar, and a top bar whose trigger opens the sidebar
// as a drawer on phones. The owner check runs first, so no one else gets the nav.
export async function OwnerShell({ children }: { children: React.ReactNode }) {
  await requirePlatformOwner();
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <OwnerSidebar />
      <SidebarInset className="min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-border border-b bg-background/95 px-3 backdrop-blur">
          <SidebarTrigger />
          <span className="font-medium text-sm">Owner</span>
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
