// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import useSWR from "swr";
import { Label } from "@/components/ui/label";
import { cn, fetcher } from "@/lib/utils";

export type AppChoice = { name: string; slug: string };

type ConnectedApp = {
  connected: boolean;
  logoUrl: string | null;
  name: string;
  slug: string;
};

// Pick which of the owner's connected apps an agent may use. Only connected
// apps are listed, so the agent is never given an app it cannot reach.
export function AppPicker({
  onChange,
  selected,
}: {
  onChange: (apps: AppChoice[]) => void;
  selected: AppChoice[];
}) {
  const { data } = useSWR<{ items: ConnectedApp[] }>(
    "/api/apps?connected=1",
    fetcher
  );
  const apps = (data?.items ?? []).filter((app) => app.connected);
  const chosen = new Set(selected.map((app) => app.slug));

  function toggle(app: ConnectedApp) {
    if (chosen.has(app.slug)) {
      onChange(selected.filter((item) => item.slug !== app.slug));
      return;
    }
    onChange([...selected, { name: app.name, slug: app.slug }]);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label>Apps this agent can use</Label>
      {apps.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          Connect apps on the Apps page to let this agent use them.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {apps.map((app) => {
            const on = chosen.has(app.slug);
            return (
              <button
                aria-pressed={on}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full border py-0.5 pr-3 pl-1 text-xs transition-colors",
                  on
                    ? "border-primary/60 bg-primary/10 text-foreground"
                    : "border-border/70 text-muted-foreground hover:text-foreground"
                )}
                key={app.slug}
                onClick={() => toggle(app)}
                type="button"
              >
                <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/60">
                  {app.logoUrl ? (
                    <Image
                      alt=""
                      className="size-full object-contain p-1"
                      height={24}
                      src={app.logoUrl}
                      unoptimized
                      width={24}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="font-semibold text-[10px]"
                    >
                      {app.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </span>
                {app.name}
                {on ? (
                  <Check aria-hidden="true" className="size-3.5 text-primary" />
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
