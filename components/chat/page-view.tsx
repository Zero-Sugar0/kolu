// biome-ignore-all lint/suspicious/noArrayIndexKey: the sections, paragraphs and buttons are static lists that never reorder
"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { useCallback, useEffect, useState } from "react";
import {
  BarBlock,
  CalloutBlock,
  ShareBlock,
  StatBlock,
  TableBlock,
  usePrefersMotion,
} from "@/components/chat/dashboard-blocks";
import { RenderBoundary } from "@/components/chat/render-boundary";
import { Button } from "@/components/ui/button";
import { pageFallbackText } from "@/lib/page/output";
import type { PageAction, PageData, PageSection } from "@/lib/page/schema";
import type { ChatMessage } from "@/lib/types";

// A page the agent composed. Each section eases in after the one before it, and a
// button either opens a link or sends its prompt back to Yed as the owner's next message.

// **bold** in a paragraph. Everything else is plain text, never HTML.
function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong className="font-semibold" key={index}>
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={index}>{part}</span>
    )
  );
}

function Reveal({
  children,
  delay,
  wide,
}: {
  children: React.ReactNode;
  delay: number;
  wide: boolean;
}) {
  const motion = usePrefersMotion();
  const [shown, setShown] = useState(!motion);

  useEffect(() => {
    if (!motion) {
      return;
    }
    const frame = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [motion]);

  return (
    <div
      className={`min-w-0 transition-all duration-500 ${wide ? "md:col-span-2" : ""} ${shown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
      style={{ transitionDelay: motion ? `${delay}ms` : undefined }}
    >
      {children}
    </div>
  );
}

function ActionButton({
  action,
  onSend,
}: {
  action: PageAction;
  onSend?: (prompt: string) => void;
}) {
  const variant = action.style === "outline" ? "outline" : "default";
  const prompt = action.prompt ?? "";
  const send = useCallback(() => onSend?.(prompt), [onSend, prompt]);
  if (action.href) {
    return (
      <Button asChild variant={variant}>
        <a href={action.href} rel="noopener noreferrer" target="_blank">
          {action.label}
        </a>
      </Button>
    );
  }
  return (
    <Button disabled={!onSend} onClick={send} type="button" variant={variant}>
      {action.label}
    </Button>
  );
}

function SectionView({
  onSend,
  section,
}: {
  onSend?: (prompt: string) => void;
  section: PageSection;
}) {
  switch (section.kind) {
    case "text":
      return (
        <div className="flex min-w-0 flex-col gap-2">
          {section.heading ? (
            <h3 className="font-semibold text-base tracking-tight">
              {section.heading}
            </h3>
          ) : null}
          {(typeof section.body === "string" ? section.body : "")
            .split(/\n{2,}/)
            .map((paragraph, index) => (
              <p
                className="whitespace-pre-line text-sm leading-relaxed"
                key={index}
              >
                {renderInline(paragraph)}
              </p>
            ))}
        </div>
      );
    case "callout":
      return (
        <CalloutBlock
          block={{
            kind: "callout",
            text: section.text,
            title: section.title,
            tone: section.tone,
          }}
        />
      );
    case "stats":
      return (
        <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
          {section.items.map((item, index) => (
            <StatBlock
              block={{
                hint: item.hint,
                kind: "stat",
                title: item.label,
                tone: item.tone,
                value: item.value,
              }}
              key={index}
            />
          ))}
        </div>
      );
    case "table":
      return (
        <TableBlock
          block={{
            columns: section.columns,
            kind: "table",
            rows: section.rows,
            title: section.title,
            tone: section.tone,
          }}
        />
      );
    case "bar":
      return (
        <BarBlock
          block={{
            bars: section.bars,
            kind: "bar",
            title: section.title,
            tone: section.tone,
            unit: section.unit,
          }}
        />
      );
    case "pie":
      return (
        <ShareBlock
          block={{
            kind: "share",
            slices: section.slices,
            title: section.title,
            tone: section.tone,
          }}
        />
      );
    case "buttons":
      return (
        <div className="flex min-w-0 flex-col gap-2 md:col-span-2">
          {section.title ? (
            <p className="font-medium text-sm">{section.title}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {section.actions.map((action, index) => (
              <ActionButton action={action} key={index} onSend={onSend} />
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
}

// The page as the chat draws it: a button's prompt goes out as the owner's next message.
export function PageMessage({
  page,
  sendMessage,
}: {
  page: PageData;
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
}) {
  const onSend = useCallback(
    (prompt: string) =>
      sendMessage?.({ parts: [{ text: prompt, type: "text" }], role: "user" }),
    [sendMessage]
  );
  return <PageView onSend={onSend} page={page} />;
}

export function PageView({
  onSend,
  page,
}: {
  onSend?: (prompt: string) => void;
  page: PageData;
}) {
  const sections = Array.isArray(page.sections) ? page.sections : [];
  const title = typeof page.title === "string" ? page.title : "Page";
  if (sections.length === 0) {
    const fallback = pageFallbackText({ ...page, sections, title });
    return (
      <article className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border/70 bg-card p-4">
        <h2 className="font-semibold text-base tracking-tight">{title}</h2>
        <p className="whitespace-pre-line text-muted-foreground text-sm">
          {fallback || "This page could not be shown."}
        </p>
      </article>
    );
  }
  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
      <header className="min-w-0">
        <h2 className="font-semibold text-lg tracking-tight">{title}</h2>
        {typeof page.intro === "string" && page.intro ? (
          <p className="mt-1 text-muted-foreground text-sm leading-relaxed">
            {page.intro}
          </p>
        ) : null}
        {page.notes && page.notes.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1 text-muted-foreground text-xs">
            {page.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
      </header>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        {sections.map((section, index) => (
          <Reveal
            delay={index * 70}
            key={index}
            wide={
              section?.kind === "text" ||
              section?.kind === "table" ||
              section?.kind === "stats" ||
              section?.kind === "buttons"
            }
          >
            <RenderBoundary label="This part of the page">
              <SectionView onSend={onSend} section={section} />
            </RenderBoundary>
          </Reveal>
        ))}
      </div>
    </article>
  );
}
