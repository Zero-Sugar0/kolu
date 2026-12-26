// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short picker.
"use client";

import { CheckIcon, ChevronsUpDownIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatLanguageList,
  ONBOARDING_LANGUAGES,
  parseLanguageList,
} from "@/lib/onboarding/languages";
import { cn } from "@/lib/utils";

export function LanguagePicker({
  id,
  onChange,
  value,
}: {
  id?: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseLanguageList(value);

  function toggle(language: string) {
    const next = selected.includes(language)
      ? selected.filter((item) => item !== language)
      : [...selected, language];
    onChange(formatLanguageList(next));
  }

  return (
    <div className="flex flex-col gap-2">
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger asChild>
          <Button
            aria-expanded={open}
            className="h-10 w-full justify-between rounded-lg border-border bg-background px-3 font-normal"
            id={id}
            type="button"
            variant="outline"
          >
            <span
              className={cn(
                "truncate",
                selected.length > 0
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {selected.length > 0
                ? formatLanguageList(selected)
                : "Choose languages"}
            </span>
            <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--radix-popover-trigger-width)] p-0"
        >
          <Command>
            <CommandInput placeholder="Search languages…" />
            <CommandList>
              <CommandEmpty>No language matches.</CommandEmpty>
              <CommandGroup>
                {ONBOARDING_LANGUAGES.map((language) => {
                  const active = selected.includes(language);
                  return (
                    <CommandItem
                      key={language}
                      onSelect={() => toggle(language)}
                      value={language}
                    >
                      <CheckIcon
                        className={cn(
                          "size-4",
                          active ? "opacity-100" : "opacity-0"
                        )}
                      />
                      {language}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selected.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map((language) => (
            <li key={language}>
              <button
                className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs"
                onClick={() => toggle(language)}
                type="button"
              >
                {language}
                <XIcon aria-hidden="true" className="size-3" />
                <span className="sr-only">Remove {language}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
