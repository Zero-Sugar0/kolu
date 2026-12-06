"use client";

import { useRouter } from "next/navigation";
import type React from "react";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type KnowledgeRow = {
  content: string;
  id: string;
  source: "owner" | "approved";
  tags: string[];
  title: string;
  updatedAt: string;
};

export type KnowledgeProposal = {
  id: string;
  payload: {
    content?: string;
    entryId?: string | null;
    tags?: string[];
    title?: string;
  } | null;
  summary: string;
};

// The owner's knowledge base, and the changes the agent has proposed. Proposals take
// effect only when approved here.
export function KnowledgePanel({
  entries,
  proposals,
}: {
  entries: KnowledgeRow[];
  proposals: KnowledgeProposal[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");

  const decide = useCallback(
    (approvalId: string, decision: "approved" | "rejected") => {
      startTransition(async () => {
        const response = await fetch(`/api/missions/approvals/${approvalId}`, {
          body: JSON.stringify({ decision }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        if (!response.ok) {
          toast.error("That proposal was already decided.");
          return;
        }
        router.refresh();
      });
    },
    [router]
  );

  const remove = useCallback(
    (id: string) => {
      startTransition(async () => {
        const response = await fetch(`/api/knowledge/${id}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          toast.error("Could not delete the entry.");
          return;
        }
        router.refresh();
      });
    },
    [router]
  );

  // One handler for every proposal button; the target is read from data attributes.
  const onDecisionClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { approvalId, decision } = event.currentTarget.dataset;
      if (approvalId && (decision === "approved" || decision === "rejected")) {
        decide(approvalId, decision);
      }
    },
    [decide]
  );

  const onDeleteClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const { entryId } = event.currentTarget.dataset;
      if (entryId) {
        remove(entryId);
      }
    },
    [remove]
  );

  const onTitleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setTitle(event.target.value);
    },
    []
  );
  const onContentChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      setContent(event.target.value);
    },
    []
  );
  const onTagsChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setTags(event.target.value);
    },
    []
  );

  const create = useCallback(() => {
    startTransition(async () => {
      const response = await fetch("/api/knowledge", {
        body: JSON.stringify({
          content,
          tags: tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          title,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not save the entry.");
        return;
      }
      setTitle("");
      setContent("");
      setTags("");
      router.refresh();
    });
  }, [content, router, tags, title]);

  return (
    <div className="flex flex-col gap-6">
      {proposals.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="font-medium text-sm">Proposed by Kolu</h3>
          {proposals.map((proposal) => (
            <div
              className="flex flex-col gap-2 rounded-xl border border-border/70 p-4"
              key={proposal.id}
            >
              <p className="text-muted-foreground text-xs">
                {proposal.summary}
              </p>
              {proposal.payload?.title ? (
                <p className="font-medium text-sm">{proposal.payload.title}</p>
              ) : null}
              {proposal.payload?.content ? (
                <p className="whitespace-pre-wrap text-sm">
                  {proposal.payload.content}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button
                  data-approval-id={proposal.id}
                  data-decision="approved"
                  disabled={pending}
                  onClick={onDecisionClick}
                  size="sm"
                >
                  Approve
                </Button>
                <Button
                  data-approval-id={proposal.id}
                  data-decision="rejected"
                  disabled={pending}
                  onClick={onDecisionClick}
                  size="sm"
                  variant="outline"
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      <section className="flex flex-col gap-3 rounded-xl border border-border/70 p-4">
        <h3 className="font-medium text-sm">Add an entry</h3>
        <Input
          onChange={onTitleChange}
          placeholder="Title, for example Refund policy"
          value={title}
        />
        <Textarea
          onChange={onContentChange}
          placeholder="The answer, policy or price Kolu should use"
          rows={4}
          value={content}
        />
        <Input
          onChange={onTagsChange}
          placeholder="Tags, separated by commas"
          value={tags}
        />
        <div>
          <Button
            disabled={pending || !title.trim() || !content.trim()}
            onClick={create}
            size="sm"
          >
            Save entry
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        {entries.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No entries yet. Add the answers Kolu should give about your
            business.
          </p>
        ) : null}
        {entries.map((entry) => (
          <div
            className="flex flex-col gap-2 rounded-xl border border-border/70 p-4"
            key={entry.id}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-sm">{entry.title}</p>
              <Button
                data-entry-id={entry.id}
                disabled={pending}
                onClick={onDeleteClick}
                size="sm"
                variant="ghost"
              >
                Delete
              </Button>
            </div>
            <p className="whitespace-pre-wrap text-muted-foreground text-sm">
              {entry.content}
            </p>
            <p className="text-muted-foreground text-xs">
              {entry.tags.length ? `${entry.tags.join(", ")} · ` : ""}
              {entry.source === "approved" ? "Approved change" : "Added by you"}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
