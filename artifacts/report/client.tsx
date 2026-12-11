import { PrinterIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { toast } from "sonner";
import { MessageResponse } from "@/components/ai-elements/message";
import { Artifact } from "@/components/chat/create-artifact";
import { DiffView } from "@/components/chat/diffview";
import { DocumentSkeleton } from "@/components/chat/document-skeleton";
import {
  ClockRewind,
  CopyIcon,
  DownloadIcon,
  PenIcon,
  RedoIcon,
  UndoIcon,
} from "@/components/chat/icons";
import { downloadReportHtml, printReportAsPdf } from "./export";
import { parseReportTheme, reportRules, themeVariables } from "./theme";

// A read-only report. It is shown with the chat's own renderer, so tables, code,
// math and Mermaid diagrams look the same as in a reply.
export const reportArtifact = new Artifact<"report">({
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
      description: "Copy to clipboard",
      icon: <CopyIcon size={18} />,
      onClick: ({ content }) => {
        navigator.clipboard.writeText(parseReportTheme(content).body);
        toast.success("Copied to clipboard!");
      },
    },
    {
      description: "Download as a styled HTML file",
      icon: <DownloadIcon size={18} />,
      onClick: ({ content }) => {
        const { body, theme } = parseReportTheme(content);
        if (!downloadReportHtml(body, theme)) {
          toast.error("The report could not be downloaded. Try again.");
        }
      },
    },
    {
      description: "Save as PDF",
      icon: <PrinterIcon size={18} />,
      onClick: ({ content }) => {
        const { body, theme } = parseReportTheme(content);
        if (!printReportAsPdf(body, theme)) {
          toast.error("Allow pop-ups for this site to save the PDF.");
        }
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
      return <DocumentSkeleton artifactKind="report" />;
    }

    if (mode === "diff") {
      const selectedContent = getDocumentContentById(currentVersionIndex);
      const prevContent =
        currentVersionIndex > 0
          ? getDocumentContentById(currentVersionIndex - 1)
          : selectedContent;

      return (
        <div className="flex flex-row px-4 py-8 md:px-16 md:py-12 lg:px-20">
          <DiffView newContent={selectedContent} oldContent={prevContent} />
        </div>
      );
    }

    const { body, theme } = parseReportTheme(content);
    return (
      <div
        className="report-panel flex min-w-0 flex-row bg-background px-4 py-8 md:px-16 md:py-12 lg:px-20"
        style={themeVariables(theme) as CSSProperties}
      >
        <style>{reportRules(theme, ".report-panel")}</style>
        <div className="min-w-0 max-w-3xl flex-1" data-report-body="">
          <MessageResponse
            className="yed-markdown size-full"
            isAnimating={status === "streaming"}
          >
            {body}
          </MessageResponse>
        </div>
      </div>
    );
  },
  description: "Useful for reports with tables, code, formulas and diagrams.",
  kind: "report",
  onStreamPart: ({ streamPart, setArtifact }) => {
    if (streamPart.type === "data-textDelta") {
      setArtifact((draftArtifact) => ({
        ...draftArtifact,
        content: draftArtifact.content + streamPart.data,
        isVisible:
          draftArtifact.status === "streaming" &&
          draftArtifact.content.length > 400 &&
          draftArtifact.content.length < 450
            ? true
            : draftArtifact.isVisible,
        status: "streaming",
      }));
    }
  },
  toolbar: [
    {
      description: "Add a chart",
      icon: <PenIcon />,
      onClick: ({ sendMessage }) => {
        sendMessage({
          parts: [
            {
              text: "Please add a chart to this report that shows its key figures, as a Mermaid pie or xychart diagram, placed where it helps most.",
              type: "text",
            },
          ],
          role: "user",
        });
      },
    },
  ],
});
