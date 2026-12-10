"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageOf } from "@/lib/pagination";

export { PAGE_SIZE_CALLS, PAGE_SIZE_MEETINGS, pageOf } from "@/lib/pagination";

// Previous and next controls for a paged list. Hidden when everything fits on
// one page. Buttons are 44px tall so they are easy to tap on a phone.
export function ListPager({
  label,
  onPage,
  page,
  pageCount,
}: {
  label: string;
  onPage: (page: number) => void;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) {
    return null;
  }
  return (
    <nav
      aria-label={`${label} pages`}
      className="flex items-center justify-between gap-3 pt-1"
    >
      <Button
        className="min-h-11 px-3 text-xs"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        type="button"
        variant="outline"
      >
        <ChevronLeftIcon className="size-3.5" /> Previous
      </Button>
      <span className="text-muted-foreground text-xs tabular-nums">
        Page {page} of {pageCount}
      </span>
      <Button
        className="min-h-11 px-3 text-xs"
        disabled={page >= pageCount}
        onClick={() => onPage(page + 1)}
        type="button"
        variant="outline"
      >
        Next <ChevronRightIcon className="size-3.5" />
      </Button>
    </nav>
  );
}
