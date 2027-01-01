"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageResponse } from "@/components/ai-elements/message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type MemoryFileSummaryView = {
  description: string;
  name: string;
  updatedAt: string;
};

const DEFAULT_FILES = new Set([
  "instructions",
  "profile",
  "notes",
  "business",
  "brand-voice",
  "team",
  "goals",
  "customers-notes",
]);

function MemoryFileButton({
  file,
  onOpen,
}: {
  file: MemoryFileSummaryView;
  onOpen: (name: string) => void;
}) {
  const open = useCallback(() => {
    onOpen(file.name);
  }, [file.name, onOpen]);
  return (
    <button
      className="min-w-0 rounded-xl border border-border/70 bg-card p-3 text-left sm:p-4"
      onClick={open}
      type="button"
    >
      <p className="break-words text-sm font-medium">{file.name}</p>
      <p className="mt-1 text-muted-foreground text-sm">
        {file.description || "No description"}
      </p>
    </button>
  );
}

export function MemoryFilesPanel({
  files,
}: {
  files: MemoryFileSummaryView[];
}) {
  const router = useRouter();
  const [openName, setOpenName] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [description, setDescription] = useState("");
  const [savedDescription, setSavedDescription] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (!confirmDelete) {
      return;
    }
    const timer = setTimeout(() => setConfirmDelete(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmDelete]);

  const openFile = useCallback(async (name: string) => {
    const response = await fetch(
      `/api/workbook/memory-files/${encodeURIComponent(name)}`
    );
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      file?: { content: string; description: string };
    };
    if (!response.ok || !body.file) {
      toast.error(body.error ?? "That file could not be opened.");
      return;
    }
    setOpenName(name);
    setContent(body.file.content);
    setSavedContent(body.file.content);
    setDescription(body.file.description);
    setSavedDescription(body.file.description);
    setEditing(false);
    setConfirmDelete(false);
  }, []);

  const save = useCallback(async () => {
    if (!openName) {
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        `/api/workbook/memory-files/${encodeURIComponent(openName)}`,
        {
          body: JSON.stringify({ content, description }),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        }
      );
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(body.error ?? "save failed");
      }
      setSavedContent(content);
      setSavedDescription(description);
      setEditing(false);
      toast.success("File saved.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "That file could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }, [content, description, openName, router]);

  const cancelEdit = useCallback(() => {
    setContent(savedContent);
    setDescription(savedDescription);
    setEditing(false);
  }, [savedContent, savedDescription]);

  const startEdit = useCallback(() => {
    setEditing(true);
  }, []);

  const remove = useCallback(async () => {
    if (!openName) {
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    const response = await fetch(
      `/api/workbook/memory-files/${encodeURIComponent(openName)}`,
      { method: "DELETE" }
    );
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (!response.ok) {
      toast.error(body.error ?? "That file could not be deleted.");
      setConfirmDelete(false);
      return;
    }
    setOpenName(null);
    setEditing(false);
    toast.success("File deleted.");
    router.refresh();
  }, [confirmDelete, openName, router]);

  const createFile = useCallback(async () => {
    const name = newName.trim();
    if (!name) {
      return;
    }
    const response = await fetch("/api/workbook/memory-files", {
      body: JSON.stringify({ content: "", description: "", name }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      file?: { name: string };
    };
    if (!response.ok || !body.file) {
      toast.error(body.error ?? "That file could not be created.");
      return;
    }
    setNewName("");
    toast.success("File created.");
    await openFile(body.file.name);
    router.refresh();
  }, [newName, openFile, router]);

  const onNewName = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setNewName(event.target.value);
  }, []);
  const onDescription = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDescription(event.target.value);
  }, []);
  const onContent = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setContent(event.target.value);
  }, []);

  const empty = savedContent.trim().length === 0;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-medium text-lg">Files</h2>
        <p className="text-muted-foreground text-sm">
          Longer notes Yed keeps across chats. Open a file to read or edit it.
        </p>
      </div>
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        {files.map((file) => (
          <MemoryFileButton file={file} key={file.name} onOpen={openFile} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="New memory file name"
          className="max-w-xs"
          onChange={onNewName}
          placeholder="new-file-name"
          value={newName}
        />
        <Button onClick={createFile} type="button" variant="outline">
          Create file
        </Button>
      </div>
      {openName ? (
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-sm">{openName}</p>
              {editing ? null : (
                <p className="text-muted-foreground text-sm">
                  {savedDescription || "No description"}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {editing ? (
                <>
                  <Button disabled={saving} onClick={save} type="button">
                    {saving ? "Saving…" : "Save"}
                  </Button>
                  <Button onClick={cancelEdit} type="button" variant="outline">
                    Cancel
                  </Button>
                </>
              ) : (
                <Button onClick={startEdit} type="button">
                  Edit
                </Button>
              )}
              {DEFAULT_FILES.has(openName) ? null : (
                <Button onClick={remove} type="button" variant="outline">
                  {confirmDelete ? "Delete?" : "Delete"}
                </Button>
              )}
            </div>
          </div>
          {editing ? (
            <>
              <Input
                aria-label="File description"
                onChange={onDescription}
                value={description}
              />
              <Textarea
                aria-label={`Edit ${openName}`}
                className="min-h-64 font-mono"
                onChange={onContent}
                value={content}
              />
            </>
          ) : empty ? (
            <div className="rounded-lg border border-border/70 border-dashed px-3 py-8 text-center">
              <p className="text-muted-foreground text-sm">
                This file is empty. Use Edit to add notes.
              </p>
              <Button className="mt-3" onClick={startEdit} type="button">
                Edit
              </Button>
            </div>
          ) : (
            <div className="yed-markdown min-w-0 overflow-x-auto text-sm leading-relaxed">
              <MessageResponse>{savedContent}</MessageResponse>
            </div>
          )}
          {DEFAULT_FILES.has(openName) ? (
            <p className="text-muted-foreground text-xs">
              Default files stay in place. Clear the text and save if you want
              them empty.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
