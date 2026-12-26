"use client";

import { CheckIcon, RabbitIcon } from "lucide-react";
import { memo, useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { ApprovalMode } from "@/lib/decisions/types";
import { cn } from "@/lib/utils";

type ApprovalModeResponse = {
  approvalMode: ApprovalMode;
  decisionsEnabled: boolean;
  shadowMode: boolean;
};

const OPTIONS: {
  description: string;
  id: ApprovalMode;
  label: string;
}[] = [
  {
    description: "Ask before external or mutating actions.",
    id: "always_ask",
    label: "Always ask",
  },
  {
    description:
      "Jev auto-approves safe routine actions; still asks for money, deletions, or uncertain cases.",
    id: "approve_for_me",
    label: "Approve for me",
  },
  {
    description:
      "Run autonomously without asking (injection guard stays active).",
    id: "auto",
    label: "Auto mode",
  },
];

const ENDPOINT = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/user/approval-mode`;

async function fetchApprovalMode(url: string): Promise<ApprovalModeResponse> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Could not load approval mode.");
  }
  return response.json() as Promise<ApprovalModeResponse>;
}

function PureApprovalModePicker() {
  const [open, setOpen] = useState(false);
  const { data, mutate } = useSWR(ENDPOINT, fetchApprovalMode, {
    revalidateOnFocus: false,
  });

  const choose = useCallback(
    async (mode: ApprovalMode) => {
      if (!data) {
        return;
      }
      const previous = data;
      await mutate({ ...data, approvalMode: mode }, { revalidate: false });
      setOpen(false);
      try {
        const response = await fetch(ENDPOINT, {
          body: JSON.stringify({ approvalMode: mode }),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        });
        if (!response.ok) {
          throw new Error("Could not save approval mode.");
        }
        const next = (await response.json()) as ApprovalModeResponse;
        await mutate(next, { revalidate: false });
      } catch {
        await mutate(previous, { revalidate: false });
        toast.error("Could not update approval mode.");
      }
    },
    [data, mutate]
  );

  if (!data?.decisionsEnabled) {
    return null;
  }

  const selected = data.approvalMode;

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Button
          aria-label="Approval mode"
          className="h-7 w-7 rounded-lg px-0 text-muted-foreground transition-colors hover:text-foreground"
          data-testid="approval-mode"
          type="button"
          variant="ghost"
        >
          <RabbitIcon className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2" side="top">
        <fieldset className="flex flex-col gap-1">
          <legend className="sr-only">Approval mode</legend>
          {OPTIONS.map((option) => (
            <ApprovalModeOption
              active={option.id === selected}
              description={option.description}
              key={option.id}
              label={option.label}
              mode={option.id}
              onChoose={choose}
            />
          ))}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}

function ApprovalModeOption({
  active,
  description,
  label,
  mode,
  onChoose,
}: {
  active: boolean;
  description: string;
  label: string;
  mode: ApprovalMode;
  onChoose: (mode: ApprovalMode) => Promise<void>;
}) {
  const handleChange = useCallback(() => {
    onChoose(mode).catch(() => undefined);
  }, [mode, onChoose]);

  return (
    <label
      className={cn(
        "flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted",
        active && "bg-muted"
      )}
    >
      <input
        checked={active}
        className="sr-only"
        name="approval-mode"
        onChange={handleChange}
        type="radio"
        value={mode}
      />
      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
        {active ? <CheckIcon className="size-3.5" /> : null}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] text-foreground">{label}</span>
        <span className="block text-[12px] text-muted-foreground leading-snug">
          {description}
        </span>
      </span>
    </label>
  );
}

export const ApprovalModePicker = memo(PureApprovalModePicker);
