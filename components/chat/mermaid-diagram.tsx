"use client";

import { mermaid } from "@streamdown/mermaid";
import {
  Maximize2Icon,
  RotateCcwIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { clampZoom, mermaidConfig, ZOOM_STEP } from "@/lib/chat/mermaid-theme";

// A Mermaid diagram in the chat. Inline, it keeps its natural size inside a frame that scrolls
// sideways, so labels stay readable. Expand opens it full screen, with fit, zoom and drag to pan.
// While the diagram is still being written, the last complete drawing stays on screen.

const SETTLE_MS = 350;

type RenderState =
  | { status: "loading" }
  | { status: "ready"; svg: string }
  | { status: "error" };

// The source, once it has stopped changing for a moment. Streaming text changes on every token,
// so drawing waits for it to settle.
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function useDrawing(source: string, dark: boolean): RenderState {
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [result, setResult] = useState<RenderState>({ status: "loading" });
  const drawings = useRef(0);
  useEffect(() => {
    let cancelled = false;
    drawings.current += 1;
    const id = `mmd${reactId}${drawings.current}`;
    mermaid
      .getMermaid(mermaidConfig(dark))
      .render(id, source)
      .then(({ svg }) => {
        if (!cancelled) {
          setResult({ status: "ready", svg });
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
  }, [source, dark, reactId]);
  return result;
}

export function MermaidDiagram({
  source,
  title,
}: {
  source: string;
  title?: string;
}) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const settled = useSettled(source, SETTLE_MS);
  const result = useDrawing(settled, dark);
  const [lastSvg, setLastSvg] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  // Every active touch or mouse pointer on the full-screen view, for pinch and pan.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const zoomRef = useRef(zoom);
  const [wide, setWide] = useState(false);
  const frameObserver = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (result.status === "ready") {
      setLastSvg(result.svg);
    }
  }, [result]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const openDiagram = useCallback(() => {
    setZoom(1);
    setExpanded(true);
  }, []);
  const zoomIn = useCallback(
    () => setZoom((value) => clampZoom(value + ZOOM_STEP)),
    []
  );
  const zoomOut = useCallback(
    () => setZoom((value) => clampZoom(value - ZOOM_STEP)),
    []
  );
  const fit = useCallback(() => setZoom(1), []);

  const distanceBetween = useCallback((): number => {
    const [first, second] = [...pointers.current.values()];
    return first && second
      ? Math.hypot(second.x - first.x, second.y - first.y)
      : 0;
  }, []);

  const startPan = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const box = viewport.current;
      if (!box) {
        return;
      }
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      box.setPointerCapture(event.pointerId);
      if (pointers.current.size === 2) {
        // A second finger starts a pinch, and stops the pan.
        pinch.current = { distance: distanceBetween(), zoom: zoomRef.current };
        drag.current = null;
        return;
      }
      drag.current = {
        left: box.scrollLeft,
        top: box.scrollTop,
        x: event.clientX,
        y: event.clientY,
      };
    },
    [distanceBetween]
  );

  const movePan = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const box = viewport.current;
      const current = pointers.current.get(event.pointerId);
      if (!box || !current) {
        return;
      }
      current.x = event.clientX;
      current.y = event.clientY;
      if (pinch.current && pointers.current.size >= 2) {
        const ratio = distanceBetween() / (pinch.current.distance || 1);
        setZoom(clampZoom(pinch.current.zoom * ratio));
        return;
      }
      const start = drag.current;
      if (!start) {
        return;
      }
      box.scrollLeft = start.left - (event.clientX - start.x);
      box.scrollTop = start.top - (event.clientY - start.y);
    },
    [distanceBetween]
  );

  const endPan = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    pinch.current = null;
    const [remaining] = [...pointers.current.entries()];
    const box = viewport.current;
    if (remaining && box) {
      // One finger is still down after a pinch: carry on panning from where it is.
      const [, point] = remaining;
      drag.current = {
        left: box.scrollLeft,
        top: box.scrollTop,
        x: point.x,
        y: point.y,
      };
    } else if (!remaining) {
      drag.current = null;
    }
  }, []);

  // Wide diagrams are noticed once drawn, so a hint can point to the full-screen view.
  const frameRef = useCallback((node: HTMLDivElement | null) => {
    frameObserver.current?.disconnect();
    frameObserver.current = null;
    if (!node) {
      return;
    }
    const check = () => setWide(node.scrollWidth > node.clientWidth + 1);
    const observer = new ResizeObserver(check);
    observer.observe(node);
    if (node.firstElementChild) {
      observer.observe(node.firstElementChild);
    }
    frameObserver.current = observer;
    check();
  }, []);

  // Streaming: a half-written source has not drawn yet, so keep the last complete drawing.
  if (result.status === "error" && source === settled) {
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

  const svg = result.status === "ready" ? result.svg : lastSvg;
  if (!svg) {
    return (
      <p className="animate-pulse py-2 text-sm text-muted-foreground">
        Drawing diagram…
      </p>
    );
  }

  return (
    <figure className="flex w-full min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center justify-between gap-2">
        {title ? (
          <figcaption className="min-w-0 truncate text-sm font-semibold text-foreground">
            {title}
          </figcaption>
        ) : (
          <span />
        )}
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
        className="w-full min-w-0 overflow-x-auto overflow-y-hidden rounded-lg border border-border/60 bg-card p-3"
        ref={frameRef}
      >
        <div
          className="flex min-w-full justify-center [&_svg]:block [&_svg]:h-auto [&_svg]:max-w-none"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid strict mode returns sanitised SVG
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
      {wide ? (
        <button
          className="self-start text-muted-foreground text-xs underline-offset-2 hover:underline"
          onClick={openDiagram}
          type="button"
        >
          Wide diagram. Tap to expand.
        </button>
      ) : null}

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
                Drag to pan. Use the controls to zoom or fit the diagram.
              </DialogDescription>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                aria-label="Zoom out"
                disabled={zoom <= 0.5}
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
                disabled={zoom >= 4}
                onClick={zoomIn}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <ZoomInIcon className="size-4" />
              </Button>
              <Button
                aria-label="Fit to screen"
                onClick={fit}
                size="sm"
                type="button"
                variant="ghost"
              >
                <RotateCcwIcon className="size-4" />
                <span className="hidden sm:inline">Fit</span>
              </Button>
            </div>
          </div>
          <div
            className="min-h-0 flex-1 cursor-grab touch-none overflow-auto p-4 active:cursor-grabbing"
            onPointerCancel={endPan}
            onPointerDown={startPan}
            onPointerLeave={endPan}
            onPointerMove={movePan}
            onPointerUp={endPan}
            ref={viewport}
          >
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
