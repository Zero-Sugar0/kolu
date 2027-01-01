"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  TriangleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListPager } from "@/components/ui/list-pager";
import { loopStageLabel } from "@/lib/followups/chase-rules";
import type {
  FollowupDetailView,
  FollowupRowView,
  FollowupsTabData,
} from "@/lib/followups/query";
import { type FollowupState, needsLiveRefresh } from "@/lib/followups/view";

const REFRESH_MS = 5000;

function whenLabel(iso: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function tabHref(page: number, item?: string) {
  const params = new URLSearchParams({ page: String(page), tab: "followups" });
  if (item) {
    params.set("item", item);
  }
  return `/workbook?${params.toString()}`;
}

// The colour carries the state, but the words always say it too.
const STATE_STYLE: Record<FollowupState, string> = {
  check:
    "border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  done: "border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  failed: "border-rose-500/20 bg-rose-500/10 text-rose-800 dark:text-rose-300",
  waiting: "border-border text-muted-foreground",
  working:
    "border-violet-500/20 bg-violet-500/10 text-violet-800 dark:text-violet-300",
};

function StateBadge({ state, label }: { state: FollowupState; label: string }) {
  return (
    <Badge
      className={`shrink-0 px-2 py-0.5 text-[11px] font-medium ${STATE_STYLE[state]}`}
      variant="outline"
    >
      {label}
    </Badge>
  );
}

function FollowupRow({
  active,
  href,
  row,
}: {
  active: boolean;
  href: string;
  row: FollowupRowView;
}) {
  return (
    <li>
      <Link
        aria-current={active ? "true" : undefined}
        className={`flex min-h-11 min-w-0 flex-col gap-1.5 rounded-xl border px-3 py-2.5 transition-colors ${
          active
            ? "border-primary/50 bg-card"
            : "border-border/70 bg-card/60 hover:bg-card"
        }`}
        href={href}
        scroll={false}
      >
        <div className="flex min-w-0 items-start justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-medium">
            {row.label}
          </span>
          <StateBadge label={row.stateLabel} state={row.state} />
        </div>
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <time dateTime={row.createdAt} suppressHydrationWarning>
            {whenLabel(row.createdAt)}
          </time>
          {row.itemsTotal > 0 ? (
            <span className="tabular-nums">
              · {row.itemsDone} of {row.itemsTotal} done
            </span>
          ) : null}
          {loopStageLabel(row.loopStage) ? (
            <span>· {loopStageLabel(row.loopStage)}</span>
          ) : null}
        </div>
      </Link>
    </li>
  );
}

function FollowupDetail({
  detail,
  backHref,
}: {
  backHref: string;
  detail: FollowupDetailView;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-xl border border-border/70 bg-card/60 p-4">
      <header className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold tracking-[-0.02em]">
            {detail.label}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            <time dateTime={detail.createdAt} suppressHydrationWarning>
              {whenLabel(detail.createdAt)}
            </time>
            {" · updated "}
            <time dateTime={detail.updatedAt} suppressHydrationWarning>
              {whenLabel(detail.updatedAt)}
            </time>
          </p>
        </div>
        <StateBadge label={detail.stateLabel} state={detail.state} />
      </header>

      {detail.checkNote ? (
        <div
          className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2.5 text-sm"
          role="status"
        >
          <TriangleAlertIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
          />
          <p>{detail.checkNote}</p>
        </div>
      ) : null}

      {detail.state === "failed" && detail.error ? (
        <div
          className="rounded-lg border border-destructive/40 px-3 py-2.5 text-sm text-destructive"
          role="alert"
        >
          {detail.error}
        </div>
      ) : null}

      {detail.skipReason ? (
        <p className="text-sm text-muted-foreground" role="status">
          {detail.skipReason}
        </p>
      ) : null}

      {detail.state === "failed" ? (
        <RetryFollowup followupKey={detail.key} />
      ) : null}

      {detail.summary ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            What was agreed
          </h3>
          <p className="text-sm leading-relaxed">{detail.summary}</p>
        </section>
      ) : null}

      {detail.recap ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Recap
            {detail.recapStatus
              ? ` · ${detail.recapStatus.replaceAll("_", " ")}`
              : ""}
          </h3>
          <p className="text-sm font-medium">{detail.recap.subject}</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {detail.recap.body}
          </p>
          {detail.recapApprovedBy ? (
            <p className="text-sm text-muted-foreground">
              Approved by{" "}
              {detail.recapApprovedBy === "yed"
                ? `Yed (${detail.recapApprovalMode ?? "approval mode"})`
                : "the owner"}
              {detail.recapApprovalReason
                ? `: ${detail.recapApprovalReason}`
                : ""}
            </p>
          ) : null}
        </section>
      ) : null}

      {detail.unresolvedParticipants.length > 0 || detail.needsVerifiedEmail ? (
        <ConfirmContact
          followupKey={detail.key}
          names={detail.unresolvedParticipants}
          needsVerifiedEmail={detail.needsVerifiedEmail}
          suggestedEmails={detail.suggestedEmails ?? []}
        />
      ) : null}

      {detail.outcome ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Goal result
          </h3>
          <p className="text-sm leading-relaxed">
            {detail.outcome.result.replaceAll("_", " ")}
            {detail.outcome.evidence ? ` — ${detail.outcome.evidence}` : ""}
          </p>
        </section>
      ) : null}

      {detail.decisions.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Decisions
          </h3>
          <ul className="list-disc pl-5 text-sm">
            {detail.decisions.map((decision) => (
              <li key={decision}>{decision}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {detail.commitments.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Commitments
          </h3>
          <ul className="flex flex-col divide-y divide-border/70 rounded-lg border border-border/70">
            {detail.commitments.map((item) => (
              <li className="flex flex-col gap-1 px-3 py-2.5" key={item.key}>
                <p className="text-sm">{item.description}</p>
                <p className="text-xs text-muted-foreground">
                  {item.assignee || item.assigneeType}
                  {item.dueAt ? ` · due ${item.dueAt.slice(0, 10)}` : ""}
                  {` · ${item.status}`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-1.5">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Actions
        </h3>
        {detail.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {detail.state === "waiting" || detail.state === "working"
              ? "The plan is still being made."
              : "No actions were needed."}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/70 rounded-lg border border-border/70">
            {detail.items.map((item) => (
              <li
                className="flex min-w-0 flex-col gap-1 px-3 py-2.5"
                key={item.index}
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {item.kind}
                  </span>
                  <ItemState state={item.state} />
                </div>
                <p className="min-w-0 break-words text-sm">{item.title}</p>
                {item.reason ? (
                  <p className="text-muted-foreground text-xs">{item.reason}</p>
                ) : null}
                {item.where ? (
                  <Link
                    className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                    href={item.where.href}
                  >
                    {item.where.label}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="flex flex-col gap-2 border-t border-border/70 pt-3">
        <p className="text-xs text-muted-foreground">
          Nothing is sent to anyone outside the business without your approval.
        </p>
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary md:hidden"
          href={backHref}
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" /> Back to the
          list
        </Link>
      </footer>
    </article>
  );
}

function participantForSuggestion(
  attendee: { email: string; name: string | null },
  names: string[],
  selectedName: string
): string {
  const needle = attendee.name?.trim().toLowerCase() ?? "";
  if (needle) {
    const match = names.find((name) => name.trim().toLowerCase() === needle);
    if (match) {
      return match;
    }
  }
  return selectedName;
}

function SuggestedEmailButton({
  attendee,
  names,
  onConfirm,
  selectedName,
}: {
  attendee: { email: string; name: string | null };
  names: string[];
  onConfirm: (value: string, name: string) => Promise<void>;
  selectedName: string;
}) {
  const onClick = useCallback(() => {
    onConfirm(
      attendee.email,
      participantForSuggestion(attendee, names, selectedName)
    ).catch(() => undefined);
  }, [attendee, names, onConfirm, selectedName]);
  return (
    <Button onClick={onClick} type="button" variant="outline">
      {attendee.name ? `${attendee.name} · ${attendee.email}` : attendee.email}
    </Button>
  );
}

function ConfirmContact({
  followupKey,
  names,
  needsVerifiedEmail,
  suggestedEmails,
}: {
  followupKey: string;
  names: string[];
  needsVerifiedEmail: boolean;
  suggestedEmails: { email: string; name: string | null }[];
}) {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [selectedName, setSelectedName] = useState(names[0] ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onNameChange = useCallback(
    (event: { currentTarget: HTMLSelectElement }) => {
      setSelectedName(event.currentTarget.value);
    },
    []
  );
  const onAddressChange = useCallback(
    (event: { currentTarget: HTMLInputElement }) => {
      setAddress(event.currentTarget.value);
    },
    []
  );
  const confirmAddress = useCallback(
    async (value: string, name = selectedName) => {
      setPending(true);
      setError(null);
      try {
        const response = await fetch("/api/followups/confirm-contact", {
          body: JSON.stringify({
            address: value,
            key: followupKey,
            name: name || undefined,
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          setError(body?.error ?? "Could not save that contact.");
          return;
        }
        setAddress("");
        router.refresh();
      } catch {
        setError("Could not save that contact.");
      } finally {
        setPending(false);
      }
    },
    [followupKey, router, selectedName]
  );
  const confirm = useCallback(async () => {
    await confirmAddress(address);
  }, [address, confirmAddress]);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {needsVerifiedEmail && names.length === 0
          ? "Email needed"
          : "No verified contact"}
      </h3>
      <p className="text-sm">
        {needsVerifiedEmail && names.length === 0
          ? "This call contact has a phone number only. Confirm a verified email to send the recap and later chasers."
          : `${names.join(", ")} cannot be messaged until you confirm an email or phone number.`}
      </p>
      {names.length > 0 ? (
        <label
          className="flex flex-col gap-1 text-sm"
          htmlFor="confirm-contact-name"
        >
          This address belongs to
          <select
            className="min-h-11 rounded-lg border border-border bg-background px-3"
            id="confirm-contact-name"
            onChange={onNameChange}
            value={selectedName}
          >
            {names.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {suggestedEmails.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-muted-foreground">
            Calendar attendees you can confirm in one step:
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedEmails.map((attendee) => (
              <SuggestedEmailButton
                attendee={attendee}
                key={attendee.email}
                names={names}
                onConfirm={confirmAddress}
                selectedName={selectedName}
              />
            ))}
          </div>
        </div>
      ) : null}
      <label className="flex flex-col gap-1 text-sm" htmlFor="confirm-contact">
        Confirm an address
        <input
          className="min-h-11 rounded-lg border border-border bg-background px-3"
          id="confirm-contact"
          onChange={onAddressChange}
          value={address}
        />
      </label>
      <Button
        disabled={
          pending || !address.trim() || (names.length > 0 && !selectedName)
        }
        onClick={confirm}
        size="sm"
        type="button"
      >
        {pending ? "Saving…" : "Confirm contact"}
      </Button>
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function RetryFollowup({ followupKey }: { followupKey: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const retry = useCallback(async () => {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/followups/retry", {
        body: JSON.stringify({ key: followupKey }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(body?.error ?? "Could not retry this follow-up.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not retry this follow-up.");
    } finally {
      setPending(false);
    }
  }, [followupKey, router]);
  return (
    <div className="flex flex-col gap-1.5">
      <Button disabled={pending} onClick={retry} size="sm" type="button">
        {pending ? "Retrying…" : "Retry"}
      </Button>
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ItemState({
  state,
}: {
  state:
    | "waiting"
    | "working"
    | "done"
    | "check"
    | "failed"
    | "owner"
    | "rejected"
    | "expired";
}) {
  const label = {
    check: "Check",
    done: "Done",
    expired: "Expired",
    failed: "Failed",
    owner: "Approved, owner to send",
    rejected: "Rejected",
    waiting: "Waiting",
    working: "Working",
  }[state];
  if (state === "done") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
        <CheckIcon aria-hidden="true" className="size-3.5" /> {label}
      </span>
    );
  }
  return (
    <span
      className={`text-xs font-medium ${
        state === "check"
          ? "text-amber-700 dark:text-amber-400"
          : "text-muted-foreground"
      }`}
    >
      {label}
    </span>
  );
}

export function FollowupsTab({ data }: { data: FollowupsTabData }) {
  const router = useRouter();
  const detailRef = useRef<HTMLElement | null>(null);
  const { selected } = data;

  // Refresh only while something can still change, and stop as soon as it can't.
  const states: FollowupState[] = [
    ...data.rows.map((row) => row.state),
    ...(selected ? [selected.state] : []),
  ];
  const live = needsLiveRefresh(states);
  useEffect(() => {
    if (!live) {
      return;
    }
    const timer = window.setInterval(() => router.refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [live, router]);

  // On a phone the detail appears below the list, so bring it into view when opened.
  const selectedKey = selected?.key;
  useEffect(() => {
    if (selectedKey && window.matchMedia("(max-width: 767px)").matches) {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedKey]);

  const listBack = tabHref(data.page);
  const goToPage = useCallback(
    (page: number) => router.push(tabHref(page)),
    [router]
  );

  return (
    <section
      aria-label="Follow-ups"
      className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-start"
    >
      <div className="flex min-w-0 flex-col gap-3">
        {data.rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-8 text-center">
            <p className="text-sm font-medium">No follow-ups yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              After a meeting or call ends with something to act on, it appears
              here.
            </p>
          </div>
        ) : (
          <ul aria-label="Follow-up list" className="flex flex-col gap-2">
            {data.rows.map((row) => (
              <FollowupRow
                active={row.key === selectedKey}
                href={tabHref(data.page, row.key)}
                key={row.key}
                row={row}
              />
            ))}
          </ul>
        )}
        <ListPager
          label="Follow-ups"
          onPage={goToPage}
          page={data.page}
          pageCount={data.pageCount}
        />
        {data.total > 0 ? (
          <p className="text-center text-xs text-muted-foreground tabular-nums">
            {data.total} in total
          </p>
        ) : null}
      </div>

      <aside
        aria-label="Follow-up details"
        className={`min-w-0 ${selected ? "" : "hidden md:block"}`}
        ref={detailRef}
      >
        {selected ? (
          <FollowupDetail backHref={listBack} detail={selected} />
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-border/70 px-4 py-10 text-sm text-muted-foreground">
            <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
            Choose a follow-up to see what was agreed and what happened.
          </div>
        )}
      </aside>
    </section>
  );
}
