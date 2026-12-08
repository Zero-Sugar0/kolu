"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type OpenableProvider, openLinkFor } from "@/lib/channels/open-links";

// iPhones, and iPads that report themselves as a Mac, separate the message
// body with "&" instead of "?".
function isIOS() {
  if (typeof navigator === "undefined") {
    return false;
  }
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))
  );
}

const LABEL: Record<OpenableProvider, string> = {
  imessage: "Open Messages",
  telegram: "Open Telegram",
};

// Opens the messaging app already addressed to Kolu, with the link code filled
// in. The person only has to send it (Telegram: tap Start).
export function OpenChannelButton({
  code,
  imessageNumber,
  provider,
  telegramBot,
}: {
  code: string;
  imessageNumber: string | null;
  provider: OpenableProvider;
  telegramBot: string | null;
}) {
  const open = useCallback(() => {
    const url = openLinkFor({
      code,
      imessageNumber,
      ios: isIOS(),
      provider,
      telegramBot,
    });
    if (!url) {
      toast.error(
        provider === "telegram"
          ? "The Telegram bot is not set up yet. Check back later."
          : "The iMessage number is not set up yet. Check back later."
      );
      return;
    }
    // Telegram does not pre-fill the chat box. If the Start tap does not send
    // the code, the copied command is one paste away.
    if (provider === "telegram") {
      navigator.clipboard?.writeText(`/link ${code}`).catch(() => undefined);
    }
    window.location.assign(url);
  }, [code, imessageNumber, provider, telegramBot]);

  return (
    <Button onClick={open} size="sm" type="button">
      {LABEL[provider]}
    </Button>
  );
}
