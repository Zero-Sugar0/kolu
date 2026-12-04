"use client";

import {
  CopyIcon,
  Link2Icon,
  MessageCircleIcon,
  UnlinkIcon,
} from "lucide-react";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createChannelLinkCode,
  revokeChannelConnectionAction,
  setPreferredChannelAction,
} from "@/app/(chat)/settings/channel-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ChannelConnectionView = {
  createdAt: string;
  id: string;
  preferredForUpdates: boolean;
  provider: "slack" | "telegram";
};

const channelDetails = {
  slack: {
    instructions: "Send `link CODE` in a direct message to your Slack bot.",
    label: "Slack",
    webhookPath: "/api/webhooks/slack",
  },
  telegram: {
    instructions: "Send `/link CODE` in a private chat with your Telegram bot.",
    label: "Telegram",
    webhookPath: "/api/webhooks/telegram",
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
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
          <MessageCircleIcon aria-hidden="true" className="size-5" />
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

export function ChannelsSettings({
  connections,
  slackReady,
  telegramReady,
}: {
  connections: ChannelConnectionView[];
  slackReady: boolean;
  telegramReady: boolean;
}) {
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const generateCode = useCallback(() => {
    startTransition(async () => {
      const result = await createChannelLinkCode();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setLinkCode(result.code);
      toast.success("One-time code generated.");
    });
  }, []);

  const copyCode = useCallback(async () => {
    if (!linkCode) {
      return;
    }
    try {
      await navigator.clipboard.writeText(linkCode);
      toast.success("Code copied.");
    } catch {
      toast.error("Copy was blocked by your browser.");
    }
  }, [linkCode]);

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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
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
              Link with a short-lived code. Messages from linked accounts use
              the same private Kolu chat history as the web app.
            </p>
          </div>
          <Button disabled={isPending} onClick={generateCode}>
            <Link2Icon data-icon="inline-start" />
            {isPending ? "Working…" : "Generate code"}
          </Button>
        </div>

        {linkCode ? (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Expires in 10 minutes · single use
              </p>
              <code className="mt-1 block break-all font-mono text-xl font-semibold tracking-[0.16em]">
                {linkCode}
              </code>
            </div>
            <Button onClick={copyCode} size="sm" variant="outline">
              <CopyIcon data-icon="inline-start" />
              Copy code
            </Button>
          </div>
        ) : null}

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {(["slack", "telegram"] as const).map((provider) => {
            const details = channelDetails[provider];
            const ready = provider === "slack" ? slackReady : telegramReady;
            return (
              <div
                className="rounded-xl border border-border/70 p-4"
                key={provider}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-medium">{details.label}</h3>
                  <Badge variant={ready ? "secondary" : "outline"}>
                    {ready ? "Bot ready" : "Setup needed"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {details.instructions}
                </p>
                {ready ? null : (
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    Configure the bot token and webhook secret in your
                    deployment environment. Webhook route:{" "}
                    <code>{details.webhookPath}</code>
                  </p>
                )}
              </div>
            );
          })}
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
