"use client";

import Image from "next/image";
import useSWR from "swr";

// App logos for the chat's small chips. The logo route returns at most 40 apps per request, so the
// apps are asked for in batches, and every logo is cached by SWR.

const LOGO_BATCH = 40;

async function fetchLogos(slugs: string[]): Promise<Record<string, string>> {
  const batches: string[][] = [];
  for (let index = 0; index < slugs.length; index += LOGO_BATCH) {
    batches.push(slugs.slice(index, index + LOGO_BATCH));
  }
  const results = await Promise.all(
    batches.map(async (batch) => {
      const response = await fetch(
        `/api/apps/logos?slugs=${encodeURIComponent(batch.join(","))}`,
        { cache: "no-store" }
      );
      return response.ok
        ? ((await response.json()) as Record<string, string>)
        : {};
    })
  );
  return Object.assign({}, ...results);
}

export function useAppLogos(slugs: string[]): Record<string, string> {
  const unique = [...new Set(slugs)].sort();
  const { data } = useSWR(`app-logos:${unique.join(",")}`, () =>
    fetchLogos(unique)
  );
  return data ?? {};
}

// One app mark. An app with no logo shows its initial.
export function AppLogo({
  label,
  logo,
  size = 28,
}: {
  label: string;
  logo?: string;
  size?: number;
}) {
  const initial = label.trim().slice(0, 1).toUpperCase() || "A";
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60 font-semibold text-foreground"
      style={{ height: size, width: size }}
    >
      {logo ? (
        <Image
          alt={`${label} logo`}
          className="size-full object-contain p-1"
          height={size}
          src={logo}
          unoptimized
          width={size}
        />
      ) : (
        <span aria-hidden="true" className="text-[11px]">
          {initial}
        </span>
      )}
    </span>
  );
}

// The apps as small overlapping marks. An app with no logo shows its initial.
export function AppLogoRow({
  logos,
  slugs,
}: {
  logos: Record<string, string>;
  slugs: string[];
}) {
  const unique = [...new Set(slugs)];
  return (
    <ul aria-label="Apps used" className="flex shrink-0 items-center">
      {unique.map((slug, index) => {
        const logo = logos[slug];
        return (
          <li
            className={`flex size-5 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-background ${index > 0 ? "-ml-1.5" : ""}`}
            key={slug}
          >
            {logo ? (
              <Image
                alt={slug}
                className="size-full object-contain p-0.5"
                height={20}
                src={logo}
                unoptimized
                width={20}
              />
            ) : (
              <span
                aria-hidden="true"
                className="font-semibold text-[9px] text-muted-foreground"
              >
                {slug.slice(0, 1).toUpperCase()}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
