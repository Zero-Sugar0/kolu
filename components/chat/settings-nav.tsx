import Link from "next/link";

export type SettingsSection =
  | "account"
  | "audit"
  | "business"
  | "channels"
  | "proactive"
  | "team";

// The section tabs shared by every settings page, so each one reads as part of the same section.
export function SettingsNav({ activeTab }: { activeTab: SettingsSection }) {
  return (
    <nav
      aria-label="Settings sections"
      className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl sm:w-fit border border-border/70 bg-muted/40 p-1"
    >
      <SettingsLink active={activeTab === "account"} href="/settings">
        Account
      </SettingsLink>
      <SettingsLink active={activeTab === "team"} href="/settings/team">
        Team
      </SettingsLink>
      <SettingsLink
        active={activeTab === "channels"}
        href="/settings?tab=channels"
      >
        Channels
      </SettingsLink>
      <SettingsLink
        active={activeTab === "business"}
        href="/settings?tab=business"
      >
        Business
      </SettingsLink>
      <SettingsLink active={activeTab === "audit"} href="/settings?tab=audit">
        Audit
      </SettingsLink>
      <SettingsLink
        active={activeTab === "proactive"}
        href="/settings?tab=proactive"
      >
        Proactive
      </SettingsLink>
    </nav>
  );
}

function SettingsLink({
  active,
  children,
  href,
}: {
  active: boolean;
  children: React.ReactNode;
  href: string;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:px-4 ${
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      }`}
      href={href}
    >
      {children}
    </Link>
  );
}
