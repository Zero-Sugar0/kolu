"use client";

import {
  ActivityIcon,
  BellIcon,
  FilterIcon,
  LayoutDashboardIcon,
  PhoneIcon,
  ServerIcon,
  TableIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

// Owner-only navigation, separate from the chat sidebar. Each entry is its own page.
const sections = [
  { href: "/yed/admin", icon: LayoutDashboardIcon, label: "Overview" },
  { href: "/yed/admin/accounts", icon: UsersIcon, label: "Accounts" },
  { href: "/yed/admin/calls", icon: PhoneIcon, label: "Calls" },
  { href: "/yed/admin/revenue", icon: WalletIcon, label: "Revenue" },
  { href: "/yed/admin/alerts", icon: BellIcon, label: "Alerts" },
  { href: "/yed/admin/funnel", icon: FilterIcon, label: "Funnel" },
  { href: "/yed/admin/cohorts", icon: TableIcon, label: "Cohorts" },
  { href: "/yed/admin/activity", icon: ActivityIcon, label: "Activity" },
  { href: "/yed/admin/operations", icon: ServerIcon, label: "Operations" },
];

export function OwnerSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const closeDrawer = useCallback(() => setOpenMobile(false), [setOpenMobile]);

  return (
    <Sidebar>
      <SidebarHeader className="p-3">
        <p className="px-2 text-muted-foreground text-xs uppercase tracking-widest">
          Owner
        </p>
        <p className="px-2 font-semibold text-sm">Platform</p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {sections.map((section) => {
                const Icon = section.icon;
                const active =
                  section.href === "/yed/admin"
                    ? pathname === "/yed/admin"
                    : pathname.startsWith(section.href);
                return (
                  <SidebarMenuItem key={section.href}>
                    <SidebarMenuButton asChild isActive={active}>
                      <Link href={section.href} onClick={closeDrawer}>
                        <Icon />
                        {section.label}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
