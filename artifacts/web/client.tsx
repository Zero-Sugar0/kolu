import { toast } from "sonner";
import { Artifact } from "@/components/chat/create-artifact";
import { DiffView } from "@/components/chat/diffview";
import { DocumentSkeleton } from "@/components/chat/document-skeleton";
import {
  ClockRewind,
  CopyIcon,
  DownloadIcon,
  RedoIcon,
  UndoIcon,
} from "@/components/chat/icons";
import { WebPreview } from "@/components/chat/web-preview";

// A web page: HTML, CSS, JavaScript, React, SVG or animation, run in a sandboxed frame.
// While the page is still being written the source is shown; the page runs once complete.
export const webArtifact = new Artifact<"web">({
  actions: [
    {
      description: "View changes",
      icon: <ClockRewind size={18} />,
      isDisabled: ({ currentVersionIndex }) => currentVersionIndex === 0,
      onClick: ({ handleVersionChange }) => {
        handleVersionChange("toggle");
      },
    },
    {
      description: "View Previous version",
      icon: <UndoIcon size={18} />,
      isDisabled: ({ currentVersionIndex }) => currentVersionIndex === 0,
      onClick: ({ handleVersionChange }) => {
        handleVersionChange("prev");
      },
    },
    {
      description: "View Next version",
      icon: <RedoIcon size={18} />,
      isDisabled: ({ isCurrentVersion }) => isCurrentVersion,
      onClick: ({ handleVersionChange }) => {
        handleVersionChange("next");
      },
    },
    {
      description: "Copy the page's code",
      icon: <CopyIcon size={18} />,
      onClick: ({ content }) => {
        navigator.clipboard.writeText(content);
        toast.success("Copied to clipboard!");
      },
    },
    {
      description: "Download as an HTML file",
      icon: <DownloadIcon size={18} />,
      onClick: ({ content }) => {
        const url = URL.createObjectURL(
          new Blob([content], { type: "text/html;charset=utf-8" })
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "page.html";
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      },
    },
  ],
  content: ({
    mode,
    status,
    content,
    currentVersionIndex,
    getDocumentContentById,
    isLoading,
  }) => {
    if (isLoading) {
      return <DocumentSkeleton artifactKind="web" />;
    }

    if (mode === "diff") {
      const selectedContent = getDocumentContentById(currentVersionIndex);
      const prevContent =
        currentVersionIndex > 0
          ? getDocumentContentById(currentVersionIndex - 1)
          : selectedContent;

      return (
        <div className="flex flex-row p-4">
          <DiffView newContent={selectedContent} oldContent={prevContent} />
        </div>
      );
    }

    if (status === "streaming") {
      return (
        <pre className="m-0 min-h-[70dvh] w-full overflow-x-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed">
          {content}
        </pre>
      );
    }

    return <WebPreview source={content} title="Web page preview" />;
  },
  description:
    "Useful for web pages, HTML, CSS and JavaScript apps, React components, SVG graphics, animations and business tools such as kanban boards.",
  kind: "web",
  onStreamPart: ({ streamPart, setArtifact }) => {
    if (streamPart.type === "data-textDelta") {
      setArtifact((draftArtifact) => ({
        ...draftArtifact,
        content: draftArtifact.content + streamPart.data,
        status: "streaming",
      }));
    }
  },
  toolbar: [],
});
