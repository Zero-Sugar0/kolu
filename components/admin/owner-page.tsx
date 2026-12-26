import Link from "next/link";
import { LiveRefresh } from "./live-refresh";

// Shared frame for every owner page: title, live status, and a content column
// that stays inside the screen on phones.
export function PageFrame({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl space-y-5 px-4 py-5 sm:px-6">
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-3 border-border border-b pb-4">
        <div className="min-w-0">
          <h1 className="font-semibold text-xl tracking-tight sm:text-2xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-1 text-muted-foreground text-sm">{description}</p>
          ) : null}
        </div>
        <LiveRefresh />
      </header>
      {children}
    </main>
  );
}

export function PageSkeleton() {
  return (
    <div
      aria-busy="true"
      className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6"
    >
      <div className="h-12 w-56 animate-pulse rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            className="h-24 animate-pulse rounded-lg bg-muted"
            // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder
            key={i}
          />
        ))}
      </div>
    </div>
  );
}

export function parsePage(value: string | undefined): number {
  const n = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

// Previous and next links. Keeps any other query values, such as a search.
export function Pagination({
  basePath,
  page,
  pageSize,
  total,
  params = {},
}: {
  basePath: string;
  page: number;
  pageSize: number;
  total: number;
  params?: Record<string, string>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) {
    return null;
  }
  const href = (p: number) => {
    const search = new URLSearchParams({ ...params, page: String(p) });
    return `${basePath}?${search.toString()}`;
  };
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 pt-3 text-sm"
    >
      {page > 1 ? (
        <Link
          className="rounded-md border border-border px-3 py-1.5 hover:bg-muted"
          href={href(page - 1)}
        >
          Newer
        </Link>
      ) : (
        <span className="rounded-md border border-border px-3 py-1.5 text-muted-foreground opacity-50">
          Newer
        </span>
      )}
      <span className="text-muted-foreground tabular-nums">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link
          className="rounded-md border border-border px-3 py-1.5 hover:bg-muted"
          href={href(page + 1)}
        >
          Older
        </Link>
      ) : (
        <span className="rounded-md border border-border px-3 py-1.5 text-muted-foreground opacity-50">
          Older
        </span>
      )}
    </nav>
  );
}
