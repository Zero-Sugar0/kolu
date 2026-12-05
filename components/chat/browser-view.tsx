"use client";

import { ExternalLinkIcon, MonitorIcon } from "lucide-react";
import { type AnyToolPart, getToolName } from "./activity";

// The live viewer URL from chusky_viewer_link. The output key is not fixed, so
// take the first http(s) value under a url- or link-like key.
function findViewerUrl(output: unknown): string | undefined {
  if (!output || typeof output !== "object") {
    return;
  }
  for (const [key, value] of Object.entries(output)) {
    if (
      /url|link/i.test(key) &&
      typeof value === "string" &&
      /^https?:\/\//.test(value)
    ) {
      return value;
    }
  }
}

function LiveView({ url }: { url: string }) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border bg-card">
      <figcaption className="flex items-center justify-between gap-3 border-b px-3 py-2 text-muted-foreground text-xs">
        <span className="flex items-center gap-2">
          <MonitorIcon aria-hidden="true" className="size-3.5" />
          Live browser
        </span>
        <a
          className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          href={url}
          rel="noreferrer noopener"
          target="_blank"
        >
          Open
          <ExternalLinkIcon aria-hidden="true" className="size-3" />
        </a>
      </figcaption>
      <iframe
        className="h-[320px] w-full bg-muted sm:h-[420px]"
        referrerPolicy="no-referrer"
        src={url}
        title="Live browser view"
      />
    </figure>
  );
}

function Screenshot({ mimeType, data }: { mimeType: string; data: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border bg-card">
      {/* biome-ignore lint/performance/noImgElement: the screenshot is an inline data URI, which next/image cannot optimise */}
      <img
        alt="Screenshot of the browser page"
        className="h-auto w-full"
        src={`data:${mimeType};base64,${data}`}
      />
    </figure>
  );
}

// Visual output from the browser tools, shown under the activity trace.
export function BrowserPreviews({ parts }: { parts: AnyToolPart[] }) {
  return (
    <>
      {parts.map((part) => {
        if (part.state !== "output-available") {
          return null;
        }
        const name = getToolName(part);
        if (name === "chusky_create_tab") {
          const output = part.output as { liveViewUrl?: unknown } | null;
          const url =
            typeof output?.liveViewUrl === "string" &&
            /^https?:\/\//.test(output.liveViewUrl)
              ? output.liveViewUrl
              : undefined;
          return url ? <LiveView key={part.toolCallId} url={url} /> : null;
        }
        if (name === "chusky_viewer_link") {
          const url = findViewerUrl(part.output);
          return url ? <LiveView key={part.toolCallId} url={url} /> : null;
        }
        if (name === "chusky_screenshot") {
          const output = part.output as {
            mimeType?: unknown;
            data?: unknown;
            omitted?: unknown;
          };
          if (output?.omitted === true) {
            return (
              <p
                className="text-muted-foreground text-xs"
                key={part.toolCallId}
              >
                Screenshot taken. Ask to see it again if you need it.
              </p>
            );
          }
          if (
            typeof output?.mimeType === "string" &&
            output.mimeType.startsWith("image/") &&
            typeof output.data === "string"
          ) {
            return (
              <Screenshot
                data={output.data}
                key={part.toolCallId}
                mimeType={output.mimeType}
              />
            );
          }
        }
        return null;
      })}
    </>
  );
}
