import { toast } from "sonner";
import { Artifact } from "@/components/chat/create-artifact";
import { DownloadIcon, SparklesIcon } from "@/components/chat/icons";
import { InvoiceView } from "@/components/chat/invoice-view";
import { parsePartialJson } from "@/lib/invoices/partial-json";

type Metadata = Record<string, never>;

// The invoice's id, once the invoice exists. A draft that is still being written has none.
function invoiceIdOf(content: string): { id: string; status: string } | null {
  const parsed = parsePartialJson(content) as {
    invoiceId?: unknown;
    status?: unknown;
  } | null;
  return typeof parsed?.invoiceId === "string"
    ? {
        id: parsed.invoiceId,
        status: typeof parsed.status === "string" ? parsed.status : "",
      }
    : null;
}

export const invoiceArtifact = new Artifact<"invoice", Metadata>({
  actions: [
    {
      description: "Download PDF",
      icon: <DownloadIcon size={18} />,
      isDisabled: ({ content }) => invoiceIdOf(content) === null,
      onClick: ({ content }) => {
        const invoice = invoiceIdOf(content);
        if (!invoice) {
          toast.error("The invoice is still being written.");
          return;
        }
        window.open(`/api/invoices/${invoice.id}/pdf`, "_blank", "noopener");
      },
    },
    {
      description: "Send to the customer for approval",
      icon: <SparklesIcon size={18} />,
      isDisabled: ({ content }) => invoiceIdOf(content)?.status !== "draft",
      onClick: async ({ content }) => {
        const invoice = invoiceIdOf(content);
        if (!invoice) {
          toast.error("The invoice is still being written.");
          return;
        }
        const response = await fetch(
          `/api/invoices/${invoice.id}/send-request`,
          { method: "POST" }
        );
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok) {
          toast.error(body.error ?? "The send could not be requested.");
          return;
        }
        toast.success(
          "Sent to your approvals. Nothing goes to the customer until you approve it."
        );
      },
    },
  ],
  content: ({ content, status }) => (
    <InvoiceView content={content} status={status} />
  ),
  description: "Invoices with a PDF, sent only after you approve",
  initialize: () => null,
  kind: "invoice",
  onStreamPart: ({ setArtifact, streamPart }) => {
    if (streamPart.type === "data-invoiceDelta") {
      setArtifact((draftArtifact) => ({
        ...draftArtifact,
        content: streamPart.data,
        isVisible: true,
        status: "streaming",
      }));
    }
  },
  toolbar: [],
});
