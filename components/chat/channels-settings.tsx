"use client";

import {
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  Link2Icon,
  RefreshCwIcon,
  UnlinkIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createChannelLinkCode,
  registerTelegramWebhookAction,
  revokeChannelConnectionAction,
  setPreferredChannelAction,
} from "@/app/(chat)/settings/channel-actions";
import { SlackIcon, TelegramIcon } from "@/components/chat/channel-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  ChannelStatus,
  SlackStatus,
  TelegramStatus,
} from "@/lib/channels/status";

type ChannelConnectionView = {
  createdAt: string;
  id: string;
  preferredForUpdates: boolean;
  provider: "slack" | "telegram";
};

const channelDetails = {
  slack: {
    command: (code: string) => `link ${code}`,
    instructions:
      "Open a direct message with your installed Slack bot and send the command.",
    label: "Slack",
    webhookPath: "/api/webhooks/slack",
  },
  telegram: {
    command: (code: string) => `/link ${code}`,
    instructions:
      "Open a private chat with your Telegram bot, press Start, then send the command.",
    label: "Telegram",
    webhookPath: "/api/webhooks/telegram",
  },
} as const;

function ChannelIcon({
  className,
  provider,
}: {
  className?: string;
  provider: "slack" | "telegram";
}) {
  return provider === "telegram" ? (
    <TelegramIcon className={className} />
  ) : (
    <SlackIcon className={className} />
  );
}

function ConnectionCard({
  connection,
  onPreference,
  onRevoke,
  pending,
}: {
  connection: ChannelConnectionView;
  onPreference: (connection: ChannelConnectionView) => void;
  onRevoke: (connection: ChannelConnectionView) => void;
  pending: boolean;
}) {
  const details = channelDetails[connection.provider];
  const handlePreference = useCallback(
    () => onPreference(connection),
    [connection, onPreference]
  );
  const handleRevoke = useCallback(
    () => onRevoke(connection),
    [connection, onRevoke]
  );
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <ChannelIcon className="size-5" provider={connection.provider} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{details.label}</h3>
            <Badge variant="secondary">Linked</Badge>
            {connection.preferredForUpdates ? (
              <Badge variant="outline">Update destination</Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Linked {new Date(connection.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <Button
          aria-pressed={connection.preferredForUpdates}
          disabled={pending}
          onClick={handlePreference}
          size="sm"
          variant={connection.preferredForUpdates ? "secondary" : "outline"}
        >
          {connection.preferredForUpdates
            ? "Updates enabled"
            : "Use for updates"}
        </Button>
        <Button
          disabled={pending}
          onClick={handleRevoke}
          size="sm"
          variant="ghost"
        >
          <UnlinkIcon data-icon="inline-start" />
          Revoke
        </Button>
      </div>
    </div>
  );
}

type IssuedCode = { code: string; expiresAt: string };

function LinkPanel({
  issued,
  onCopy,
  provider,
}: {
  issued: IssuedCode;
  onCopy: () => void;
  provider: "slack" | "telegram";
}) {
  const details = channelDetails[provider];
  const command = details.command(issued.code);
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-muted/50 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Expires in 10 minutes · single use · {details.label} only
      </p>
      <p className="text-sm">Send this exactly in your {details.label} bot:</p>
      <code className="block break-all rounded-lg bg-background px-3 py-2 font-mono text-base font-semibold tracking-[0.06em]">
        {command}
      </code>
      <div>
        <Button onClick={onCopy} size="sm" variant="outline">
          <CopyIcon data-icon="inline-start" />
          Copy command
        </Button>
      </div>
    </div>
  );
}

function StatusLine({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "ok" | "warn";
}) {
  const Icon = tone === "ok" ? CheckIcon : CircleAlertIcon;
  return (
    <p
      className={`flex items-start gap-2 text-xs leading-relaxed ${
        tone === "ok" ? "text-foreground" : "text-destructive"
      }`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

function BotStatus({
  provider,
  status,
}: {
  provider: "slack" | "telegram";
  status: TelegramStatus | SlackStatus;
}) {
  if (status.error) {
    return <StatusLine tone="warn">{status.error}</StatusLine>;
  }
  if (!status.configured) {
    return null;
  }

  if (provider === "telegram") {
    const telegram = status as TelegramStatus;
    if (!telegram.webhookMatches) {
      return (
        <StatusLine tone="warn">
          Telegram is not delivering messages to Kolu yet
          {telegram.webhookUrl ? ` (it points to ${telegram.webhookUrl})` : ""}.
          Press Connect bot to Kolu.
        </StatusLine>
      );
    }
    return (
      <div className="flex flex-col gap-1.5">
        <StatusLine tone="ok">
          Live as {telegram.bot ?? "your bot"}. Telegram delivers messages to
          Kolu.
        </StatusLine>
        {telegram.webhookUrl ? (
          <div className="rounded-md bg-muted px-2 py-1.5">
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">
              Active Telegram webhook
            </p>
            <code className="block break-all text-xs">
              {telegram.webhookUrl}
            </code>
          </div>
        ) : null}
        {telegram.pendingUpdates > 0 ? (
          <StatusLine tone="warn">
            {telegram.pendingUpdates} message
            {telegram.pendingUpdates === 1 ? " is" : "s are"} waiting for Kolu
            to receive them.
          </StatusLine>
        ) : null}
        {telegram.lastError ? (
          <StatusLine tone="warn">
            Last Telegram delivery error: {telegram.lastError}
            {telegram.lastErrorAt
              ? ` (${new Date(telegram.lastErrorAt).toLocaleString()})`
              : ""}
          </StatusLine>
        ) : null}
      </div>
    );
  }

  const slack = status as SlackStatus;
  return (
    <div className="flex flex-col gap-1.5">
      <StatusLine tone="ok">
        Slack accepted the bot token for {slack.bot ?? "your bot"}
        {slack.workspace ? ` in ${slack.workspace}` : ""}.
      </StatusLine>
      <code className="block break-all rounded-md bg-muted px-2 py-1.5 text-xs">
        {slack.expectedUrl ??
          "Set PUBLIC_API_BASE_URL to show the Slack webhook URL."}
      </code>
    </div>
  );
}

function ProviderCard({
  entry,
  isPending,
  live,
  onCopy,
  onLink,
  onRegister,
  provider,
  ready,
  connectionCount,
  status,
}: {
  entry: IssuedCode | undefined;
  isPending: boolean;
  live: boolean;
  onCopy: (provider: "slack" | "telegram") => void;
  onLink: (provider: "slack" | "telegram") => void;
  onRegister: () => void;
  provider: "slack" | "telegram";
  ready: boolean;
  connectionCount: number;
  status: TelegramStatus | SlackStatus;
}) {
  const details = channelDetails[provider];
  const link = useCallback(() => onLink(provider), [onLink, provider]);
  const copy = useCallback(() => onCopy(provider), [onCopy, provider]);
  return (
    <div className="rounded-xl border border-border/70 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
            <ChannelIcon className="size-5" provider={provider} />
          </span>
          <h3 className="font-medium">{details.label}</h3>
        </div>
        <Badge variant={connectionCount > 0 || live ? "secondary" : "outline"}>
          {connectionCount > 0
            ? `Connected${connectionCount > 1 ? ` · ${connectionCount}` : ""}`
            : live
              ? "Bot live"
              : status.error
                ? "Needs attention"
                : ready
                  ? "Ready to link"
                  : "Setup needed"}
        </Badge>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {details.instructions}
      </p>
      <div className="mt-3">
        <BotStatus provider={provider} status={status} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={isPending || !ready} onClick={link} size="sm">
          <Link2Icon data-icon="inline-start" />
          Link {details.label}
        </Button>
        {provider === "telegram" && ready ? (
          <Button
            disabled={isPending}
            onClick={onRegister}
            size="sm"
            variant="outline"
          >
            Connect bot to Kolu
          </Button>
        ) : null}
      </div>
      {ready ? null : (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Set the bot credentials in your deployment environment. Webhook route:{" "}
          <code>{details.webhookPath}</code>
        </p>
      )}
      {entry ? (
        <LinkPanel issued={entry} onCopy={copy} provider={provider} />
      ) : null}
    </div>
  );
}

export function ChannelsSettings({
  connections,
  status,
}: {
  connections: ChannelConnectionView[];
  status: ChannelStatus;
}) {
  const [issued, setIssued] = useState<
    Partial<Record<"slack" | "telegram", IssuedCode>>
  >({});
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const refreshStatus = useCallback(() => router.refresh(), [router]);
  const slackReady = status.slack.configured && !status.slack.error;
  const telegramReady = status.telegram.configured && !status.telegram.error;
  const telegramLive = telegramReady && status.telegram.webhookMatches;

  const generateCode = useCallback((provider: "slack" | "telegram") => {
    startTransition(async () => {
      const result = await createChannelLinkCode(provider);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setIssued((current) => ({
        ...current,
        [provider]: { code: result.code, expiresAt: result.expiresAt },
      }));
      toast.success(
        provider === "telegram"
          ? "Telegram webhook is active. Send the command to your bot to finish linking."
          : "Slack code ready. Send the command to your bot to finish linking."
      );
    });
  }, []);

  const copyCommand = useCallback(
    async (provider: "slack" | "telegram") => {
      const entry = issued[provider];
      if (!entry) {
        return;
      }
      try {
        await navigator.clipboard.writeText(
          channelDetails[provider].command(entry.code)
        );
        toast.success("Command copied.");
      } catch {
        toast.error("Copy was blocked by your browser.");
      }
    },
    [issued]
  );

  const registerWebhook = useCallback(() => {
    startTransition(async () => {
      const result = await registerTelegramWebhookAction();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Telegram can now reach Kolu.");
    });
  }, []);

  const updatePreference = useCallback((connection: ChannelConnectionView) => {
    startTransition(async () => {
      const result = await setPreferredChannelAction({
        connectionId: connection.id,
        preferred: !connection.preferredForUpdates,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      window.location.reload();
    });
  }, []);

  const revoke = useCallback((connection: ChannelConnectionView) => {
    startTransition(async () => {
      const result = await revokeChannelConnectionAction(connection.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(`${channelDetails[connection.provider].label} unlinked.`);
      window.location.reload();
    });
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-xl">
            <div className="flex items-center gap-2">
              <Link2Icon
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
                Link a conversation
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Choose the channel you want to link. Each code works only in the
              channel it was made for. Messages from linked accounts use the
              same private Kolu chat history as the web app.
            </p>
          </div>
          <Button onClick={refreshStatus} size="sm" variant="outline">
            <RefreshCwIcon data-icon="inline-start" />
            Check status
          </Button>
        </div>
        {status.redisReady ? null : (
          <p className="mt-4 rounded-lg border border-destructive/40 p-3 text-xs leading-relaxed text-destructive">
            REDIS_URL is not set on this deployment, so channel messages cannot
            be received. Add it in your environment variables and redeploy.
          </p>
        )}

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {(["slack", "telegram"] as const).map((provider) => (
            <ProviderCard
              connectionCount={
                connections.filter(
                  (connection) => connection.provider === provider
                ).length
              }
              entry={issued[provider]}
              isPending={isPending}
              key={provider}
              live={provider === "slack" ? false : telegramLive}
              onCopy={copyCommand}
              onLink={generateCode}
              onRegister={registerWebhook}
              provider={provider}
              ready={provider === "slack" ? slackReady : telegramReady}
              status={status[provider]}
            />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
            Connected conversations
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Choose one linked channel to receive proactive event updates.
            Results are still saved to your Kolu web chat.
          </p>
        </div>
        {connections.length ? (
          <div className="flex flex-col gap-3">
            {connections.map((connection) => (
              <ConnectionCard
                connection={connection}
                key={connection.id}
                onPreference={updatePreference}
                onRevoke={revoke}
                pending={isPending}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
            No channel conversations linked yet. Generate a code and send it to
            your bot to connect one.
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
          Additional channels
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          WhatsApp Business and iMessage need provider-specific business or
          relay infrastructure. They are not enabled until those endpoints and
          credentials are configured.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="outline">WhatsApp · not configured</Badge>
          <Badge variant="outline">iMessage · provider required</Badge>
        </div>
      </section>

      <p aria-live="polite" className="sr-only">
        {isPending ? "Updating channel settings" : ""}
      </p>
    </div>
  );
}
