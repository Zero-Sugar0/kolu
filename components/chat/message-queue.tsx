"use client";

import { ArrowUpIcon } from "lucide-react";
import { useCallback } from "react";
import type { Attachment, ChatMessage } from "@/lib/types";
import { CrossSmallIcon, PencilEditIcon } from "./icons";

// A message held while the agent is answering. It is sent when the reply ends,
// or straight away when the person chooses Send now.
export type QueuedMessage = {
  attachments: Attachment[];
  id: string;
  parts: ChatMessage["parts"];
  text: string;
};

export function MessageQueue({
  items,
  onCancel,
  onEdit,
  onSendNow,
}: {
  items: QueuedMessage[];
  onCancel: (item: QueuedMessage) => void;
  onEdit: (item: QueuedMessage) => void;
  onSendNow: (item: QueuedMessage) => void;
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div
      className="flex flex-col gap-1.5 px-3 pt-3"
      data-testid="message-queue"
    >
      {items.map((item) => (
        <QueuedRow
          item={item}
          key={item.id}
          onCancel={onCancel}
          onEdit={onEdit}
          onSendNow={onSendNow}
        />
      ))}
    </div>
  );
}

const ICON_BUTTON =
  "flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground";

function QueuedRow({
  item,
  onCancel,
  onEdit,
  onSendNow,
}: {
  item: QueuedMessage;
  onCancel: (item: QueuedMessage) => void;
  onEdit: (item: QueuedMessage) => void;
  onSendNow: (item: QueuedMessage) => void;
}) {
  const sendNow = useCallback(() => onSendNow(item), [item, onSendNow]);
  const edit = useCallback(() => onEdit(item), [item, onEdit]);
  const cancel = useCallback(() => onCancel(item), [item, onCancel]);
  const label = item.text || "Attachment";

  return (
    <div
      className="flex min-w-0 items-center gap-2 rounded-lg bg-muted/60 py-1.5 pr-1.5 pl-3"
      data-testid="queued-message"
    >
      <p
        className="min-w-0 flex-1 truncate text-muted-foreground text-sm"
        title={label}
      >
        {label}
      </p>
      <div className="flex shrink-0 items-center gap-0.5">
        {item.attachments.length === 0 && (
          <button
            aria-label="Send now"
            className={ICON_BUTTON}
            onClick={sendNow}
            title="Send now"
            type="button"
          >
            <ArrowUpIcon className="size-3.5" />
          </button>
        )}
        <button
          aria-label="Edit queued message"
          className={ICON_BUTTON}
          onClick={edit}
          title="Edit"
          type="button"
        >
          <PencilEditIcon size={14} />
        </button>
        <button
          aria-label="Cancel queued message"
          className={ICON_BUTTON}
          onClick={cancel}
          title="Remove from queue"
          type="button"
        >
          <CrossSmallIcon size={12} />
        </button>
      </div>
    </div>
  );
}
