import { MessageCircleIcon } from "lucide-react";
import { siTelegram } from "simple-icons";
import type { ChannelProvider } from "@/lib/channels/providers";

// Telegram's mark, from Simple Icons, in Telegram's brand colour.
export function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-label="Telegram"
      className={className}
      role="img"
      viewBox="0 0 24 24"
    >
      <title>Telegram</title>
      <path d={siTelegram.path} fill={`#${siTelegram.hex}`} />
    </svg>
  );
}

// Slack's official four-colour mark.
export function SlackIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-label="Slack"
      className={className}
      role="img"
      viewBox="0 0 32 32"
    >
      <title>Slack</title>
      <path
        d="M26.5002 14.9996C27.8808 14.9996 29 13.8804 29 12.4998C29 11.1192 27.8807 10 26.5001 10C25.1194 10 24 11.1193 24 12.5V14.9996H26.5002ZM19.5 14.9996C20.8807 14.9996 22 13.8803 22 12.4996V5.5C22 4.11929 20.8807 3 19.5 3C18.1193 3 17 4.11929 17 5.5V12.4996C17 13.8803 18.1193 14.9996 19.5 14.9996Z"
        fill="#2EB67D"
      />
      <path
        d="M5.49979 17.0004C4.11919 17.0004 3 18.1196 3 19.5002C3 20.8808 4.1193 22 5.49989 22C6.8806 22 8 20.8807 8 19.5V17.0004H5.49979ZM12.5 17.0004C11.1193 17.0004 10 18.1197 10 19.5004V26.5C10 27.8807 11.1193 29 12.5 29C13.8807 29 15 27.8807 15 26.5V19.5004C15 18.1197 13.8807 17.0004 12.5 17.0004Z"
        fill="#E01E5A"
      />
      <path
        d="M17.0004 26.5002C17.0004 27.8808 18.1196 29 19.5002 29C20.8808 29 22 27.8807 22 26.5001C22 25.1194 20.8807 24 19.5 24L17.0004 24L17.0004 26.5002ZM17.0004 19.5C17.0004 20.8807 18.1197 22 19.5004 22L26.5 22C27.8807 22 29 20.8807 29 19.5C29 18.1193 27.8807 17 26.5 17L19.5004 17C18.1197 17 17.0004 18.1193 17.0004 19.5Z"
        fill="#ECB22E"
      />
      <path
        d="M14.9996 5.49979C14.9996 4.11919 13.8804 3 12.4998 3C11.1192 3 10 4.1193 10 5.49989C10 6.88061 11.1193 8 12.5 8L14.9996 8L14.9996 5.49979ZM14.9996 12.5C14.9996 11.1193 13.8803 10 12.4996 10L5.5 10C4.11929 10 3 11.1193 3 12.5C3 13.8807 4.11929 15 5.5 15L12.4996 15C13.8803 15 14.9996 13.8807 14.9996 12.5Z"
        fill="#36C5F0"
      />
    </svg>
  );
}

// The iMessage mark, drawn in the app's own style: a speech bubble with three dots, in the
// current text colour so it follows light and dark mode. It is not Apple's logo.
export function IMessageIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-label="iMessage"
      className={className}
      fill="none"
      role="img"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.75}
      viewBox="0 0 24 24"
    >
      <title>iMessage</title>
      <path d="M12 4.5c-4.14 0-7.5 2.9-7.5 6.5 0 1.9.95 3.6 2.45 4.75L6 19.5l3.3-1.5c.85.25 1.75.4 2.7.4 4.14 0 7.5-2.9 7.5-6.5S16.14 4.5 12 4.5Z" />
      <circle cx="8.75" cy="11" fill="currentColor" r="0.6" stroke="none" />
      <circle cx="12" cy="11" fill="currentColor" r="0.6" stroke="none" />
      <circle cx="15.25" cy="11" fill="currentColor" r="0.6" stroke="none" />
    </svg>
  );
}

// The mark for a messaging channel. iMessage has its own mark; WhatsApp uses the message icon;
// Slack and Telegram use their own logos.
export function ChannelIcon({
  className,
  provider,
}: {
  className?: string;
  provider: ChannelProvider;
}) {
  if (provider === "telegram") {
    return <TelegramIcon className={className} />;
  }
  if (provider === "imessage") {
    return <IMessageIcon className={className} />;
  }
  if (provider === "whatsapp") {
    return <MessageCircleIcon className={className} />;
  }
  return <SlackIcon className={className} />;
}
