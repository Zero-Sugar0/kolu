"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { motion, useReducedMotion } from "framer-motion";
import { memo, useCallback } from "react";
import { AppLogoRow, useAppLogos } from "@/components/chat/app-logos";
import type { TemplateAccentId } from "@/lib/agents/template-style";
import { CHAT_SUGGESTIONS } from "@/lib/chat/suggestions";
import type { ChatMessage } from "@/lib/types";
import { ACCENT_STYLES } from "@/lib/ui/accents";
import { cn } from "@/lib/utils";
import type { VisibilityType } from "./visibility-selector";

// The suggestions above the chat input. Each is one short line, with the apps it uses as small
// marks. Some run a recipe, so the agent gets its full steps. Nothing grows taller than one line.

type SuggestedActionsProps = {
  chatId: string;
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
  selectedVisibilityType: VisibilityType;
};

const SUGGESTION_ACCENT: Record<string, TemplateAccentId> = {
  "book-slot": "sky",
  "email-todo": "indigo",
  "followup-draft": "amber",
  "followup-mission": "amber",
  "funnel-digest": "violet",
  "morning-brief": "indigo",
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
    <div className="relative w-full">
      <div
        className="flex w-full snap-x snap-mandatory gap-2.5 overflow-x-auto pr-8 pb-1 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:pr-0"
        data-testid="suggested-actions"
        style={{
          msOverflowStyle: "none",
          scrollbarWidth: "none",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {CHAT_SUGGESTIONS.map((item, index) => {
          const accent = SUGGESTION_ACCENT[item.id] ?? "indigo";
          return (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="min-w-[200px] shrink-0 snap-start sm:min-w-0 sm:shrink"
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
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full ring-1",
                    ACCENT_STYLES[accent].badge
                  )}
                >
                  {item.apps.length > 0 ? (
                    <AppLogoRow logos={logos} slugs={item.apps.slice(0, 1)} />
                  ) : (
                    <span className="text-[9px] font-medium">
                      {item.label.slice(0, 1)}
                    </span>
                  )}
                </span>
                {item.apps.length > 1 ? (
                  <AppLogoRow logos={logos} slugs={item.apps.slice(1)} />
                ) : null}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </button>
            </motion.div>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-background via-background/80 to-transparent sm:hidden"
      />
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
