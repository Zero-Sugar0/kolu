"use client";

import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

// A vertical timeline of steps. Each TraceLine is one step; its status sets
// the colour of its icon and title. Hand-written to match the trace API.

function Trace({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="trace"
      className={cn("flex flex-col gap-1 border-l border-border/60 pl-3", className)}
      {...props}
    />
  );
}

const traceLineVariants = cva(
  "flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-sm text-muted-foreground",
  {
    variants: {
      status: {
        running: "text-foreground",
        error: "text-destructive",
        pending: "opacity-60",
      },
    },
  }
);

type TraceLineProps = React.ComponentProps<"div"> &
  VariantProps<typeof traceLineVariants>;

function TraceLine({ className, status, ...props }: TraceLineProps) {
  return (
    <div
      data-slot="trace-line"
      data-status={status ?? "done"}
      className={cn(traceLineVariants({ status }), className)}
      {...props}
    />
  );
}

function TraceIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-icon"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center [&_svg]:size-3.5",
        className
      )}
      {...props}
    />
  );
}

function TraceTitle({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-title"
      className={cn("min-w-0 truncate", className)}
      {...props}
    />
  );
}

function TraceDescription({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-description"
      className={cn("ml-auto shrink-0 text-xs text-muted-foreground/80", className)}
      {...props}
    />
  );
}

function TraceCollapsible(props: React.ComponentProps<typeof Collapsible>) {
  return <Collapsible data-slot="trace-collapsible" {...props} />;
}

// Renders the child as the trigger, so a TraceLine becomes the clickable row.
function TraceCollapsibleTrigger(
  props: React.ComponentProps<typeof CollapsibleTrigger>
) {
  return (
    <CollapsibleTrigger
      asChild
      data-slot="trace-collapsible-trigger"
      className="group block w-full cursor-pointer rounded-md text-left hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
      {...props}
    />
  );
}

function TraceCollapsibleContent({
  className,
  ...props
}: React.ComponentProps<typeof CollapsibleContent>) {
  return (
    <CollapsibleContent
      data-slot="trace-collapsible-content"
      className={cn("pl-6", className)}
      {...props}
    />
  );
}

export {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
};
