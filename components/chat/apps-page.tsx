"use client";

import {
  BlocksIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  LoaderCircleIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import useSWR from "swr";
import { toast } from "@/components/chat/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AppCatalogItem, AppsCatalogPage } from "@/lib/apps";
import { cn } from "@/lib/utils";

const APP_SKELETON_KEYS = [
  "apps-loading-1",
  "apps-loading-2",
  "apps-loading-3",
  "apps-loading-4",
  "apps-loading-5",
  "apps-loading-6",
  "apps-loading-7",
  "apps-loading-8",
  "apps-loading-9",
];

async function loadApps(url: string): Promise<AppsCatalogPage> {
  const response = await fetch(url, { cache: "no-store" });
  const payload = (await response.json()) as AppsCatalogPage & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.error ?? "Apps are temporarily unavailable.");
  }
  return payload;
}

function titleCase(value: string) {
  return value
    .replaceAll(/[-_]+/g, " ")
    .replaceAll(/\b\w/g, (letter) => letter.toUpperCase());
}

function AppLogo({ app }: { app: AppCatalogItem }) {
  const initial = app.name.trim().slice(0, 1).toUpperCase() || "A";

  return (
    <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/60 text-sm font-semibold text-foreground shadow-[var(--shadow-card)]">
      {app.logoUrl ? (
        <Image
          alt={`${app.name} logo`}
          className="size-full object-contain p-2"
          height={44}
          src={app.logoUrl}
          unoptimized
          width={44}
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </div>
  );
}

function AppCard({ app }: { app: AppCatalogItem }) {
  const [connecting, setConnecting] = useState(false);

  const connectApp = useCallback(async () => {
    setConnecting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps`,
        {
          body: JSON.stringify({ slug: app.slug }),
          headers: { "content-type": "application/json" },
          method: "POST",
        }
      );
      const result = (await response.json()) as {
        error?: string;
        redirectUrl?: string;
      };
      if (!response.ok || !result.redirectUrl) {
        throw new Error(result.error ?? "Could not start the connection.");
      }
      window.location.assign(result.redirectUrl);
    } catch (error) {
      toast({
        description:
          error instanceof Error
            ? error.message
            : "Could not start the connection.",
        type: "error",
      });
      setConnecting(false);
    }
  }, [app.slug]);

  const connected = app.connectedAccountCount > 0;
  const noAccountRequired = app.requiresConnection === false;
  const connectionUnavailable =
    app.requiresConnection === null ||
    (app.requiresConnection && !app.canConnect);

  return (
    <article className="group flex min-h-[198px] flex-col rounded-2xl border border-border/70 bg-card/80 p-4 shadow-[var(--shadow-card)] transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-border hover:bg-card sm:p-5">
      <div className="flex items-start gap-3">
        <AppLogo app={app} />
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="truncate text-[15px] font-semibold tracking-[-0.02em]">
            {app.name}
          </h2>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {titleCase(app.category)}
          </p>
        </div>
        {connected ? (
          <Badge className="shrink-0 gap-1" variant="secondary">
            <CheckIcon aria-hidden="true" data-icon="inline-start" />
            Connected
          </Badge>
        ) : noAccountRequired ? (
          <Badge className="shrink-0" variant="outline">
            No account needed
          </Badge>
        ) : null}
      </div>

      <p className="mt-4 line-clamp-2 min-h-10 text-[13px] leading-5 text-muted-foreground">
        {app.description}
      </p>

      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        {connected ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheckIcon aria-hidden="true" className="size-3.5 shrink-0" />
            {app.connectedAccountCount} account
            {app.connectedAccountCount === 1 ? "" : "s"} linked
          </span>
        ) : noAccountRequired ? (
          <span className="text-xs text-muted-foreground">
            Ready for your assistant
          </span>
        ) : connectionUnavailable ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <CircleAlertIcon aria-hidden="true" className="size-3.5 shrink-0" />
            {app.requiresConnection === null
              ? "Connection details unavailable"
              : "Managed setup unavailable"}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Secure sign-in</span>
        )}

        {noAccountRequired ? (
          <span className="text-xs font-medium text-primary">Available</span>
        ) : (
          <Button
            className="shrink-0"
            disabled={connecting || connectionUnavailable}
            onClick={connectApp}
            size="sm"
            variant={connected ? "outline" : "default"}
          >
            {connecting ? (
              <LoaderCircleIcon
                className="animate-spin"
                data-icon="inline-start"
              />
            ) : null}
            {connecting ? "Opening…" : connected ? "Add account" : "Connect"}
          </Button>
        )}
      </div>
    </article>
  );
}

export function AppsPage() {
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    if (!connected) {
      return;
    }
    toast({
      description: `${titleCase(connected)} is ready to use.`,
      type: "success",
    });
    window.history.replaceState({}, "", pathname);
  }, [pathname]);

  const requestUrl = useMemo(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    if (category) {
      params.set("category", category);
    }
    return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps?${params.toString()}`;
  }, [category, page, search]);

  const { data, error, isLoading, mutate } = useSWR(requestUrl, loadApps, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  const updateSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handleSearchChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => updateSearch(event.target.value),
    [updateSearch]
  );

  const updateCategory = useCallback((value: string) => {
    setCategory((current) => (current === value ? "" : value));
    setPage(1);
  }, []);

  const toggleCategory = useCallback(
    (value: string) => () => updateCategory(value),
    [updateCategory]
  );

  const clearCategory = useCallback(() => {
    setCategory("");
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setSearch("");
    setCategory("");
    setPage(1);
  }, []);

  const goPrevious = useCallback(() => {
    setPage((current) => Math.max(1, current - 1));
  }, []);

  const goNext = useCallback(() => {
    setPage((current) => current + 1);
  }, []);

  const retry = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await mutate();
    } finally {
      setIsRefreshing(false);
    }
  }, [mutate]);

  return (
    <main className="h-dvh min-w-0 overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <header className="flex flex-col gap-5 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <BlocksIcon aria-hidden="true" className="size-4" />
              <span>WORKSPACE</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
              Apps
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Connect the tools your assistant can work with. Your accounts stay
              private to you.
            </p>
          </div>
          {data ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              {data.total.toLocaleString()} {data.total === 1 ? "app" : "apps"}
              {data.items.some((app) => app.connectedAccountCount > 0) ? (
                <span className="ml-1 rounded-full border border-border/70 px-2 py-1">
                  Connected apps
                </span>
              ) : null}
            </div>
          ) : null}
        </header>

        <section aria-label="Browse apps" className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-md">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="Search apps"
                autoComplete="off"
                className="h-10 rounded-xl border-border/70 bg-card pl-9"
                onChange={handleSearchChange}
                placeholder="Search apps by name"
                type="search"
                value={search}
              />
            </div>
            {category ? (
              <Button
                className="w-fit"
                onClick={clearCategory}
                size="sm"
                variant="ghost"
              >
                Clear {titleCase(category)} filter
              </Button>
            ) : null}
          </div>

          {data?.categories?.length ? (
            <fieldset className="no-scrollbar flex gap-2 overflow-x-auto border-0 p-0 pb-1">
              <legend className="sr-only">Filter apps by category</legend>
              {data.categories.slice(0, 12).map((item) => (
                <button
                  aria-pressed={category === item}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors",
                    category === item
                      ? "border-foreground/20 bg-secondary text-foreground"
                      : "border-border/70 bg-card/50 text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                  key={item}
                  onClick={toggleCategory(item)}
                  type="button"
                >
                  {titleCase(item)}
                </button>
              ))}
            </fieldset>
          ) : null}
        </section>

        {error && !data ? (
          <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card/30 px-5 text-center">
            <CircleAlertIcon
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
            <h2 className="mt-4 text-sm font-semibold">Apps could not load</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {error.message}
            </p>
            <Button
              className="mt-4"
              disabled={isRefreshing}
              onClick={retry}
              size="sm"
              variant="outline"
            >
              Try again
            </Button>
          </section>
        ) : isLoading && !data ? (
          <div
            aria-busy="true"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            role="status"
          >
            <span className="sr-only">Loading apps</span>
            {APP_SKELETON_KEYS.map((key) => (
              <div
                className="h-[198px] animate-pulse rounded-2xl border border-border/60 bg-card/40"
                key={key}
              />
            ))}
          </div>
        ) : data?.items.length ? (
          <>
            <div
              aria-live="polite"
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            >
              {data.items.map((app) => (
                <AppCard app={app} key={app.slug} />
              ))}
            </div>
            <nav
              aria-label="Apps pages"
              className="flex items-center justify-between border-t border-border/70 pt-4"
            >
              <p className="text-xs text-muted-foreground">
                Page {data.page} of {data.totalPages}
                <span className="hidden sm:inline">
                  {" "}
                  · Showing {data.items.length} of {data.total.toLocaleString()}{" "}
                  apps
                </span>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  aria-label="Previous page"
                  disabled={data.page <= 1 || isLoading}
                  onClick={goPrevious}
                  size="icon"
                  variant="outline"
                >
                  <ChevronLeftIcon />
                </Button>
                <Button
                  aria-label="Next page"
                  disabled={data.page >= data.totalPages || isLoading}
                  onClick={goNext}
                  size="icon"
                  variant="outline"
                >
                  <ChevronRightIcon />
                </Button>
              </div>
            </nav>
          </>
        ) : (
          <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card/30 px-5 text-center">
            <SearchIcon
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
            <h2 className="mt-4 text-sm font-semibold">No apps found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different search or clear the category filter.
            </p>
            {category || search ? (
              <Button
                className="mt-4"
                onClick={resetFilters}
                size="sm"
                variant="outline"
              >
                Clear filters
              </Button>
            ) : null}
          </section>
        )}
      </div>
    </main>
  );
}
