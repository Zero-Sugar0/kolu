"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Reloads the owner page's data every 30 seconds, and when the tab becomes
// visible again. Shows when it last updated so a stale page is obvious.
export function LiveRefresh({ intervalMs = 30_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [updated, setUpdated] = useState<string>("");

  useEffect(() => {
    const stamp = () =>
      setUpdated(
        new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    stamp();
    const tick = () => {
      router.refresh();
      stamp();
    };
    const timer = window.setInterval(tick, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, intervalMs]);

  return (
    <p className="flex items-center gap-2 text-muted-foreground text-xs">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      Live · updated {updated}
    </p>
  );
}
