"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { motion, useReducedMotion } from "framer-motion";
import { memo, useCallback } from "react";
import { AppLogoRow, useAppLogos } from "@/components/chat/app-logos";
import { CHAT_SUGGESTIONS } from "@/lib/chat/suggestions";
import type { ChatMessage } from "@/lib/types";
import type { VisibilityType } from "./visibility-selector";

// The suggestions above the chat input. Each is one short line, with the apps it uses as small
// marks. Some run a recipe, so the agent gets its full steps. Nothing grows taller than one line.

type SuggestedActionsProps = {
  chatId: string;
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
  selectedVisibilityType: VisibilityType;
};

function PureSuggestedActions({ chatId, sendMessage }: SuggestedActionsProps) {
  const logos = useAppLogos(CHAT_SUGGESTIONS.flatMap((item) => item.apps));
  const reduceMotion = useReducedMotion();

  const onSuggestionClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const id = event.currentTarget.dataset.suggestion;
      const item = CHAT_SUGGESTIONS.find((candidate) => candidate.id === id);
      if (!item) {
        return;
      }
      window.history.pushState(
        {},
        "",
        `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/chat/${chatId}`
      );
      sendMessage({
        parts: [{ text: item.prompt, type: "text" }],
        role: "user",
      });
    },
    [chatId, sendMessage]
  );

  return (
    <div
      className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2"
      data-testid="suggested-actions"
    >
      {CHAT_SUGGESTIONS.map((item, index) => (
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          className="min-w-0"
          exit={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          key={item.id}
          transition={{
            delay: reduceMotion ? 0 : 0.06 * index,
            duration: reduceMotion ? 0 : 0.4,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <button
            className="flex h-9 w-full min-w-0 items-center gap-2 rounded-xl border border-border/50 bg-card/30 px-3 text-left text-[12px] transition-[background-color,border-color] duration-150 hover:bg-muted/50"
            data-suggestion={item.id}
            onClick={onSuggestionClick}
            title={item.label}
            type="button"
          >
            {item.apps.length > 0 ? (
              <AppLogoRow logos={logos} slugs={item.apps} />
            ) : null}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
          </button>
        </motion.div>
      ))}
    </div>
  );
}

export const SuggestedActions = memo(
  PureSuggestedActions,
  (prevProps, nextProps) => {
    if (prevProps.chatId !== nextProps.chatId) {
      return false;
    }
    if (prevProps.selectedVisibilityType !== nextProps.selectedVisibilityType) {
      return false;
    }

    return true;
  }
);
