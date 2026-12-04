"use client";

import { mermaid } from "@streamdown/mermaid";
import {
  Maximize2Icon,
  RotateCcwIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

// Renders a Mermaid diagram as a clean, frameless figure. The inline view fits
// the message width. Expand opens the same diagram full screen with zoom.

type MermaidOptions = NonNullable<Parameters<typeof mermaid.getMermaid>[0]>;
type RenderState =
  | { status: "loading" }
  | { status: "ready"; svg: string }
  | { status: "error" };

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

export function MermaidDiagram({
  source,
  title,
}: {
  source: string;
  title?: string;
}) {
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { resolvedTheme } = useTheme();
  const [result, setResult] = useState<RenderState>({ status: "loading" });
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const openDiagram = useCallback(() => {
    setZoom(1);
    setExpanded(true);
  }, []);
  const zoomIn = useCallback(
    () => setZoom((value) => Math.min(MAX_ZOOM, value + ZOOM_STEP)),
    []
  );
  const zoomOut = useCallback(
    () => setZoom((value) => Math.max(MIN_ZOOM, value - ZOOM_STEP)),
    []
  );
  const resetZoom = useCallback(() => setZoom(1), []);

  useEffect(() => {
    let cancelled = false;
    const config: MermaidOptions = {
      fontFamily: "inherit",
      securityLevel: "strict",
      startOnLoad: false,
      suppressErrorRendering: true,
      theme: resolvedTheme === "dark" ? "dark" : "default",
    };
    setResult({ status: "loading" });
    mermaid
      .getMermaid(config)
      .render(`mmd${reactId}${Date.now()}`, source)
      .then(({ svg: rendered }) => {
        if (!cancelled) {
          setResult({ status: "ready", svg: rendered });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [source, resolvedTheme, reactId]);

  if (result.status === "loading") {
    return (
      <p className="animate-pulse py-2 text-sm text-muted-foreground">
        Drawing diagram…
      </p>
    );
  }

  if (result.status === "error") {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">
          This diagram could not be drawn. Its source is below.
        </p>
        <CodeBlock size="sm">
          <CodeBlockContent wrap>{source}</CodeBlockContent>
        </CodeBlock>
      </div>
    );
  }

  const { svg } = result;

  return (
    <figure className="flex w-full min-w-0 flex-col gap-1">
      {title ? (
        <figcaption className="text-sm font-semibold text-foreground">
          {title}
        </figcaption>
      ) : null}
      <div className="flex justify-end">
        <Button
          aria-label="Expand diagram"
          onClick={openDiagram}
          size="icon-sm"
          title="Expand diagram"
          type="button"
          variant="ghost"
        >
          <Maximize2Icon className="size-3.5" />
        </Button>
      </div>
      <div
        className="w-full min-w-0 overflow-x-auto [&_svg]:mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:max-w-full"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid strict mode returns sanitised SVG
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      <Dialog onOpenChange={setExpanded} open={expanded}>
        <DialogContent
          className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none"
          showCloseButton
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-2 pr-12">
            <div className="min-w-0">
              <DialogTitle className="truncate text-sm font-semibold">
                {title ?? "Diagram"}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Full-screen view of the diagram. Use the zoom controls to
                inspect details.
              </DialogDescription>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                aria-label="Zoom out"
                disabled={zoom <= MIN_ZOOM}
                onClick={zoomOut}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <ZoomOutIcon className="size-4" />
              </Button>
              <span className="w-12 text-center text-xs tabular-nums text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                aria-label="Zoom in"
                disabled={zoom >= MAX_ZOOM}
                onClick={zoomIn}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <ZoomInIcon className="size-4" />
              </Button>
              <Button
                aria-label="Reset zoom"
                onClick={resetZoom}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <RotateCcwIcon className="size-4" />
              </Button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-4">
            <div
              className="mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:max-w-none"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid strict mode returns sanitised SVG
              dangerouslySetInnerHTML={{ __html: svg }}
              style={{ width: `${zoom * 100}%` }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </figure>
  );
}

// Diagram keywords that Markdown writers often put on the fence line. They are
// rewritten to a mermaid fence, keeping the keyword as Mermaid spells it.
const DIAGRAM_KEYWORDS = [
  "flowchart",
  "graph",
  "sequenceDiagram",
  "classDiagram",
  "stateDiagram",
  "erDiagram",
  "gantt",
  "pie",
  "journey",
  "gitGraph",
  "mindmap",
  "timeline",
  "quadrantChart",
];
const CANONICAL = new Map(
  DIAGRAM_KEYWORDS.map((keyword) => [keyword.toLowerCase(), keyword])
);
const DIAGRAM_FENCE = new RegExp(
  `^\`\`\`(${DIAGRAM_KEYWORDS.join("|")})(\\s.*|)$`,
  "gim"
);

export function normalizeDiagramFences(markdown: string) {
  return markdown.replace(
    DIAGRAM_FENCE,
    (_match, kind: string, rest: string) =>
      `\`\`\`mermaid\n${CANONICAL.get(kind.toLowerCase()) ?? kind}${rest}`
  );
}
