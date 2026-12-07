"use client";

import {
  ActivityIcon,
  BlocksIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  ListChecksIcon,
  NotebookIcon,
  PanelLeftIcon,
  PenSquareIcon,
  TargetIcon,
  TrashIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "next-auth";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import {
  getChatHistoryPaginationKey,
  SidebarHistory,
} from "@/components/chat/sidebar-history";
import { SidebarUserNav } from "@/components/chat/sidebar-user-nav";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { ActivityGlyph as CallsSidebarGlyph } from "@/components/voice/voice-icons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

const WORKBOOK_SECTIONS = [
  { href: "/workbook?tab=tasks", icon: ListChecksIcon, label: "Tasks" },
  { href: "/workbook?tab=plans", icon: TargetIcon, label: "Plans" },
  { href: "/workbook?tab=memory", icon: NotebookIcon, label: "Memory" },
  { href: "/workbook?tab=activity", icon: ActivityIcon, label: "Activity" },
] as const;

function WorkbookLink({
  href,
  icon: Icon,
  label,
  onNavigate,
}: {
  href: string;
  icon: typeof ListChecksIcon;
  label: string;
  onNavigate: () => void;
}) {
  return (
    <Link
      className="flex items-center gap-2 rounded-md px-2 py-1 text-[13px] text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
      href={href}
      onClick={onNavigate}
    >
      <Icon className="size-3.5" />
      {label}
    </Link>
  );
}

export function AppSidebar({ user }: { user: User | undefined }) {
  const router = useRouter();
  const pathname = usePathname();
  const { setOpen, setOpenMobile, toggleSidebar } = useSidebar();
  const { mutate } = useSWRConfig();
  // Guests have a session, but only new chat, history and delete are for them.
  const member = Boolean(user) && user?.type !== "guest";
  const onWorkbookPage = pathname.replace(/\/$/, "").startsWith("/workbook");
  const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
  const [workbookOpen, setWorkbookOpen] = useState(onWorkbookPage);
  const toggleWorkbook = useCallback(
    () => setWorkbookOpen((open) => !open),
    []
  );

  const closeMobile = useCallback(() => {
    setOpen(false);
    setOpenMobile(false);
  }, [setOpen, setOpenMobile]);

  const handleToggleSidebar = useCallback(() => {
    toggleSidebar();
  }, [toggleSidebar]);

  const handleNewChat = useCallback(() => {
    setOpen(false);
    setOpenMobile(false);
    router.push("/chat");
  }, [router, setOpen, setOpenMobile]);

  const handleShowDeleteAllDialog = useCallback(() => {
    setShowDeleteAllDialog(true);
  }, []);

  const handleDeleteAll = useCallback(() => {
    setShowDeleteAllDialog(false);
    router.replace("/chat");
    mutate(unstable_serialize(getChatHistoryPaginationKey), [], {
      revalidate: false,
    });

    fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/history`, {
      method: "DELETE",
    });

    toast.success("All chats deleted");
  }, [mutate, router]);

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader className="pb-0 pt-3">
          <SidebarMenu>
            <SidebarMenuItem className="flex flex-row items-center justify-between">
              <div className="group/logo relative flex items-center justify-center">
                <SidebarMenuButton
                  asChild
                  className="size-8 !px-0 items-center justify-center group-data-[collapsible=icon]:group-hover/logo:opacity-0"
                  tooltip="Kolu"
                >
                  <Link
                    aria-label="Kolu home"
                    className="rounded-full bg-white"
                    href="/chat"
                    onClick={closeMobile}
                  >
                    <Image alt="" height={22} src="/kolu-logo.png" width={22} />
                  </Link>
                </SidebarMenuButton>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <SidebarMenuButton
                      className="pointer-events-none absolute inset-0 size-8 opacity-0 group-data-[collapsible=icon]:pointer-events-auto group-data-[collapsible=icon]:group-hover/logo:opacity-100"
                      onClick={handleToggleSidebar}
                    >
                      <PanelLeftIcon className="size-4" />
                    </SidebarMenuButton>
                  </TooltipTrigger>
                  <TooltipContent className="hidden md:block" side="right">
                    Open sidebar
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="group-data-[collapsible=icon]:hidden">
                <SidebarTrigger className="text-sidebar-foreground/60 transition-colors duration-150 hover:text-sidebar-foreground" />
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent className="[scrollbar-width:thin] [scrollbar-color:var(--sidebar-border)_transparent] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-sidebar-border [&::-webkit-scrollbar-track]:bg-transparent">
          <SidebarGroup className="pt-1">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 rounded-lg border border-sidebar-border text-[13px] text-sidebar-foreground/70 transition-colors duration-150 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                    onClick={handleNewChat}
                    tooltip="New Chat"
                  >
                    <PenSquareIcon className="size-4" />
                    <span className="font-medium">New chat</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {member ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      className="rounded-lg text-sidebar-foreground/70 transition-colors duration-150 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      isActive={pathname.replace(/\/$/, "").endsWith("/apps")}
                      tooltip="Apps"
                    >
                      <Link href="/apps" onClick={closeMobile}>
                        <BlocksIcon />
                        <span>Apps</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
                {member ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      className="rounded-lg text-sidebar-foreground/70 transition-colors duration-150 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      isActive={pathname
                        .replace(/\/$/, "")
                        .startsWith("/missions")}
                      tooltip="Missions"
                    >
                      <Link href="/missions" onClick={closeMobile}>
                        <TargetIcon />
                        <span>Missions</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
                {member ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      className="rounded-lg text-sidebar-foreground/70 transition-colors duration-150 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      isActive={pathname
                        .replace(/\/$/, "")
                        .startsWith("/calls")}
                      tooltip="Calls"
                    >
                      <Link href="/calls" onClick={closeMobile}>
                        <CallsSidebarGlyph />
                        <span>Calls</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
                {member ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      className="rounded-lg text-sidebar-foreground/70 transition-colors duration-150 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      isActive={pathname.replace(/\/$/, "") === "/meetings"}
                      tooltip="Meetings"
                    >
                      <Link href="/meetings" onClick={closeMobile}>
                        <CalendarDaysIcon />
                        <span>Meetings</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
                {member ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      aria-expanded={workbookOpen}
                      className="rounded-lg text-sidebar-foreground/70 transition-colors duration-150 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      isActive={onWorkbookPage}
                      onClick={toggleWorkbook}
                      tooltip="Workbook"
                    >
                      <NotebookIcon />
                      <span>Workbook</span>
                      <ChevronDownIcon
                        className={`ml-auto size-4 transition-transform duration-150 ${workbookOpen ? "rotate-180" : ""}`}
                      />
                    </SidebarMenuButton>
                    {workbookOpen ? (
                      <div className="mt-1 flex flex-col gap-0.5 pl-6">
                        {WORKBOOK_SECTIONS.map((section) => (
                          <WorkbookLink
                            href={section.href}
                            icon={section.icon}
                            key={section.href}
                            label={section.label}
                            onNavigate={closeMobile}
                          />
                        ))}
                      </div>
                    ) : null}
                  </SidebarMenuItem>
                ) : null}
                {user ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      className="rounded-lg text-sidebar-foreground/40 transition-colors duration-150 hover:bg-destructive/10 hover:text-destructive"
                      onClick={handleShowDeleteAllDialog}
                      tooltip="Delete All Chats"
                    >
                      <TrashIcon className="size-4" />
                      <span className="text-[13px]">Delete all</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarHistory user={user} />
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border pt-2 pb-3">
          {user ? <SidebarUserNav user={user} /> : null}
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <AlertDialog
        onOpenChange={setShowDeleteAllDialog}
        open={showDeleteAllDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all chats?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete all
              your chats and remove them from our servers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAll}>
              Delete All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
