import { cn } from "@/lib/utils";

const MARK_PATHS = [
  "M118 58H194A60 60 0 0 1 254 118V246A8 8 0 0 1 246 254H118A60 60 0 0 1 58 194V118A60 60 0 0 1 118 58Z",
  "M334 58H410A60 60 0 0 1 470 118V194A60 60 0 0 1 410 254H282A8 8 0 0 1 274 246V118A60 60 0 0 1 334 58Z",
  "M118 274H246A8 8 0 0 1 254 282V410A60 60 0 0 1 194 470H118A60 60 0 0 1 58 410V334A60 60 0 0 1 118 274Z",
  "M282 274H410A60 60 0 0 1 470 334V410A60 60 0 0 1 410 470H334A60 60 0 0 1 274 410V282A8 8 0 0 1 282 274Z",
] as const;

export function BrandMark({
  className,
  size = 22,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      className={cn("yed-brand-mark shrink-0", className)}
      fill="currentColor"
      height={size}
      viewBox="0 0 512 512"
      width={size}
    >
      <title>Yed</title>
      {MARK_PATHS.map((d) => (
        <path d={d} key={d} />
      ))}
    </svg>
  );
}
