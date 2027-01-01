import type { ReactNode } from "react";
import { SidebarToggle } from "@/components/chat/sidebar-toggle";
import { cn } from "@/lib/utils";

export type AppPageWidth = "form" | "workspace";

const WIDTH_CLASS: Record<AppPageWidth, string> = {
  form: "max-w-3xl",
  workspace: "max-w-5xl",
};

export function AppPageShell({
  children,
  className,
  width = "workspace",
}: {
  children: ReactNode;
  className?: string;
  width?: AppPageWidth;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full min-w-0 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6",
        WIDTH_CLASS[width],
        className
      )}
    >
      {children}
    </div>
  );
}

export function AppPageHeader({
  actions,
  description,
  eyebrow,
  title,
}: {
  actions?: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
}) {
  return (
    <header className="flex min-w-0 items-start gap-3">
      <SidebarToggle className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {eyebrow ? (
          <div className="mb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="font-semibold text-2xl tracking-[-0.025em]">{title}</h1>
        {description ? (
          <div className="mt-1 text-muted-foreground text-sm leading-6">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export const APP_CARD_CLASS =
  "rounded-xl border border-border bg-card shadow-[var(--shadow-card)] transition-[background-color,border-color,box-shadow] duration-150";

export const APP_CARD_HOVER_CLASS =
  "hover:border-foreground/15 hover:bg-accent/40";
