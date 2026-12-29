"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { fetcher } from "@/lib/utils";

type MailAccount = { id: string; label: string };

type FollowupSettingsData = {
  gmailAccounts: MailAccount[];
  outlookAccounts: MailAccount[];
  preferredGmailAccountId: string | null;
  preferredMailApp: "gmail" | "outlook";
  preferredOutlookAccountId: string | null;
};

export function FollowupSettings() {
  const { data, mutate } = useSWR<FollowupSettingsData>(
    "/api/user/auto-send-recap",
    fetcher
  );
  const [pending, setPending] = useState(false);
  const preferredMailApp = data?.preferredMailApp ?? "gmail";
  const persistAccount = useCallback(
    async (toolkit: "gmail" | "outlook", next: string | null) => {
      setPending(true);
      try {
        const response = await fetch("/api/user/auto-send-recap", {
          body: JSON.stringify(
            toolkit === "gmail"
              ? { preferredGmailAccountId: next }
              : { preferredOutlookAccountId: next }
          ),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        if (!response.ok) {
          toast.error("Could not update the account setting.");
          return;
        }
        await mutate();
      } finally {
        setPending(false);
      }
    },
    [mutate]
  );
  const saveGmailAccount = useCallback(
    (event: { currentTarget: HTMLSelectElement }) => {
      persistAccount("gmail", event.currentTarget.value || null);
    },
    [persistAccount]
  );
  const saveOutlookAccount = useCallback(
    (event: { currentTarget: HTMLSelectElement }) => {
      persistAccount("outlook", event.currentTarget.value || null);
    },
    [persistAccount]
  );
  const saveMailbox = useCallback(
    async (event: { currentTarget: HTMLSelectElement }) => {
      const next = event.currentTarget.value;
      if (next !== "gmail" && next !== "outlook") {
        return;
      }
      setPending(true);
      try {
        const response = await fetch("/api/user/auto-send-recap", {
          body: JSON.stringify({ preferredMailApp: next }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        if (!response.ok) {
          toast.error("Could not update the mailbox setting.");
          return;
        }
        await mutate();
      } finally {
        setPending(false);
      }
    },
    [mutate]
  );

  return (
    <div className="mt-6 flex flex-col gap-2 border-t border-border/70 pt-5">
      <p className="text-sm font-medium">Follow-up mail</p>
      <p className="text-sm text-muted-foreground">
        Follow-up sends use your approval mode. When Gmail and Outlook are both
        connected, this mailbox is the one shown on the approval card.
      </p>
      <label
        className="flex flex-col gap-1 text-sm"
        htmlFor="preferred-mail-app"
      >
        Mailbox when Gmail and Outlook are both connected
        <select
          className="min-h-11 rounded-lg border border-border bg-background px-3"
          disabled={pending || data === undefined}
          id="preferred-mail-app"
          onChange={saveMailbox}
          value={preferredMailApp}
        >
          <option value="gmail">Gmail</option>
          <option value="outlook">Outlook</option>
        </select>
      </label>
      {(data?.gmailAccounts.length ?? 0) > 1 ? (
        <label
          className="flex flex-col gap-1 text-sm"
          htmlFor="preferred-gmail-account"
        >
          Gmail account to send from
          <select
            className="min-h-11 rounded-lg border border-border bg-background px-3"
            disabled={pending || data === undefined}
            id="preferred-gmail-account"
            onChange={saveGmailAccount}
            value={data?.preferredGmailAccountId ?? ""}
          >
            <option value="">Choose an account</option>
            {data?.gmailAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {(data?.outlookAccounts.length ?? 0) > 1 ? (
        <label
          className="flex flex-col gap-1 text-sm"
          htmlFor="preferred-outlook-account"
        >
          Outlook account to send from
          <select
            className="min-h-11 rounded-lg border border-border bg-background px-3"
            disabled={pending || data === undefined}
            id="preferred-outlook-account"
            onChange={saveOutlookAccount}
            value={data?.preferredOutlookAccountId ?? ""}
          >
            <option value="">Choose an account</option>
            {data?.outlookAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}
