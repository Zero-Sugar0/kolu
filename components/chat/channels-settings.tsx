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
  revokeChannelConnectionAction,
  setPreferredChannelAction,
} from "@/app/(chat)/settings/channel-actions";
import { ChannelIcon } from "@/components/chat/channel-icons";
import { OpenChannelButton } from "@/components/chat/open-channel-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CHANNEL_PROVIDERS,
  type ChannelProvider,
} from "@/lib/channels/providers";
import type {
  ChannelStatus,
  PhotonStatus,
  SlackStatus,
  TelegramStatus,
  WhatsAppStatus,
} from "@/lib/channels/status";

type ChannelConnectionView = {
  createdAt: string;
  id: string;
  preferredForUpdates: boolean;
  provider: ChannelProvider;
};

const channelDetails = {
  imessage: {
    command: (code: string) => `link ${code}`,
    instructions:
      "Open a conversation with the Yed iMessage number and send the command. iMessage on Photon's beta carries text and images only.",
    label: "iMessage",
  },
  slack: {
    command: (code: string) => `link ${code}`,
    instructions:
      "Open a direct message with your installed Slack bot and send the command.",
    label: "Slack",
  },
  telegram: {
    command: (code: string) => `/link ${code}`,
    instructions:
      "Open a private chat with your Telegram bot, press Start, then send the command.",
    label: "Telegram",
  },
  whatsapp: {
    command: (code: string) => `link ${code}`,
    instructions:
      "Message the Yed WhatsApp number from your phone. Your first message must be the command.",
    label: "WhatsApp",
  },
} as const;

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

type IssuedCode = {
  code: string;
  expiresAt: string;
  imessageNumber: string | null;
  telegramBot: string | null;
};

function LinkPanel({
  issued,
  onCopy,
  provider,
}: {
  issued: IssuedCode;
  onCopy: () => void;
  provider: ChannelProvider;
}) {
  const details = channelDetails[provider];
  const command = details.command(issued.code);
  const opensApp = provider === "telegram" || provider === "imessage";
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-muted/50 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Expires in 10 minutes · single use · {details.label} only
      </p>
      {opensApp ? (
        <>
          <p className="text-sm">
            {provider === "telegram"
              ? "Open the bot. It opens with the link ready, so tap Start."
              : "Open Messages. The Yed number and the link are filled in, so just send."}
          </p>
          <div>
            <OpenChannelButton
              code={issued.code}
              imessageNumber={issued.imessageNumber}
              provider={provider}
              telegramBot={issued.telegramBot}
            />
          </div>
          <div>
            <Button onClick={onCopy} size="sm" variant="ghost">
              <CopyIcon data-icon="inline-start" />
              Copy the command instead
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">
            Send this exactly in your {details.label} bot:
          </p>
          <code className="block break-all rounded-lg bg-background px-3 py-2 font-mono text-base font-semibold tracking-[0.06em]">
            {command}
          </code>
          <div>
            <Button onClick={onCopy} size="sm" variant="outline">
              <CopyIcon data-icon="inline-start" />
              Copy command
            </Button>
          </div>
        </>
      )}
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
  provider: ChannelProvider;
  status: TelegramStatus | SlackStatus | PhotonStatus | WhatsAppStatus;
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
          Telegram is not delivering messages to Yed yet. Yed sets this up
          automatically, so check status again in a moment.
        </StatusLine>
      );
    }
    return (
      <div className="flex flex-col gap-1.5">
        <StatusLine tone="ok">
          Live as {telegram.bot ?? "your bot"}. Telegram delivers messages to
          Yed.
        </StatusLine>
        {telegram.pendingUpdates > 0 ? (
          <StatusLine tone="warn">
            {telegram.pendingUpdates} message
            {telegram.pendingUpdates === 1 ? " is" : "s are"} waiting for Yed to
            receive them.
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

  if (provider === "whatsapp") {
    const whatsapp = status as WhatsAppStatus;
    if (whatsapp.error || !whatsapp.number) {
      return (
        <StatusLine tone="warn">
          WhatsApp is not set up yet. Check back later.
        </StatusLine>
      );
    }
    return (
      <StatusLine tone="ok">
        Message {whatsapp.number} from your phone to start.
      </StatusLine>
    );
  }

  if (provider === "imessage") {
    const photon = status as PhotonStatus;
    if (photon.error || !photon.number) {
      return (
        <StatusLine tone="warn">
          iMessage is not set up yet. Check back later.
        </StatusLine>
      );
    }
    return (
      <StatusLine tone="ok">
        Text {photon.number} from your phone to start.
      </StatusLine>
    );
  }

  const slack = status as SlackStatus;
  return (
    <div className="flex flex-col gap-1.5">
      <StatusLine tone="ok">
        Slack accepted the bot token for {slack.bot ?? "your bot"}
        {slack.workspace ? ` in ${slack.workspace}` : ""}.
      </StatusLine>
    </div>
  );
}

function ProviderCard({
  entry,
  isPending,
  live,
  onCopy,
  onLink,
  provider,
  ready,
  connectionCount,
  status,
}: {
  entry: IssuedCode | undefined;
  isPending: boolean;
  live: boolean;
  onCopy: (provider: ChannelProvider) => void;
  onLink: (provider: ChannelProvider) => void;
  provider: ChannelProvider;
  ready: boolean;
  connectionCount: number;
  status: TelegramStatus | SlackStatus | PhotonStatus | WhatsAppStatus;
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
        <div className="flex items-center gap-2">
          {provider === "whatsapp" ? (
            <Badge className="text-[11px]" variant="outline">
              Coming soon
            </Badge>
          ) : null}
          <Badge
            variant={connectionCount > 0 || live ? "secondary" : "outline"}
          >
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
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {details.instructions}
      </p>
      <div className="mt-3">
        <BotStatus provider={provider} status={status} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          disabled={isPending || !ready || provider === "whatsapp"}
          onClick={link}
          size="sm"
        >
          <Link2Icon data-icon="inline-start" />
          Link {details.label}
        </Button>
      </div>
      {ready ? null : (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Set the bot credentials in your deployment environment to enable this
          channel.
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
    Partial<Record<ChannelProvider, IssuedCode>>
  >({});
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const refreshStatus = useCallback(() => router.refresh(), [router]);
  const slackReady = status.slack.configured && !status.slack.error;
  const telegramReady = status.telegram.configured && !status.telegram.error;
  const telegramLive = telegramReady && status.telegram.webhookMatches;
  const imessageReady = status.imessage.configured && !status.imessage.error;
  const whatsappReady = status.whatsapp.configured && !status.whatsapp.error;
  const readyFor = (provider: ChannelProvider) =>
    provider === "slack"
      ? slackReady
      : provider === "telegram"
        ? telegramReady
        : provider === "whatsapp"
          ? whatsappReady
          : imessageReady;

  const generateCode = useCallback((provider: ChannelProvider) => {
    startTransition(async () => {
      const result = await createChannelLinkCode(provider);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setIssued((current) => ({
        ...current,
        [provider]: {
          code: result.code,
          expiresAt: result.expiresAt,
          imessageNumber: result.imessageNumber,
          telegramBot: result.telegramBot,
        },
      }));
      toast.success(
        provider === "telegram"
          ? "Telegram is ready. Open the bot to finish linking."
          : "Slack code ready. Send the command to your bot to finish linking."
      );
    });
  }, []);

  const copyCommand = useCallback(
    async (provider: ChannelProvider) => {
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
              same private Yed chat history as the web app.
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
          {CHANNEL_PROVIDERS.map((provider) => (
            <ProviderCard
              connectionCount={
                connections.filter(
                  (connection) => connection.provider === provider
                ).length
              }
              entry={issued[provider]}
              isPending={isPending}
              key={provider}
              live={provider === "telegram" ? telegramLive : false}
              onCopy={copyCommand}
              onLink={generateCode}
              provider={provider}
              ready={readyFor(provider)}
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
            Results are still saved to your Yed web chat.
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
          WhatsApp Business needs provider-specific business infrastructure. It
          is not enabled until those endpoints and credentials are configured.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="outline">WhatsApp · not configured</Badge>
        </div>
      </section>

      <p aria-live="polite" className="sr-only">
        {isPending ? "Updating channel settings" : ""}
      </p>
    </div>
  );
}
