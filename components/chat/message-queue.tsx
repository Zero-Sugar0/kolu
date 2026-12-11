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
      className="flex w-full flex-col gap-2 self-stretch px-3 pt-3"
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
  "flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground";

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
      className="flex w-full min-w-0 items-center justify-between gap-3 rounded-xl bg-muted/60 py-2 pr-2 pl-4"
      data-testid="queued-message"
    >
      <p
        className="min-w-0 flex-1 line-clamp-2 break-words text-left text-foreground/80 text-sm"
        title={label}
      >
        {label}
      </p>
      <div className="flex shrink-0 items-center gap-1">
        {item.attachments.length === 0 && (
          <button
            aria-label="Send now"
            className={ICON_BUTTON}
            onClick={sendNow}
            title="Send now"
            type="button"
          >
            <ArrowUpIcon className="size-[18px]" />
          </button>
        )}
        <button
          aria-label="Edit queued message"
          className={ICON_BUTTON}
          onClick={edit}
          title="Edit"
          type="button"
        >
          <PencilEditIcon size={18} />
        </button>
        <button
          aria-label="Cancel queued message"
          className={ICON_BUTTON}
          onClick={cancel}
          title="Remove from queue"
          type="button"
        >
          <CrossSmallIcon size={18} />
        </button>
      </div>
    </div>
  );
}
