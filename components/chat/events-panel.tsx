// biome-ignore-all lint/performance/noJsxPropsBind: These short event handlers capture state owned by the panel and its row actions.
"use client";

import {
  ActivityIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CircleAlertIcon,
  Clock3Icon,
  CopyIcon,
  LoaderCircleIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RadioIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
  XIcon,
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
  webhookUrl?: string | null;
  webhookEvents?: string[];
  connectedToolkitSlugs: string[];
  triggerTypes: EventType[];
  triggers: EventTrigger[];
  error?: string;
};

const EVENTS_API = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/apps/events`;
const WEBHOOK_EVENT_LABELS: Record<string, string> = {
  "composio.connected_account.activated": "Account activated",
  "composio.connected_account.expired": "Account expired",
  "composio.trigger.disabled": "Trigger disabled",
  "composio.trigger.message": "Trigger events",
};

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
  const name = event?.toolkit.name ?? "Event";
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
          <span className="font-mono">{trigger.id}</span>
          {trigger.createdAt ? (
            <span>
              Created {new Date(trigger.createdAt).toLocaleDateString()}
            </span>
          ) : null}
          {trigger.pollingInterval ? (
            <span>Every {trigger.pollingInterval} min</span>
          ) : null}
          {trigger.fallbackReason ? (
            <span className="text-muted-foreground">
              Polling fallback: {trigger.fallbackReason}
            </span>
          ) : null}
        </div>
        {trigger.triggerConfig && Object.keys(trigger.triggerConfig).length ? (
          <pre className="mt-3 max-h-24 overflow-auto rounded-lg bg-muted/60 p-2.5 font-mono text-[11px] leading-5 text-muted-foreground">
            {JSON.stringify(trigger.triggerConfig, null, 2)}
          </pre>
        ) : null}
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
  onNavigate: (view: "all" | "connected") => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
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
  const webhookUrl = data?.webhookUrl ?? "";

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

  const copyWebhookUrl = async () => {
    if (!webhookUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast({ description: "Webhook URL copied.", type: "success" });
    } catch {
      toast({ description: "Could not copy the webhook URL.", type: "error" });
    }
  };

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
          slug: selectedEvent.slug,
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
        description: `${selectedEvent.name} is now listening for events.`,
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
          className="grid gap-3 sm:grid-cols-3"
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

        <section
          aria-labelledby="webhook-url-heading"
          className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <h2 className="text-sm font-semibold" id="webhook-url-heading">
              Webhook destination URL
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              This public HTTPS URL is used for Composio deliveries. Creating a
              trigger subscribes this endpoint to trigger messages, disabled
              triggers, and connected-account activation or expiration. Set
              PUBLIC_API_BASE_URL to avoid local URLs.
            </p>
            <code className="mt-2 block truncate rounded-lg bg-muted px-3 py-2 font-mono text-xs">
              {webhookUrl ||
                (isLoading
                  ? "Resolving public callback URL…"
                  : "Set PUBLIC_API_BASE_URL to your public HTTPS domain.")}
            </code>
            {data?.webhookEvents?.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.webhookEvents.map((eventName) => (
                  <Badge key={eventName} variant="secondary">
                    {WEBHOOK_EVENT_LABELS[eventName] ?? titleCase(eventName)}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
          <Button
            disabled={!webhookUrl}
            onClick={copyWebhookUrl}
            size="sm"
            variant="outline"
          >
            <CopyIcon data-icon="inline-start" /> Copy URL
          </Button>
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
            <div className="grid gap-2 md:grid-cols-2">
              {filteredTypes.map((event) => (
                <article
                  className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4"
                  key={event.slug}
                >
                  <div className="flex items-start gap-3">
                    <EventLogo event={event} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold">{event.name}</h3>
                        <Badge variant="outline">{event.toolkit.name}</Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                        {event.description}
                      </p>
                      <code className="mt-2 block truncate font-mono text-[11px] text-muted-foreground">
                        {event.slug}
                      </code>
                      <code className="mt-1 block truncate font-mono text-[11px] text-muted-foreground">
                        Toolkit: {event.toolkit.slug}
                      </code>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {(event.types?.length ? event.types : [event.type]).map(
                        (kind) => (
                          <span
                            className="inline-flex items-center gap-1"
                            key={kind}
                          >
                            {kind === "poll" ? (
                              <Clock3Icon className="size-3.5" />
                            ) : (
                              <RadioIcon className="size-3.5" />
                            )}
                            {kind === "poll" ? "Polling" : "Webhook"}
                          </span>
                        )
                      )}
                      {event.requiresWebhookEndpointSetup ? (
                        <span className="text-muted-foreground">
                          Provider setup required
                        </span>
                      ) : null}
                    </div>
                    <Button
                      onClick={() =>
                        data.connectedToolkitSlugs.includes(event.toolkit.slug)
                          ? chooseEvent(event)
                          : onNavigate("all")
                      }
                      size="sm"
                      variant="outline"
                    >
                      {data.connectedToolkitSlugs.includes(event.toolkit.slug)
                        ? "Configure"
                        : "Connect app"}
                      <PlusIcon data-icon="inline-end" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            {filteredTypes.length ? null : (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No trigger types match “{search}”.
              </p>
            )}
          </section>
        ) : null}

        {selectedEvent ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/25 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
            <section
              aria-labelledby="configure-event-title"
              aria-modal="true"
              className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-[var(--shadow-float)] sm:rounded-2xl"
              role="dialog"
            >
              <header className="flex items-start gap-3 border-b border-border/70 p-5">
                <EventLogo event={selectedEvent} />
                <div className="min-w-0 flex-1">
                  <h2
                    className="text-base font-semibold"
                    id="configure-event-title"
                  >
                    Configure {selectedEvent.name}
                  </h2>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">
                    {selectedEvent.toolkit.name} · event trigger configuration
                  </p>
                </div>
                <Button
                  aria-label="Close"
                  onClick={() => setSelectedSlug("")}
                  size="icon-sm"
                  variant="ghost"
                >
                  <XIcon />
                </Button>
              </header>
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <p className="text-sm leading-6 text-muted-foreground">
                  {selectedEvent.description}
                </p>
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium"
                    htmlFor="trigger-config"
                  >
                    Trigger configuration
                  </label>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Use the schema below to provide the provider-specific
                    fields. Required:{" "}
                    {Array.isArray(selectedEvent.config.required) &&
                    selectedEvent.config.required.length
                      ? selectedEvent.config.required.join(", ")
                      : "none"}
                    .
                  </p>
                  <textarea
                    autoCapitalize="off"
                    autoComplete="off"
                    className="min-h-40 w-full resize-y rounded-xl border border-input bg-background px-3 py-2.5 font-mono text-xs leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    id="trigger-config"
                    onChange={(event) => setConfigText(event.target.value)}
                    spellCheck={false}
                    value={configText}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      className="text-sm font-medium"
                      htmlFor="delivery-mode"
                    >
                      Delivery mode
                    </label>
                    <select
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                      id="delivery-mode"
                      onChange={(event) =>
                        setDeliveryType(
                          event.target.value as "auto" | "webhook" | "poll"
                        )
                      }
                      value={deliveryType}
                    >
                      <option value="auto">Automatic (recommended)</option>
                      {(selectedEvent.types ?? [selectedEvent.type]).includes(
                        "webhook"
                      ) ? (
                        <option value="webhook">Webhook</option>
                      ) : null}
                      {(selectedEvent.types ?? [selectedEvent.type]).includes(
                        "poll"
                      ) ? (
                        <option value="poll">Polling</option>
                      ) : null}
                    </select>
                  </div>
                  {deliveryType === "poll" ? (
                    <div className="space-y-2">
                      <label
                        className="text-sm font-medium"
                        htmlFor="poll-interval"
                      >
                        Check interval (minutes)
                      </label>
                      <Input
                        id="poll-interval"
                        max="1440"
                        min="1"
                        onChange={(event) =>
                          setPollingInterval(event.target.value)
                        }
                        type="number"
                        value={pollingInterval}
                      />
                    </div>
                  ) : null}
                </div>
                {selectedEvent.requiresWebhookEndpointSetup ? (
                  <div className="rounded-xl border border-border bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">
                    This trigger needs a provider-side webhook endpoint. Review
                    the provider setup instructions before expecting events to
                    arrive.
                  </div>
                ) : null}
                <details className="rounded-xl border border-border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Payload schema
                  </summary>
                  <pre className="mt-3 max-h-48 overflow-auto font-mono text-[11px] leading-5 text-muted-foreground">
                    {JSON.stringify(selectedEvent.payload, null, 2)}
                  </pre>
                </details>
              </div>
              <footer className="flex justify-end gap-2 border-t border-border/70 p-4">
                <Button onClick={() => setSelectedSlug("")} variant="outline">
                  Cancel
                </Button>
                <Button disabled={creating} onClick={createTrigger}>
                  {creating ? (
                    <LoaderCircleIcon
                      className="animate-spin"
                      data-icon="inline-start"
                    />
                  ) : (
                    <CheckIcon data-icon="inline-start" />
                  )}
                  Create trigger
                </Button>
              </footer>
            </section>
          </div>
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
