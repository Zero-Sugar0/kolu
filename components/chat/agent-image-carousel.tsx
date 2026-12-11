import Image from "next/image";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { AgentFile } from "@/lib/files/agent-file-view";

// Several images a reply sent, shown one at a time. Each slide opens full size.
export function AgentImageCarousel({ files }: { files: AgentFile[] }) {
  return (
    <Carousel
      className="w-full max-w-md"
      data-testid="agent-image-carousel"
      opts={{ align: "start" }}
    >
      <CarouselContent>
        {files.map((file) => (
          <CarouselItem key={file.url}>
            <a
              className="block overflow-hidden rounded-xl border border-border/40 bg-muted"
              download={file.name}
              href={file.url}
              rel="noopener noreferrer"
              target="_blank"
              title={`Open or download ${file.name}`}
            >
              <Image
                alt={file.name}
                className="h-72 w-full object-contain"
                height={288}
                src={file.url}
                unoptimized
                width={448}
              />
            </a>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="left-2 top-1/2 -translate-y-1/2" />
      <CarouselNext className="right-2 top-1/2 -translate-y-1/2" />
    </Carousel>
  );
}
