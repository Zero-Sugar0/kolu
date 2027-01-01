import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  size = 22,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <Image
      alt=""
      className={cn("yed-brand-mark", className)}
      height={size}
      src="/brand/yed-mono.svg"
      width={size}
    />
  );
}
