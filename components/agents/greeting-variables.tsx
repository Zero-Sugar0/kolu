"use client";

import Link from "next/link";
import { useCallback } from "react";
import {
  greetingHasTemplateVariable,
  resolveAgentTemplateVariables,
} from "@/lib/agents/template-variables";

export function GreetingVariables({
  businessName,
  greeting,
  onInsert,
}: {
  businessName: string;
  greeting: string;
  onInsert: (token: string) => void;
}) {
  const preview = resolveAgentTemplateVariables(greeting, { businessName });
  const showPreview =
    greeting.trim() !== "" &&
    (greetingHasTemplateVariable(greeting) || preview !== greeting.trim());
  const insertBusinessName = useCallback(() => {
    onInsert("{{business_name}}");
  }, [onInsert]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="rounded-full border border-border bg-muted px-2.5 py-1 font-medium text-muted-foreground text-xs hover:bg-accent hover:text-foreground"
          onClick={insertBusinessName}
          type="button"
        >
          + {"{{business_name}}"}
        </button>
        {businessName ? (
          <span className="text-muted-foreground text-xs">
            Uses {businessName} from Settings, then Business.
          </span>
        ) : (
          <Link
            className="text-muted-foreground text-xs underline-offset-2 hover:underline"
            href="/settings?tab=business"
          >
            Add a business name in Settings, then Business
          </Link>
        )}
      </div>
      {showPreview ? (
        <p className="text-muted-foreground text-xs">
          Callers will hear: {preview || "the standard greeting"}
        </p>
      ) : null}
    </div>
  );
}
