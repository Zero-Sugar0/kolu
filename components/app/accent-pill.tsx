import type { ReactNode } from "react";
import { PILL_TONES, type PillTone } from "@/lib/ui/accents";
import { cn } from "@/lib/utils";

export function AccentPill({
  children,
  className,
  tone,
}: {
  children: ReactNode;
  className?: string;
  tone: PillTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 font-medium text-xs leading-4",
        PILL_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
