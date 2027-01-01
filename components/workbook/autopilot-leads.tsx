"use client";

import { useCallback, useEffect, useState } from "react";
import { InlineListSkeleton } from "@/components/app/app-page-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// The leads of one autopilot: approve, skip, or edit each one. Actions use data attributes and shared
// handlers, so the rows do not each create their own functions.

type Lead = {
  company: string | null;
  email: string | null;
  id: string;
  name: string;
  score: number;
  source: string;
  status: string;
  title: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  bounced: "Bounced",
  contacted: "Contacted",
  do_not_contact: "Do not contact",
  enriched: "Enriched",
  new: "New",
  not_interested: "Not interested",
  qualified: "Qualified",
  replied: "Replied",
  won: "Won",
};

export function AutopilotLeads({ autopilotId }: { autopilotId: string }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    company: "",
    email: "",
    name: "",
    title: "",
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(`/api/autopilot/${autopilotId}/leads`);
    if (!response.ok) {
      setError("The leads could not be loaded.");
      return;
    }
    setLeads(((await response.json()) as { leads: Lead[] }).leads);
  }, [autopilotId]);

  useEffect(() => {
    load();
  }, [load]);

  const send = useCallback(
    async (leadId: string, body: Record<string, unknown>) => {
      setError(null);
      const response = await fetch(`/api/autopilot/lead/${leadId}`, {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
      if (!response.ok) {
        setError("That change could not be saved.");
        return;
      }
      await load();
    },
    [load]
  );

  const onAction = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { leadId, action } = event.currentTarget.dataset;
      if (leadId && (action === "approve" || action === "skip")) {
        send(leadId, { action });
      }
    },
    [send]
  );

  const onEditStart = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { leadId, name, email, company, title } =
        event.currentTarget.dataset;
      if (!leadId) {
        return;
      }
      setEditing(leadId);
      setDraft({
        company: company ?? "",
        email: email ?? "",
        name: name ?? "",
        title: title ?? "",
      });
    },
    []
  );

  const onDraftChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const { field } = event.currentTarget.dataset;
      const { value } = event.target;
      if (
        field === "name" ||
        field === "email" ||
        field === "company" ||
        field === "title"
      ) {
        setDraft((current) => ({ ...current, [field]: value }));
      }
    },
    []
  );

  const onSave = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      const { leadId } = event.currentTarget.dataset;
      if (!leadId) {
        return;
      }
      await send(leadId, {
        company: draft.company.trim() || null,
        email: draft.email.trim() || null,
        name: draft.name.trim() || undefined,
        title: draft.title.trim() || null,
      });
      setEditing(null);
    },
    [draft, send]
  );

  const onCancel = useCallback(() => setEditing(null), []);

  if (leads === null) {
    return error ? (
      <p className="text-muted-foreground text-xs">{error}</p>
    ) : (
      <InlineListSkeleton rows={3} />
    );
  }
  if (leads.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">
        No leads yet. The autopilot finds them on its next run.
      </p>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {error ? (
        <p className="text-rose-700 text-xs dark:text-rose-400">{error}</p>
      ) : null}
      <ul className="flex min-w-0 flex-col divide-y rounded-xl border">
        {leads.map((lead) => (
          <li className="flex min-w-0 flex-col gap-2 p-3" key={lead.id}>
            {editing === lead.id ? (
              <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                <Input
                  aria-label="Name"
                  data-field="name"
                  onChange={onDraftChange}
                  value={draft.name}
                />
                <Input
                  aria-label="Email"
                  data-field="email"
                  onChange={onDraftChange}
                  value={draft.email}
                />
                <Input
                  aria-label="Company"
                  data-field="company"
                  onChange={onDraftChange}
                  value={draft.company}
                />
                <Input
                  aria-label="Title"
                  data-field="title"
                  onChange={onDraftChange}
                  value={draft.title}
                />
                <div className="flex gap-2 sm:col-span-2">
                  <Button
                    data-lead-id={lead.id}
                    onClick={onSave}
                    size="sm"
                    type="button"
                  >
                    Save
                  </Button>
                  <Button
                    onClick={onCancel}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-sm">{lead.name}</p>
                    <p className="truncate text-muted-foreground text-xs">
                      {[lead.title, lead.company, lead.email]
                        .filter(Boolean)
                        .join(" · ") || lead.source}
                    </p>
                  </div>
                  <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                    {STATUS_LABEL[lead.status] ?? lead.status} · {lead.score}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    data-action="approve"
                    data-lead-id={lead.id}
                    onClick={onAction}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Approve
                  </Button>
                  <Button
                    data-action="skip"
                    data-lead-id={lead.id}
                    onClick={onAction}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Skip
                  </Button>
                  <Button
                    data-company={lead.company ?? ""}
                    data-email={lead.email ?? ""}
                    data-lead-id={lead.id}
                    data-name={lead.name}
                    data-title={lead.title ?? ""}
                    onClick={onEditStart}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Edit
                  </Button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
