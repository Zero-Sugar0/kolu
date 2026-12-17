"use client";

import { useRouter } from "next/navigation";
import type React from "react";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { MessageResponse } from "@/components/ai-elements/message";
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

  const [file, setFile] = useState<File | null>(null);
  const pickFile = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.[0] ?? null);
  }, []);

  const upload = useCallback(() => {
    if (!file) {
      return;
    }
    startTransition(async () => {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/knowledge/upload", {
        body,
        method: "POST",
      });
      const result = (await response.json().catch(() => null)) as {
        added?: number;
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(result?.error ?? "Could not add the file.");
        return;
      }
      toast.success(
        `Added ${result?.added ?? 0} ${result?.added === 1 ? "entry" : "entries"} from ${file.name}.`
      );
      setFile(null);
      router.refresh();
    });
  }, [file, router]);

  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      {proposals.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="font-medium text-sm">Proposed by Yed</h3>
          {proposals.map((proposal) => (
            <div
              className="flex min-w-0 flex-col gap-2 rounded-xl border border-border/70 p-3 sm:p-4"
              key={proposal.id}
            >
              <p className="text-muted-foreground text-xs">
                {proposal.summary}
              </p>
              {proposal.payload?.title ? (
                <p className="font-medium text-sm">{proposal.payload.title}</p>
              ) : null}
              {proposal.payload?.content ? (
                <div className="min-w-0 text-sm">
                  <MessageResponse>{proposal.payload.content}</MessageResponse>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  className="min-h-11 sm:min-h-8"
                  data-approval-id={proposal.id}
                  data-decision="approved"
                  disabled={pending}
                  onClick={onDecisionClick}
                  size="sm"
                >
                  Approve
                </Button>
                <Button
                  className="min-h-11 sm:min-h-8"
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

      <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/70 p-3 sm:p-4">
        <h3 className="font-medium text-sm">Add an entry</h3>
        <Input
          onChange={onTitleChange}
          placeholder="Title, for example Refund policy"
          value={title}
        />
        <Textarea
          onChange={onContentChange}
          placeholder="The answer, policy or price Yed should use"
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
            className="min-h-11 sm:min-h-8"
            disabled={pending || !title.trim() || !content.trim()}
            onClick={create}
            size="sm"
          >
            Save entry
          </Button>
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/70 p-3 sm:p-4">
        <h3 className="font-medium text-sm">Upload a document</h3>
        <p className="text-muted-foreground text-xs">
          TXT, Markdown or PDF, up to 10 MB. Yed reads the text and adds it as
          entries it can search. A scanned PDF has no text to read, so paste it
          instead.
        </p>
        <Input
          accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
          onChange={pickFile}
          type="file"
        />
        <div>
          <Button
            className="min-h-11 sm:min-h-8"
            disabled={pending || !file}
            onClick={upload}
            size="sm"
          >
            Upload and add
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        {entries.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No entries yet. Add the answers Yed should give about your business.
          </p>
        ) : null}
        {entries.map((entry) => (
          <div
            className="flex min-w-0 flex-col gap-2 rounded-xl border border-border/70 p-3 sm:p-4"
            key={entry.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
              <p className="min-w-0 break-words font-medium text-sm">
                {entry.title}
              </p>
              <Button
                className="min-h-11 sm:min-h-8"
                data-entry-id={entry.id}
                disabled={pending}
                onClick={onDeleteClick}
                size="sm"
                variant="ghost"
              >
                Delete
              </Button>
            </div>
            <div className="min-w-0 text-sm">
              <MessageResponse>{entry.content}</MessageResponse>
            </div>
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
