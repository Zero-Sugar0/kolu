"use client";

import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// Monospace block for command output and errors. Hand-written to match the
// code-block API used by the chat activity trace.

const codeBlockVariants = cva(
  "w-full overflow-hidden rounded-lg border border-border/60 bg-muted/40",
  {
    variants: {
      size: {
        sm: "text-xs",
        default: "text-sm",
      },
    },
    defaultVariants: { size: "default" },
  }
);

function CodeBlock({
  className,
  size,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof codeBlockVariants>) {
  return (
    <div
      data-slot="code-block"
      className={cn(codeBlockVariants({ size }), className)}
      {...props}
    />
  );
}

function CodeBlockContent({
  className,
  wrap,
  ...props
}: React.ComponentProps<"pre"> & { wrap?: boolean }) {
  return (
    <pre
      data-slot="code-block-content"
      className={cn(
        "overflow-auto p-3 font-mono leading-relaxed text-foreground/90",
        wrap ? "whitespace-pre-wrap break-words" : "whitespace-pre",
        className
      )}
      {...props}
    />
  );
}

export { CodeBlock, CodeBlockContent };
