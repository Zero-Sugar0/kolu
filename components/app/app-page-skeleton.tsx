import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AppPageShell, type AppPageWidth } from "./app-page-shell";

const PAGE_SKELETON_ROWS = [
  "page-skeleton-a",
  "page-skeleton-b",
  "page-skeleton-c",
  "page-skeleton-d",
  "page-skeleton-e",
] as const;

const INLINE_SKELETON_ROWS = [
  "inline-skeleton-a",
  "inline-skeleton-b",
  "inline-skeleton-c",
  "inline-skeleton-d",
  "inline-skeleton-e",
] as const;

export function AppPageSkeleton({
  rows = 4,
  width = "workspace",
}: {
  rows?: number;
  width?: AppPageWidth;
}) {
  return (
    <AppPageShell width={width}>
      <div className="flex items-start gap-3">
        <Skeleton className="size-8 rounded-lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {PAGE_SKELETON_ROWS.slice(0, rows).map((key, index) => (
          <Skeleton
            className={cn("h-20 w-full rounded-xl", index === 0 && "h-24")}
            key={key}
          />
        ))}
      </div>
    </AppPageShell>
  );
}

export function AppShellFallback() {
  return (
    <div className="flex h-dvh bg-background">
      <div className="hidden w-64 shrink-0 border-sidebar-border border-r bg-sidebar p-3 md:block">
        <Skeleton className="mb-4 size-8 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-5/6" />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <AppPageSkeleton />
      </div>
    </div>
  );
}

export function InlineListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-2" role="status">
      <span className="sr-only">Loading</span>
      {INLINE_SKELETON_ROWS.slice(0, rows).map((key) => (
        <Skeleton className="h-16 w-full rounded-xl" key={key} />
      ))}
    </div>
  );
}
