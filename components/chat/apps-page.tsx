"use client";

import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  LoaderCircleIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  WrenchIcon,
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
import { EventsPanel } from "@/components/chat/events-panel";
import { RecipesPanel } from "@/components/chat/recipes-panel";
import { toast } from "@/components/chat/toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { AppCatalogItem, AppSort, AppsCatalogPage } from "@/lib/apps";
import {
  cleanAccountLabel,
  isLabelTaken,
  MAX_ACCOUNTS_PER_APP,
} from "@/lib/apps-accounts";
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

type AppsTab = "all" | "connected" | "events" | "recipes";

const APP_TABS: Array<{ label: string; value: AppsTab }> = [
  { label: "All", value: "all" },
  { label: "Connected", value: "connected" },
  { label: "Events", value: "events" },
  { label: "Recipes", value: "recipes" },
];

const SORT_OPTIONS: Array<{ label: string; value: AppSort }> = [
  { label: "Default", value: "default" },
  { label: "Connected first", value: "connected" },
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
    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60 text-sm font-semibold text-foreground">
      {app.logoUrl ? (
        <Image
          alt={`${app.name} logo`}
          className="size-full object-contain p-2"
          height={40}
          src={app.logoUrl}
          unoptimized
          width={40}
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </div>
  );
}

function AppCard({
  app,
  onChanged,
}: {
  app: AppCatalogItem;
  onChanged: () => void;
}) {
  const [connecting, setConnecting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  const { connected } = app;
  const noAccountRequired = app.requiresConnection === false;
  const atLimit = app.accounts.length >= MAX_ACCOUNTS_PER_APP;

  // Removes one connected account, then refreshes the list. The account stays shown if it fails.
  const disconnectAccount = useCallback(
    async (accountId: string, label: string) => {
      setRemoving(accountId);
      setRemoveError(null);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps/connections/${encodeURIComponent(accountId)}`,
          { method: "DELETE" }
        );
        if (!response.ok) {
          throw new Error(`The account "${label}" could not be disconnected.`);
        }
        onChanged();
      } catch (cause) {
        setRemoveError(
          cause instanceof Error
            ? cause.message
            : "The account could not be disconnected."
        );
      } finally {
        setRemoving(null);
      }
    },
    [onChanged]
  );

  // Unlink: one connected account goes straight to the confirmation; several open a list first.
  const { accounts } = app;
  const onUnlinkTrigger = useCallback(() => {
    const [only] = accounts;
    if (accounts.length === 1 && only) {
      setUnlinkTarget({ id: only.id, label: only.label });
    }
  }, [accounts]);

  const onUnlinkOpenChange = useCallback(
    (next: boolean) => {
      setUnlinkOpen(next && accounts.length > 1);
    },
    [accounts.length]
  );

  const onPickAccount = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { accountId, accountLabel } = event.currentTarget.dataset;
      if (accountId) {
        setUnlinkOpen(false);
        setUnlinkTarget({ id: accountId, label: accountLabel ?? "account" });
      }
    },
    []
  );

  const onConfirmUnlink = useCallback(() => {
    const target = unlinkTarget;
    setUnlinkTarget(null);
    if (target) {
      const { id, label } = target;
      disconnectAccount(id, label);
    }
  }, [disconnectAccount, unlinkTarget]);

  const onUnlinkDialogChange = useCallback((open: boolean) => {
    if (!open) {
      setUnlinkTarget(null);
    }
  }, []);

  const connectApp = useCallback(
    async (alias: string | undefined) => {
      setConnecting(true);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps`,
          {
            body: JSON.stringify({ alias, slug: app.slug }),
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
    },
    [app.slug]
  );

  // Checks the name here first, so the owner sees the problem before leaving the
  // page. The server checks again, since it is the authority.
  const submitForm = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      let label: string | undefined;
      try {
        label = cleanAccountLabel(name);
      } catch (error) {
        setNameError(
          error instanceof Error ? error.message : "Choose another name."
        );
        return;
      }
      if (
        label &&
        isLabelTaken(
          app.accounts.map((a) => a.label),
          label
        )
      ) {
        setNameError(
          `You already have an account named "${label}" for this app.`
        );
        return;
      }
      setNameError(null);
      connectApp(label);
    },
    [app.accounts, connectApp, name]
  );

  const toggleForm = useCallback(() => setFormOpen((open) => !open), []);

  const changeName = useCallback((value: string) => {
    setName(value);
    setNameError(null);
  }, []);

  const handleNameInput = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      changeName(event.target.value),
    [changeName]
  );

  const cancelForm = useCallback(() => {
    setFormOpen(false);
    setName("");
    setNameError(null);
  }, []);

  const actionLabel = connecting
    ? "Opening…"
    : atLimit
      ? "Limit reached"
      : connected
        ? "Add account"
        : "Connect";

  return (
    <article className="group flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card/80 px-3 py-3 transition-[background-color,border-color,transform] duration-200 hover:bg-card sm:px-4">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <AppLogo app={app} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="truncate text-sm font-semibold tracking-[-0.02em]">
              {app.name}
            </h2>
            {connected ? (
              <Badge
                className="shrink-0 gap-1 border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0 text-[10px] text-emerald-800 dark:text-emerald-300"
                variant="outline"
              >
                <CheckIcon aria-hidden="true" data-icon="inline-start" />
                Connected
              </Badge>
            ) : noAccountRequired ? (
              <Badge
                className="shrink-0 px-1.5 py-0 text-[10px]"
                variant="outline"
              >
                No sign-in
              </Badge>
            ) : null}
          </div>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="truncate">{titleCase(app.category)}</span>
            {app.toolCount === null ? null : (
              <span
                className="inline-flex shrink-0 items-center gap-1"
                title={`${app.toolCount} available tools`}
              >
                <WrenchIcon aria-hidden="true" className="size-3.5" />
                {app.toolCount.toLocaleString()} tools
              </span>
            )}
            {connected ? (
              <span className="inline-flex items-center gap-1">
                <ShieldCheckIcon aria-hidden="true" className="size-3.5" />
                {app.accounts.length > 1
                  ? `${app.accounts.length} accounts linked`
                  : "Account linked"}
              </span>
            ) : null}
          </div>
          {app.description ? (
            <p className="mt-1 line-clamp-1 text-xs leading-5 text-muted-foreground/80">
              {app.description}
            </p>
          ) : null}
        </div>
        {noAccountRequired ? (
          <span className="hidden shrink-0 text-xs font-medium text-primary sm:block">
            Ready
          </span>
        ) : (
          <Button
            className="shrink-0"
            disabled={connecting || atLimit}
            onClick={toggleForm}
            size="sm"
            variant={connected ? "outline" : "default"}
          >
            {connecting ? (
              <LoaderCircleIcon
                className="animate-spin"
                data-icon="inline-start"
              />
            ) : null}
            {actionLabel}
          </Button>
        )}
      </div>

      {connected && app.accounts.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Popover onOpenChange={onUnlinkOpenChange} open={unlinkOpen}>
            <PopoverTrigger asChild>
              <Button
                className="self-start text-muted-foreground"
                disabled={removing !== null}
                onClick={onUnlinkTrigger}
                size="sm"
                type="button"
                variant="ghost"
              >
                Unlink
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-2">
              <p className="px-2 pt-1 pb-2 text-muted-foreground text-xs">
                Choose the account to unlink
              </p>
              <ul
                aria-label={`${app.name} accounts`}
                className="flex flex-col gap-1"
              >
                {accounts.map((account) => (
                  <li
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5"
                    key={account.id}
                  >
                    <span className="min-w-0 truncate text-sm">
                      {account.label}
                    </span>
                    <Button
                      data-account-id={account.id}
                      data-account-label={account.label}
                      onClick={onPickAccount}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Unlink
                    </Button>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </div>
      ) : null}

      <AlertDialog
        onOpenChange={onUnlinkDialogChange}
        open={unlinkTarget !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Disconnect {unlinkTarget?.label}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {app.name} stops working for this account. Your assistant can no
              longer use it until you connect it again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep connected</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmUnlink} variant="destructive">
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {connected && app.accounts.length > 0 ? (
        <ul
          aria-label={`${app.name} accounts`}
          className="flex flex-wrap gap-1.5"
        >
          {app.accounts.map((account) => (
            <li key={account.id}>
              <Badge className="px-2 py-0.5 text-[11px]" variant="outline">
                {account.label}
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}

      {removeError ? (
        <p className="text-rose-700 text-xs dark:text-rose-400" role="alert">
          {removeError}
        </p>
      ) : null}

      {formOpen && !noAccountRequired ? (
        <form
          className="flex flex-col gap-2 rounded-lg border border-border bg-background/60 p-3 sm:flex-row sm:items-start"
          onSubmit={submitForm}
        >
          <div className="min-w-0 flex-1">
            <Input
              aria-describedby={`${app.slug}-name-help`}
              aria-invalid={nameError ? true : undefined}
              aria-label="Account name"
              autoFocus
              maxLength={200}
              onChange={handleNameInput}
              placeholder={
                connected
                  ? "Name this account, e.g. Work"
                  : "Name this account (optional)"
              }
              value={name}
            />
            <p
              className={cn(
                "mt-1 text-xs",
                nameError ? "text-destructive" : "text-muted-foreground"
              )}
              id={`${app.slug}-name-help`}
            >
              {nameError ??
                "Optional. Leave it blank to use the name Composio gives this account."}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              onClick={cancelForm}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
            <Button disabled={connecting} size="sm" type="submit">
              Continue
            </Button>
          </div>
        </form>
      ) : null}
    </article>
  );
}

export function AppsPage() {
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<AppSort>("default");
  const [tab, setTab] = useState<AppsTab>("all");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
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
    if (sort !== "default") {
      params.set("sort", sort);
    }
    if (tab === "connected") {
      params.set("connected", "1");
    }
    return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps?${params.toString()}`;
  }, [category, page, search, sort, tab]);

  const { data, error, isLoading, mutate } = useSWR(requestUrl, loadApps, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });
  const onAppsChanged = useCallback(() => {
    mutate();
  }, [mutate]);

  const updateSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handleSearchChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => updateSearch(event.target.value),
    [updateSearch]
  );

  const selectTab = useCallback((value: AppsTab) => {
    setTab(value);
    setPage(1);
  }, []);

  const selectCategory = useCallback((value: string) => {
    setCategory((current) => (current === value ? "" : value));
    setPage(1);
  }, []);

  const selectSort = useCallback((value: AppSort) => {
    setSort(value);
    setPage(1);
  }, []);

  const tabHandler = useCallback(
    (value: AppsTab) => () => selectTab(value),
    [selectTab]
  );

  const sortHandler = useCallback(
    (value: AppSort) => () => selectSort(value),
    [selectSort]
  );

  const categoryHandler = useCallback(
    (value: string) => () => selectCategory(value),
    [selectCategory]
  );

  const clearCategory = useCallback(() => {
    setCategory("");
    setPage(1);
  }, []);

  const openFilters = useCallback(() => setFiltersOpen(true), []);

  const closeFilters = useCallback(() => setFiltersOpen(false), []);

  const resetSortAndCategory = useCallback(() => {
    setSort("default");
    setCategory("");
    setPage(1);
  }, []);

  const resetAll = useCallback(() => {
    setSearch("");
    setTab("all");
    resetSortAndCategory();
  }, [resetSortAndCategory]);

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

  const activeFilterCount = (category ? 1 : 0) + (sort === "default" ? 0 : 1);

  if (tab === "events") {
    return <EventsPanel onNavigate={selectTab} />;
  }

  if (tab === "recipes") {
    return <RecipesPanel onNavigate={selectTab} />;
  }

  return (
    <main className="h-dvh min-h-0 min-w-0 overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6">
        <header className="flex min-w-0 items-start gap-3 border-b border-border pb-4 sm:items-end sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <SidebarTrigger
              aria-label="Toggle sidebar"
              className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground"
            />
            <div className="min-w-0">
              <h1 className="font-semibold text-2xl tracking-[-0.025em]">
                Apps
              </h1>
              <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
                Connect the tools your assistant can work with. Your accounts
                stay private to you.
              </p>
            </div>
          </div>
          {data ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              {data.total.toLocaleString()} {data.total === 1 ? "app" : "apps"}
            </div>
          ) : null}
        </header>

        <section aria-label="Browse apps" className="flex flex-col gap-4">
          <div
            aria-label="App views"
            className="inline-flex w-fit items-center gap-1 rounded-xl border border-border bg-card/60 p-1"
            role="tablist"
          >
            {APP_TABS.map((item) => (
              <button
                aria-selected={tab === item.value}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  tab === item.value
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
                key={item.value}
                onClick={tabHandler(item.value)}
                role="tab"
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-md sm:flex-1">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="Search apps"
                autoComplete="off"
                className="h-10 rounded-xl border-border bg-card pl-9"
                onChange={handleSearchChange}
                placeholder="Search apps by name"
                type="search"
                value={search}
              />
            </div>
            <Button
              className="h-10 w-fit shrink-0 gap-2 rounded-xl border-border bg-card px-3"
              onClick={openFilters}
              variant="outline"
            >
              <SlidersHorizontalIcon
                aria-hidden="true"
                data-icon="inline-start"
              />
              Filter and sort
              {activeFilterCount > 0 ? (
                <Badge className="px-1.5 py-0 text-[10px]" variant="secondary">
                  {activeFilterCount}
                </Badge>
              ) : null}
            </Button>
          </div>
        </section>

        <Sheet onOpenChange={setFiltersOpen} open={filtersOpen}>
          <SheetContent
            className="flex w-full flex-col gap-0 p-0 sm:max-w-sm"
            side="right"
          >
            <SheetHeader className="border-b border-border p-5">
              <SheetTitle>Filter and sort</SheetTitle>
              <SheetDescription>
                Choose how apps are ordered and which category to show.
              </SheetDescription>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-6 p-5">
              <section className="flex flex-col gap-2">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Sort
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {SORT_OPTIONS.map((option) => (
                    <button
                      aria-pressed={sort === option.value}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                        sort === option.value
                          ? "border-foreground/20 bg-secondary text-foreground"
                          : "border-border bg-card/50 text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                      key={option.value}
                      onClick={sortHandler(option.value)}
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="flex min-h-0 flex-1 flex-col gap-2">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Category
                </h3>
                <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain pr-1">
                  <button
                    aria-pressed={!category}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
                      category
                        ? "text-muted-foreground hover:bg-accent hover:text-foreground"
                        : "bg-secondary text-foreground"
                    )}
                    onClick={clearCategory}
                    type="button"
                  >
                    All categories
                  </button>
                  {(data?.categories ?? []).map((item) => (
                    <button
                      aria-pressed={category === item}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                        category === item
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                      key={item}
                      onClick={categoryHandler(item)}
                      type="button"
                    >
                      <span className="truncate">{titleCase(item)}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {data?.categoryCounts[item] ?? 0}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
            <SheetFooter className="flex-row justify-between border-t border-border p-5">
              <Button onClick={resetSortAndCategory} variant="ghost">
                Reset
              </Button>
              <Button onClick={closeFilters}>
                {data ? `Show ${data.total.toLocaleString()} apps` : "Done"}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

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
          <div aria-busy="true" className="flex flex-col gap-2" role="status">
            <span className="sr-only">Loading apps</span>
            {APP_SKELETON_KEYS.map((key) => (
              <div
                className="h-[76px] animate-pulse rounded-xl border border-border/60 bg-card/40"
                key={key}
              />
            ))}
          </div>
        ) : data?.items.length ? (
          <>
            <div aria-live="polite" className="flex flex-col gap-2">
              {data.items.map((app) => (
                <AppCard app={app} key={app.slug} onChanged={onAppsChanged} />
              ))}
            </div>
            <nav
              aria-label="Apps pages"
              className="flex items-center justify-between border-t border-border pt-4"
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
            <h2 className="mt-4 text-sm font-semibold">
              {tab === "connected" && !search && !category
                ? "No connected apps yet"
                : "No apps found"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {tab === "connected" && !search && !category
                ? "Connect an app from the All tab and it will appear here."
                : "Try a different search or clear the filters."}
            </p>
            {category || search || tab !== "all" || sort !== "default" ? (
              <Button
                className="mt-4"
                onClick={resetAll}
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
