// biome-ignore-all lint/performance/noJsxPropsBind: These short event handlers capture state owned by the panel and its row actions.
"use client";

import {
  ActivityIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  Clock3Icon,
  LoaderCircleIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RadioIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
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
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type EventType = {
  slug: string;
  name: string;
  description: string;
  type: "webhook" | "poll";
  types?: Array<"webhook" | "poll">;
  toolkit: { slug: string; name: string; logo?: string };
  config: Record<string, unknown>;
  payload: Record<string, unknown>;
  requiresWebhookEndpointSetup?: boolean;
};

type EventTrigger = {
  id: string;
  triggerName: string;
  triggerConfig?: Record<string, unknown>;
  disabledAt?: string | null;
  createdAt?: string;
  type?: string;
  pollingInterval?: number;
  fallbackReason?: string | null;
};

type EventsPayload = {
  connectedToolkitSlugs: string[];
  triggerTypes: EventType[];
  triggers: EventTrigger[];
  error?: string;
};

const EVENTS_API = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps/events`;
async function fetchEvents(url: string): Promise<EventsPayload> {
  const response = await fetch(url, { cache: "no-store" });
  const result = (await response.json()) as EventsPayload;
  if (!response.ok) {
    throw new Error(result.error ?? "Events could not load.");
  }
  return result;
}

function titleCase(value: string) {
  return value
    .replaceAll(/[-_]+/g, " ")
    .replaceAll(/\b\w/g, (letter) => letter.toUpperCase());
}

function initialConfig({ config: { properties } }: EventType) {
  if (
    !properties ||
    typeof properties !== "object" ||
    Array.isArray(properties)
  ) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(properties as Record<string, Record<string, unknown>>).map(
      ([key, schema]) => [
        key,
        schema?.default ??
          (schema?.type === "boolean"
            ? false
            : schema?.type === "array"
              ? []
              : ""),
      ]
    )
  );
}

function EventLogo({ event, size = 40 }: { event?: EventType; size?: number }) {
  const name = titleCase(event?.toolkit.name ?? "Event");
  const logo = event?.toolkit.logo;
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/60 text-sm font-semibold text-foreground"
      style={{ height: size, width: size }}
    >
      {logo ? (
        <Image
          alt={`${name} logo`}
          className="size-full object-contain p-2"
          height={size}
          src={logo}
          unoptimized
          width={size}
        />
      ) : (
        <span aria-hidden="true">
          {name.trim().slice(0, 1).toUpperCase() || "A"}
        </span>
      )}
    </div>
  );
}

function EventRow({
  trigger,
  event,
  onOperation,
  busy,
}: {
  trigger: EventTrigger;
  event?: EventType;
  onOperation: (
    trigger: EventTrigger,
    operation: "enable" | "disable" | "delete"
  ) => void;
  busy: string | null;
}) {
  const disabled = Boolean(trigger.disabledAt);
  const operationPending = busy === trigger.id;
  const handleToggle = useCallback(
    () => onOperation(trigger, disabled ? "enable" : "disable"),
    [disabled, onOperation, trigger]
  );
  const handleDelete = useCallback(
    () => onOperation(trigger, "delete"),
    [onOperation, trigger]
  );
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
      <EventLogo event={event} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-sm font-semibold">
            {event?.name ?? titleCase(trigger.triggerName)}
          </h3>
          {event ? <Badge variant="outline">{event.toolkit.name}</Badge> : null}
          <Badge className="gap-1" variant={disabled ? "outline" : "secondary"}>
            <span
              className={cn(
                "size-1.5 rounded-full",
                disabled ? "bg-muted-foreground" : "bg-primary"
              )}
            />
            {disabled ? "Paused" : "Listening"}
          </Badge>
          {trigger.type ? (
            <span className="text-xs text-muted-foreground">
              {trigger.type === "poll" ? "Polling" : "Webhook"}
            </span>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {trigger.createdAt ? (
            <span>
              Added {new Date(trigger.createdAt).toLocaleDateString()}
            </span>
          ) : null}
          {trigger.pollingInterval ? (
            <span>Checks every {trigger.pollingInterval} min</span>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          disabled={operationPending}
          onClick={handleToggle}
          size="sm"
          variant="outline"
        >
          {operationPending ? (
            <LoaderCircleIcon
              className="animate-spin"
              data-icon="inline-start"
            />
          ) : disabled ? (
            <PlayIcon data-icon="inline-start" />
          ) : (
            <PauseIcon data-icon="inline-start" />
          )}
          {disabled ? "Resume" : "Pause"}
        </Button>
        <Button
          aria-label={`Delete ${titleCase(trigger.triggerName)}`}
          disabled={operationPending}
          onClick={handleDelete}
          size="icon-sm"
          variant="ghost"
        >
          <Trash2Icon aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </article>
  );
}

export function EventsPanel({
  onNavigate,
}: {
  onNavigate: (view: "all" | "connected" | "recipes") => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [expandedToolkit, setExpandedToolkit] = useState("");
  const [configText, setConfigText] = useState("{}");
  const [deliveryType, setDeliveryType] = useState<"auto" | "webhook" | "poll">(
    "auto"
  );
  const [pollingInterval, setPollingInterval] = useState("2");
  const [busy, setBusy] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<EventTrigger | null>(null);
  const { data, error, isLoading, mutate } = useSWR<EventsPayload>(
    EVENTS_API,
    fetchEvents,
    { revalidateOnFocus: false }
  );

  const selectedEvent = data?.triggerTypes.find(
    (item) => item.slug === selectedSlug
  );
  const triggerNames = useMemo(
    () => new Map((data?.triggerTypes ?? []).map((item) => [item.slug, item])),
    [data?.triggerTypes]
  );
  const filteredTypes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (data?.triggerTypes ?? []).filter((item) =>
      `${item.name} ${item.slug} ${item.toolkit.name} ${item.description}`
        .toLowerCase()
        .includes(query)
    );
  }, [data?.triggerTypes, search]);
  const eventGroups = useMemo(() => {
    const groups = new Map<
      string,
      { app: EventType["toolkit"]; events: EventType[] }
    >();
    for (const event of filteredTypes) {
      const existing = groups.get(event.toolkit.slug);
      if (existing) {
        existing.events.push(event);
      } else {
        groups.set(event.toolkit.slug, { app: event.toolkit, events: [event] });
      }
    }
    return [...groups.values()].sort((left, right) =>
      left.app.name.localeCompare(right.app.name)
    );
  }, [filteredTypes]);
  const enabledCount =
    data?.triggers.filter((item) => !item.disabledAt).length ?? 0;
  const pausedCount = (data?.triggers.length ?? 0) - enabledCount;

  const chooseEvent = (event: EventType) => {
    setSelectedSlug(event.slug);
    setConfigText(JSON.stringify(initialConfig(event), null, 2));
    setDeliveryType("auto");
  };

  const performOperation = useCallback(
    async (
      trigger: EventTrigger,
      operation: "enable" | "disable" | "delete"
    ) => {
      setBusy(trigger.id);
      try {
        const response = await fetch(EVENTS_API, {
          body: JSON.stringify({ operation, triggerId: trigger.id }),
          headers: { "content-type": "application/json" },
          method: "PATCH",
        });
        const result = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(result.error ?? "The event operation failed.");
        }
        await mutate();
        setPendingDelete(null);
        toast({
          description:
            operation === "delete"
              ? "Event trigger deleted."
              : operation === "enable"
                ? "Event trigger resumed."
                : "Event trigger paused.",
          type: "success",
        });
      } catch (cause) {
        toast({
          description:
            cause instanceof Error
              ? cause.message
              : "The event operation failed.",
          type: "error",
        });
      } finally {
        setBusy(null);
      }
    },
    [mutate]
  );

  const runOperation = useCallback(
    async (
      trigger: EventTrigger,
      operation: "enable" | "disable" | "delete"
    ) => {
      if (operation === "delete") {
        setPendingDelete(trigger);
        return;
      }
      await performOperation(trigger, operation);
    },
    [performOperation]
  );

  const confirmDelete = useCallback(async () => {
    if (pendingDelete) {
      await performOperation(pendingDelete, "delete");
    }
  }, [pendingDelete, performOperation]);
  const cancelDelete = useCallback(() => setPendingDelete(null), []);
  const handleDeleteDialogChange = useCallback((open: boolean) => {
    if (!open) {
      setPendingDelete(null);
    }
  }, []);

  const createTrigger = async () => {
    if (!selectedEvent) {
      return;
    }
    let config: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(configText);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Configuration must be a JSON object.");
      }
      config = parsed as Record<string, unknown>;
    } catch (cause) {
      toast({
        description:
          cause instanceof Error
            ? cause.message
            : "Enter valid JSON configuration.",
        type: "error",
      });
      return;
    }
    setCreating(true);
    try {
      const response = await fetch(EVENTS_API, {
        body: JSON.stringify({
          config,
          slug: selectedEvent?.slug,
          ...(deliveryType === "auto" ? {} : { type: deliveryType }),
          ...(deliveryType === "poll"
            ? { pollingInterval: Number(pollingInterval) }
            : {}),
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(
          result.error ?? "The event trigger could not be created."
        );
      }
      await mutate();
      setSelectedSlug("");
      toast({
        description: `${selectedEvent?.name} is now listening for events.`,
        type: "success",
      });
    } catch (cause) {
      toast({
        description:
          cause instanceof Error
            ? cause.message
            : "The event trigger could not be created.",
        type: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="h-dvh min-h-0 min-w-0 overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-3 py-3 sm:px-5 sm:py-5 lg:px-8">
        <header className="flex items-start gap-3 border-b border-border/70 pb-5">
          <SidebarTrigger
            aria-label="Toggle sidebar"
            className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <button
                className="inline-flex items-center gap-1 hover:text-foreground"
                onClick={() => onNavigate("all")}
                type="button"
              >
                <ArrowLeftIcon className="size-3.5" /> Apps
              </button>
              <span aria-hidden="true">/</span>
              <span>Events</span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
              Event triggers
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              Browse the complete trigger catalog, activate triggers for your
              connected apps, and manage them from one workspace.
            </p>
          </div>
          <Button
            onClick={() => {
              setSearch("");
              document
                .getElementById("trigger-catalog")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            size="sm"
          >
            <PlusIcon data-icon="inline-start" /> New trigger
          </Button>
        </header>

        <div
          aria-label="Apps views"
          className="inline-flex w-fit items-center gap-1 rounded-xl border border-border/70 bg-card/60 p-1"
          role="tablist"
        >
          <button
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={() => onNavigate("all")}
            role="tab"
            type="button"
          >
            All apps
          </button>
          <button
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={() => onNavigate("connected")}
            role="tab"
            type="button"
          >
            Connected
          </button>
          <button
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={() => onNavigate("recipes")}
            role="tab"
            type="button"
          >
            Recipes
          </button>
          <button
            aria-selected="true"
            className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-foreground"
            role="tab"
            type="button"
          >
            Events
          </button>
        </div>

        <section
          aria-label="Trigger operations"
          className="grid grid-cols-3 gap-2 sm:gap-3"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-secondary">
              <ActivityIcon className="size-4" />
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums">
                {data?.triggers.length ?? "—"}
              </p>
              <p className="text-xs text-muted-foreground">Total triggers</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-secondary">
              <RadioIcon className="size-4" />
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums">
                {enabledCount}
              </p>
              <p className="text-xs text-muted-foreground">Listening now</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-secondary">
              <PauseIcon className="size-4" />
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums">
                {pausedCount}
              </p>
              <p className="text-xs text-muted-foreground">Paused</p>
            </div>
          </div>
        </section>

        {error && !data ? (
          <section className="flex flex-col items-center rounded-2xl border border-dashed border-border p-8 text-center">
            <CircleAlertIcon className="size-5 text-muted-foreground" />
            <h2 className="mt-3 text-sm font-semibold">
              Events could not load
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {error.message}
            </p>
            <Button
              className="mt-4"
              onClick={() => mutate()}
              size="sm"
              variant="outline"
            >
              Try again
            </Button>
          </section>
        ) : null}
        {isLoading && !data ? (
          <div
            aria-busy="true"
            className="h-32 animate-pulse rounded-2xl border border-border bg-card/50"
            role="status"
          >
            <span className="sr-only">Loading event triggers</span>
          </div>
        ) : null}
        {data && !data.triggerTypes.length ? (
          <section className="rounded-2xl border border-dashed border-border p-7 text-center">
            <ShieldCheckIcon className="mx-auto size-5 text-muted-foreground" />
            <h2 className="mt-3 text-sm font-semibold">
              Connect an app to unlock its events
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Trigger types are available for connected accounts. Add an app
              connection first, then choose which provider events to monitor.
            </p>
            <Button
              className="mt-4"
              onClick={() => onNavigate("all")}
              size="sm"
              variant="outline"
            >
              Browse apps
              <ArrowUpRightIcon data-icon="inline-end" />
            </Button>
          </section>
        ) : null}

        {data?.triggers.length ? (
          <section
            aria-labelledby="active-triggers-heading"
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  className="text-base font-semibold"
                  id="active-triggers-heading"
                >
                  Your active triggers
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Each trigger watches one connected account and can be paused
                  independently.
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {data.triggers.length}{" "}
                {data.triggers.length === 1 ? "trigger" : "triggers"}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {data.triggers.map((trigger) => (
                <EventRow
                  busy={busy}
                  event={triggerNames.get(trigger.triggerName)}
                  key={trigger.id}
                  onOperation={runOperation}
                  trigger={{
                    ...trigger,
                    triggerName:
                      triggerNames.get(trigger.triggerName)?.name ??
                      trigger.triggerName,
                  }}
                />
              ))}
            </div>
          </section>
        ) : data?.triggerTypes.length && !error ? (
          <section className="rounded-2xl border border-dashed border-border/80 bg-card/30 px-5 py-7 text-center">
            <RadioIcon
              aria-hidden="true"
              className="mx-auto size-5 text-muted-foreground"
            />
            <h2 className="mt-3 text-sm font-semibold">
              Nothing is listening yet
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose an event below to start your first trigger.
            </p>
          </section>
        ) : null}

        {data?.triggerTypes.length ? (
          <section className="flex flex-col gap-4" id="trigger-catalog">
            <div className="flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">Trigger catalog</h2>
                  <Badge variant="outline">
                    {data.triggerTypes.length} available
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  All available trigger types are listed. Connect an app to
                  activate its triggers.
                </p>
              </div>
              <div className="relative w-full sm:max-w-xs">
                <SearchIcon
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  aria-label="Search trigger types"
                  className="pl-9"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search events or apps"
                  value={search}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {eventGroups.map((group) => {
                const isOpen = expandedToolkit === group.app.slug;
                const isConnected = data.connectedToolkitSlugs.includes(
                  group.app.slug
                );
                const appTriggerCount = group.events.reduce(
                  (count, event) =>
                    count +
                    data.triggers.filter(
                      (trigger) => trigger.triggerName === event.slug
                    ).length,
                  0
                );
                return (
                  <section
                    className="overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors"
                    key={group.app.slug}
                  >
                    <button
                      aria-controls={`events-${group.app.slug}`}
                      aria-expanded={isOpen}
                      className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-accent/50 sm:p-4"
                      onClick={() => {
                        setExpandedToolkit(isOpen ? "" : group.app.slug);
                        setSelectedSlug("");
                      }}
                      type="button"
                    >
                      <EventLogo event={group.events[0]} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold">
                            {titleCase(group.app.name)}
                          </span>
                          <Badge
                            variant={isConnected ? "secondary" : "outline"}
                          >
                            {isConnected ? "Connected" : "Not connected"}
                          </Badge>
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {group.events.length} event types
                          {appTriggerCount
                            ? ` · ${appTriggerCount} active`
                            : ""}
                        </span>
                      </span>
                      <ChevronDownIcon
                        aria-hidden="true"
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                          isOpen && "rotate-180"
                        )}
                      />
                    </button>
                    <div
                      className={cn(
                        "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                        isOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      )}
                      id={`events-${group.app.slug}`}
                      {...(isOpen ? {} : { inert: true })}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="flex flex-col gap-2 border-t border-border/70 p-3 sm:p-4">
                          {isConnected ? null : (
                            <div className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="text-sm font-medium">
                                  Connect {titleCase(group.app.name)} to enable
                                  its events
                                </p>
                                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                  Once connected, choose the events you want to
                                  monitor.
                                </p>
                              </div>
                              <Button
                                onClick={() => onNavigate("all")}
                                size="sm"
                                variant="outline"
                              >
                                Connect app{" "}
                                <ArrowUpRightIcon data-icon="inline-end" />
                              </Button>
                            </div>
                          )}
                          {group.events.map((event) => {
                            const eventOpen = selectedSlug === event.slug;
                            const configProperties =
                              event.config.properties &&
                              typeof event.config.properties === "object"
                                ? (event.config.properties as Record<
                                    string,
                                    Record<string, unknown>
                                  >)
                                : {};
                            const requiredFields = Array.isArray(
                              event.config.required
                            )
                              ? event.config.required
                              : [];
                            return (
                              <article
                                className="overflow-hidden rounded-xl border border-border/60"
                                key={event.slug}
                              >
                                <button
                                  aria-controls={`event-config-${event.slug}`}
                                  aria-expanded={eventOpen}
                                  className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-accent/40"
                                  onClick={() => {
                                    if (!isConnected) {
                                      onNavigate("all");
                                      return;
                                    }
                                    if (eventOpen) {
                                      setSelectedSlug("");
                                    } else {
                                      chooseEvent(event);
                                    }
                                  }}
                                  type="button"
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-medium">
                                      {event.name}
                                    </span>
                                    <span className="mt-0.5 block line-clamp-2 text-xs leading-5 text-muted-foreground">
                                      {event.description}
                                    </span>
                                  </span>
                                  <span className="hidden shrink-0 items-center gap-2 text-xs text-muted-foreground sm:flex">
                                    {(event.types?.length
                                      ? event.types
                                      : [event.type]
                                    ).map((kind) => (
                                      <span
                                        className="inline-flex items-center gap-1"
                                        key={kind}
                                      >
                                        {kind === "poll" ? (
                                          <Clock3Icon className="size-3.5" />
                                        ) : (
                                          <RadioIcon className="size-3.5" />
                                        )}
                                        {kind === "poll"
                                          ? "Polling"
                                          : "Webhook"}
                                      </span>
                                    ))}
                                  </span>
                                  <ChevronDownIcon
                                    aria-hidden="true"
                                    className={cn(
                                      "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                                      eventOpen && "rotate-180"
                                    )}
                                  />
                                </button>
                                <div
                                  className={cn(
                                    "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                                    eventOpen
                                      ? "grid-rows-[1fr] opacity-100"
                                      : "grid-rows-[0fr] opacity-0"
                                  )}
                                  id={`event-config-${event.slug}`}
                                  {...(eventOpen ? {} : { inert: true })}
                                >
                                  <div className="min-h-0 overflow-hidden">
                                    <div className="flex flex-col gap-4 border-t border-border/60 p-3 sm:p-4">
                                      {event.requiresWebhookEndpointSetup ? (
                                        <p className="text-xs leading-5 text-muted-foreground">
                                          This event may require setup in your{" "}
                                          {event.toolkit.name} account.
                                        </p>
                                      ) : null}
                                      {Object.keys(configProperties).length ? (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                          {Object.entries(configProperties).map(
                                            ([key, schema]) => {
                                              const label =
                                                typeof schema.title === "string"
                                                  ? schema.title
                                                  : titleCase(key);
                                              const isRequired =
                                                requiredFields.includes(key);
                                              const currentConfig = JSON.parse(
                                                configText
                                              ) as Record<string, unknown>;
                                              const value =
                                                currentConfig[key] ??
                                                schema.default ??
                                                (schema.type === "boolean"
                                                  ? false
                                                  : "");
                                              return (
                                                <label
                                                  className="flex flex-col gap-1.5 text-sm"
                                                  htmlFor={`field-${event.slug}-${key}`}
                                                  key={key}
                                                >
                                                  <span className="font-medium">
                                                    {label}
                                                    {isRequired ? (
                                                      <span className="text-muted-foreground">
                                                        {" "}
                                                        · required
                                                      </span>
                                                    ) : null}
                                                  </span>
                                                  {schema.type === "boolean" ? (
                                                    <input
                                                      checked={Boolean(value)}
                                                      className="size-4 accent-primary"
                                                      id={`field-${event.slug}-${key}`}
                                                      onChange={(change) => {
                                                        currentConfig[key] =
                                                          change.target.checked;
                                                        setConfigText(
                                                          JSON.stringify(
                                                            currentConfig
                                                          )
                                                        );
                                                      }}
                                                      type="checkbox"
                                                    />
                                                  ) : Array.isArray(
                                                      schema.enum
                                                    ) ? (
                                                    <select
                                                      className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                                                      id={`field-${event.slug}-${key}`}
                                                      onChange={(change) => {
                                                        currentConfig[key] =
                                                          change.target.value;
                                                        setConfigText(
                                                          JSON.stringify(
                                                            currentConfig
                                                          )
                                                        );
                                                      }}
                                                      value={String(value)}
                                                    >
                                                      <option value="">
                                                        Choose an option
                                                      </option>
                                                      {schema.enum.map(
                                                        (option) => (
                                                          <option
                                                            key={String(option)}
                                                            value={String(
                                                              option
                                                            )}
                                                          >
                                                            {String(option)}
                                                          </option>
                                                        )
                                                      )}
                                                    </select>
                                                  ) : (
                                                    <Input
                                                      id={`field-${event.slug}-${key}`}
                                                      onChange={(change) => {
                                                        currentConfig[key] =
                                                          schema.type ===
                                                            "number" ||
                                                          schema.type ===
                                                            "integer"
                                                            ? change.target
                                                                .value === ""
                                                              ? ""
                                                              : Number(
                                                                  change.target
                                                                    .value
                                                                )
                                                            : change.target
                                                                .value;
                                                        setConfigText(
                                                          JSON.stringify(
                                                            currentConfig
                                                          )
                                                        );
                                                      }}
                                                      placeholder={
                                                        typeof schema.description ===
                                                        "string"
                                                          ? schema.description
                                                          : `Enter ${label.toLowerCase()}`
                                                      }
                                                      type={
                                                        schema.type ===
                                                          "number" ||
                                                        schema.type ===
                                                          "integer"
                                                          ? "number"
                                                          : "text"
                                                      }
                                                      value={String(value)}
                                                    />
                                                  )}
                                                  {typeof schema.description ===
                                                  "string" ? (
                                                    <span className="text-xs leading-5 text-muted-foreground">
                                                      {schema.description}
                                                    </span>
                                                  ) : null}
                                                </label>
                                              );
                                            }
                                          )}
                                        </div>
                                      ) : (
                                        <p className="text-sm text-muted-foreground">
                                          No additional settings are needed for
                                          this event.
                                        </p>
                                      )}
                                      <div className="grid gap-3 sm:grid-cols-2">
                                        <label
                                          className="flex flex-col gap-1.5 text-sm"
                                          htmlFor={`delivery-${event.slug}`}
                                        >
                                          <span className="font-medium">
                                            Delivery
                                          </span>
                                          <select
                                            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                                            id={`delivery-${event.slug}`}
                                            onChange={(change) =>
                                              setDeliveryType(
                                                change.target.value as
                                                  | "auto"
                                                  | "webhook"
                                                  | "poll"
                                              )
                                            }
                                            value={deliveryType}
                                          >
                                            <option value="auto">
                                              Automatic
                                            </option>
                                            {(
                                              event.types ?? [event.type]
                                            ).includes("webhook") ? (
                                              <option value="webhook">
                                                Webhook
                                              </option>
                                            ) : null}
                                            {(
                                              event.types ?? [event.type]
                                            ).includes("poll") ? (
                                              <option value="poll">
                                                Polling
                                              </option>
                                            ) : null}
                                          </select>
                                        </label>
                                        {deliveryType === "poll" ? (
                                          <label
                                            className="flex flex-col gap-1.5 text-sm"
                                            htmlFor={`interval-${event.slug}`}
                                          >
                                            <span className="font-medium">
                                              Check interval (minutes)
                                            </span>
                                            <Input
                                              id={`interval-${event.slug}`}
                                              max="1440"
                                              min="1"
                                              onChange={(change) =>
                                                setPollingInterval(
                                                  change.target.value
                                                )
                                              }
                                              type="number"
                                              value={pollingInterval}
                                            />
                                          </label>
                                        ) : null}
                                      </div>
                                      <div className="flex justify-end">
                                        <Button
                                          disabled={creating}
                                          onClick={createTrigger}
                                          size="sm"
                                        >
                                          {creating ? (
                                            <LoaderCircleIcon
                                              className="animate-spin"
                                              data-icon="inline-start"
                                            />
                                          ) : (
                                            <PlusIcon data-icon="inline-start" />
                                          )}
                                          Subscribe to event
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
            {filteredTypes.length ? null : (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No trigger types match “{search}”.
              </p>
            )}
          </section>
        ) : null}
      </div>
      <AlertDialog
        onOpenChange={handleDeleteDialogChange}
        open={Boolean(pendingDelete)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this event trigger?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the trigger and stops it from listening.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDelete}>
              Keep trigger
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              Delete trigger
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
